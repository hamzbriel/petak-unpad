# Architecture — three tier + modular monolith

## Layers
1. **Presentation:** React SPA, Tailwind, Leaflet, FullCalendar, TanStack Query; no DB credentials/client direct queries.
2. **Application:** Laravel REST API `/api/v1`, Google OIDC callback, Sanctum session, authorization policies, booking services, recommendation service, event/ticket handlers.
3. **Data:** PostgreSQL for transactional state, private object/file storage for proposals, ticket PDFs generated on demand, Laravel queue jobs.

```mermaid
flowchart TB
  U[Browser React SPA] -->|HTTPS REST /api/v1| A[Laravel API]
  U -->|OAuth redirect| G[Google Identity]
  G -->|OIDC callback| A
  A --> AU[Auth + Policies]
  A --> F[Facility + Calendar]
  A --> B[Booking + Conflict Checker]
  A --> S[Approval + Status History]
  A --> N[Notification + E-Ticket]
  AU --> DB[(PostgreSQL)]
  F --> DB
  B --> DB
  S --> DB
  N --> DB
  B --> FS[(Private file storage)]
  N --> FS
```

## Proposed backend modular folders
`app/Http/Controllers/Api/V1/{Facility,Booking,Admin,Auth}`; `app/Models`; `app/Services/{Booking,Availability,Recommendation,Ticket}`; `app/Policies`; `app/Actions`; `app/Jobs`; `app/Notifications`; `app/Enums`; `routes/api.php` and `routes/web.php` (OAuth).

## API principles
- JSON snake_case fields, ISO UTC time, integer IDs internal UUID public IDs (`id` UUID) to reduce enumeration; authenticated routing still enforces authorization.
- Paginated response objects; uniform error shape; Laravel FormRequests and Resources.
- Contract is first-defined in `../backend/api-contract.md`; update contract before code changes.
- External map tiles are presentation dependency; site always provides attribution and user-visible errors on failure.

## Auth/cookie deployment topology
Use same parent site, e.g. `app.example.edu` and `api.example.edu`, over HTTPS with correctly configured Sanctum `stateful` domains/CORS and credentialed cookies; exact real domains must be set at deployment. Local `localhost` ports under Sanctum's documented configuration. Do NOT assume `unpad.ac.id` domain ownership/hosting granted.

## Deployment pattern
Static frontend (Nginx), Laravel PHP-FPM service, Postgres private network, protected storage, background queue worker and scheduler, HTTPS, monitoring and backup.
