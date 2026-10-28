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
