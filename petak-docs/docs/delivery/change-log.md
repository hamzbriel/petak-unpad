# Documentation change log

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
