# Frontend implementation layout and conventions

```text
frontend/src/
  app/                 # router, providers, layouts, query client
  assets/              # exported and approved PetaK static assets
  components/
    ui/                # themed shadcn primitives
    shared/            # navbar, status badge, empty/loading/error
    facility/          # facility card, map marker, details
    booking/           # wizard, availability picker, timeline
  features/
    auth/              # session, guards, Google login UI
    facilities/        # browse/search/detail/map
    recommendations/
    calendar/
    bookings/
    notifications/
    profile/
    admin/             # Sarpras dashboard/queue/facilities/closures
  lib/                 # API client, query keys, date helpers, validation
  styles/              # tokens and global styles
  types/               # contract-derived interfaces
  tests/
```

## Conventions
- TypeScript strict, no `any` without documented reason; API types generated from OpenAPI when available or defined centrally.
- React Router route guards rely on `/api/v1/me`, server remains authority; don't hide instead of securing endpoints.
- TanStack Query query keys for facilities, availability, bookings, notifications; invalidate following mutations and poll 30s while foreground.
- Zod schemas shared conceptually with API FormRequests but backend validation authoritative.
- Explicit async status and field errors, no silent failures.
- Date and time local display in `Asia/Jakarta`, API timestamps UTC; never concatenate naive date strings.
- Form booking step 1/2/3 state persists during navigation; new booking auto-scrolls to first error.
- Reusable cards/components implement Figma tokens, not stock theme.

## Facility catalog navigation
- `/app/facilities` first renders the ordered faculty catalog from `GET /api/v1/faculties`.
- Selecting a faculty uses `?faculty_id=<uuid>` and loads its facilities with `GET /api/v1/facilities?faculty_id=...`.
- All 18 faculty categories remain visible when empty; the current seeded facilities are categorized under `Umum`, with FMIPA containing the initial dummy facilities.

## Sprint 1 foundation delivered
- `frontend/src/App.tsx` defines the documented public, `/app/*`, and `/admin/*` paths. Feature routes outside the visual-shell scope are labeled placeholders and do not display mock records.
- `frontend/src/components/AppShell.tsx` provides the responsive header, mobile bottom navigation, tablet navigation, and desktop sidebar.
- `frontend/src/components/ui.tsx` contains the first shared primitives: Button/ActionLink, Input, Textarea, Select, Badge, Card, SearchBar, Dialog, LoadingState, EmptyState, ErrorState, and StatusIndicator.
- `frontend/src/pages/HomePage.tsx` is the initial responsive screen and preserves the health-check loading/error/retry behavior.
- `frontend/src/index.css` is the Tailwind CSS v4 `@theme` token source and contains the responsive shell styles. Figma-verified values and documented extension values remain distinguished in `../design/design-system.md`.

## Suggested routes
`/`, `/login`, `/auth/error`, `/app`, `/app/facilities`, `/app/map`, `/app/facilities/:id`, `/app/calendar`, `/app/recommendations`, `/app/bookings/new`, `/app/bookings`, `/app/bookings/:id`, `/app/bookings/:id/submitted`, `/app/bookings/:id/ticket`, `/app/notifications`, `/app/profile`, `/admin`, `/admin/bookings`, `/admin/bookings/:id`, `/admin/facilities`, `/admin/closures`.
