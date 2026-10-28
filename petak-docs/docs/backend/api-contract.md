# REST API Contract — `/api/v1` (v1 baseline)

**JSON keys:** snake_case. **Times:** ISO 8601 UTC. **Identifiers:** UUID in `id`; human-readable `ticket_number` separately. **Authentication:** Sanctum stateful session cookie + CSRF. `/auth/google/*` web routes used for browser redirects. All `/api/v1/*` below require login except `GET /public/tickets/verify/:token`, health if enabled.

## Envelope
Successful single resource: `{"data": {...}}`; collection: `{"data": [...], "meta": {"current_page":1,"per_page":20,"total":1}}`. Error: `{"error":{"code":"BOOKING_CONFLICT","message":"Jadwal tidak tersedia.","details":{}}}`; form validation `details.fields` maps field names to message arrays. Use HTTP 401 unauthenticated, 403 role/ownership, 404 hidden resource, 409 state/conflict, 422 validation, 429 limit, 500 unexpected.

## Auth / user
| Method | Path | Purpose |
|---|---|---|
| GET | `/auth/google/redirect` | Browser redirects to Google, `web.php` |
| GET | `/auth/google/callback` | OAuth callback, server validation, `web.php` |
| POST | `/api/v1/logout` | Destroy session and rotate CSRF |
| GET | `/api/v1/me` | `{id,display_name,email,avatar_url,role}`; session-backed; excludes Google subject and tokens |
| PATCH | `/api/v1/me` | Editable `phone` only in MVP; Google name/email read-only |

The OAuth redirect and callback use Laravel web/session routes, not JSON API routes. `/api/v1/me`, `/api/v1/logout`, catalog, and location endpoints require an active Sanctum session. The only public JSON endpoint in the current slice is health. `PATCH /api/v1/me` remains deferred until profile schema and validation are present.

## Facilities / map / availability
| Method | Path | Query/body |
|---|---|---|
| GET | `/api/v1/facilities` | `search,location_id,capacity_min,amenity_ids[],page,per_page` |
| GET | `/api/v1/facilities/{id}` | detail, images, amenities, location |
| GET | `/api/v1/locations` | locations with correct lat/lng |
| GET | `/api/v1/facilities/{id}/availability` | `start_at,end_at` (UTC), returns active blocked intervals |
| GET | `/api/v1/calendar` | `start_at,end_at,facility_id?` events without private submitter details |
| GET | `/api/v1/recommendations` | `participants,start_at,end_at,location_id?,amenity_ids[]?` |
| GET | `/api/v1/events` | Optional informational events from approved records/admin-managed public events; v1 may use approved events if privacy permission flag true |

## Bookings (USER, own records)
| Method | Path | Details |
|---|---|---|
| POST | `/api/v1/bookings` | `multipart/form-data`, `Idempotency-Key` header; creates PENDING |
| GET | `/api/v1/bookings` | `status?,page,per_page`; only own |
| GET | `/api/v1/bookings/{id}` | Booking detail + status events, own only |
| POST | `/api/v1/bookings/{id}/cancel` | optional `reason`; own, before start, only pending/approved |
| GET | `/api/v1/bookings/{id}/document` | authorized PDF download/stream |
| GET | `/api/v1/bookings/{id}/ticket.pdf` | only approved booking; authenticated download |

### Create booking request
`facility_id` UUID; `title` string 3–150; `organizer` string 2–150; `pic_name` string 2–150; `pic_campus_id` string 4–32; `participants` integer positive; `description` string up to 3000; `starts_at`,`ends_at` UTC; `document` PDF ≤10 MiB. `user_id` is taken from session, never from client. Response `201` `{data:{id,ticket_number,status:"PENDING",...}}`. On failure 422, no persisted booking.

### Booking detail response shape
```json
{
 "data": {
   "id":"<uuid>", "ticket_number":"PTK-20261028-000001",
   "status":"PENDING", "facility_id":"<uuid>",
   "facility_name":"Auditorium Bale Santika",
   "title":"Workshop UI/UX", "organizer":"Himatif",
   "participants":60,
   "starts_at":"2026-10-28T06:00:00Z",
   "ends_at":"2026-10-28T08:00:00Z",
   "status_events":[{"to_status":"PENDING","created_at":"2026-10-27T07:00:00Z","reason":null}],
   "can_cancel":true,"ticket_available":false
 }
}
```
`ticket_number` comes from atomic DB sequence or collision-safe generator, independent of creation order timezone; displayed example is illustrative, not an actual issued ticket.

## Notifications
`GET /api/v1/notifications?page=...`; `PATCH /api/v1/notifications/{id}/read`; `POST /api/v1/notifications/read-all`. Only current user's notifications.

## Sarpras admin (requires role + facility scope)
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/admin/overview` | counts within assigned facilities |
| GET | `/api/v1/admin/bookings` | list assigned facility bookings, filter status/date |
| GET | `/api/v1/admin/bookings/{id}` | detail incl. secure document |
| POST | `/api/v1/admin/bookings/{id}/approve` | approves pending atomically, 409 conflict |
| POST | `/api/v1/admin/bookings/{id}/reject` | `{reason}` 10–500 |
| POST | `/api/v1/admin/facilities` | create facility in allowed scope |
| PATCH | `/api/v1/admin/facilities/{id}` | update catalog, no destructive delete |
| POST | `/api/v1/admin/closures` | `{facility_id,starts_at,ends_at,reason}` |
| POST | `/api/v1/admin/closures/{id}/cancel` | revoke closure with audit |

## QR verifier
`GET /api/v1/public/tickets/verify/{opaque_token}` (rate-limited; no auth) → limited `{valid,status,facility_name,title,starts_at,ends_at}` or generic invalid, no user's NPM/email/phone/proposal. Never expose token hash. Must validate approved status and token not revoked.

## API rules
- Never return unauthorized document metadata beyond what current role needs.
- Use pagination `per_page` max 100, default 20.
- All mutations have audit/status events, validation and defined error outcomes.
- Date/time and booking policy checks server-side on create **and** approve.
- No plaintext password endpoints; no `/register`, `/forgot-password`, `/verify-email` local flows.
