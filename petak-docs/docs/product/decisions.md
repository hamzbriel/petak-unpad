# Architecture Decision Log / Product Decisions

**Status:** adopted as design baseline on 2026-10-27. Proposed defaults pending Sarpras policy approval before real-world use.

| ID | Decision | Rationale / implication |
|---|---|---|
| D-001 | React + TS + Vite as SPA, Laravel REST `/api/v1`, PostgreSQL | Matches three-tier architecture and team division |
| D-002 | Google OIDC login **only**; email verified and exact `@mail.unpad.ac.id` domain | Replaces Figma local register/password/reset/OTP screens; Google identity does not prove employment/enrollment status |
| D-003 | v1 exactly **one facility per booking** | Simplifies transactions; multi-room user story deferred |
| D-004 | `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`, `COMPLETED` booking states | UI vocabulary unified: Menunggu, Disetujui, Ditolak, Dibatalkan, Selesai |
| D-005 | Multiple pending requests may overlap; **only approved active booking** blocks a slot | Admin resolves competition at approval; notify rejected conflict separately |
| D-006 | Approved overlap impossible via PostgreSQL exclusion constraint plus transactional approval | Safe against simultaneous approval |
| D-007 | All times as UTC instant in DB; user displays Asia/Jakarta; `[start,end)` | No ambiguity at adjacent boundaries |
| D-008 | No minimum booking duration (end must be after start); maximum 7×24 hours per facility (10,080 min), with facility-specific lower caps allowed; minimum lead time 24 h, maximum 90 days ahead; start aligned to 15-minute increments; booking hours 07:00–22:00 WIB. Multi-day bookings continuously reserve the facility, including overnight and closed hours. | Approved by product owner on 2026-12-02; configurable facility policy; obtain Sarpras operational signoff before production |
| D-009 | Participant count integer ≥ 1 and ≤ facility capacity; one PDF max 10 MiB | Secure, testable defaults; optional JPG/PNG deferred |
| D-010 | Status read/poll every 30 s (and on focus/action) for MVP; Reverb later | Simple deployment; defined refresh target |
| D-011 | Notifications in-app in MVP; email optional later | No unconfigured email server dependency |
| D-012 | Public catalogue? **No**: catalogue/search/map available only after login in MVP | Aligns strict NFR-001 (only logged-in users access) while landing/login can be public |
| D-013 | Two app roles; additional `admin_facilities` scope | Least privilege and supports different Sarpras units |
| D-014 | User may cancel only `PENDING` or `APPROVED` booking before its start; no self-edit after submission | Controlled cancellation; change requires a new request |
| D-015 | Approved bookings auto-transition to `COMPLETED` after end time by scheduled job; completion does not change occupied history | Accurate records |
| D-016 | Maintain approved booking interval as truth; calendar is a projection, NOT a second mutable schedule source | Prevents desynchronization with legacy ERD |
| D-017 | Unpad branding/PetaK identity from Figma; admin desktop additions must reuse tokens | UI coherence; exact verified tokens distinguished from added ones |
| D-018 | Only buildings/rooms managed by approved Unpad unit are bookable; event/field examples in mockup are demo content unless admitted to inventory | Resolves scope mismatch |
| D-019 | QR ticket verification reveals limited event/facility/date/status only, with unguessable token | Safer field validation |
| D-020 | One app repo; dev environments via local PHP/Node/Postgres or optional Docker | Low overhead; deployment flexibility |
| D-021 | Public campus events use a separate Sarpras-managed record, not booking data; each event is linked to an active facility in the admin's scope | No booking is published without approval; the public feed exposes only event title, description, facility name, and schedule |

## Configuration decisions requiring operational verification
Actual policy for eligible Google Workspace accounts, university OAuth consent/client setup, facility operating hours, lead time, document type/size, delegated approval powers, storage retention, official ticket validity and whether Sarpras may use sandbox test identities. Changes require explicit approval and ADR update; code must not silently loosen policies.
