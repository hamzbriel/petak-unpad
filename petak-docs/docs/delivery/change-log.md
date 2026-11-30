# Documentation change log

## 2026-11-30 — Sprint 6 history, notifications and e-tickets
- Added owner-only cancellation with atomic occupancy release and QR revocation, on-demand private e-ticket PDF generation, and a rate-limited public verifier.
- Added owner-scoped database notification inbox/read actions and scheduled completion of expired approved bookings while retaining historical occupancy.
- Added encrypted ticket-token storage and notifications schema; documented lifecycle APIs, token privacy, state transitions and Sprint 6 acceptance evidence.
- Applied compatible Composer security patch updates identified during the dependency audit; validation results are recorded in the Sprint 6 handoff.
- After the runtime reported missing Sprint 6 schema, verified the active database was `petak` and applied only the additive Sprint 6 migration; confirmed the notification table and encrypted-token column are present without resetting or deleting data.

## 2026-11-30 — Closure date range and private PDF preview
- Closure rows now show both start and end dates when a closure crosses calendar days.
- Added authenticated inline preview for uploaded PDFs in user booking details and admin review, retaining the existing download action.
- Preview endpoints enforce owner/admin facility scope and send private no-cache and `nosniff` headers; automated coverage verifies inline content and authorization boundaries.

## 2026-11-29 — Sprint 5 admin review and approval
- Added scoped Sarpras queue/detail/document APIs, atomic approve/reject decisions, rejection reasons, booking review fields, and audit/ticket verification records.
- Added transactional closure creation/cancellation and active occupancy integration; approval rechecks approved and closure blocks inside the booking/facility lock.
- Added the admin dashboard, queue, detail, confirmation dialogs, document download, and closure management views with loading/empty/error/conflict feedback.
- PostgreSQL test database verification reports 46 passing tests and 510 assertions, including Sprint 5 scope/state/closure/audit cases and existing occupancy append-only constraints.

## 2026-10-29 — Sprint 4 availability and booking foundation
- Added the physical booking, private-document, status-event, closure, and occupancy-block migrations; PostgreSQL enforces active interval overlap and status-event append-only behavior.
- Documented authenticated calendar/availability APIs and pending-only booking submission, including idempotency, PDF validation/storage, and current Sprint 5/6 lifecycle boundaries.
- Added calendar, booking wizard, confirmation, history, and owner-only detail/download screens; recorded backend/frontend test status and remaining PostgreSQL/browser review gates in the handoff.

## 2026-10-28 — Sprint 3 authentication implementation
- Added Google OIDC with signed ID-token, issuer/audience/expiry, OAuth state, PKCE, nonce, verified-email and exact-domain checks.
- Added Sanctum cookie-session authentication, CSRF/CORS configuration, active-account and role/scope foundations, and a trusted scoped-admin provisioning command.
- Protected the Sprint 2 catalog API and application routes according to adopted D-012; the public landing page remains available.
- Added automated authentication, OIDC, account-linking, session, RBAC and facility-scope tests. Real Google Workspace configuration remains unverified.
- Verified the complete backend suite (24 tests, 145 assertions), PHP formatting, frontend lint/build, and responsive login/protected-route browser checks; provider network failures now return a sanitized retryable login error.

## 2026-10-27 — v1.0 baseline
- Created consolidated Markdown docs from technical RPL and Figma PetaK prototype.
- Adopted Google-only verified `@mail.unpad.ac.id` access; superseded Figma local account flows.
- Defined PostgreSQL transactional occupancy block constraint, single-facility MVP, clear booking states and half-open time intervals.
- Added admin designs as future extensions, Figma-aligned token evidence, responsive rules, API contract, traceability/testing and delivery planning.

## Future changes
Record date, responsible author, impacted decision IDs, schema/API/UI/test documents, migration effect and approvals. Avoid modifying historical baseline without log.
