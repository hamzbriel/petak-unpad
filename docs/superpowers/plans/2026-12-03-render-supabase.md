# Render and Supabase deployment implementation plan

> Execute inline using superpowers:executing-plans; the user approved the Render + Supabase design in chat on 2026-12-03.

**Goal:** Prepare PetaK for a free demo deployment, then guide account setup and publication.

**Architecture:** Serve Vite's static build and Laravel from one HTTPS origin on Render Docker. Keep PostgreSQL and private proposal PDFs in Supabase. Preserve Google OIDC, Sanctum, ownership and admin facility scope. Run the existing scheduler while the container is awake; document Free sleep limitations.

**Requirements:** FR-001/004/005/007/008, NFR-001/004/005/006. No UI design changes or new Figma target. No API shape or database schema changes.

**Approaches:** The accepted design combines frontend and backend on Render to avoid cross-site cookie failures. Separate free frontend/API domains need an additional proxy or shared custom domain. Render's ephemeral local disk cannot retain proposals; use Supabase's private S3-compatible storage.

## Task 1: Private document storage

Files: BookingController.php, AdminController.php, config/petak.php, config/filesystems.php, composer.json/lock, .env.example, BookingApiTest.php, AdminReviewApiTest.php.

- [ ] Add tests for configured S3 upload, owner/admin download and preview, access denial, idempotent retry, cleanup after a DB transaction fails, and upload failure without orphaned records. Run and observe failures.
- [ ] Add the Flysystem S3 adapter. Select upload disk using `petak.booking_document_disk` (local by default), record it per document, and use that recorded disk for reads. Preserve existing local records and cleanup on the original disk.
- [ ] Run the affected feature tests; expect all passing with fake S3 (real credentials are a later deployment check).

## Task 2: Single-origin container

Files: Dockerfile, .dockerignore, render.yaml, deploy/*, frontend/src/lib/api.ts, frontend env example, backend/bootstrap/app.php, deployment config tests.

- [ ] Test forwarded HTTPS handling and private disk configuration.
- [ ] Build React with a same-origin production default, install PHP dependencies/extensions in an Apache container, expose PORT=8080, and route React paths separately from Laravel API/auth routes.
- [ ] Add a startup script for config caching and optional migrations/seeding, with a stable externally supplied APP_KEY. Supervisor runs Apache and the existing scheduler with logs on stderr/stdout. No public scheduler/admin provisioning endpoint.
- [ ] Add Render Free Blueprint and production environment example with placeholders only. Secrets never enter image/build arguments.
- [ ] Run frontend lint/build, backend tests/Pint and available deployment syntax checks. If Docker is unavailable, explicitly leave container integration unverified.

## Task 3: Operator guide and release verification

Files: README.md, petak-docs/docs/delivery/render-supabase.md and deployment-operations.md; append scoped status entries to existing delivery logs without replacing user changes.

- [ ] Document account creation, disable Supabase Data API, private bucket/S3 keys, IPv4-compatible session pooler with SSL, Google redirect, migration/seed/admin setup, deployment, smoke checks, backup/rollback and free-tier limitations.
- [ ] Review the complete diff, request one independent review, fix material findings and rerun affected checks.
- [ ] Record actual check outcomes and remaining account/remote deployment gates. Never claim live deployment without checking its URL and login/upload flow.

## Review focus

Verify no secrets in Docker context; private documents never receive public URLs; historical local records remain readable; S3 failures cannot create bookings; `/app/*` reloads reach React; `/auth/*`, `/api/*`, `/sanctum/*` reach Laravel; proxy HTTPS is trusted only via configured deployment setting. Check shell CRLF handling, persistent APP_KEY, migrations before scheduler starts, Data API exposure, and database SSL/pooler settings.

## Progress

- Approved design recorded; existing checkout reused on `codex/render-supabase-deploy`. Pre-existing documentation and .github changes are preserved.
- Publication requires the user's new Render/Supabase accounts. Docker CLI is not installed on this host.

### Verification and review

- Backend suite: 79 tests, 750 assertions, 5 PostgreSQL-only skips; no failures. New cloud-storage tests cover owner/admin access, recorded disk, retries, failed uploads and cleanup after transaction failure.
- Frontend Oxlint and production build passed. PHP syntax, shell syntax and `git diff --check` passed. Pint passed after formatting the new test imports. Composer install/audit completed with no known advisories; manifest validation passed with pre-existing exact-version warnings.
- Independent static review found local SQLite databases could enter Docker context. Fixed exclusions for databases, backups and OpenSSL RNG state. No additional material findings.
- Docker image build is not locally verified (Docker CLI unavailable). A Windows Apache fixture did not start because Apache rejected its configuration path; no routing-integration pass is claimed. Actual container, PostgreSQL constraints, OAuth and S3 persistence must be checked on Render.
- User confirmed Render My Workspace and Supabase hamzbriel's Org. Created free Supabase project `petak-unpad`, ref `qxknsdjtvmvjhnybvbat`, Singapore, ACTIVE_HEALTHY; public schema initially empty. Render's existing unrelated application is preserved.

### First remote build

- Source published as `deploy/render-supabase`; Render service `petak-to3n` created on Free in Singapore after the user approved the actual plan. Supabase Data API disabled and private PDF bucket created with 10 MiB limit.
- First Render build failed at `npm ci` (EUSAGE): `frontend/package-lock.json` lacks current frontend dependencies. Local development uses the root workspace lockfile, which includes them. Docker now installs from the root manifest/lock and builds the frontend workspace, copying its `frontend/dist` output. No dependency versions or application behavior changed.
- The next Linux build exposed missing platform entries for TypeScript (`@typescript/typescript-linux-x64`). Restored Linux native package metadata for TypeScript, Rolldown and Oxlint from npm-generated lockfiles at their existing pinned versions; all previously locked versions were checked unchanged. Added the npm-generated missing optional WASM transitive entries as well. Local Linux/glibc install-plan verification checks that the expected native packages are selected; Render provides the real Linux build gate.
- The private local `.env.production.local` file contains the generated production APP_KEY, existing Google OAuth configuration and Supabase settings. It is ignored by Git and Docker; secret values are not included in commits or documentation. User requested `https://petak-unpad.onrender.com`; actual service is still `petak-to3n` until renamed or replaced. Environment upload is deferred until the hostname is resolved.

### Replacement deployment

- User approved a separate Free Docker service named `petak-unpad`. Created `srv-dc8aigt9el5s73fkr7p0` in Singapore with exact URL `https://petak-unpad.onrender.com`; existing service remains untouched pending successful replacement.
- Production environment uploaded from the ignored local file without printing secret values. PostgreSQL and private S3 connectivity verified; Docker image built on Render and deployment reached live. HTTP root 200, health API 200 and CSRF 204 verified.
- Scheduler alone inherited root's HOME after Supervisor switched its UID to www-data, causing libpq to probe an unreadable `/root/.postgresql/postgresql.crt`. Set a readable HOME explicitly for the scheduler; SSL remains required. Verify the scheduled command completes in fresh runtime logs after redeploy.
- Verified replacement deployment live after the HOME fix. Scheduler completed successfully at 23:35 and 23:36 UTC on 2026-12-02. Seed flag is now false remotely and in the ignored local environment.
- Twelve HTTP checks passed, including React deep links, JavaScript loading, health, public events, protected API 401 responses, API 404 and secure/HttpOnly/SameSite session cookie behavior. Supabase has 23 migrations, 7 facilities and the occupancy exclusion constraint.
- Initial Google authorization reported `redirect_uri_mismatch`. The owner added `https://petak-unpad.onrender.com/auth/google/callback` to the existing OAuth Web client in Google Cloud project 977572106959. Reverification reached Google's sign-in page without that error and all twelve HTTP checks passed again. Actual campus-account login, booking/PDF/QR, administrator provisioning and user acceptance remain pending.
