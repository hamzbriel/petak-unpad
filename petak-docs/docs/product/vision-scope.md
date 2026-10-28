# Product vision, users and scope

## Problem
Information on campus rooms is fragmented; requests and permits involve manual letters; schedule clashes and unclear status create delays.

## Goal
A responsive web app where Unpad users can discover managed facilities, inspect details/map/availability, submit supporting documents, track approval, and download approved e-tickets. Authorized Sarpras staff manage facilities and approvals.

## Roles
- `USER`: eligible Google identity under `mail.unpad.ac.id`, may browse private catalogue, submit booking and see only own requests.
- `SARPRAS_ADMIN`: eligible Google identity plus explicitly provisioned admin role; manages assigned facilities and approval queue. Avoid broad privileges by facility ownership scope.
- Field security staff are **not** application users in v1; they can verify an official ticket by a limited public verification code/QR page (no private data).

## MVP in scope
Facility catalogue, location map, availability calendar, Google sign-in, single-facility bookings and private uploads, admin review/approve/reject, status timeline, notifications in app, e-ticket PDF/QR, recommendations by capacity and available time, basic user profile. Admin management of facility records and schedule blocks.

## Post-MVP
Live WebSocket notifications, advanced analytics, multi-room grouped requests, enterprise SSO, email notifications, multi-campus coverage. These are not required for MVP success.

## Out of scope
Moveable equipment, transport, repair tickets, inventory maintenance, venue payment, public non-Unpad booking, arbitrary cross-campus booking. Figma event cards are informational, not a commitment to reserve all pictured outdoor locations; only active managed/bookable facilities may be reserved.

## Quality targets
NFR: mobile-first, secure RBAC, search p95 under 2 s, main route usable under 3 s on declared test conditions; availability UI refresh within 30 s in MVP via polling and immediate refetch after mutation; no overlapping approved bookings.
