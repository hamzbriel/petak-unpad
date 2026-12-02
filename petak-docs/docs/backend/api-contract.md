# REST API Contract — `/api/v1` (v1 baseline)

**JSON keys:** snake_case. **Times:** ISO 8601 UTC. **Identifiers:** UUID in `id`; human-readable `ticket_number` separately. **Authentication:** Sanctum stateful session cookie + CSRF. `/auth/google/*` web routes used for browser redirects. All `/api/v1/*` below require login except health, `GET /events`, and `GET /public/tickets/verify/:token`.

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

The OAuth redirect and callback use Laravel web/session routes, not JSON API routes. `/api/v1/me`, `/api/v1/logout`, catalog, and location endpoints require an active Sanctum session. Public JSON endpoints are health, the rate-limited event feed, and the privacy-limited ticket verifier. `PATCH /api/v1/me` remains deferred until profile schema and validation are present.

## Facilities / map / availability
| Method | Path | Query/body |
|---|---|---|
| GET | `/api/v1/faculties` | active faculty categories with `facilities_count`, `color`, `secondary_color`, and `sort_order` |
| GET | `/api/v1/facilities` | `search,faculty_id,location_id,capacity_min,amenity_ids[],page,per_page` |
| GET | `/api/v1/facilities/{id}` | detail, faculty, images, amenities, location |
| GET | `/api/v1/locations` | locations with correct lat/lng |
| GET | `/api/v1/facilities/{id}/availability` | Required ISO 8601 `start_at,end_at` (UTC); maximum 31 days; returns operating hours, active blocked intervals, and a pending count |
| GET | `/api/v1/calendar` | Required ISO 8601 `start_at,end_at`, optional `facility_id`; maximum 31 days; active occupancy events only, without private submitter details |
| GET | `/api/v1/recommendations` | Active session; `participants,start_at,end_at` required; `location_id,amenity_ids[]` optional preferences |
| GET | `/api/v1/events` | Public, rate-limited feed of upcoming, uncancelled admin-managed campus events; `per_page` optional (1–12, default 6) |

Facility `search` is case-insensitive and matches facility name, description, kind, and related location name, building, or address. Search can be used without a `faculty_id`; the frontend presents the matching facility cards directly.

Sprint 4 active booking endpoints are availability, calendar, booking create/list/detail, and owner-authorized document download. Sprint 6 implements cancellation, on-demand e-ticket PDF, database notifications, and public QR verification. Recommendations and the separate informational campus-event feed are implemented for Sprint 7.

Availability responses include `facility_id`, `facility_name`, `timezone: "Asia/Jakarta"`, the queried range, `operating_hours`, `blocked_intervals[]` (`starts_at`, `ends_at`, `type`, generic `label`), and `pending_count`. Pending requests are informational only and do not reserve a slot. The calendar response is `{data: CalendarEvent[], meta: {timezone,start_at,end_at}}`.

### Recommendations (FR-006)
`GET /api/v1/recommendations` requires an active authenticated user. `participants` must be a positive integer; `start_at` and `end_at` must be ISO 8601 timestamps with a timezone and describe a positive interval no longer than 7×24 hours. `location_id` and `amenity_ids[]` are optional preferences, not hard filters.

The response is `{data: Facility[], meta:{participants,start_at,end_at,timezone,result_count}}`. Each facility includes its public catalog relations, an overlapping `pending_count`, and `matched_amenity_count`. Results include only ACTIVE, bookable facilities with enough capacity, a valid booking-policy interval, and no overlapping active occupancy block. Pending bookings do not block availability and remain visible as a warning count. Ordering is selected-amenity matches (most matches first), smallest sufficient capacity, preferred location match, then facility name. No matches returns an empty `data` array. The booking wizard link carries `facility_id`, `start_date`, `end_date`, `starts_at`, `ends_at`, and `participants`; booking submission revalidates all policy and availability rules.

### Informational campus events
`GET /api/v1/events` is public and rate-limited to 60 requests/minute. It returns `{data:[{id,title,description,facility_name,starts_at,ends_at}],meta:{total,per_page,timezone}}`; only upcoming, uncancelled events are included. Public results never include creator IDs, user identity, booking records, or supporting documents.

Active `SARPRAS_ADMIN` users may call `GET /api/v1/admin/events` to list upcoming events for assigned facilities and receive the active facilities in their scope in `meta.facilities`. `POST /api/v1/admin/events` creates a public event with `facility_id`, `title` (3–150 chars), optional `description` (max 1000 chars), and future ISO 8601 `starts_at`/`ends_at`; the facility must be active and assigned to the admin. `POST /api/v1/admin/events/{id}/cancel` marks an event cancelled, writes an audit record, and returns 409 for a repeated cancellation. Create/cancel actions are transactional. These event records are informational only and do not reserve or alter facility occupancy.

## Bookings (USER, own records)
| Method | Path | Details |
|---|---|---|
| POST | `/api/v1/bookings` | `multipart/form-data`, required `Idempotency-Key` header; creates PENDING |
| GET | `/api/v1/bookings` | `status?,page,per_page`; only own |
| GET | `/api/v1/bookings/{id}` | Booking detail + status events, own only |
| POST | `/api/v1/bookings/{id}/cancel` | Optional `reason`; own, before start, only pending/approved |
| GET | `/api/v1/bookings/{id}/document` | authorized PDF download/stream |
| GET | `/api/v1/bookings/{id}/document/preview` | owner-authorized inline PDF preview |
| GET | `/api/v1/bookings/{id}/ticket.pdf` | On-demand inline PDF; owner only, approved booking only |

### Create booking request
`facility_id` UUID; `title` string 3–150; `organizer` string 2–150; `pic_name` string 2–150; `pic_campus_id` string 4–32; `participants` integer positive and within facility capacity; `description` string up to 3000; `starts_at`,`ends_at` ISO 8601; `document` PDF ≤10 MiB. `Idempotency-Key` is 8–128 characters from `[A-Za-z0-9._:-]`. The server validates PDF MIME and `%PDF-` signature, stores an opaque filename on private storage, and takes `user_id` from the session. A new request returns `201`; the same key and payload replays the prior booking with `200`, while the same key with a different payload returns `409 IDEMPOTENCY_MISMATCH`. Validation failure persists neither booking nor document.

The booking interval must be positive, no minimum duration applies, and the maximum is 7×24 hours or the facility's lower configured cap. Multi-day intervals reserve continuously and are checked against occupancy for the complete range. The start and end times must both fall within the facility's daily operating hours.

### Booking detail response shape
```json
{
 "data": {
   "id":"<uuid>", "ticket_number":"PTK-20261029-AB12CD34",
   "status":"PENDING", "facility_id":"<uuid>",
   "facility_name":"Auditorium Bale Santika",
   "title":"Workshop UI/UX", "organizer":"Himatif",
   "participants":60,
   "starts_at":"2026-10-28T06:00:00Z",
   "ends_at":"2026-10-28T08:00:00Z",
   "document_name":"proposal.pdf",
   "submitted_at":"2026-10-27T07:00:00Z",
   "status_events":[{"from_status":null,"to_status":"PENDING","created_at":"2026-10-27T07:00:00Z","reason":null}],
   "can_cancel":true,"ticket_available":false
 }
}
```
The ticket example is illustrative. Issued numbers use `PTK-<UTC date>-<random suffix>` and are protected by a database unique constraint.

## Notifications
`GET /api/v1/notifications?page=...&per_page=...` returns the current user's notifications in `{data:[{id,type,data,read_at,created_at}],meta:{current_page,per_page,total,unread_count}}`. `PATCH /api/v1/notifications/{id}/read` and `POST /api/v1/notifications/read-all` only mutate the current user's records. The API uses the database notification channel; the SPA polls while open.

## Sarpras admin (requires role + facility scope)
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/admin/overview` | counts within assigned facilities |
| GET | `/api/v1/admin/bookings` | list assigned facility bookings, filter status/date |
| GET | `/api/v1/admin/bookings/{id}` | detail incl. secure document |
| GET | `/api/v1/admin/bookings/{id}/document/preview` | inline PDF preview, assigned facilities only |
| POST | `/api/v1/admin/bookings/{id}/approve` | approves pending atomically, 409 conflict |
| POST | `/api/v1/admin/bookings/{id}/reject` | `{reason}` 10–500 |
| POST | `/api/v1/admin/facilities` | create facility in allowed scope |
| PATCH | `/api/v1/admin/facilities/{id}` | update catalog, no destructive delete |
| POST | `/api/v1/admin/closures` | `{facility_id,starts_at,ends_at,reason}` |
| POST | `/api/v1/admin/closures/{id}/cancel` | revoke closure with audit |
| GET | `/api/v1/admin/events` | Upcoming events for assigned facilities; includes active scoped facility options |
| POST | `/api/v1/admin/events` | `{facility_id,title,description?,starts_at,ends_at}`; active assigned facility only |
| POST | `/api/v1/admin/events/{id}/cancel` | Cancel a public event with audit; repeated cancellation returns 409 |

### Sprint 5 implemented behavior
- `GET /admin/bookings` and `GET /admin/bookings/{id}` are restricted to assigned facilities. Out-of-scope and ordinary-user requests return 403/404 as applicable.
- `POST /admin/bookings/{id}/approve` locks the booking and facility, rechecks PENDING state and active occupancy, and creates a BOOKING occupancy block plus ticket verification in one transaction. `23P01`/overlap/conflict responses return 409 `BOOKING_CONFLICT`.
- `POST /admin/bookings/{id}/reject` requires `reason` with 10–500 characters and appends the rejection event and audit record.
- Closure create/cancel endpoints use scoped admin authorization, conflict-aware occupancy blocks, and audit records. A closure may not overlap an approved booking or active closure.
- User and admin document previews stream the private PDF inline after the same ownership/facility-scope checks as downloads. Responses disable caching and set `X-Content-Type-Options: nosniff`.

## QR verifier
`GET /api/v1/public/tickets/verify/{opaque_token}` (30 requests/minute; no auth) → limited `{valid,status,facility_name,title,starts_at,ends_at}` or generic invalid, no user's NPM/email/phone/proposal. The QR token is generated on ticket request; only its SHA-256 hash is used for lookup and a Laravel-encrypted copy is retained to render the ticket again. Never expose the hash or encrypted value. Validity requires an unrevoked token, APPROVED status, and current time within the half-open booking interval.

## Sprint 6 implemented behavior
- `POST /bookings/{id}/cancel` locks the owner's booking, accepts only PENDING/APPROVED before start, appends the immutable status event, and returns 409 for invalid state/window. Cancelling an approved booking deactivates its occupancy block and revokes its QR token in the same transaction. The optional reason is trimmed and capped at 500 characters.
- `GET /bookings/{id}/ticket.pdf` checks ownership and APPROVED status, creates or reuses the QR verification token, and streams a private, no-store PDF inline. Ticket contents are rendered on demand; no public storage URL is created.
- Booking submission, admin decision, owner cancellation, and scheduled completion create database notifications within their state-change transaction. The notification feed and read-state endpoints are owner-scoped.
- `bookings:complete-expired` marks APPROVED bookings COMPLETED after their end time, appends a status event, and retains the historical occupancy block.
- The public verifier returns generic invalid data for unknown tokens; known tokens return only booking title, facility, status, schedule, and current validity. Cancellation revocation makes the QR invalid.

## API rules
- Never return unauthorized document metadata beyond what current role needs.
- Use pagination `per_page` max 100, default 20.
- All mutations have audit/status events, validation and defined error outcomes.
- Date/time and booking policy checks server-side on create **and** approve.
- No plaintext password endpoints; no `/register`, `/forgot-password`, `/verify-email` local flows.
