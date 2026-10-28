# CLAUDE.md — PetaK Development

## Project

PetaK is a responsive campus facility booking and real-time availability information system for Universitas Padjadjaran.

## Instructions

Read `AGENTS.md` before performing development tasks.

Treat the Markdown files in `docs/` as the approved development blueprint and primary source of truth.

## Architecture

- Frontend: React, TypeScript, Vite, Tailwind CSS
- Backend: Laravel REST API
- Database: PostgreSQL
- Authentication: Google OAuth/OIDC restricted to verified `@mail.unpad.ac.id` accounts
- UI Reference: PetaK Figma prototype
- Architecture: Separate frontend and backend

Do not introduce Inertia, Next.js, Supabase, Firebase, or another major framework without approval.

## Development Workflow

1. Read relevant documentation before coding.
2. Follow the implementation plan sprint by sprint.
3. Make small, verifiable changes.
4. Preserve existing project decisions.
5. Never implement unrelated features.
6. Run relevant tests before reporting completion.
7. Update the implementation plan after completing tasks.
8. Report blockers and failed checks accurately.

## Frontend Rules

- Use reusable React components.
- Follow the Figma design and documented design tokens.
- Implement mobile-first responsive layouts.
- Support desktop layouts without creating a separate application.
- Do not invent brand colors or replace the design system.
- Use mock data only where explicitly permitted.

## Backend Rules

- Use Laravel validation, policies, services, and database transactions.
- Use PostgreSQL for persistent data.
- Never rely on frontend-only authorization.
- Prevent double booking at the database level.
- Follow the documented API contract.
- Never hardcode credentials.

## Security

- Restrict authentication to verified `@mail.unpad.ac.id` Google accounts.
- Do not implement local password login unless requirements change.
- Protect all private booking documents.
- Keep `.env` and secrets out of Git.
- Never execute destructive database operations without explicit approval.

## Figma

Design URL:
https://www.figma.com/design/11ko2R3V476CUp9isDoam8/240008_240017_240029_240039_240064_240091_Prototype

Use the Figma MCP server when implementing or verifying UI components.

Read:
- `docs/design/design-system.md`
- `docs/design/figma-screen-map.md`
- `docs/design/responsive-layouts.md`

## Sprint Control

Implement only the sprint requested by the user.

Before implementation, provide a concise plan.

After implementation, report:
- Completed tasks
- Modified files
- Commands executed
- Test results
- Remaining blockers
- Sprint status

For the git add, commit, and push process, just provide the commit message. I will handle the actual git operations myself.

All explanations and progress reports must use Bahasa Indonesia. Code identifiers may use English.