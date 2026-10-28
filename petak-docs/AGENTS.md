# AI Coding Agent Instructions — PetaK

## Mandatory reading order
`README.md` → `docs/product/decisions.md` → `docs/product/requirements.md` → `docs/product/business-rules.md` → relevant technical/design docs → `docs/delivery/implementation-plan.md`.

## Non-negotiable requirements
- Monorepo `frontend/` React + TypeScript + Vite; `backend/` Laravel PHP; PostgreSQL; REST API `/api/v1`.
- One facility per booking in v1, two roles `USER` and `SARPRAS_ADMIN`; administrator privilege assigned only by approved seed/config, never by email domain or user form.
- Google OpenID Connect only; accept only verified Google identity with email ending **exactly** `@mail.unpad.ac.id` (case normalized). Verify `email_verified` and token claims server-side. Domain gate is NOT formal university affiliation verification.
- First booking is `PENDING`; only approved bookings block public availability; approval is transactionally serialized with an exclusion constraint, and conflict gets HTTP 409.
- A booking has Jakarta-time local interpretation but database timestamps are UTC (`timestamptz`). Intervals half-open `[start,end)`.
- Document uploads private; users can only access their own bookings and documents; Sarpras admin authorized by policy.
- No fake integration success; no hardcoded secrets; avoid modifying files outside task scope.
- Figma is visual reference for mobile; responsive desktop is adapted, never just 402px-centered scaled up. Design tokens are documented, with verified/inferred distinction.
- Every implementation includes loading, empty, validation, forbidden, and error states as applicable.

## Feature development contract
1. Cite requirement IDs and target Figma frame/node in plan.
2. State dependencies, impacted files, API/schema changes, and acceptance checks.
3. Implement one vertical slice or smallest testable set.
4. Execute available lint/typecheck/tests; report commands and outcomes truthfully.
5. Inspect UI at 390px, 768px, 1280px; visual compare to Figma for mobile.
6. Update documentation and `implementation-plan.md` status; submit focused Git commit.

## Rules for source conflicts
Never silently reconcile a contradiction. Follow `docs/product/decisions.md`; record intentional departures in `docs/reference/source-alignment.md`. Never claim an unverified Figma property is exact. Use official asset exports (logo and photos) and proper font licensing; fallback to Poppins/system if Unpad Sans not legally available.

## Definition of done
Working API integration, matching business rules, authorization checks, responsive UI, meaningful automated tests, migrations/fixtures, accessible states, and updated docs. A mocked-only UI is NOT complete.
