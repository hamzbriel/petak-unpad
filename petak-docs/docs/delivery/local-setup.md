# Local development environment — Windows

## Prerequisites
Git; Node.js currently supported LTS, npm; PHP supported by chosen Laravel version + extensions; Composer; PostgreSQL + pgAdmin; VS Code/Cursor. Optional Docker Desktop. Verify installed versions against Laravel/current tool compatibility before project init, then pin lockfiles.

## Folder conventions
`frontend/` React SPA, `backend/` Laravel API, `docs/` this design pack, `assets/` exported original assets if separate, root `.gitignore`, root README and AGENTS.

## Suggested dev domains
Use `http://localhost:5173` Vite and `http://localhost:8000` Laravel. For Sanctum cookie SPA, follow official first-party SPA setup with exact localhost ports, CORS credentials, stateful domain config, and `/sanctum/csrf-cookie`. For staging/production switch to HTTPS and approved actual domain. OAuth development callback URI must be registered with Google; do not commit Client Secret.

## Example environment variable keys (NO credentials)
```dotenv
# backend/.env.example
APP_NAME=PetaK
APP_ENV=local
APP_URL=http://localhost:8000
FRONTEND_URL=http://localhost:5173
DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=petak
DB_USERNAME=petak_local
DB_PASSWORD=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:8000/auth/google/callback
ALLOWED_GOOGLE_EMAIL_DOMAIN=mail.unpad.ac.id
SESSION_DOMAIN=
SANCTUM_STATEFUL_DOMAINS=localhost:5173,localhost:8000
SESSION_SECURE_COOKIE=false
SESSION_HTTP_ONLY=true
SESSION_SAME_SITE=lax
QUEUE_CONNECTION=database
FILESYSTEM_DISK=local
TZ=UTC
```
```dotenv
# frontend/.env.example
VITE_API_BASE_URL=http://localhost:8000/api/v1
VITE_BACKEND_ORIGIN=http://localhost:8000
```

## Boot sequence AFTER initialization
1. Create private local DB and application DB user (least privilege).
2. Copy `.env.example` to `.env` in each app; fill secrets locally only.
3. Backend `composer install`, `php artisan key:generate`, `php artisan migrate`, `php artisan db:seed` with fake records.
4. Frontend `npm ci`, `npm run dev`; backend `php artisan serve` and queue worker/scheduler as required.
5. Verify `GET /api/v1/me` returns 401 before login, facility API returns data after test auth and Postgres migrations work.
6. OAuth real test requires registered callback URI, consent and eligible Google test account; never bypass eligibility in production.

## Google access prerequisite
The user requested only `@mail.unpad.ac.id`. Determine whether Google Workspace/admin policy allows external OAuth and the eligible account can sign in through Google OIDC; if not, integration must be reassessed with institution, not silently replaced by local passwords.

## Google OAuth local setup
1. Register a Web application OAuth client in Google Cloud and add the exact callback URI `http://localhost:8000/auth/google/callback` to Authorized redirect URIs. The backend's `GOOGLE_REDIRECT_URI` must be byte-for-byte identical; add the production HTTPS callback separately for each deployed environment.
2. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI` in `backend/.env` only. Never copy secrets into `.env.example`, documentation, logs, or frontend variables.
3. Keep `FRONTEND_URL=http://localhost:5173`, `SANCTUM_STATEFUL_DOMAINS=localhost:5173,localhost:8000`, and credentialed CORS restricted to that frontend origin. For HTTPS deployments, set `SESSION_SECURE_COOKIE=true` and update both values to the approved frontend/backend hosts.
4. Each login requests `prompt=select_account` and does not send `login_hint`, so Google displays the account chooser. The callback validates the signed Google ID token, OIDC state/nonce, client audience, issuer, expiration, and `email_verified`. The server compares the normalized email domain exactly to `ALLOWED_GOOGLE_EMAIL_DOMAIN=mail.unpad.ac.id`; the optional Google `hd` parameter is only a domain-selection hint.
5. Start Laravel and Vite using the commands above. After a successful login, the browser session is recovered from `GET /api/v1/me`; no bearer token is stored in browser storage. `/` is public, while `/app/*` and admin UI routes require authentication.
6. To assign scoped admin access, first have the intended person sign in once, then run `php artisan petak:provision-admin <email> <facility-uuid...>` in a trusted backend console and confirm the prompt. `--force` is intended only for controlled automation. Never provide this command through a public HTTP route.

When Google token exchange or signing-key retrieval is unavailable, the callback redirects to the generic retryable sign-in error page; provider response bodies and credentials are not exposed.

Automated tests mock Google and use a dedicated SQLite in-memory database; run `php artisan test --filter='AuthenticationTest|GoogleUserProvisionerTest|GoogleOidcProviderTest'` from `backend/`. A real Google sign-in still requires a registered client, network access, and an eligible test account; passing automated tests does not establish that production OAuth is configured correctly.
