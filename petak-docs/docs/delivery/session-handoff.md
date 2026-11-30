# Sprint 6 handoff — history, cancellation, notifications and e-tickets

## Status
**IN_REVIEW.** Implementation and automated gates pass against the isolated PostgreSQL database `petak_sprint4_test`. Keep the sprint in review because authenticated browser coverage, Firefox/Safari, and the two-admin simultaneous approval race are not verified.

## Delivered
- Owner-only cancellation for PENDING/APPROVED bookings before start. Approved cancellation deactivates occupancy and revokes QR in the same transaction; status history remains append-only.
- On-demand private inline PDF e-ticket with a QR verifier URL. Verification tokens are SHA-256 hashed for lookup and stored encrypted for repeat ticket rendering.
- Owner-scoped database notification inbox, per-item/all-read actions, and notification writes for submission, review decisions, cancellation, and scheduled completion.
- Public verifier with a 30/minute limit and a privacy-limited result. Unknown tokens return a generic invalid-ticket shape.
- `bookings:complete-expired`, scheduled each minute, marks elapsed approvals COMPLETED while preserving historical occupancy.
- Added migration `2026_12_01_000001_add_encrypted_ticket_tokens_and_notifications`; it was applied to the isolated test database for automated verification.
- Updated API, business-rule, data-model, security, event/notification, acceptance, implementation-plan, and changelog documentation.

## Verification
- Before automated tests/migration, the configured target was explicitly checked as `petak_sprint4_test`; user row count was 0. Later, after the runtime issue was reported, the active DB was read-only verified as `petak` with the migration pending, then only this additive migration was applied. Verification confirmed the database is `petak`, `notifications` exists, and `ticket_verifications.token_encrypted` exists; no reset, drop, truncate, or data deletion was performed.
- Full backend: `php artisan test` — **57 passed, 624 assertions**. Sprint 6 lifecycle subset — **10 passed, 94 assertions**.
- `vendor/bin/pint --test`: PASS.
- Frontend `npm run lint`: PASS.
- Frontend `npm run build` (TypeScript build + Vite): PASS.
- `composer audit`: PASS, no remaining advisories after compatible patch updates to Laravel, Symfony, phpseclib and related lockfile dependencies.
- `git diff --check`: PASS (Git printed only line-ending normalization warnings for two Markdown files).
- Browser: Chromium at 402px used the local React app and Laravel API connected to `petak_sprint4_test`. The public invalid-QR state rendered from the API response; anonymous `/app/notifications` redirected to `/login`. Correct `localhost` origin matched configured CORS.

## Blocked / outstanding
1. Authenticated browser tests for user cancellation, ticket PDF/QR display and notification read actions are **BLOCKED** because no isolated Google test tenancy/session is available. Automated backend coverage passes; this is not browser proof.
2. No simultaneous two-admin approval race was run. Existing PostgreSQL exclusion tests prove overlap rejection, but they do not prove the two-request race scenario; this remains a Sprint 5 acceptance gate.
3. Firefox and Safari responsive/browser acceptance under NFR-007 was not run.
4. No commit was created. Current branch: `feat/sprint-6-history-tickets`.

## Next actions
1. Provision an isolated eligible Google test account and complete authenticated user/browser flows against the isolated database.
2. Add/run a deterministic simultaneous approval test with separate PostgreSQL connections and assert one winner/one conflict.
3. Run browser acceptance in Firefox/Safari or record an approved waiver.
4. Keep Sprint 6 **IN_REVIEW** until these gates are resolved.

# Sprint 5 handoff — admin review and approval

## Status
**IN_REVIEW.** Backend and build/lint gates pass against the isolated `petak_sprint4_test` PostgreSQL database. Authenticated Chromium admin walkthrough is blocked because no Google test tenancy/admin session was available; anonymous `/admin` redirect and login shell were verified.

## Delivered
- Scoped Sarpras overview, queue, detail, and private document APIs.
- Atomic booking approval and rejection with PENDING state locking, rejection reason validation, occupancy insertion, status events, ticket verification records, and audit logs.
- Closure list/create/cancel APIs with scope checks and active occupancy deactivation.
- React admin dashboard, queue filters, detail review, approval/rejection dialogs, document download, closure management, and feedback states.
- Cross-day closure cards now display both dates. User and admin booking details provide authorized inline PDF previews while keeping download actions available.
- Private preview routes: `/api/v1/bookings/{id}/document/preview` (owner only) and `/api/v1/admin/bookings/{id}/document/preview` (admin facility scope only); responses are inline, no-store, and `nosniff`.

## Verification
- PostgreSQL full backend suite: **47 passed, 526 assertions**.
- Sprint 5 feature tests: **8 passed**, including admin preview scope and inline response. User/admin preview tests are covered in the booking and review API suites.
- `vendor/bin/pint --test`: passed.
- `npm run lint`: passed.
- `npm run build`: passed.
- `git diff --check`: passed.
- Chromium against the configured SPA/backend origins: `/admin` anonymous access redirected to `/login`; CORS was correct for `localhost`, and no mock API was used.
- Authenticated admin approve/reject/closure browser walkthrough: **BLOCKED** pending a testable active Sarpras Google session.

## Next actions
1. Run authenticated Chromium and Firefox/Safari review flows with an isolated Sarpras test account.
2. Add a real 20-round two-admin concurrent approval test or provision a dedicated test runner that opens two PostgreSQL transactions.
3. Complete deployment-owner verification for admin provisioning and Google test tenancy.

# Sprint 4 handoff — availability and booking

## Status
**IN_REVIEW.** Sprint 4's PostgreSQL, backend, and requested Chromium integration gates pass against the isolated `petak_sprint4_test` database. Keep the sprint in review until the broader NFR-007 Firefox/Safari browser coverage is verified or explicitly blocked.

## Delivered
- Authenticated availability and calendar APIs, server-side facility/time/capacity rules, PENDING booking submission, and owner-only booking history/detail/PDF download.
- Private PDF uploads with MIME and `%PDF-` signature checks, 10 MiB limit, random storage names, idempotency fingerprints, and cleanup when writes fail.
- PostgreSQL occupancy exclusion and append-only status-event migrations; PENDING bookings do not reserve occupancy.
- Responsive calendar, booking wizard, submission confirmation, history, and detail routes with 30-second/focus availability refresh.

## Verification
- Backend: `php artisan test` with `APP_ENV=testing`, `DB_CONNECTION=pgsql`, `DB_DATABASE=petak_sprint4_test`, and `DB_URL=''` — **38 passed, 283 assertions, 0 failed, 0 skipped**.
- Focused PostgreSQL suite: `vendor\bin\phpunit --no-configuration --bootstrap vendor\autoload.php tests\Feature\OccupancyConstraintPostgresTest.php` with the same explicit database target — **5 passed, 6 assertions**. This covers overlap exclusion, adjacency/facility isolation, append-only status events, and UTC timestamp round-trip.
- Applied the 15 pending migrations only to `petak_sprint4_test`, including booking migrations `000001`–`000005` and append-only trigger migration `000006`. The main `petak` database was not migrated, reset, or used by these tests.
- `vendor\bin\pint --test`, frontend `npm run build`, frontend `npm run lint`, and `git diff --check` passed. Lint reported no warnings; the earlier `FacilityCatalogSeeder.php` formatting and `FacilityDetailPage.tsx` React warning are fixed.
- Chromium integration used the running React app and Laravel API connected explicitly to `petak_sprint4_test`, with no mock API. At 402px and 1280px, the calendar, wizard schedule/review, confirmation, history, and detail views had no horizontal overflow. Keyboard navigation (Tab/Enter) exercised calendar month/date selection, wizard progression, conflict handling, submission, and history navigation.
- The real booking flow displayed a closure conflict for 12 November 2026, blocked progression, cleared the stale schedule error after changing to 13 November, and submitted successfully with Enter. The confirmation, history card, and detail showed ticket `PTK-20261030-WIAUBBB2`, `Menunggu verifikasi`, 13 November 2026, 09.00–10.00 WIB, and the uploaded PDF. Loading/empty/error calendar states were also observed in the earlier mock-API UI run; those state checks are not claimed as real-API evidence.
- The verified responsive target for this handoff is Chromium. Firefox/Safari acceptance under NFR-007 has not been run and remains the reason for `IN_REVIEW`.

## Next actions
1. Run the same booking acceptance path in Firefox and Safari, or record those browser checks as blocked with the reason.
2. Keep Sprint 4 in review until the NFR-007 browser coverage is resolved.

## Previous sprint
Sprint 3 Google OIDC remains **IN_REVIEW** pending deployment-owner confirmation of production Google Workspace policy and cookie/CORS settings. The user previously confirmed the live account chooser and login flow worked.
# Sprint 7 handoff — recommendations and admin summary

## Status
**IN_REVIEW.** Recommendation API and UI, campus-event feed/admin management, admin overview scope verification, PostgreSQL-focused tests, full SQLite suite, Pint, frontend lint/build, and anonymous browser protection passed. Authenticated browser verification, admin event-management walkthrough, search performance, and Firefox/Safari remain outstanding.

## Delivered
- Added authenticated `GET /api/v1/recommendations` with strict ISO 8601 validation, one-Jakarta-day validation, `BookingRules`, capacity/status/bookable checks, and exclusion of overlapping active booking/closure occupancy.
- Added amenity/location preference ranking, pending booking counts that do not reserve a slot, and a public catalog-only response with `result_count` metadata.
- Replaced `/app/recommendations` placeholder with the API-backed responsive React page, accessible criteria dialog, loading/error/empty states, Figma notification/search icons, facility-image fallback, and cards linked to booking.
- Booking wizard now accepts selected facility, date, start/end time, and participants from recommendation links.
- Replaced the static recommendation controls on the facility catalog with a link to the functional recommendation page. Verified that the existing admin overview counts are scoped correctly and added a regression test.
- Added `campus_events` as a separate admin-managed data source with a rate-limited public feed, active facility scope checks, audit records, and cancellation; bookings are not published or used as event data.
- Connected the public home page and Admin Sarpras events page to the live endpoints with loading, empty, retry/error, validation, and confirmation feedback.
- Added migration `2026_12_01_000002_create_campus_events_table`.

## Verification
- `vendor\bin\phpunit --no-configuration --bootstrap vendor\autoload.php tests\Feature\FacilityRecommendationsApiTest.php tests\Feature\AdminReviewApiTest.php` against `petak_sprint4_test`: **13 passed, 80 assertions**.
- The test database was inventoried before use: all 20 migrations were applied; application/domain tables had zero rows, while `cache` had 2 and `sessions` had 4. A new database could not be created because the local role lacks `CREATEDB`. The focused test classes use `RefreshDatabaseSafely` with `TEST_DB_PRESERVE_EXISTING=true`, a `_test` database guard, and per-test rollback transactions; existing rows were not reset or deleted.
- `php artisan test` against SQLite `:memory:`: **61 passed, 687 assertions, 5 PostgreSQL-only tests skipped**.
- `php artisan test --filter=CampusEventsApiTest` against SQLite `:memory:`: **4 passed, 34 assertions**. The target was explicitly set to ephemeral SQLite `:memory:`; no persistent database was migrated or reset.
- Targeted `vendor\bin\pint --test`, frontend `npm run lint`, frontend `npm run build`, and `git diff --check`: PASS.
- Local Laravel health returned HTTP 200. Chromium opening `/app/recommendations` without a session redirected to `/login`; API 401s were expected and no auth bypass or mock API was used.
- Chromium at 402px verified the homepage empty state using the live `/api/v1/events` endpoint and an isolated migrated SQLite database; the authenticated admin event-management flow has not been run.
- After the reported runtime error, the active DB was verified as `petak`, the pending event-table migration was applied additively, and the live API returned HTTP 200 with an empty collection. No reset, drop, truncate, or data deletion was performed.

## Blocked / outstanding
1. Authenticated recommendations search and recommendation-to-booking browser walkthrough are **BLOCKED** without an isolated Google test identity.
2. Authenticated event creation/cancellation browser walkthrough is **BLOCKED** without an isolated Google admin test identity.
3. NFR-002 search performance benchmark against 100+ facilities and 1000+ bookings was not run.
4. Firefox and Safari responsive/browser acceptance under NFR-007 was not run.
5. No commit was created. Current branch: `feat/sprint-7-recommendations-dashboard`.

## Next actions
1. Provision an isolated eligible Google test identity and exercise criteria, recommendations, event management, and wizard handoff against the test PostgreSQL database.
2. Use an isolated Sarpras test identity to exercise event creation and cancellation in the browser.
3. Benchmark the search endpoint with representative facility/booking volume and review query/index plans.
4. Run browser acceptance in Firefox/Safari or record an approved waiver.
5. Keep Sprint 7 **IN_REVIEW** until the remaining gates are resolved.

# Sprint 6 handoff — history, cancellation, notifications and e-tickets
