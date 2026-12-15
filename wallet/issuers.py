"""Issuer adapters. Credentials and provider responses stay server-side."""
import base64
import hashlib
import io
import json
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.serialization import pkcs7


def encoded(value):
    return json.dumps(value, separators=(',', ':')).encode()


def b64(value):
    return base64.urlsafe_b64encode(value).rstrip(b'=').decode()


def apple(config, card, serial, secret, active):
    payload = {
        "formatVersion": 1, "passTypeIdentifier": config["passType"], "teamIdentifier": config["team"],
        "organizationName": "HKUST Alumni", "description": "Alumni eCard · 電子校友證",
        "logoText": "HKUST Alumni", "serialNumber": serial, "voided": not active,
        "backgroundColor": "rgb(0, 69, 143)", "foregroundColor": "rgb(255, 255, 255)",
        "labelColor": "rgb(205, 232, 255)", "expirationDate": card["validUntil"],
        "generic": {
            "primaryFields": [{"key": "name", "label": "MEMBER 會員", "value": card["name"]}],
            "secondaryFields": [
                {"key": "category", "label": "CATEGORY 類別", "value": card["category"]},
                {"key": "expiry", "label": "VALID UNTIL 有效期", "value": card["validUntil"],
                 "dateStyle": "PKDateStyleMedium", "timeStyle": "PKDateStyleNone"}],
        },
        "barcodes": [{"format": "PKBarcodeFormatQR", "message": "A." + b64(secret),
                      "messageEncoding": "iso-8859-1"}],
    }
    if config.get("updates"):
        payload.update(webServiceURL=config["updates"], authenticationToken=b64(
            hashlib.sha256(b'update' + secret).digest()))
    files = {"pass.json": encoded(payload)}
    for suffix in ("", "@2x", "@3x"):
        name = "icon" + suffix + ".png"
        files[name] = (Path(config["assets"]) / name).read_bytes()
    files["manifest.json"] = encoded({k: hashlib.sha1(v).hexdigest() for k, v in files.items()})
    signer = pkcs7.PKCS7SignatureBuilder().set_data(files["manifest.json"])
    signer = signer.add_signer(x509.load_pem_x509_certificate(Path(config["certificate"]).read_bytes()),
                               serialization.load_pem_private_key(Path(config["key"]).read_bytes(), None),
                               hashes.SHA256())
    signer = signer.add_certificate(x509.load_pem_x509_certificate(Path(config["wwdr"]).read_bytes()))
    files["signature"] = signer.sign(serialization.Encoding.DER, [
        pkcs7.PKCS7Options.DetachedSignature, pkcs7.PKCS7Options.Binary])
    data = io.BytesIO()
    with zipfile.ZipFile(data, "w", zipfile.ZIP_DEFLATED) as archive:
        for name, value in files.items():
            archive.writestr(name, value)
    return {"passBase64": base64.b64encode(data.getvalue()).decode()}


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def send(url, data, token=None, method="POST"):
    if not url.startswith("https://"):
        raise ValueError("HTTPS required")
    headers = {"Content-Type": "application/x-www-form-urlencoded"}
    if token:
        headers = {"Authorization": "Bearer " + token, "Content-Type": "application/json"}
        data = encoded(data)
    req = urllib.request.Request(url, data, headers, method=method)
    with urllib.request.build_opener(NoRedirect).open(req, timeout=6) as response:
        return json.loads(response.read() or b'{}')


def google(config, card, serial, secret, active, period):
    account = json.loads(Path(config["serviceAccount"]).read_text())
    key = serialization.load_pem_private_key(account["private_key"].encode(), None)
    now = int(time.time())

    def jwt(**claims):
        body = b64(encoded({"alg": "RS256", "typ": "JWT"})) + "." + b64(encoded({
            "iss": account["client_email"], "iat": now, **claims}))
        return body + "." + b64(key.sign(body.encode(), padding.PKCS1v15(), hashes.SHA256()))

    auth = "https://oauth2.googleapis.com/token"
    token = send(auth, urllib.parse.urlencode({
        "grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer",
        "assertion": jwt(aud=auth, exp=now + 3600, scope="https://www.googleapis.com/auth/wallet_object.issuer")
    }).encode())["access_token"]
    object_id = config["classId"].split(".")[0] + "." + serial

    def label(value):
        return {"defaultValue": {"language": "en", "value": value}}

    obj = {
        "id": object_id, "classId": config["classId"], "state": "ACTIVE" if active else "INACTIVE",
        "hexBackgroundColor": "#00458F", "cardTitle": label("HKUST Alumni · 科大校友"),
        "header": label(card["name"]), "subheader": label(card["category"]),
        "validTimeInterval": {"end": {"date": card["validUntil"]}},
        "textModulesData": [{"id": "expiry", "header": "Valid until · 有效期", "body": card["validUntil"]}],
        "rotatingBarcode": {
            "type": "QR_CODE", "valuePattern": "G." + serial + ".{totp_value_0}",
            "totpDetails": {"algorithm": "TOTP_SHA1", "periodMillis": str(period * 1000),
                            "parameters": [{"key": secret.hex(), "valueLength": "8"}]},
        },
    }
    api = "https://walletobjects.googleapis.com/walletobjects/v1/genericObject"
    try:
        send(api, obj, token)
    except urllib.error.HTTPError as error:
        if error.code != 409:
            raise
        send(api + "/" + object_id, obj, token, "PUT")
    return {"saveJwt": jwt(aud="google", typ="savetowallet", origins=config["origins"],
                           payload={"genericObjects": [{"id": object_id}]})}


def deliver(settings, card, row, secret, active, sync=False):
    method, serial = row["method"], row["id"]
    config = settings["issuers"][method]
    if method == "apple":
        result = apple(config, card, serial, secret, active)
        if sync:
            # The configured PassKit distribution service owns registrations and APNs.
            send(config["publish"], {"serial": serial, **result}, config["token"])
        return result
    if method == "google":
        return google(config, card, serial, secret, active, row["period"])
    result = send(config["url"], {
        "operation": ("sync" if sync else "provision") if active else "suspend",
        "id": serial, "member": row["owner"], "cardId": card["cardId"], "method": method,
        "access": [a for a in card["access"] if a["method"] == method] if active else [],
        "validUntil": card["validUntil"],
    }, config["token"])
    if sync or not active:
        if result.get("controllerAcknowledged") is not True:
            raise ValueError("Await controller acknowledgement")
        return {}
    url = result["setupUrl"]
    if not url.startswith("https://") or urllib.parse.urlsplit(url).hostname != config["setupHost"]:
        raise ValueError("Invalid provider")
    return {"setupUrl": url}
