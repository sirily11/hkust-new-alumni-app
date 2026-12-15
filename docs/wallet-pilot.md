# Alumni eCard Wallet pilot

[Comparison 21](../website/lib/stories.ts) uses native application previews. The original column plays US-13. No HKUST entrance, partner, provider account, fee, production API or operating threshold is confirmed. All four methods start disabled.

## Compatibility register

| Candidate entrance | Current evidence | Apple QR | Google rotating QR | Contactless | Until approved |
| --- | --- | --- | --- | --- | --- |
| Alumni counter | App displays eCard, no reader inventory | Pending reusable-code approval | Pending online validator | Pending terminal review | Existing app or staff |
| Library entrance | Subscription is separate | Pending per entrance | Pending clock and repeat policy | Pending campus provider | Existing eCard and Library procedure |
| Sports centre | Separate subscription and booking | Pending per entrance | Pending clock and repeat policy | Pending campus provider | Existing app and Sports procedure |
| Code 39 scanner, if present | App has a barcode format | Unsupported by this pilot | Unsupported by this pilot | Unknown | In-app Code 39 |
| Offline reader | No bounded revocation delay | Decline | Decline | Unknown | Approved staffed or physical fallback |

[Existing eCard analysis](hkust-alumni-android-analysis.md) identifies a 30-second request, a server expiry and a Code 39 alternative. Generation algorithm, overlap, retry, service binding and offline acceptance remain unknown. Record each physical reader ID, model, firmware, network path, barcode formats, controller version and supported credential technology. Obtain written campus IT and operator sign-off for each entrance. Investigate the campus ID programme, HID and NXP MIFARE deployments, regional alumni eligibility, identity verification and MFA, issuer and controller integration, setup costs, per-device fees and upgrade budget. No vendor has been selected.

## Local operation

Use Python 3.11+ and install `wallet/requirements.txt` in a virtual environment. Run `make validate generate wallet-test` from the repository root. To run the pilot, point `WALLET_CONFIG` at a private, atomically refreshed JSON file based on [the disabled example](../wallet/config.example.json). Set `WALLET_DB` to a protected persistent SQLite file and inject a persistent Fernet key via `WALLET_KEY`. Keep the config, database, backups and issuer files outside the checkout. Never log bearer headers, request or response bodies, pass bundles, encrypted-key material or raw codes. Use a TLS gateway with rate limits for any remote pilot. The built-in WSGI server binds to loopback for development.

`make wallet-serve` listens on port 3100. In Debug, iPhone uses localhost and the Android emulator uses 10.0.2.2. Release uses the existing HKUST HTTPS base path, which would require the campus team to mount these routes. For a sample, open eCard, tap Full member in the stack, open the Wallet preview and simulate a save. Close the preview and use the toolbar menu to manage the pass. Go back and tap Sports member to check Code 39. For an authenticated session, choose Connect pilot account from the toolbar menu. Supply only a short-lived pilot bearer token. No university password is collected. The pilot keeps tokens in memory. Production needs the university identity provider and authoritative membership adapter.

### Trusted authority feed

- The service reloads the protected snapshot on requests. Set `freshUntil` to a short absolute Unix deadline. Missing, unavailable and stale authority data must never allow entry. Membership dates use timezone-qualified ISO 8601 timestamps. Keep suspended member/card records present with active set to false on the member, so downstream revocations can be reconciled.
- Use SHA-256 hex digests of separate random high-entropy bearer tokens as keys. Session entries contain owner and expires (Unix seconds). Reader entries contain id, service, entrance and expires. Only the gateway may issue them. Configure each reader for exactly one entrance and service.
- Supply card name, category, validUntil and independent privileges. To show an existing in-app code, map the authenticated eCard feed into code, codeType (qr or barcode) and codeExpires (Unix seconds). Refresh this feed from the campus QR service. Do not use a Wallet credential for the in-app code.
- A method must be enabled, have issuer configuration and appear in the entrance methods for an active privilege. Apple additionally requires allowReusable on that entrance. Revocation affects every copy sharing an ID. Replacement invalidates the old ID in the same transaction. Reissuing an active QR reuses its ID and secret. Losing one service does not disable another.
- Reader validation takes service and value. Accept only HTTP 200 with allowed equal to true. Deny on timeout, error or disconnected reader. Post outcomes with a unique eventId (UUID), service and allowed. Retries with that event ID are deduplicated. Event ingestion never grants entry. Single-use services accept one successful Google time step per credential and service across all readers. Retry in the same step is denied. A fresh step permits re-entry. Other services allow repeat scans. A screenshot may win the first scan.
- The validator requires a central writable database. This is a single-site prototype. SQLite writes are serialized, including provider calls during issuance and reconciliation. Load-test and move provider calls to a durable job queue before scaling. Keep gateway timeouts fail-closed.

### Issuers and updates

Run `python3 -B wallet/server.py sync` after feed or credential changes and on a recurring schedule short enough to meet the campus revocation target. A nonzero exit requires retry and investigation. Inspect changed and acknowledged Unix times on the passes table. A registry revocation does not certify physical controller enforcement.

| Issuer key | Server-only configuration and integration |
| --- | --- |
| apple | passType, team, certificate, key, wwdr (PEM paths for the three signing inputs), assets (approved icon.png, icon@2x.png and icon@3x.png). For remote updates configure updates (PassKit web service base), publish (HTTPS relay endpoint) and token. The relay must host the signed pass, authenticate registrations and downloads, and send APNs notifications. Provision a matching Wallet entitlement before testing library lookup. |
| google | serviceAccount (JSON file path), classId (existing approved Generic class) and origins (array). The server creates or updates the object, signs an ID-only save JWT and omits static fallback. Period is in seconds, with skew in steps from 0 to 2. Keep the period stable for issued passes. |
| appleTap / androidTap | url (approved HTTPS provider bridge), setupHost and token. The bridge must support idempotent provision, sync and suspend requests by id, return a trusted setupUrl and report device binding through the trusted bindings map keyed by credential ID. Require controllerAcknowledged on lifecycle sync. Confirm offline lost-device enforcement and remote removal with the provider. |

The [Apple pass update model](https://developer.apple.com/documentation/walletpasses/adding-a-web-service-to-update-passes) does not guarantee 30-second refresh. [Google rotating barcodes](https://developers.google.com/wallet/generic/resources/rotating-barcodes) require compatible validation. The Android buttons come from [Google's localized assets](https://developers.google.com/wallet/generic/resources/brand-guidelines). A QR pass does not enable [Express Mode](https://support.apple.com/en-us/105123). Assess [Campus ID](https://developers.google.com/wallet/access/campus-id/get-started/overview), VAS and [Smart Tap](https://developers.google.com/wallet/smart-tap/introduction/overview) separately before enabling them in Hong Kong.

## Physical release checklist

Record the platform, OS, reader, facility, firmware, approver, measured result and date for every trial. Agree scan success, maximum latency, revocation deadline and costs before the first one-service pilot. Compare against the in-app eCard at the same entrance.

- [ ] Verify real sign-in, membership details, save, cancel, return and recovery in English and Traditional Chinese. Close Alumni completely and present from Wallet.
- [ ] Validate current, expired, suspended, renewed, wrong-service, duplicate, replaced and revoked passes. Expire Library and Sports separately. Test copied Apple codes under written approval and Google screenshots, clock offsets and simultaneous scans.
- [ ] Test phone offline, reader offline, membership outage, reconnection and loss of a synced phone. Verify receipt of Wallet updates and timing of controller acknowledgement and actual rejection.
- [ ] Test approved iPhone Express Mode asleep and locked. Verify Power Reserve before advertising it. Record wake and unlock requirements on supported Pixel, Samsung and Xiaomi models. Check that unaffected devices still work.
- [ ] Obtain written acceptance per method and entrance. Prefer approved contactless, separately approved terminal methods, Wallet QR, the app QR or Code 39, then physical or staffed verification. No offline-reader pilot until stale-data limits, revocation sync and recovery are approved.
