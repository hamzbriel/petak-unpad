# Figma screen inventory and traceability

**File:** https://www.figma.com/design/11ko2R3V476CUp9isDoam8/240008_240017_240029_240039_240064_240091_Prototype
**Page:** `Prototype` (`98:1057`). Metadata extraction: 30 top-level frame/section nodes. Node IDs below are verified; labels are descriptive mapping, not necessarily original Figma layer names. Every node link can use `?node-id=98-1058` etc.

| Figma node | Observed content / purpose | Target route/component | FR | Decision |
|---|---|---|---|---|
| `98:1058`, `98:1145` | Public/authenticated PetaK home, feature shortcuts, nearby events | `/`, `/app` | 002 | Use logged-in shell variations |
| `98:1229`, `98:1374` | Smart search, participant count/date, faculty/location choices | `/app/facilities` | 002,006 | Separate filter from results |
| `98:1516`, `98:1564` | Facility listing incl. Bale Santika/Sawala | `/app/facilities?location=...` | 002 | Dynamic DB data |
| `98:1609`, `98:1676` | Facility detail, capacity, calendar, CTA | `/app/facilities/:id` | 002,004,005 | Preserve visual hierarchy |
| `98:1750`, `98:1850` | Nearby events list | `/app/events` | context | Informational, no booking guarantee |
| `98:1740`, `98:1947`, `98:1983` | Auxiliary/partial frames | Shared shell states | -- | Validate visual asset/design intent during UI work |
| `98:2016` | Local password login + Google | `/login` | 001 | Retain Google button; REMOVE local password form |
| `98:2070` | Manual registration | none | 001 | Superseded by Google-only |
| `98:2140` | Email OTP verification | none | 001 | Superseded by Google OIDC |
| `98:2190` | Forgot password | none | 001 | Superseded by Google-managed recovery |
| `98:2235` | Smart facility recommendations | `/app/recommendations` | 006 | Dynamic results and availability |
| `98:2334` | Booking wizard step 1 (activity) | `/app/bookings/new` | 005 | Form fields |
| `98:2405`, `98:4840` | Wizard step 2 occupied/valid times, PDF | same | 004,005 | Distinct validation states |
| `98:2499` | Step 3 review | same | 005 | Server revalidates |
| `98:2572` | Submitted ticket, PENDING | `/app/bookings/:id/submitted` | 008 | Real ticket number |
| `98:2616` | Booking history | `/app/bookings` | 008 | Pagination/filter |
| `98:2716` | Pending status timeline | `/app/bookings/:id` | 008 | Source from status events |
| `98:2792` | Approved e-ticket | `/app/bookings/:id/ticket` | 008 | Actual PDF/QR |
| `98:2864` | Rejected request and reason | `/app/bookings/:id` | 008 | Clear reason |
| `98:2947` | Profile | `/app/profile` | 001 | Read-only Google identity + editable contact where allowed |
| `98:3031` | Month calendar | `/app/calendar` | 004 | Filter by facility, responsive modes |
| `98:3253` | Notifications | `/app/notifications` | EX-001 | In-app |
| **NEW** | Campus map / interactive markers, ensure full experience | `/app/map` | 003 | Needed per RPL; reuse Figma shortcuts |
| **NEW** | Sarpras dashboard/queue/facility CRUD/closures | `/admin/*` | 007,009,EX-002 | New layout using existing tokens |

## Mobile frame measurements
Observed primary iPhone 17 frames: **402 × 874 px**. Use them as **reference viewport**, not fixed CSS dimensions. Do not render iPhone status bar or home indicator in web app. Preserve 24px side gutters from home reference; input heights and card spacing in design system. Frame order is not route order.

## Implementation notes
- Figma node metadata and some design code inspected; not every 30 frame's computed style or prototype interaction has been verified. Per-screen Figma design-context comparison and asset export are required during implementation.
- Never assume Figma sample event/booking records are production data. All dynamic content comes from API.
- Real Figma components and assets must be exported from owner-approved file to local assets; do not hotlink ephemeral API asset URLs.
