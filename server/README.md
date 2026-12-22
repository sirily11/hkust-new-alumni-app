# HKUST Alumni Go Mock Server (TursoDB)

Mock API server in Go implementing all endpoints defined in [`openapi.yaml`](../openapi.yaml) and the authentication & dataflow rules in [`docs/api-flow.md`](../docs/api-flow.md), [`docs/hkust-alumni-android-analysis.md`](../docs/hkust-alumni-android-analysis.md), and [`docs/wallet-pilot.md`](../docs/wallet-pilot.md).

## Quick start

From the repository root:

```bash
make seed-server   # Create schema and seed test data in TursoDB (default: file:./data/alumni.db)
make server        # Start the mock server on http://localhost:3100
make server-test   # Run end-to-end Go test suite
```

## Database configuration (TursoDB / libSQL)

Powered by [`github.com/tursodatabase/go-libsql`](https://github.com/tursodatabase/go-libsql):

| Environment variable | Default | Description |
| --- | --- | --- |
| `TURSO_DATABASE_URL` | `file:./data/alumni.db` | Local libSQL file (`file:...`), `:memory:`, local `turso dev` (`http://127.0.0.1:8080`), or Turso Cloud (`libsql://...`) |
| `TURSO_AUTH_TOKEN` | _(empty)_ | Auth token for remote TursoDB |
| `TURSO_REPLICA_PATH` | _(empty)_ | Local file path to enable embedded replica mode with a remote `TURSO_DATABASE_URL` |
| `ADDR` / `PORT` | `:3100` | HTTP listen address (matches debug iOS `localhost:3100` and Android `10.0.2.2:3100`) |
| `BASE_URL` | `http://localhost:3100` | Base URL embedded in supported-versions and mock CAS/payment redirect URLs |

Both `/app/...` and `/msalum/api/app/...` paths are accepted.

## Seeded test credentials

| Purpose | Value |
| --- | --- |
| Primary alumni user | `tmchan@connect.ust.hk` / `password123` (ID `alum-20180001`, emplid `20180001`) |
| Primary bearer token | `mock-alumni-token` |
| No-photo user (tests Splash photo gate) | `smwong@connect.ust.hk` / `password123` (Bearer: `mock-nophoto-token`) |
| Expired bearer token (tests `meta.code: 4032`) | `mock-expired-token` |
| Wallet reader tokens (`readerAuth`) | Library: `mock-library-reader-token`, Sports: `mock-sports-reader-token` |

## Authentication flow

1. Call `GET /app/auth/legacy-cas/url` to receive the mock Entra authorize URL (`/mock/cas/authorize?...`).
2. Open the URL in a WebView (or request it with `&auto=1`) to obtain a redirect to `hk.ust.alum://login?code=...&state=...`.
3. Exchange the callback URL via `POST /app/auth/legacy-cas/auth` to get `data.auth.token` and `data.alumni.id`.
   - For automated tests, `hk.ust.alum://login?code=demo` or `code=<email|emplid>` is also accepted directly.
4. Send `Authorization: Bearer <token>` on protected `/app/...` endpoints. Missing tokens return `meta.code = 4031`; invalid/expired/logged-out tokens return `meta.code = 4032`.
5. Call `POST /app/auth/logout` to revoke the session token.
