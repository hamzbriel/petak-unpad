# Business rules (single source for booking logic)

## Eligibility and access
- Any logged-in Google identity must have `email_verified=true` and normalized `email` ending in **exactly** `@mail.unpad.ac.id`. A lookalike subdomain (e.g. `mail.unpad.ac.id.evil.tld`) fails. Never trust the frontend or `hd` hint alone. No registration/password/reset/OTP in our app.
- A newly eligible user gets `USER`, never admin. `SARPRAS_ADMIN` is assigned via secure seeding/management, with `admin_facilities` association. Authentication != institutional registration verification; verify university claim through institutional agreement before production.

## Reservation eligibility
- Only facility `ACTIVE`, `bookable=true` and in approved Sarpras-managed inventory.
- Every request targets **one** facility and contains title, organizer, PIC name and university ID text, participants, notes, start/end instants, PDF document.
- Participants ≥1 and ≤ facility capacity; capacity changes cannot invalidate past records.
- Default: 07:00–22:00 WIB; start aligned to a 15-minute interval; no minimum duration, but end must be after start; maximum duration is 7×24 hours (10,080 minutes), configurable per facility but never above 7 days; lead ≥24 h, horizon ≤90 d. Start and end must fall within the facility's operating hours. A multi-day request continuously reserves the facility for the entire `[start,end)` interval, including nights and closed days. No past times.
- Upload must be real PDF (`application/pdf` plus signature validation), max 10 MiB; store random key outside public web root; scan if available; serve via authorization route.
- Overlap formula `candidate_start < existing_end AND existing_start < candidate_end`; intervals half-open `[start,end)`. Example 09–11 and 11–13 **do not** overlap.
- Pending bookings can overlap, but system warns requester that a slot is not guaranteed; approval requires fresh availability validation.
- Approved booking or active admin closure blocks overlapping candidate approval; cancelled/rejected/completed historical bookings do not create future blocks. A completed booking still remains in historical audit.
- One pending booking may be approved; any competitor remains PENDING but becomes unapprovable at the same slot, requiring rejection with a reason such as `SLOT_UNAVAILABLE`. Do not silently delete competing records.

## State transitions
`PENDING → APPROVED | REJECTED | CANCELLED`
`APPROVED → CANCELLED | COMPLETED`
`REJECTED`, `CANCELLED`, `COMPLETED` terminal in MVP.

- Only scoped admin may approve/reject PENDING; reject requires non-empty reason (10–500 chars).
- User may cancel own PENDING/APPROVED before starting time, reason optional; admin cancellation allowed with mandatory explanation and audit, if institution permits. After start user cancellation denied (409).
- Cancelling an approved booking deactivates its occupancy block and revokes its QR token in the same transaction. E-ticket is available only while APPROVED; the public verifier marks it valid only during `[starts_at, ends_at)` and after revocation/status changes reports it as invalid/inactive.
- The scheduled lifecycle command moves APPROVED bookings to COMPLETED after their end instant, appends a status event, and preserves their historical occupancy block.
- All transitions append immutable `booking_status_events` with actor/time/reason.

## Availability semantics
- UI labels: `Tersedia` means no approved booking/closure now; it does NOT promise approval if another pending exists; show `Ada pengajuan menunggu` as optional warning, not a blocked slot.
- On booking submit, return PENDING; refresh calendar and statuses at least every 30 seconds while active, plus after mutation/window refocus. Exact consistency enforced server-side.
- Admin can create CLOSED schedule intervals for maintenance/official use; closures must not conflict with already APPROVED bookings without an authorized rescheduling workflow (not in MVP).

## Recommendations
Given participants, start/end date and time (required, up to 7×24 hours), and optional location/amenities, return ACTIVE, bookable, capacity-fitting, nonblocked facilities. Apply each facility's duration cap and the same continuous-occupancy, operating-hour, lead-time, and booking-horizon rules as booking submission. Sort: required-amenities match → smallest sufficient capacity → same location preference → facility name. No ML.

## Informational campus events
- Campus events are separate records and are never inferred from user bookings. Creating a booking does not publish an event.
- Only an active `SARPRAS_ADMIN` assigned to an active facility may create an event for that facility. The event title, optional description, facility, and future schedule are public information; admins must not enter personal or confidential details in the description.
- Public feed shows only events whose end time has not passed and which have not been cancelled. Cancellation is audited; it does not delete the record or change facility availability/occupancy.
- Event times use ISO 8601 UTC instants in storage/API and WIB in the UI. Event creation requires `starts_at` in the future and `ends_at > starts_at`.

## Date and audit
- API uses ISO 8601 UTC timestamps (`2026-10-28T06:00:00Z`); UI displays WIB.
- Server is source of time. Use UTC `timestamptz`, immutable event timestamps, DB transaction boundaries.
- Keep usage/audit history when facilities become INACTIVE; hard delete disallowed for entities referenced by bookings.
