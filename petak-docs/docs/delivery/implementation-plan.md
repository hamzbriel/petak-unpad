# Implementation plan — incremental AI-assisted delivery

Track status: `NOT_STARTED` → `IN_PROGRESS` → `IN_REVIEW` → `DONE`, only DONE on proven passing acceptance checks. Each sprint has branch + PR + tests.

| Sprint | Objective | Deliverables | Gate / evidence | Status |
|---|---|---|---|---|
| 0 | Foundation | Monorepo, React Vite TS, Laravel, PostgreSQL, env examples, health, lint/test scripts, README | Dev start on Windows; CI baseline green | DONE |
| 1 | Visual shell | Export PetaK assets; tokens; public/mobile and desktop shells, shared UI | 402px Figma comparison + 1280px responsive; accessibility smoke | DONE |
| 2 | Catalog & DB | Migrations facilities/locations/amenities/images/users; seed synthetic facilities; facility API; lists/details/map | FR-002/003, ownership tests; no invented coordinates | NOT_STARTED |
| 3 | Google auth | OIDC callback, domain+verified email gate, roles, session, protected route, admin scope | FR-001 + security cases | NOT_STARTED |
| 4 | Availability & booking | Occupancy constraint; calendar; form wizard; private PDF; idempotency; pending status | FR-004/005, validation+concurrency tests | NOT_STARTED |
| 5 | Admin review | Admin dashboard shell, scoped queues, approve/reject, closure block, audit events | FR-007, EX-002, 2-admin race test | NOT_STARTED |
| 6 | History & tickets | status history, cancellations, notifications, e-ticket PDF QR verification | FR-008, EX-001/003/004 integration & privacy | NOT_STARTED |
| 7 | Enhancement | Recommendations, summary dashboard, UX optimization | FR-006/009, performance and usability tests | NOT_STARTED |
| 8 | Release | Staging end-to-end, backups, release docs, deployment and handoff | Must-case PASS, no high severity defects | NOT_STARTED |

## Sprint 1 — verified delivery
- Implemented the responsive public shell, PetaK home presentation, 4-item mobile navigation, tablet navigation, and desktop sidebar.
- Added Tailwind CSS v4 theme tokens and shared UI primitives: button/link, labeled input, textarea, select, badge, card, search bar, dialog, loading/empty/error states, and status indicator.
- Added the documented user/admin route map as explicit Sprint 1 placeholders; no booking/auth/catalog data or business logic was added.
- Reused the local Unpad logo and existing icon assets; exported the auditorium photo from Figma into `frontend/src/assets/figma/`.
- Verification: frontend build/type-check and lint pass; local Laravel health returned HTTP 200; browser checks at 375, 402, 768, 1024, 1280, and 1440px showed no horizontal overflow; mobile navigation targets were 56px high; route navigation, loading/error/retry, and image loading were exercised.
- Browser console was clean during normal service operation. A deliberately aborted health request emitted the expected network failure while the UI rendered its error state; retry recovered after the request interception was removed.
- Limitation: `npm run test` remains an echo-only placeholder; no frontend unit-test runner is configured. Sprint 1 is complete for the visual-shell gate, not for product feature acceptance.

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
