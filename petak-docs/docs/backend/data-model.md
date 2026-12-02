# Database data model — PostgreSQL

Catalog and booking PKs are UUID (`gen_random_uuid()`); the existing `users.id` is a numeric key. `created_at`/`updated_at` use UTC `timestamptz`; audit is append-only. Physical migrations are maintained in `backend/database/migrations`; Sprint 4 adds the booking schema and PostgreSQL-specific occupancy protections. Use explicit FK and indexes.

## Tables

| Table | Core columns | Constraints/meaning |
|---|---|---|
| `faculties` | `id`, `code` unique, `name`, `color`, `secondary_color`, `sort_order`, `is_active` | Ordered faculty catalog; empty categories are valid and colors are presentation tokens |
| `users` | `id`, `google_sub` unique, `email` unique, `display_name`, `campus_id` nullable, `phone` nullable, `role` enum `USER`/`SARPRAS_ADMIN`, `is_active` | NO password; `google_sub` stable identifier, email must be verified by login process |
| `locations` | `id`, `name`, `building`, `address`, `latitude`, `longitude`, `is_active` | Coordinates nullable until accurately populated, never invent |
| `facilities` | `id`, `faculty_id` nullable, `location_id`, `name`, `slug` unique, `kind`, `description`, `capacity`, `condition`, `status` `ACTIVE`/`INACTIVE`, `bookable`, `opens_at`, `closes_at`, `min_duration_minutes`, `max_duration_minutes`, `lead_hours`, `horizon_days` | capacity>0; minimum duration is not enforced; duration cap defaults to 10,080 minutes (7×24 h) and may be lower per facility; no hard delete referenced |
| `facility_amenities` | `facility_id`, `amenity_id` | M:N with `amenities` |
| `amenities` | `id`, `key` unique, `label` | A/C, projector, etc are facility properties, not movable inventory |
| `facility_images` | `id`, `facility_id`, `path`, `alt_text`, `sort_order` | Storage path private/public based on approved asset type |
| `admin_facilities` | `user_id`, `facility_id` | Admin scope mapping; only admins appear |
| `bookings` | `id`, `ticket_number` unique, `user_id`, `facility_id`, `title`, `organizer`, `pic_name`, `pic_campus_id`, `participants`, `description`, `starts_at`, `ends_at`, `status`, `document_id`, `idempotency_key` nullable, `request_fingerprint`, `submitted_at` | one facility; interval `[start,end)`, participants≥1; Sprint 4 creates PENDING records only |
| `booking_documents` | `id`, `uploaded_by`, `storage_disk`, `storage_path`, `original_filename`, `mime`, `size_bytes`, `sha256` | PDF private, random storage name, authenticated owner-only download |
| `booking_status_events` | `id`, `booking_id`, `from_status` nullable, `to_status`, `actor_user_id` nullable, `reason` nullable, `created_at` | append-only ordered timeline; PostgreSQL trigger rejects UPDATE/DELETE |
| `facility_closures` | `id`, `facility_id`, `starts_at`, `ends_at`, `reason`, `created_by`, `cancelled_at` nullable | admin temporary unavailability; no overlap with approved booking |
| `campus_events` | `id`, `title`, `description` nullable, `facility_id`, `created_by`, `starts_at`, `ends_at`, `cancelled_at` nullable | separate admin-managed informational events; public feed excludes cancelled and ended records; does not create occupancy |
| `notifications` | Laravel database notification ID, `notifiable_id`, `type`, `data`, `read_at`, `created_at` | own notifications only; booking lifecycle writes persist with status changes |
| `ticket_verifications` | `booking_id` unique, `token_hash` unique, `token_encrypted` nullable, `issued_at`, `revoked_at` nullable | hash supports verifier lookup; encrypted token supports regenerating an on-demand PDF; legacy rows may have no encrypted token until first ticket request |
| `audit_logs` | `id`, `actor_user_id`, `action`, `subject_type`, `subject_id`, `metadata`, `created_at` | record admin mutations and authorization-related decisions |

## Important indexes
- `bookings(user_id, created_at DESC)`, `bookings(facility_id, starts_at)`, `(status, created_at)`, unique `(user_id,idempotency_key)`; PostgreSQL permits multiple `NULL` idempotency keys.
- `facilities(location_id,status,bookable)`, full-text/ILIKE index as needed; GiST indexing for overlapping approved ranges.
- `facilities(faculty_id,status,bookable)` for faculty-first catalog filtering.
- `booking_status_events(booking_id,created_at,id)`; closures facility/time; campus events facility/start and cancellation/end.

## Anti-overlap constraints
Use PostgreSQL `btree_gist` and the `occupancy_blocks` table as the canonical source of occupied ranges. The partial GiST exclusion constraint applies to rows with `active=true`; PENDING bookings never create a block, approved bookings and closures do, cancellation/revocation deactivates a block, and completion retains historical occupancy. Availability queries only the requested range.

**Canonical occupancy model:** `occupancy_blocks` has `facility_id`, `source_type` (`BOOKING`/`CLOSURE`), nullable unique source FKs, timestamps, `active`, and a generated `slot` (`tstzrange`). PostgreSQL uses `EXCLUDE USING gist (facility_id WITH =, slot WITH &&) WHERE (active)`, `CHECK (starts_at < ends_at)`, and a source/FK consistency check. The migration enables `btree_gist`. Sprint 4 creates no occupancy block for PENDING bookings; active closure/approved blocks are the calendar's source. Approval/cancellation lifecycle is Sprint 5/6 work. Completed bookings retain historical active blocks; only revoked/cancelled occupancy becomes inactive.

## Relationships
User 1:N Booking; Faculty 1:N Facility; Facility 1:N Booking; Location 1:N Facility; Booking 1:N StatusEvent; Booking N:1 Document; Facility N:M AdminUser; Facility 1:N Closure; Facility 1:N CampusEvent; User 1:N created CampusEvent; Booking 0..1 Verification; Booking/Closure → OccupancyBlock 0..1 (active when applicable).

## Clarification versus legacy ERD
Legacy `jadwal_fasilitas` + `peminjaman.id_jadwal` duplicates time data. Replace with bookings/closures + occupancy blocks as authoritative schedule; calendar is computed read model. `status_ketersediaan` should not be permanently stored on facility because it depends on time queried. Added tables support history, notifications, documents and scoped approval.

## Migration test requirements
- Adjacent `[09:00,11:00)` and `[11:00,13:00)` allowed.
- Overlapping blocks same facility rejected at DB level; different facilities allowed.
- Approvals idempotent; transaction rollback leaves no orphan occupancy block.
- Cancelling approved booking deactivates block; completion preserves history.
- PostgreSQL-specific exclusion behavior is covered by `OccupancyConstraintPostgresTest`; SQLite skips that test. Run it only against a dedicated PostgreSQL test database.
