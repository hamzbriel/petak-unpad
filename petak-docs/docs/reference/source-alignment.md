# Source alignment, discrepancies and assumptions

## Source A: Technical project documentation
Uploaded `Dokumentasi Teknis Aplikasi.docx`; cover title *Sistem Informasi Peminjaman dan Ketersediaan Fasilitas Kampus Real-Time*. Chapter 1 FR-001..009, NFR-001..007, 3-tier REST system and component design, legacy 5-entity ERD, OpenStreetMap+Google external integration, test plan. Its technology table at 2.1.3 is not populated, but testing section explicitly mentions React + Tailwind + Laravel and MySQL/PostgreSQL undecided.

## Source B: Figma prototype
https://www.figma.com/design/11ko2R3V476CUp9isDoam8/240008_240017_240029_240039_240064_240091_Prototype
Page `Prototype` (`98:1057`) contains 30 inspected top-level nodes with mobile 402×874 reference screens; details mapped in design/figma-screen-map.md. Design-node `98:1058` verified brand `#FBA424`, `#FFFFFF`, `#000000`, `#666666`, Unpad Sans/Poppins and key spacing; other tokens tagged extension.

## Intentionally reconciled differences
| Source discrepancy | Resolution and reason |
|---|---|
| Figma offers local login/register/email OTP/password reset, while user explicitly requests Google-domain-only | D-002 removes local flows; retain Google CTA with exact verified domain check |
| RPL mentions SSO Unpad but API design describes Google authentication | Implement Google OIDC **not** institutional SSO; does not establish active university affiliation |
| RPL user story mentions multi-room document, ERD single facility | D-003 single facility per booking MVP; multi-room deferred |
| RPL duplicated `jadwal_fasilitas` and booking range | OccupancyBlock authoritative DB design, calendar derived |
| RPL status variants Menunggu_Verifikasi/Diterima/Disetujui | D-004 normalized enum and UI labels |
| Figma shows field/outdoor event example, RPL restricts room/building | D-018 informational only until officially within managed bookable scope |
| RPL did not define whether pending blocks slots | D-005 pending may overlap, only approved blocks; warn user |
| RPL lists real-time but did not specify bound | D-010 MVP 30-s polling, eventual WebSocket optional |
| Figma no explicit Sarpras dashboard layout found | New desktop-first admin screens designed with same tokens |
| RPL lists password hashing NFR while Google-only does not store app passwords | No local password storage; OAuth token/session security replaces password hashing requirement |
| Domain email gate may not prove current student/staff | Add explicit statement/production verification caveat, no exaggerated SSO claim |
| Sprint 2 catalog APIs were anonymous while D-012 restricts catalog/search/map to logged-in users | Sprint 3 protects facility and location APIs and `/app/*`; the public landing page remains available. This follows the higher-priority adopted D-012 decision and preserves catalog functionality after login. |

## Assumptions needing institutional confirmation
Facility operating hours, advanced lead time/horizon, 10 MiB PDF limit, data retention, scope of delegated admins, official QR/e-ticket legal acceptance, institutional map/photo rights and institutional OAuth configuration. Defaults are intentionally implementable and configurable; not claims of current Unpad regulations.

## Evidence caveat
A Figma file structure, component code and key variable definitions were inspected, but complete design audit of every child/node is deferred to screen implementation. Figma-specific token values must never be fabricated if absent from verified properties.
