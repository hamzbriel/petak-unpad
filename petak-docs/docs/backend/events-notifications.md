# Events, notifications and ticket lifecycle

## Domain events (after commit)
- `BookingSubmitted` → to user: `Pengajuan terkirim`, status PENDING.
- `BookingApproved` → to user: `Pengajuan disetujui`, valid e-ticket available.
- `BookingRejected` → to user: `Pengajuan ditolak`, show reason.
- `BookingCancelled` → to user and relevant admin as appropriate.
- `BookingCompleted` → optional history notification; job marks APPROVED to COMPLETED after end instant.

## Delivery in MVP
Use Laravel Notifications database channel; frontend TanStack Query polls `/api/v1/notifications` and booking status every 30 seconds while app foreground, immediate invalidation after mutations. Defer email/push/WebSockets.

## Ticket creation
Generate tamper-resistant random verification token when APPROVED, store SHA-256 hash server-side and put raw token in QR URL (HTTPS with issuer host). PDF generated only on demand with cached approved ticket content as appropriate; always check current APPROVED state before serving download, with refusal/revocation if cancelled/completed (past ticket remains in history, verifier may show `COMPLETED` not live validity). Public verification treats APPROVED and within scheduled validity window as currently valid; outside window identifies ticket as genuine but not currently usable, without leaking identity.

## Event handling reliability
Dispatch after database commit, use queue for asynchronous document/email tasks, idempotent handlers and retries. If notification job fails, booking state remains committed and retryable. No fake success toast before API success.
