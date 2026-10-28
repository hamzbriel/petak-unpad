# Database data model — PostgreSQL

All PKs UUID (`gen_random_uuid()`), `created_at`/`updated_at` UTC `timestamptz`; audit append-only. Exact physical migration to be built in Sprint 2. Use explicit FK and indexes.

## Tables

| Table | Core columns | Constraints/meaning |
|---|---|---|
| `users` | `id`, `google_sub` unique, `email` unique, `display_name`, `campus_id` nullable, `phone` nullable, `role` enum `USER`/`SARPRAS_ADMIN`, `is_active` | NO password; `google_sub` stable identifier, email must be verified by login process |
| `locations` | `id`, `name`, `building`, `address`, `latitude`, `longitude`, `is_active` | Coordinates nullable until accurately populated, never invent |
| `facilities` | `id`, `location_id`, `name`, `slug` unique, `kind`, `description`, `capacity`, `condition`, `status` `ACTIVE`/`INACTIVE`, `bookable`, `opens_at`, `closes_at`, `min_duration_minutes`, `max_duration_minutes`, `lead_hours`, `horizon_days` | capacity>0; hours configurable; no hard delete referenced |
| `facility_amenities` | `facility_id`, `amenity_id` | M:N with `amenities` |
| `amenities` | `id`, `key` unique, `label` | A/C, projector, etc are facility properties, not movable inventory |
| `facility_images` | `id`, `facility_id`, `path`, `alt_text`, `sort_order` | Storage path private/public based on approved asset type |
| `admin_facilities` | `user_id`, `facility_id` | Admin scope mapping; only admins appear |
| `bookings` | `id`, `ticket_number` unique, `user_id`, `facility_id`, `title`, `organizer`, `pic_name`, `pic_campus_id`, `participants`, `description`, `starts_at`, `ends_at`, `status`, `document_id`, `idempotency_key` nullable, `approved_by` nullable, `approved_at` nullable, `rejection_reason` nullable, `cancel_reason` nullable | one facility; interval `[start,end)`, participants≥1; use status enum |
| `booking_documents` | `id`, `uploaded_by`, `storage_disk`, `storage_path`, `original_filename`, `mime`, `size_bytes`, `sha256` | PDF private, immutable, authenticated download |
| `booking_status_events` | `id`, `booking_id`, `from_status` nullable, `to_status`, `actor_user_id` nullable, `reason` nullable, `created_at` | append-only ordered timeline |
| `facility_closures` | `id`, `facility_id`, `starts_at`, `ends_at`, `reason`, `created_by`, `cancelled_at` nullable | admin temporary unavailability; no overlap with approved booking |
| `notifications` | Laravel database notification ID, `notifiable_id`, `type`, `data`, `read_at`, `created_at` | own notifications only |
| `ticket_verifications` | `booking_id` unique, `token_hash` unique, `issued_at`, `revoked_at` nullable | store hash of opaque public QR token; raw token only in issued QR payload if regeneration strategy supports it |
| `audit_logs` | `id`, `actor_user_id`, `action`, `subject_type`, `subject_id`, `metadata`, `created_at` | record admin mutations and authorization-related decisions |

## Important indexes
- `bookings(user_id, created_at DESC)`, `bookings(facility_id, starts_at)`, `(status, created_at)`, unique `(user_id,idempotency_key)` where key not null.
- `facilities(location_id,status,bookable)`, full-text/ILIKE index as needed; GiST indexing for overlapping approved ranges.
- `booking_status_events(booking_id,created_at,id)`; closures facility/time.

## Anti-overlap constraints
Use PostgreSQL `btree_gist` extension and a GiST exclusion constraint on approved bookings, **excluding cancelled/completed historical rows appropriately**. Since `COMPLETED` must retain historical overlap protection, implement a separate `occupancy_blocks` table (below) as canonical immutable occupied range history, with `active` flag for only APPROVED currently valid bookings or closures. Overlap check applies to active blocks; completion deactivates only after its end time. This avoids reusing COMPLETED status as source of free-slot logic for past dates.

**Canonical occupancy model (recommended):** `occupancy_blocks(id, facility_id, source_type ENUM('BOOKING','CLOSURE'), booking_id nullable unique, closure_id nullable unique, starts_at, ends_at, active bool, tstzrange generated range)` with `EXCLUDE USING gist (facility_id WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&) WHERE (active)`; `CHECK (starts_at < ends_at)`; migration includes `CREATE EXTENSION IF NOT EXISTS btree_gist`. Block created in approval transaction, deactivated on approved cancellation; closure block in closure transaction. For completed bookings, retain block in historical record (active remains true) so querying historic availability remains accurate; availability only queries requested future time slots, so historic blocks don't impede new future bookings. **Do not deactivate blocks on completion**. `active=false` only when approval revoked/cancelled or closure cancelled. Ensure source FK matches source_type via application plus DB check.

## Relationships
User 1:N Booking; Facility 1:N Booking; Location 1:N Facility; Booking 1:N StatusEvent; Booking N:1 Document; Facility N:M AdminUser; Facility 1:N Closure; Booking 0..1 Verification; Booking/Closure → OccupancyBlock 0..1 (active when applicable).

## Clarification versus legacy ERD
Legacy `jadwal_fasilitas` + `peminjaman.id_jadwal` duplicates time data. Replace with bookings/closures + occupancy blocks as authoritative schedule; calendar is computed read model. `status_ketersediaan` should not be permanently stored on facility because it depends on time queried. Added tables support history, notifications, documents and scoped approval.

## Migration test requirements
- Adjacent `[09:00,11:00)` and `[11:00,13:00)` allowed.
- Overlapping blocks same facility rejected at DB level; different facilities allowed.
- Approvals idempotent; transaction rollback leaves no orphan occupancy block.
- Cancelling approved booking deactivates block; completion preserves history.
