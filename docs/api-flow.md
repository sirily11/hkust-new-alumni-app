# Alumni app API and authentication flow

This diagram summarizes how the HKUST Alumni mobile app talks to the Alumni API
(`https://w5.ab.ust.hk/msalum/api`) and how a user obtains and uses a bearer
token. It is based on the endpoint catalog and client behavior in
[the Android analysis](hkust-alumni-android-analysis.md#5-authentication-session-app-lock--push-lifecycle)
and the contract in [`openapi.yaml`](../openapi.yaml).

## End-to-end API flow

```mermaid
flowchart TD
    App["HKUST Alumni app"]
    API["Alumni API<br/>https://w5.ab.ust.hk/msalum/api"]
    Entra["Microsoft Entra ID<br/>OAuth 2.0 authorize endpoint"]
    Storage[("Local secure storage<br/>token · user ID · flags")]

    subgraph Boot["Launch and public discovery"]
        B1["GET /app/settings/supported-versions"] --> B2{"Version supported?"}
        B2 -- "No" --> B3["Show required-update screen"]
        B2 -- "Yes" --> B4["GET /app/settings/system-status"]
        B4 --> B5{"system_status is true?"}
        B5 -- "No" --> B6["Show maintenance screen<br/>Recheck on foreground"]
        B5 -- "Yes" --> B7{"Onboarding already done?"}
        B7 -- "No" --> B8["GET /app/onboarding-screens<br/>GET /app/assets/id?asset_id=..."]
        B8 --> B9["Show onboarding · save @DONE_ONBOARD"]
        B7 -- "Yes" --> B10{"Bearer token in storage?"}
        B9 --> B10
    end

    B10 -- "No" --> SignedOut["Signed-out app<br/>Public endpoints only"]
    SignedOut --> L1

    subgraph Auth["Authentication · legacy CAS exchange over Entra ID"]
        L1["GET /app/auth/legacy-cas/url"] --> L2["Receive data.url<br/>Entra authorize URL"]
        L2 --> L3["Open sign-in WebView"]
        L3 --> L4["User signs in with HKUST Microsoft account"]
        L4 --> L5["Entra redirects to<br/>hk.ust.alum://login?code=...&state=..."]
        L5 --> L6["App intercepts custom scheme<br/>and cancels WebView navigation"]
        L6 --> L7["POST /app/auth/legacy-cas/auth<br/>url · push_token · device_id<br/>device_name · platform"]
        L7 --> L8{"meta.code = 200?"}
        L8 -- "No" --> L9["Show error alert · allow retry"]
        L8 -- "Yes" --> L10["Receive data.auth.token<br/>and data.alumni.id"]
        L10 --> L11{"Privacy already accepted?"}
        L11 -- "No" --> L12["GET /app/static/privacy"]
        L12 --> L13["Show privacy policy"]
        L13 --> L14["User taps Agree and Proceed"]
        L14 --> L15
        L11 -- "Yes" --> L15["Store token, user ID,<br/>privacy = done"]
        L15 --> L16["Restart / enter app as authenticated user"]
    end

    B10 -- "Yes" --> S1
    L16 --> S1

    subgraph Session["Authenticated session"]
        S1["Send request<br/>Accept + Content-Type: application/json<br/>Authorization: Bearer token"] --> S2["API validates bearer token"]
        S2 --> S3{"meta.code"}
        S3 -- "200" --> S4["Use data<br/>eCard · events · bookings · wallet"]
        S3 -- "4031 or 4032" --> S5["Clear token, user ID,<br/>PIN and biometric flags"]
        S5 --> S6["Alert: Session expired"] --> S7["Restart to sign-in"]
        S3 -- "Other error" --> S8["Show meta.message<br/>or network error 598"]
        S4 --> S9["Bootstrap authenticated user<br/>GET /app/users/me<br/>PUT /app/users/me/push-token"]
        S9 --> S10["Check profile barcode<br/>and local app lock"]
        S10 --> S11{"App lock enabled?"}
        S11 -- "Yes" --> S12["Require PIN / biometric unlock"]
        S11 -- "No" --> S13["Show main tabs"]
        S12 --> S13
    end

    S13 --> Out["User chooses Logout"]
    Out --> O1["POST /app/auth/logout<br/>Authorization: Bearer token"]
    O1 --> O2{"meta.code = 200?"}
    O2 -- "Yes" --> O3["Clear token, user ID, app-lock keys<br/>and @DONE_ONBOARD"] --> O4["Restart to onboarding"]
    O2 -- "No" --> O5["Show error alert<br/>stay signed in"]

    App -. "HTTPS JSON requests" .-> API
    Entra -. "OAuth redirect" .-> L5
    Storage -. "read / write" .-> B10
    Storage -. "read / write" .-> L15
    Storage -. "clear on expiry" .-> S5
```

## Authentication detail

The legacy email/password endpoint (`POST /app/auth/login`) still exists in the
contract, but the app immediately opens the Entra ID flow instead. The active
flow exchanges the full callback URL for an application bearer token:

```mermaid
sequenceDiagram
    autonumber
    participant App as Alumni app
    participant API as Alumni API
    participant Web as Entra ID WebView
    participant Entra as Microsoft Entra ID
    participant Store as Secure storage

    App->>API: GET /app/auth/legacy-cas/url
    API-->>App: 200 { meta.code: 200, data.url }
    App->>Web: Open data.url with no cache / no form data
    Web->>Entra: GET /oauth2/v2.0/authorize?response_type=code&redirect_uri=hk.ust.alum://login
    Entra-->>Web: Sign-in page
    Note over App,Entra: User authenticates with university Microsoft account
    Entra-->>Web: Redirect hk.ust.alum://login?code=...&state=...
    Web-->>App: Navigation callback (custom scheme)
    App->>App: Cancel WebView navigation
    App->>API: POST /app/auth/legacy-cas/auth<br/>{ url, push_token, device_id, device_name, platform }
    API->>Entra: Exchange authorization code
    Entra-->>API: Tokens / identity
    API-->>App: 200 { meta.code: 200, data.auth.token, data.alumni.id }
    alt First sign-in / privacy not accepted
        App->>API: GET /app/static/privacy
        API-->>App: 200 { data.html }
        App->>App: Show privacy policy
        App->>Store: On Agree, save token, user ID, privacy flag
    else Privacy already accepted
        App->>Store: Save token, user ID
    end
    App->>App: Restart / load authenticated session
    App->>API: GET /app/users/me<br/>Authorization: Bearer token
    API-->>App: 200 { data.user }
    App->>API: PUT /app/users/me/push-token<br/>Authorization: Bearer token
    API-->>App: 200 { meta.code: 200 }
```

## Client rules

| Topic | Behavior |
| --- | --- |
| Base URL | Production: `https://w5.ab.ust.hk/msalum/api`; debug uses localhost (iOS) or `10.0.2.2` (Android emulator) on port `3100`. |
| Request headers | `Accept: application/json`, `Content-Type: application/json`, and `Authorization: Bearer <token>` when signed in. |
| Envelope | Check `meta.code` even when HTTP status is `200`. Only `meta.code = 200` is success. Network failures are treated as code `598`. |
| Unauthenticated | Public discovery and login endpoints accept requests without a token. Protected endpoints return `meta.code = 4031` (`Missing Bearer Token.`). |
| Expired session | `meta.code` `4031` or `4032` clears the token, user ID, PIN and biometric flags, shows the session-expired alert, and restarts the app. |
| Legacy login | `POST /app/auth/login` with email/password is retained in `openapi.yaml` but is unused because the login screen redirects to Entra ID. |
| Wallet pilot | User bearer tokens and reader-specific bearer tokens (`readerAuth`) are separate credentials; see [the Wallet pilot](wallet-pilot.md). |
