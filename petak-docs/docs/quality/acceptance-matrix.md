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
| NFR-001 | all | auth/policy/storage | CSRF, role/ownership, private uploads, session security |
| NFR-002 | search/main | queries/assets | search <2s, page <3s under documented conditions |
| NFR-003 | all | frontend | keyboard, responsiveness, consistent feedback, usability |
| NFR-004 | booking/admin | PostgreSQL block constraints | no overlapping approvals after races |
| NFR-005 | whole service | deploy/health | uptime during test and recoverability evidence |
| NFR-006 | repository | CI + reviews | tests, docs, modular code, safe changes |
| NFR-007 | whole site | browser E2E | Chrome/Firefox/Safari tested or BLOCKED |

Traceability entry is design intent until implemented. Implementation evidence columns (commit/test run/date) must be appended in project tracking.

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
