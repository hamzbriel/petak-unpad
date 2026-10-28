# Collaboration and version control

- Protected branch `main`; feature branches `feat/FR-005-booking`, `fix/booking-conflict`, `docs/design-tokens`.
- PRs should link requirement and acceptance test, screenshots mobile/desktop, migration plan, and test command output.
- Conventional commits: `feat:`, `fix:`, `test:`, `docs:`, `refactor:`, `chore:`.
- One owner per database migration; never edit a committed migration already deployed; add a new migration.
- No secrets or real NPM/NIP/email/phone in fixtures or screenshots. `.env` never committed.
- Required checks: frontend lint/typecheck/unit/build, backend formatter/static checks/tests, API integration tests; add visual and E2E checks for UI changes.
- When changing a business rule update decisions, requirements, schema, API, tests, and changelog **together**.
- For the git add, commit, and push process, just provide the commit message. I will handle the actual git operations myself.
