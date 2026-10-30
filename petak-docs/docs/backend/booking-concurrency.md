# Conflict checker & transactional approval

## Sprint 4 implementation status
PENDING submissions do not reserve occupancy. Availability and the public calendar read active `occupancy_blocks`; submission validates current overlap and relies on the future PostgreSQL exclusion constraint as the final guard once approvals/closures are written. Idempotency is scoped by `(user_id, idempotency_key)` and compares a stored SHA-256 `request_fingerprint` over the request and uploaded PDF. Approval, rejection, cancellation, and closure mutation remain Sprint 5/6 work and are not exposed by the current API.

## Principle
Public calendar can be eventually consistent (≤30s), but **approval must be strongly consistent** in PostgreSQL. The canonical occupied intervals are rows in `occupancy_blocks` with `active=true` protected by GiST exclusion constraint. PENDING does not hold a block.

## Approval algorithm
1. Authenticate scoped Sarpras admin and load PENDING booking with `SELECT ... FOR UPDATE` within DB transaction; if no longer PENDING, return 409.
2. Validate policy/scope, facility ACTIVE/bookable, submitted PDF reviewed, operating rules and participant capacity.
3. Check closure/approved blocks for the interval; no blocking candidate allowed.
4. Insert `occupancy_blocks` with source BOOKING, `active=true`; database constraint is final authority. If exclusion error `23P01`, rollback and return standard 409 `BOOKING_CONFLICT`.
5. Update booking status APPROVED, approver and timestamp; append `booking_status_events`, create ticket verification token record, commit.
6. After commit dispatch notification and optional PDF generation; no notification before durable commit.

## Rejection
Within transaction lock booking; verify PENDING, require reason, status REJECTED, status event, audit. No occupancy block. Notify after commit.

## Cancellation
Lock booking and policy-check; if starts_at ≤ now then reject self-service 409; for APPROVED set occupancy block inactive in transaction and revoke QR; set CANCELLED and event; notify after commit.

## Closure creation
Lock facility/advisory lock or rely on exclusion; insert active CLOSURE occupancy block and closure record in one transaction. Conflict returns 409, never silently override approved booking.

## Idempotency
`Idempotency-Key` header on POST bookings; scoped unique key per user; same payload returns prior booking; same key with a different payload returns 409 `IDEMPOTENCY_MISMATCH`. The current `bookings.request_fingerprint` stores a SHA-256 over normalized request fields and the PDF SHA-256. A unique database key plus a transaction handles duplicate submissions, including a concurrent insert race.

## Pseudocode
```text
BEGIN
  booking = lock_pending_booking(booking_id)
  authorize_scoped_admin(booking.facility_id)
  validate_business_rules(booking)
  INSERT occupancy_block(active=true, range=[start,end))
  UPDATE booking SET status='APPROVED'
  INSERT booking_status_event(PENDING -> APPROVED)
COMMIT
emit notification after commit
```

## Required concurrency tests
Two competing admins approve overlapping requests simultaneously: exactly 1 APPROVED and 1 still PENDING (409 to loser); zero conflicting active blocks. Repeat at least 20 times in a concurrency test environment. Adjacent intervals both succeed. Interruption after occupancy insert rolls back all state. Sprint 4 adds a PostgreSQL constraint test for overlap, adjacency, inactive blocks, and facility isolation; a dedicated test database is still required to execute it.
