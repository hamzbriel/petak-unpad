# Test strategy and evidence

## Test pyramid
- **Backend unit:** time range overlap, booking policy, recommendations, status transitions.
- **Booking duration policy:** verify positive sub-hour requests are accepted, multi-day reservations pass through 7×24 hours, requests beyond that cap fail, custom facility caps remain enforced, and overlapping occupancy is checked across the full continuous interval.
- **Backend integration:** migrations, PostgreSQL exclusion, real transactions/concurrency, auth guard, storage permissions, API JSON shape.
- **Campus events:** verify public feed filtering/privacy, scoped admin listing/creation/cancellation, audit records, invalid schedule errors, and repeated-cancel conflict; run feature tests against isolated SQLite `:memory:` or a dedicated PostgreSQL test DB, never the main `petak` database.
- **Frontend unit:** Zod/stepper, error-state components, status badge, date conversion.
- **E2E Playwright:** sign-in with test strategy (mock Google in isolated local tests, staging Google test tenancy with eligible identity), facility → booking → admin approval → ticket; rejection and denial.
- **Visual/responsive:** compare relevant 402px Figma screenshot, inspect 320/390/402/768/1280/1440 widths; ARIA/keyboard screen reader smoke test.

## Critical security scenarios
Foreign/unverified Google ID denied, forged client email/role denied, login CSRF/state invalid; user A cannot access B's booking/upload, admin unrelated facility forbidden, unauthenticated API rejected, public QR minimal.

## Concurrency scenarios
Adjacent bookings accepted; two simultaneous admin approvals for overlapping intervals result one success and one 409; cancellation frees interval; active closure prevents approval; rollback has no orphaned occupancy row. `OccupancyConstraintPostgresTest` covers exclusion and append-only trigger behavior and must run against a dedicated PostgreSQL test database, not the developer's `petak` database.

On Windows, after creating the isolated `petak_sprint4_test` database and granting the configured role access, run from `backend/`:
```powershell
$env:APP_ENV = 'testing'
$env:DB_CONNECTION = 'pgsql'
$env:DB_DATABASE = 'petak_sprint4_test'
vendor\bin\phpunit --no-configuration --bootstrap vendor\autoload.php tests\Feature\OccupancyConstraintPostgresTest.php
```

Before any migration or test run, inventory the configured database and confirm its name. `RefreshDatabase` may run `migrate:fresh`; do not point it at a database containing retained rows. For the recommendation/admin API tests only, a pre-migrated PostgreSQL database whose name ends in `_test` can be tested without clearing retained rows by setting `TEST_DB_PRESERVE_EXISTING=true`; `RefreshDatabaseSafely` verifies the driver/name and wraps each test in a rollback transaction. This opt-in does not apply to other test classes, including PostgreSQL constraint tests.

## Performance/quality
Test environment documented (OS, CPU, database fixtures, network); 10 repetitions minimum for route load and search smoke; p95 thresholds per NFR; test with 100+ facilities and 1000+ bookings for indexes. UX test with representative users, optional SUS goal >68 and task success ≥80% as document proposed target.

## Test case conventions
`TC-{REQ}-{NN}` with normal, invalid, boundary, concurrent. Record steps, fixtures, expected output, actual output, screenshots/log, test version, PASS/FAIL/BLOCKED. Never mark TODO as PASS.

## Definition of Done
No critical defects, all Must requirement tests pass, responsive layout checked, API/security review, migrations reversible with backup, docs updated. Consider browser Safari blocked rather than pass if not executed.
