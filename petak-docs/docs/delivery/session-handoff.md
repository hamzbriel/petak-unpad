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
