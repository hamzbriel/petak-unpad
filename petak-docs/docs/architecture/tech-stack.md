# Approved technology stack

| Area | Stack | Selection notes |
|---|---|---|
| Browser frontend | React + TypeScript + Vite | SPA with modular route pages |
| Styling | Tailwind CSS + selectively styled shadcn/ui components | Tokens from `design-system.md`; do not accept default kit look |
| Routing | React Router | `/app/*`, `/admin/*`, `/login` |
| HTTP/cache | TanStack Query + fetch/axios wrapper | Status invalidation; 30-s polling |
| Form | React Hook Form + Zod | UX validation; backend remains authoritative |
| Map | Leaflet + React Leaflet, OpenStreetMap tiles | Respect tile-service policy, attribution and usage limit |
| Calendar | FullCalendar | Event data from API |
| Data visualization | Recharts | Admin dashboard could feature |
| Backend | Laravel (supported stable), PHP version compatible with selected Laravel | Modular monolith with REST `/api/v1` |
| ORM | Eloquent | Transactions and scoped queries |
| Database | PostgreSQL (supported release) | `tstzrange`, GiST exclusion, indexes |
| Authentication | Google OAuth 2.0 / OpenID Connect via Socialite + verified token claims; Laravel Sanctum cookie session | Same-site SPA/web API domains with HTTPS/CSRF |
| Storage | Laravel private filesystem, local dev/S3-compatible prod | PDF-only, authorized access |
| PDF | Laravel-compatible DomPDF | Server-render approved tickets |
| QR | Maintained Laravel/PHP QR library | Opaque verification token |
| Notifications | Laravel Notifications (database) | 30-second refetch MVP |
| Async jobs | Laravel database queue and scheduler | PDF/email if adopted, completion jobs |
| Testing | PHPUnit/Pest; Vitest/RTL; Playwright; Postman/Bruno; accessibility tools | Functional and quality gates |
| Dev workflow | Git, GitHub, VS Code/Cursor, Node LTS, Composer, PostgreSQL | Docker optional |
| Delivery | Nginx + PHP-FPM + frontend static build + PostgreSQL + worker | Separate staging and production |

**Not required for MVP:** Redis, WebSockets/Reverb, microservices, Kubernetes, external ML, payment provider.

## Dependency policy
Choose versions supported together when initialization happens, pin lockfiles and Laravel composer.lock, review release/support matrix then; avoid writing exact unverified version numbers into this baseline.
