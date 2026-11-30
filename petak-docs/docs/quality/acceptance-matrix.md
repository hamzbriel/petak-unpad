# Requirement traceability and acceptance matrix

| ID | Main UI | API / module | Mandatory acceptance check |
|---|---|---|---|
| FR-001 | `/login` | Google callback, `/me` | Verified exact domain login works; all others fail; user has USER role |
| FR-002 | `/app/facilities`, detail | `GET /facilities` | Correct name/capacity/condition/photos, filters and pagination |
| FR-003 | `/app/map` | `GET /locations` | Coordinates and markers match backend; no fabricated location |
| FR-004 | calendar/detail | availability + occupancy | Approved intervals blocked, adjacent free, 30s refresh |
| FR-005 | 3-step wizard | `POST /bookings` | Good PDF & inputs → PENDING+ticket; invalid → 422; duplicates safe |
| FR-006 | recommendations | `GET /recommendations` | Sorted valid capacity + available range, no match state |
| FR-007 | admin queue/detail | approve/reject | scoped admin, required rejection reason, DB anti-overlap |
| FR-008 | history/detail/e-ticket | booking endpoints, PDF | unique ticket, immutable timeline, approved ticket, owner-only access |
| FR-009 | admin dashboard | `GET /admin/overview` | counts consistent with assigned facility scope |
| EX-001 | notifications | notification endpoints | submission + admin decision shown to correct user |
| EX-002 | admin facilities/closures | admin catalog/closure endpoints | scoped CRUD, conflict-aware closure and audit |
| EX-003 | history/detail | cancellation endpoint | self-cancel before start releases approved block |
| EX-004 | QR verification | verifier public endpoint | valid limited display, revoke invalidates |
| EX-005 | home/admin events | `/events`, `/admin/events` | only future uncancelled items are public; scoped admin create/cancel audited; bookings are not event data |
| NFR-001 | all | auth/policy/storage | CSRF, role/ownership, private uploads, session security |
| NFR-002 | search/main | queries/assets | search <2s, page <3s under documented conditions |
| NFR-003 | all | frontend | keyboard, responsiveness, consistent feedback, usability |
| NFR-004 | booking/admin | PostgreSQL block constraints | no overlapping approvals after races |
| NFR-005 | whole service | deploy/health | uptime during test and recoverability evidence |
| NFR-006 | repository | CI + reviews | tests, docs, modular code, safe changes |
| NFR-007 | whole site | browser E2E | Chrome/Firefox/Safari tested or BLOCKED |

Traceability entry is design intent until implemented. Implementation evidence columns (commit/test run/date) must be appended in project tracking.

## Facility search regression
- **FR-002:** Search from the facility discovery page now queries the API even before a faculty is selected and displays matching cards. The backend matches facility name, description, kind, and related location name/building/address case-insensitively. `FacilityCatalogApiTest` verifies facility-name and location searches against isolated SQLite.

## Sprint 7 evidence (in review)
- **FR-006:** PostgreSQL feature tests verify active-session access, capacity/status/bookable eligibility, active closure occupancy exclusion, PENDING booking warnings without slot reservation, schedule validation, and amenity/capacity/location ordering. Results: **4 recommendation tests passed** as part of a **13-test, 80-assertion** focused run on `petak_sprint4_test`.
- **FR-009:** admin overview regression test verifies booking and active-closure counts include only the assigned facility scope.
- **Frontend:** the recommendation page calls the live API, displays loading/error/empty/results states, offers accessible criteria editing, uses local Figma icons, and carries the selected date, time, facility, and participant count into the booking wizard. `npm run lint` and `npm run build` pass.
- **EX-005:** separate campus-event feed and scoped admin create/cancel endpoints are covered by 4 feature tests (34 assertions) on isolated SQLite `:memory:`. Tests cover public response privacy/upcoming filtering, scoped admin access, audit records, repeated cancellation, and schedule validation. The homepage and admin form use the live API; anonymous Chromium verified the real feed and empty state at 402px against Laravel using an isolated migrated SQLite file. Authenticated admin browser flow remains blocked without a test identity.
- **Automated:** complete suite on isolated SQLite `:memory:` — **61 passed, 687 assertions, 5 PostgreSQL-only tests skipped**. Focused PostgreSQL API run — **13 passed, 80 assertions**; the separate event suite passed **4 tests, 34 assertions** on SQLite. Pint and `git diff --check` pass.
- **Browser:** Laravel health returned HTTP 200; anonymous `/app/recommendations` redirected to `/login` after the API returned 401. Authenticated recommendations UI/API walkthrough is **BLOCKED** without an isolated Google test identity. Firefox/Safari and NFR-002 search-performance benchmarks remain unverified.

## Sprint 6 evidence (in review)
- **FR-008 / EX-003:** lifecycle feature tests verify owner-only cancellation, state/time restrictions, append-only status events, occupancy release, and QR revocation; expired approvals transition to COMPLETED without releasing historical occupancy.
- **FR-008 / EX-004 / NFR-001:** PDF generation returns a private inline PDF for an approved owner; the public verifier checks live validity, rate-limits requests, returns generic invalid data for unknown tokens, and does not return user identity or document data.
- **EX-001:** feature tests verify a user can list and mark only their own notifications as read. Anonymous browser navigation to `/app/notifications` redirects to `/login`; the authenticated inbox walkthrough is blocked without an isolated Google test session.
- **Automated:** `php artisan test` against `petak_sprint4_test` — **57 passed, 624 assertions**; `vendor/bin/pint --test`, frontend lint/build, `composer audit`, and `git diff --check` pass. The test target was verified by database name before execution; the primary `petak` database was not used for tests. Its additive Sprint 6 migration was later applied after the runtime schema gap was confirmed.
- **Browser:** Chromium exercised the live React verifier against Laravel/PostgreSQL at 402px; an unknown QR showed the invalid-ticket state, and anonymous protected access redirected to login. Authenticated cancellation, PDF preview/QR scan, and notification-read flows are **BLOCKED** pending an isolated Google test identity. Firefox/Safari remain untested under NFR-007.
- **Concurrency:** the existing PostgreSQL exclusion tests pass, but a simultaneous two-admin approval race test has not been run; retain the Sprint 5 concurrency gate as **BLOCKED**.

## Sprint 5 evidence (in review)
- **FR-007 / NFR-001:** automated feature tests verify ordinary-user denial, active-role scope, scoped queue/detail/document access, valid approval/rejection, rejection reason validation, state-transition 409, audit and status-event integrity.
- **FR-007 / NFR-004:** approval rechecks active occupancy and closure blocks in a database transaction; PostgreSQL exclusion constraint remains the final overlap authority. Existing dedicated PostgreSQL suite passes overlap, adjacency, facility isolation, UTC, and append-only trigger checks.
- **EX-002:** scoped closure create/cancel paths and audit records are implemented and covered by backend feature tests.
- **Frontend:** React admin dashboard, queue, detail, dialogs, closure management, loading/empty/error/conflict feedback compile and lint pass.
- **Browser:** Chromium reached the configured SPA origin and verified `/admin` redirects anonymous sessions to `/login` with the Google-only login state. Authenticated admin visual/API walkthrough remains BLOCKED because no isolated Google test tenancy/session was available in this environment.

## Sprint 4 evidence (review)
- **FR-004:** availability and calendar endpoints return active occupancy only; 30-second/focus refresh is wired into the calendar and booking flow. The dedicated PostgreSQL suite passes exclusion, adjacency/facility-isolation, append-only trigger, and UTC timestamp checks against `petak_sprint4_test`.
- **FR-005:** authenticated users can submit validated activity details and a private PDF; successful submission is PENDING with a persisted ticket and initial event. Feature tests cover required/invalid/oversized PDFs, policy boundaries, idempotent replay/mismatch, and owner-only records/documents. A real Chromium walkthrough against Laravel/PostgreSQL verified submission, conflict feedback/recovery, history, and detail.
- **NFR-001:** document storage uses UUID names on the private local disk, validates MIME and `%PDF-` signature, and authorizes downloads by owner. API tests verify another user receives 404.
- Sprint 4 remains **IN_REVIEW** until Firefox/Safari coverage required by NFR-007 is verified or explicitly blocked; see the delivery handoff for exact latest test results.
