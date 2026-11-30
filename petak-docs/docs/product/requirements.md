# Requirements baseline — PetaK

Based on source FR-001..FR-009 and NFR-001..NFR-007. Additions are prefixed `EX-` and deliberate clarifications identified in decisions.

| ID | Priority | Requirement | Acceptance indicator |
|---|---|---|---|
| FR-001 | Must | User login using verified Google account `@mail.unpad.ac.id` and secure session | Other domains / unverified accounts denied; role granted server-side |
| FR-002 | Must | Search/list/detail of managed active facilities (name, type, capacity, address, condition, photos, amenities) | Accurate, searchable/filterable facility view |
| FR-003 | Must | Interactive map with geolocated facility markers | Marker opens correct detail; no map location invented |
| FR-004 | Must | Calendar availability for facility and time; conflict detection | Approved bookings and admin closures blocked; adjacent slots allowed |
| FR-005 | Must | Booking form with activity, organizer, responsible person, attendance, schedule and PDF | Valid submission creates PENDING ticket and private document |
| FR-006 | Should | Filter/sort alternative available facilities fitting attendance/date/time | Only capacity-fit/available active facilities returned |
| FR-007 | Must | Authorized Sarpras staff review, approve or reject with reason | Decisions audited; approval atomic; conflict 409 |
| FR-008 | Must | Unique tracking number, status timeline, accessible approved ticket | User sees only own bookings; approved PDF downloadable |
| FR-009 | Could | Admin dashboard overview | Counts agree with DB filters |
| EX-001 | Must | In-app notifications on submission/decision/cancellation | Stored and owned by recipient |
| EX-002 | Must | Admin CRUD facilities and closures | Audit log, scope check; old booking history preserved |
| EX-003 | Must | Logged-in user can cancel pending/approved before start | Valid state transition; reopening availability |
| EX-004 | Must | Verify QR e-ticket using opaque token | Only minimal, non-sensitive fields shown |
| EX-005 | Should | Sarpras admins publish and cancel public campus-event information separately from bookings | Public feed contains only upcoming, uncancelled events; creation is limited to active facilities in admin scope |

## Nonfunctional
- **NFR-001 Security:** secure OAuth redirect/state/nonce/ID token validation; httpOnly session cookie; CSRF; rate limits; RBAC and object ownership; server-side MIME/size checks and private storage; passwords **not stored locally**.
- **NFR-002 Performance:** targeted page route below 3 s and facility search below 2 s in documented baseline environment; p95 search target at load test; optimize photos, indexes and pagination.
- **NFR-003 Usability:** WCAG 2.2 AA design goal; responsive phone/tablet/desktop, feedback/errors accessible.
- **NFR-004 Reliability:** atomic writes; one active approved interval per facility; file upload cleanup; idempotency protection.
- **NFR-005 Availability:** measurable staging uptime, backups, health endpoints; no invented SLA.
- **NFR-006 Maintainability:** clean modules, lint/type checks, automated tests, migrations, docs.
- **NFR-007 Compatibility:** Chrome/Firefox/Safari current supported releases; keyboard and touch.

## Traceability
See `../quality/acceptance-matrix.md`; user journeys in `user-flows.md`, API and DB in backend docs.
