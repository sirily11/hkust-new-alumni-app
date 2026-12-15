"""Single-site pilot. Bind only to loopback behind the campus gateway."""
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import struct
import sys
import time
from contextlib import closing
from datetime import datetime
from pathlib import Path
from wsgiref.simple_server import make_server, WSGIRequestHandler

from cryptography.fernet import Fernet
from issuers import b64, deliver, encoded

ROOT = "/app/users/me/wallet"
READER = "/access/wallet/"
TAPS = ("appleTap", "androidTap")


class Error(Exception):
    pass


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def totp(secret, counter):
    mac = hmac.digest(secret, struct.pack(">Q", counter), "sha1")
    index = mac[-1] & 15
    value = int.from_bytes(mac[index:index+4], "big") & 0x7fffffff
    return f"{value % 100000000:08d}"


def current(date, now):
    expiry = datetime.fromisoformat(date)
    return expiry.tzinfo is not None and expiry.timestamp() > now


def public(row, status=None):
    result = dict(credentialId=row["id"], method=row["method"], status=status or row["status"])
    if row["device"]:
        result["device"] = row["device"]
    return result


class Registry:
    def __init__(self, db, key, settings, now, issuer=deliver):
        self.db, self.settings, self.now, self.issue = db, settings, now, issuer
        self.cipher = Fernet(key)
        db.row_factory = sqlite3.Row
        db.executescript("""
        CREATE TABLE IF NOT EXISTS passes (
          id TEXT PRIMARY KEY, owner TEXT, card TEXT, method TEXT, status TEXT,
          secret BLOB, lookup TEXT UNIQUE, period INTEGER, device TEXT,
          synced TEXT, changed INTEGER, acknowledged INTEGER);
        CREATE UNIQUE INDEX IF NOT EXISTS one_qr ON passes(owner,card,method)
          WHERE method IN ('apple','google') AND status='active';
        CREATE TABLE IF NOT EXISTS scans (
          id TEXT, service TEXT, tick INTEGER, PRIMARY KEY(id,service,tick));
        CREATE TABLE IF NOT EXISTS events (
          reader TEXT, event TEXT, allowed INTEGER, received INTEGER, PRIMARY KEY(reader,event));
        """)

    def card(self, owner, key):
        member = self.settings["members"].get(owner, {})
        raw = member.get("cards", {}).get(key)
        if not raw:
            raise Error(404, "missing_card")
        active = member.get("active") is True and current(raw["validUntil"], self.now)
        card = dict(cardId=key, active=active, access=[], credentials=[],
                    **{k: raw[k] for k in ("name", "category", "validUntil")})
        if active:
            for rule in self.settings["entrances"]:
                service = rule["service"]
                if service not in raw["privileges"] or not current(raw["privileges"][service], self.now):
                    continue
                for method in rule["methods"]:
                    if (self.settings["enabled"].get(method) is True and self.settings["issuers"].get(method)
                            and (method != "apple" or rule.get("allowReusable") is True)):
                        card["access"].append(dict(service=service, method=method, entrance=rule["entrance"],
                                                   instructions=rule["methods"][method]))
            if raw.get("code") and raw.get("codeExpires", 0) > self.now:
                card.update({k: raw[k] for k in ("code", "codeType", "codeExpires")})
        return card

    @staticmethod
    def eligible(card, method):
        return any(a["method"] == method for a in card["access"])

    def overview(self, owner):
        cards = []
        for key in self.settings["members"][owner]["cards"]:
            card = self.card(owner, key)
            for row in self.db.execute("SELECT * FROM passes WHERE owner=? AND card=? ORDER BY rowid DESC",
                                       (owner, key)):
                state = row["status"]
                if state in ("active", "pending") and not self.eligible(card, row["method"]):
                    state = "suspended"
                if state != "replaced":
                    card["credentials"].append(public(row, state))
            cards.append(card)
        return {"cards": cards}

    def sync(self):
        # Re-run periodically and after authority updates. Retry failed deliveries.
        fresh = self.settings["freshUntil"] > self.now
        failures = 0
        for row in self.db.execute("SELECT * FROM passes").fetchall():
            try:
                # Expired authority must never enable or renew a pass. Still relay
                # previously committed lost-device suspensions during an outage.
                if not fresh and row["status"] not in ("revoked", "replaced"):
                    failures += 1
                    continue
                card = self.card(row["owner"], row["card"])
                active = row["status"] == "active" and self.eligible(card, row["method"])
                if row["status"] == "pending" and self.eligible(card, row["method"]):
                    # Only a trusted campus feed may confirm device binding.
                    device = self.settings.get("bindings", {}).get(row["id"])
                    if not device:
                        continue
                    active = True
                revision = self.revision(card, active)
                if row["synced"] == revision:
                    continue
                self.issue(self.settings, card, row, self.cipher.decrypt(row["secret"]), active, sync=True)
                if active and row["status"] == "pending":
                    self.db.execute("UPDATE passes SET device=?, status='active' WHERE id=?", (device, row["id"]))
                self.db.execute("UPDATE passes SET synced=?, acknowledged=? WHERE id=?",
                                (revision, int(time.time()), row["id"]))
            except Exception:
                failures += 1
        return failures

    @staticmethod
    def revision(card, active):
        return digest(json.dumps([active, card["name"], card["category"], card["validUntil"], card["access"]]))

    def member(self, owner, action, data):
        prior = None
        if "/" in action:
            cid, action = action.split("/", 1)
            prior = self.db.execute("SELECT * FROM passes WHERE owner=? AND id=?", (owner, cid)).fetchone()
            if not prior or action not in ("replace", "revoke"):
                raise Error(404, "unknown_credential")
            if prior["status"] == "replaced":
                raise Error(409, "already_replaced")
            method, key = prior["method"], prior["card"]
            if action == "revoke":
                if prior["status"] != "revoked":
                    self.db.execute("UPDATE passes SET status='revoked', synced=NULL, changed=?, acknowledged=NULL WHERE id=?",
                                    (self.now, cid))
                return public(prior, "revoked")
        else:
            method, key = action, data.get("cardId")
            if action == "contactless":
                method = data.get("method")
                if method not in TAPS:
                    raise Error(400, "invalid_method")
            elif action not in ("apple", "google"):
                raise Error(404, "unknown_method")
        card = self.card(owner, key)
        if method == "google" and (not isinstance(self.settings["period"], int) or self.settings["period"] <= 0):
            raise Error(503, "invalid_policy")
        if not self.eligible(card, method):
            raise Error(403, "ineligible")
        row = self.db.execute("""SELECT * FROM passes WHERE owner=? AND card=? AND method=?
            AND status=?""", (owner, key, method, "pending" if method in TAPS else "active")).fetchone()
        if prior:
            if row and prior["id"] != row["id"]:
                raise Error(409, "already_issued")
            self.db.execute("UPDATE passes SET status='replaced', synced=NULL, changed=?, acknowledged=NULL WHERE id=?",
                            (self.now, prior["id"]))
            row = None
        if not row:
            secret = secrets.token_bytes(32)
            serial = secrets.token_hex(16)
            self.db.execute("""INSERT INTO passes(id,owner,card,method,status,secret,lookup,period,changed)
                VALUES(?,?,?,?,?,?,?,?,?)""", (serial, owner, key, method, "pending" if method in TAPS else "active",
                self.cipher.encrypt(secret), digest("A." + b64(secret)) if method == "apple" else None,
                self.settings["period"], self.now))
            row = self.db.execute("SELECT * FROM passes WHERE id=?", (serial,)).fetchone()
        result = self.issue(self.settings, card, row, self.cipher.decrypt(row["secret"]), True)
        if method == "google":
            self.db.execute("UPDATE passes SET synced=? WHERE id=?", (self.revision(card, True), row["id"]))
        return dict(credential=public(row), **result)

    def validate(self, reader, value):
        if not isinstance(value, str) or not value.isascii():
            return False
        if value.startswith("A."):
            row = self.db.execute("SELECT * FROM passes WHERE lookup=?", (digest(value),)).fetchone()
        elif re.fullmatch(r"G\.[0-9a-f]{32}\.[0-9]{8}", value):
            row = self.db.execute("SELECT * FROM passes WHERE id=? AND method='google'", (value.split('.')[1],)).fetchone()
        else:
            return False
        if not row or row["status"] != "active":
            return False
        card = self.card(row["owner"], row["card"])
        service = reader["service"]
        if not any(a["service"] == service and a["entrance"] == reader["entrance"]
                   and a["method"] == row["method"] for a in card["access"]):
            return False
        if row["method"] == "apple":
            return True
        secret = self.cipher.decrypt(row["secret"])
        tick = self.now // row["period"]
        skew = self.settings["skew"]
        if not 0 <= skew <= 2:
            return False
        for step in range(tick-skew, tick+skew+1):
            if hmac.compare_digest(totp(secret, step), value[-8:]):
                if service in self.settings["singleUse"]:
                    return self.db.execute("INSERT OR IGNORE INTO scans VALUES(?,?,?)",
                                           (row["id"], service, step)).rowcount == 1
                return True
        return False

    def handle(self, verb, path, token, data):
        scope = "readers" if path.startswith(READER) else "sessions"
        principal = self.settings[scope].get(digest(token))
        if not token or not principal or principal["expires"] <= self.now:
            raise Error(401, "unauthorized")
        if self.settings["freshUntil"] <= self.now:
            raise Error(503, "authority_unavailable")
        if scope == "readers":
            if verb != "POST" or data.get("service") != principal["service"]:
                raise Error(403, "reader_scope")
            if path == READER + "validate":
                return {"allowed": self.validate(principal, data.get("value"))}
            if path == READER + "events" and isinstance(data.get("allowed"), bool) and re.fullmatch(
                    "[a-f0-9-]{16,64}", data.get("eventId", "")):
                inserted = self.db.execute("INSERT OR IGNORE INTO events VALUES(?,?,?,?)",
                    (principal["id"], data["eventId"], data["allowed"], self.now))
                return {"recorded": bool(inserted.rowcount)}
        else:
            if verb == "GET" and path == ROOT:
                return self.overview(principal["owner"])
            if verb == "POST" and path.startswith(ROOT + "/"):
                return self.member(principal["owner"], path[len(ROOT)+1:], data)
        raise Error(400, "invalid_request")


def execute(action):
    with closing(sqlite3.connect(os.environ["WALLET_DB"], timeout=10)) as db, db:
        registry = Registry(db, os.environ["WALLET_KEY"], {}, 0)
        db.execute("BEGIN IMMEDIATE")
        registry.settings = json.loads(Path(os.environ["WALLET_CONFIG"]).read_text())
        registry.now = int(time.time())
        return action(registry)


def application(env, respond):
    from http import HTTPStatus
    try:
        length = int(env.get("CONTENT_LENGTH") or 0)
        if not 0 <= length <= 4096:
            raise Error(400, "invalid_length")
        body = json.loads(env["wsgi.input"].read(length) or b'{}')
        if not isinstance(body, dict):
            raise Error(400, "invalid_body")
        auth = env.get("HTTP_AUTHORIZATION", "")
        result = execute(lambda registry: registry.handle(env["REQUEST_METHOD"], env["PATH_INFO"],
                         auth[7:] if auth.startswith("Bearer ") else "", body))
        status = 200
    except Error as exc:
        status, error = exc.args
        result = {"error": error}
    except (json.JSONDecodeError, TypeError):
        status, result = 400, {"error": "invalid_request"}
    except Exception:
        status, result = 503, {"error": "unavailable"}
    respond(f"{status} {HTTPStatus(status).phrase}", [("Content-Type", "application/json"), ("Cache-Control", "no-store")])
    return [encoded(result)]


class Quiet(WSGIRequestHandler):
    def log_message(self, *args):
        pass


if __name__ == "__main__":
    os.umask(0o077)
    if sys.argv[1:] == ["sync"]:
        sys.exit(bool(execute(lambda registry: registry.sync())))
    make_server("127.0.0.1", 3100, application, handler_class=Quiet).serve_forever()
