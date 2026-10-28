# User journeys and route map

## Public flow
`/` landing → `/login` → Google redirect → `/auth/callback` (server) → `/app` authenticated home. OAuth failure goes to `/login?error=...` without exposing secrets. Local register/forgot-password/verification screens in Figma are **superseded** by D-002; do not implement them.

## User flow
`/app` → `/app/facilities` (search/filter/map) → `/app/facilities/:id` (details + availability) → `/app/bookings/new?facilityId=...` → Step 1 Activity → Step 2 Schedule + PDF → Step 3 Review → POST → `/app/bookings/:id/submitted` → `/app/bookings` → `/app/bookings/:id` → e-ticket after approval.

Alternative: `/app/recommendations` → match results → detail/new booking. `/app/calendar` → facility/date selection. `/app/notifications`, `/app/profile`.

## Admin flow
`/admin` → pending queue `/admin/bookings` → `/admin/bookings/:id` → examine private PDF → approve/reject with reason → notification and state event; `/admin/facilities` CRUD and `/admin/closures` for unavailability. Admin console is a **new responsive design consistent with PetaK**.

## Exception flows
- User with Google but disallowed domain: 403 screen with request-access guidance, session not established.
- No search results / no recommended facility: empty state with reset filters and alternate date.
- Booking slot occupied: highlight collision and link to alternatives.
- Approval race: 409 conflict, preserve PENDING record for staff decision.
- Document invalid: 422 field-level feedback; never store as accepted.
- API offline: error state + retry; do not falsely display submitted booking.
