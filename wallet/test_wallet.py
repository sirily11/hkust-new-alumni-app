import base64
import concurrent.futures
import io
import os
import time
import json
import sqlite3
import tempfile
import unittest
import zipfile
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa

import issuers
from server import application, Registry, ROOT, READER, digest, Error, totp, b64, Fernet

FUTURE = "2035-12-31T00:00:00Z"
PAST = "2020-01-01T00:00:00Z"


class Pilot(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.file = self.tmp.name + "/registry"
        self.db = sqlite3.connect(self.file)
        self.addCleanup(self.db.close)
        self.card = dict(name="Sample", category="Alumni", validUntil=FUTURE,
                         privileges=dict(Library=FUTURE, Sports=FUTURE))
        self.methods = dict(apple="QR", google="QR", appleTap="Tap", androidTap="Tap")
        self.settings = dict(freshUntil=2000000000, members={"a": dict(active=True, cards={"1": self.card})},
            sessions={digest("me"): dict(owner="a", expires=2000000000), digest("other"): dict(owner="b", expires=2000000000)},
            readers={digest(s): dict(id=s, service=s, entrance=s, expires=2000000000) for s in ("Library","Sports")},
            enabled=dict.fromkeys(self.methods, True), issuers=self.methods, singleUse=["Library"],
            period=30, skew=0, entrances=[dict(service=s, entrance=s, methods=self.methods, allowReusable=True)
                                         for s in ("Library", "Sports")])
        self.key = Fernet.generate_key()
        self.r = Registry(self.db, self.key, self.settings, 1800000000, self.fake)
        self.calls = []

    def fake(self, config, card, row, secret, active, sync=False):
        self.calls.append((row["id"], active))
        return {"test": secret}

    def post(self, action, token="me"):
        with self.db:
            return self.r.handle("POST", ROOT + "/" + action, token, {"cardId":"1","method":"appleTap"})

    def scan(self, code, service="Library", r=None):
        return (r or self.r).handle("POST", READER+"validate", service,
                                    {"service":service, "value":code})["allowed"]

    def test_lifecycle(self):
        first = self.post("apple")
        code = "A." + b64(first["test"])
        cid = first["credential"]["credentialId"]
        self.assertTrue(self.scan(code))
        self.card["privileges"]["Library"] = PAST
        self.assertFalse(self.scan(code))
        self.assertTrue(self.scan(code, "Sports"))
        self.card["validUntil"] = PAST
        self.assertFalse(self.scan(code, "Sports"))
        self.card["validUntil"] = FUTURE
        self.assertEqual(first, self.post("apple"))
        self.settings["members"]["a"]["active"] = False
        self.assertFalse(self.scan(code, "Sports"))
        self.assertEqual(0, self.r.sync())
        self.assertEqual((cid, False), self.calls[-1])
        self.settings["members"]["a"]["active"] = True
        with self.assertRaises(Error):
            self.post(cid+"/revoke", "other")
        self.post(cid+"/revoke")
        self.assertFalse(self.scan(code, "Sports"))
        replacement = self.post(cid+"/replace")
        self.assertFalse(self.scan(code, "Sports"))
        self.assertTrue(self.scan("A."+b64(replacement["test"]), "Sports"))
        with self.assertRaises(Error):
            self.post(cid+"/replace")

    def test_scope(self):
        with self.assertRaises(Error):
            self.post("apple", "Library")
        with self.assertRaises(Error):
            self.r.handle("POST", READER+"validate", "Library", {"service":"Sports"})
        self.settings["entrances"][0]["allowReusable"] = False
        code = "A."+b64(self.post("apple")["test"])
        self.assertFalse(self.scan(code))
        self.settings["enabled"]["apple"] = False
        self.assertFalse(self.scan(code,"Sports"))
        with self.assertRaises(Error):
            self.post("apple")
        self.settings["freshUntil"] = 0
        with self.assertRaises(Error):
            self.scan(code)

    def test_rotating(self):
        self.assertEqual("94287082", totp(b"12345678901234567890", 1))
        p = self.post("google")
        cid = p["credential"]["credentialId"]
        value = "G."+cid+"."+totp(p["test"], self.r.now//30)
        def attempt(_):
            with sqlite3.connect(self.file) as db:
                r = Registry(db, self.key, self.settings, self.r.now)
                db.execute("BEGIN IMMEDIATE")
                return self.scan(value, r=r)
        with concurrent.futures.ThreadPoolExecutor(2) as pool:
            self.assertEqual(1, sum(pool.map(attempt, range(2))))
        self.assertTrue(self.scan(value,"Sports"))
        self.assertTrue(self.scan(value,"Sports"))
        self.r.now += 30
        self.assertFalse(self.scan(value,"Sports"))
        self.settings["skew"] = 1
        self.assertTrue(self.scan(value,"Sports"))
        self.assertFalse(self.scan(value))
        self.assertNotIn(p["test"], self.db.execute("SELECT secret FROM passes").fetchone()[0])
        self.assertNotIn(cid.encode()+b".", issuers.encoded(self.r.overview("a")))

    def test_device(self):
        cid = self.post("contactless")["credential"]["credentialId"]
        self.settings["bindings"] = {cid: "phone"}
        self.r.sync()
        self.assertEqual("phone", self.r.overview("a")["cards"][0]["credentials"][0]["device"])
        other = self.post("contactless")["credential"]["credentialId"]
        self.post(cid+"/revoke")
        self.r.sync()
        self.assertIn((cid, False), self.calls)
        self.assertNotIn((other, False), self.calls)

    def test_http_authorization_and_outage(self):
        settings = Path(self.tmp.name) / "config"
        settings.write_text(json.dumps(self.settings))
        self.settings["sessions"][digest("me")]["expires"] = int(time.time()) + 600

        def request(path, token, body=None):
            headers = []
            raw = issuers.encoded(body) if body else b""
            response = application({"PATH_INFO":path, "REQUEST_METHOD":"POST" if body else "GET",
                                    "CONTENT_LENGTH":str(len(raw)), "HTTP_AUTHORIZATION":"Bearer " + token,
                                    "wsgi.input":io.BytesIO(raw)}, lambda *args: headers.extend(args))
            self.assertIn(("Cache-Control","no-store"), headers[1])
            return int(headers[0][:3]), json.loads(response[0])

        with patch.dict(os.environ, WALLET_DB=self.file, WALLET_CONFIG=str(settings), WALLET_KEY=self.key.decode()):
            self.assertEqual(401, request(ROOT, "Library")[0])
            self.assertEqual(401, request(ROOT, "invalid")[0])
            self.assertEqual(200, request(ROOT, "me")[0])
            event = dict(service="Library", eventId="a"*32, allowed=True)
            self.assertEqual((200, {"recorded":True}), request(READER+"events", "Library", event))
            self.assertEqual((200, {"recorded":False}), request(READER+"events", "Library", event))
            self.assertEqual((200, {"allowed":False}), request(READER+"validate", "Library",
                                                              dict(service="Library", value="invalid")))
            self.settings["freshUntil"] = 0
            settings.write_text(json.dumps(self.settings))
            self.assertEqual(503, request(READER+"validate", "Library", dict(service="Library", value="invalid"))[0])

    def test_controller_acknowledgement_and_retry(self):
        cid = self.post("contactless")["credential"]["credentialId"]
        self.settings["bindings"] = {cid: "phone"}
        self.r.issue = lambda *a, **kw: (_ for _ in ()).throw(TimeoutError())
        self.assertEqual(1, self.r.sync())
        self.assertEqual("pending", self.r.overview("a")["cards"][0]["credentials"][0]["status"])
        self.r.issue = self.fake
        self.assertEqual(0, self.r.sync())
        self.post(cid + "/revoke")
        self.settings["freshUntil"] = 0
        self.assertEqual(0, self.r.sync())
        self.assertEqual((cid, False), self.calls[-1])

    def test_replacement_rollback_and_renewal(self):
        issued = self.post("apple")
        cid = issued["credential"]["credentialId"]
        self.r.issue = lambda *a, **kw: (_ for _ in ()).throw(TimeoutError())
        with self.assertRaises(TimeoutError):
            self.post(cid + "/replace")
        self.assertTrue(self.scan("A." + b64(issued["test"])))
        self.r.issue = self.fake
        self.card["validUntil"] = "2036-06-01T00:00:00Z"
        self.assertEqual(0, self.r.sync())
        self.assertEqual(cid, self.post("apple")["credential"]["credentialId"])
        self.card["privileges"]["Sports"] = PAST
        self.assertFalse(self.scan("A." + b64(issued["test"]), "Sports"))
        self.assertTrue(self.scan("A." + b64(issued["test"])))

    def test_providers(self):
        folder = Path(self.tmp.name)
        key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        pem = key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8,
                                serialization.NoEncryption())
        (folder/"key").write_bytes(pem)
        now = datetime.now(timezone.utc)
        name = x509.Name([x509.NameAttribute(x509.NameOID.COMMON_NAME, "Pilot")])
        for i, label in enumerate(["certificate","wwdr"], 1):
            cert = (x509.CertificateBuilder().issuer_name(name).subject_name(name).public_key(key.public_key())
                    .serial_number(i).not_valid_before(now).not_valid_after(now+timedelta(days=1))
                    .sign(key, hashes.SHA256()))
            (folder/label).write_bytes(cert.public_bytes(serialization.Encoding.PEM))
        for suffix in ["","@2x","@3x"]:
            (folder/("icon"+suffix+".png")).write_bytes(b"test")
        config = dict(passType="pass.test", team="TEST", assets=folder, key=folder/"key",
                      certificate=folder/"certificate", wwdr=folder/"wwdr")
        package = issuers.apple(config, self.card, "serial", b"test", True)
        with zipfile.ZipFile(io.BytesIO(base64.b64decode(package["passBase64"]))) as archive:
            self.assertIn("signature", archive.namelist())
            self.assertEqual("A.dGVzdA", json.loads(archive.read("pass.json"))["barcodes"][0]["message"])
        (folder/"account").write_text(json.dumps(dict(private_key=pem.decode(), client_email="test@example.org")))
        with patch("issuers.send", return_value={"access_token":"test"}) as send:
            result = issuers.google(dict(serviceAccount=folder/"account", classId="1.c", origins=[]),
                                    self.card, "serial", b"unique-secret", True, 30)
            body = send.call_args.args[1]
            self.assertNotIn("barcode", body)
            self.assertEqual("30000", body["rotatingBarcode"]["totpDetails"]["periodMillis"])
            claims = json.loads(base64.urlsafe_b64decode(result["saveJwt"].split(".")[1]+"=="))
            self.assertEqual([{"id":"1.serial"}], claims["payload"]["genericObjects"])
