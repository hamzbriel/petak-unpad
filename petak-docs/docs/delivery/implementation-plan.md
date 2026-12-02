# Implementation plan — incremental AI-assisted delivery

Track status: `NOT_STARTED` → `IN_PROGRESS` → `IN_REVIEW` → `DONE`, only DONE on proven passing acceptance checks. Each sprint has branch + PR + tests.

| Sprint | Objective | Deliverables | Gate / evidence | Status |
|---|---|---|---|---|
| 0 | Foundation | Monorepo, React Vite TS, Laravel, PostgreSQL, env examples, health, lint/test scripts, README | Dev start on Windows; CI baseline green | DONE |
| 1 | Visual shell | Export PetaK assets; tokens; public/mobile and desktop shells, shared UI | 402px Figma comparison + 1280px responsive; accessibility smoke | DONE |
| 2 | Catalog & DB | Migrations facilities/locations/amenities/images/users; seed synthetic facilities; facility API; lists/details/map | FR-002/003, ownership tests; no invented coordinates | DONE |
| 3 | Google auth | OIDC callback, domain+verified email gate, roles, session, protected route, admin scope | FR-001 + security cases | IN_REVIEW |
| 4 | Availability & booking | Occupancy constraint; calendar; form wizard; private PDF; idempotency; pending status | FR-004/005, validation+concurrency tests | IN_REVIEW |
| 5 | Admin review | Admin dashboard shell, scoped queues, approve/reject, closure block, audit events | FR-007, EX-002, 2-admin race test | IN_REVIEW |
| 6 | History & tickets | status history, cancellations, notifications, e-ticket PDF QR verification | FR-008, EX-001/003/004 integration & privacy | IN_REVIEW |
| 7 | Enhancement | Recommendations, summary dashboard, UX optimization | FR-006/009, performance and usability tests | IN_REVIEW |
| 8 | Release | Staging end-to-end, backups, release docs, deployment and handoff | Must-case PASS, no high severity defects | NOT_STARTED |

## Sprint 1 — verified delivery
- Implemented the responsive public shell, PetaK home presentation, 4-item mobile navigation, tablet navigation, and desktop sidebar.
- Added Tailwind CSS v4 theme tokens and shared UI primitives: button/link, labeled input, textarea, select, badge, card, search bar, dialog, loading/empty/error states, and status indicator.
- Added the documented user/admin route map as explicit Sprint 1 placeholders; no booking/auth/catalog data or business logic was added.
- Reused the local Unpad logo and existing icon assets; exported the auditorium photo from Figma into `frontend/src/assets/figma/`.
- Verification: frontend build/type-check and lint pass; local Laravel health returned HTTP 200; browser checks at 375, 402, 768, 1024, 1280, and 1440px showed no horizontal overflow; mobile navigation targets were 56px high; route navigation, loading/error/retry, and image loading were exercised.
- Browser console was clean during normal service operation. A deliberately aborted health request emitted the expected network failure while the UI rendered its error state; retry recovered after the request interception was removed.
- Limitation: `npm run test` remains an echo-only placeholder; no frontend unit-test runner is configured. Sprint 1 is complete for the visual-shell gate, not for product feature acceptance.

## Sprint 2 — verified delivery
- Added the facility catalog schema and relational models for locations, amenities, facilities, facility images, and the join table wiring.
- Implemented the public facility and location API endpoints under `/api/v1`, with search, location, capacity, and amenity filtering in the listing response.
- Seeded synthetic facility catalog data for local development without inventing coordinates or overwriting production records.
- Built the React catalog listing, facility detail, and campus map views and routed them into the app shell.
- Verification evidence: backend feature test `php artisan test --filter=FacilityCatalogApiTest` passed; Vite production build `npm run build` passed; seeded local database contains 4 facilities, 4 locations, 6 amenities, and 4 images. Browser checks confirmed four catalog cards, loaded catalog/detail images, facility detail content, and the map's facility list. Map markers remain unavailable because coordinates have not been validated; no coordinates were invented.
- Scope note: the catalog slice is complete for Sprint 2 acceptance, but additional business data and real campus coordinates can be added in a follow-on sprint if the product requires a more complete map layer.

## Sprint 3 — implementation in review
- Added Socialite Google OIDC callback with OAuth state, PKCE, per-login nonce, signed ID-token issuer/audience/expiry validation, verified-email checks, and an exact case-normalized `mail.unpad.ac.id` allowlist.
- Google authorization redirects request `prompt=select_account` on every login and omit `login_hint`; logout invalidates only the PetaK session, leaving the Google session untouched.
- Added an additive user identity/role/status migration and `admin_facilities` scope, Sanctum stateful sessions, CSRF/CORS/session settings, `/api/v1/me`, logout, active-account checks, and role/scope middleware.
- Added a trusted CLI-only administrator provisioning workflow; user accounts default to `USER` and no public role assignment path is available.
- Added frontend Google-only sign-in, session recovery/expiry handling, logout, protected application routes, admin-role routes, and access/error states. Catalog and location APIs now require an active session in accordance with D-012; the public landing page remains available.
- Updated OAuth setup, API, security, source-alignment, changelog, and handoff documentation. The local OAuth key names were checked without exposing values; the configured callback path matches `/auth/google/callback`.
- Verification: `php artisan test` from `backend/` passed (24 tests, 145 assertions); Pint formatting check passed; frontend `npm run lint` and `npm run build` passed. Oxlint retains one pre-existing `react(set-state-in-effect)` warning in `FacilityDetailPage.tsx`.
- Browser checks at 375, 402, 768, 1024, 1280, and 1440px showed no horizontal overflow; both authentication images loaded. A protected catalog deep link redirected an unauthenticated session to `/login` when the expected API 401 was simulated. The Google sign-in button and mobile/desktop layouts rendered.
- User subsequently confirmed that live Google login testing succeeded, including the account selection behavior. Production deployment cookie/CORS settings and deployment-owner acceptance remain to be confirmed; keep Sprint 3 in review until those checks are complete.

## Sprint 4 — implementation in review
- Restored the five booking-schema migration sources and added the PostgreSQL append-only migration for booking status events. All 15 migrations, including `000001`–`000006`, were applied only to `petak_sprint4_test`; the main `petak` database was not migrated or reset.
- Implemented authenticated availability and calendar endpoints, server-side booking policy checks, pending submission, owner-only history/detail/document download, idempotency fingerprints, random private PDF storage names, MIME/signature checks, and safe cleanup on failed writes.
- Added responsive calendar, availability detail, three-step booking wizard, confirmation, history, and detail routes. The UI refreshes availability on a 30-second interval/focus and presents server conflicts as validation feedback.
- Latest verification is recorded in the session handoff: backend suite **38 passed/283 assertions, 0 skipped**; focused PostgreSQL suite **5 passed/6 assertions**; Pint, frontend build, lint, and `git diff --check` pass. No tests or migrations targeted `petak`.
- Chromium integration against the real Laravel API and isolated PostgreSQL database passed at 402px and 1280px: keyboard calendar navigation, booking wizard, closure conflict, conflict recovery, successful submission, history, and detail all worked without horizontal overflow. Keep Sprint 4 `IN_REVIEW` until the broader Firefox/Safari coverage under NFR-007 is verified or explicitly blocked.
- 2026-12-02 follow-up for FR-004/005/006: approved no minimum booking duration and a facility-configurable cap of up to 7×24 hours with continuous occupancy; booking/recommendation forms and date-range displays now support multi-day schedules. UI impact follows Figma nodes `98:2405`, `98:4840`, `98:2499`, and `98:2235`. The additive duration-policy migration is prepared but not applied to any database; full SQLite suite passes **67 tests/708 assertions** (5 PostgreSQL-only tests skipped), and frontend lint/build pass.

## Sprint 6 — implementation in review
- Added owner-only cancellation, on-demand private e-ticket PDF/QR, a scoped database-notification inbox, public rate-limited QR verification, and scheduled completion that preserves historical occupancy.
- Added encrypted ticket-token storage and a notifications migration; updated API, business-rule, data-model, security, and event/notification documentation.
- Verification against `petak_sprint4_test`: **57 backend tests passed (624 assertions)**; Sprint 6 lifecycle subset **10 passed (94 assertions)**; Pint, frontend lint/build, Composer audit, and `git diff --check` pass. The main `petak` database was not used.
- Chromium at 402px verified the public invalid-ticket state with the live SPA/API and anonymous notifications access redirect. Authenticated lifecycle/inbox browser flows are blocked without an isolated Google test account. Firefox/Safari and the two-admin simultaneous-approval race remain outstanding gates; see `session-handoff.md`.

## Sprint 7 — implementation in review
- Implemented authenticated `GET /api/v1/recommendations`, including facility policy checks, active occupancy exclusion, pending-request warnings, and business-rule ordering. The React recommendations route uses live catalog/API data and transfers the selected schedule and participant count to the booking wizard.
- Added a separate campus-event feed and Sarpras admin management. Public home consumes upcoming events from the live API; scoped admins can create and cancel events without deriving them from bookings or changing occupancy.
- Replaced the static catalog-page recommendation form with a link to the live feature. Existing admin overview counts were verified as scoped and gained a regression test; no analytics dashboard was introduced. The campus-event catalog uses a new additive migration.
- Focused PostgreSQL recommendation/admin tests against the pre-migrated `petak_sprint4_test` passed (**13 tests, 80 assertions**) using rollback transactions to preserve existing `cache` and `sessions` rows. The complete backend suite on isolated SQLite `:memory:` passed (**61 tests, 687 assertions; 5 PostgreSQL-only tests skipped**). Pint, frontend lint/build, and `git diff --check` pass.
- Campus-event feature tests passed (**4 tests, 34 assertions**); anonymous Chromium verified the live feed and empty state at 402px against Laravel using an isolated migrated SQLite file. Authenticated admin browser flow remains unverified without a test identity.
- Browser verified the live API health endpoint and confirmed anonymous `/app/recommendations` redirects to `/login`; authenticated recommendation search is blocked without an isolated Google test session. Search-performance benchmarks and Firefox/Safari acceptance remain outstanding; see `session-handoff.md`.

## Vertical-slice work item template
- **Requirement:** FR/EX IDs, owner, linked Figma node.
- **Dependencies:** tables/endpoints/components.
- **Expected behavior:** positive, invalid, unauthorized, conflict/empty states.
- **Implementation:** small scope and file change inventory.
- **Tests:** explicit commands and outcomes.
- **Visual proof:** mobile + desktop screenshots.
- **Review:** code changes, migrations, API contract update, known limitations.

## Suggested first coding-agent prompt
```text
Read AGENTS.md and all decisions, tech stack, architecture, design system,
and the implementation plan. Work on Sprint 0 ONLY. Plan impacted files,
then initialize project foundation. Do not implement booking or authentication.
Run the tests that are available and report exact success/failures.
Do not mark Sprint 0 DONE if local services or checks fail.
```

## Practical milestones
UI mockups can precede backend as clickable previews but may not be marked functional. Replace mock data with API data per slice. No one-shot full app generation. Keep checkpoints/commits at each gate.
