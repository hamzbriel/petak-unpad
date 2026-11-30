# Events, notifications and ticket lifecycle

## Implemented booking lifecycle notifications
- Submission, admin approval/rejection, owner cancellation, and scheduled completion write a Laravel database notification for the booking owner.
- Notifications are persisted in the same database transaction as their corresponding status transition, so a failed booking transaction does not leave a success notification.
- Rejection and cancellation notifications may include the decision/cancellation reason. No private document contents, contact details, or campus ID are included.

## Delivery in MVP
Use Laravel Notifications database channel; the React inbox polls `/api/v1/notifications` while open and supports per-item and all-read mutations. Email, push, WebSockets, admin notifications, and a complete notification preference system are deferred.

## Ticket creation
Generate an unguessable verification token when the owner first requests an approved booking's PDF; use its SHA-256 hash for lookup and store an application-encrypted copy so repeat PDF requests can render the same QR. The token is placed in the QR URL, but no raw token is exposed by JSON APIs. Generate the PDF on demand and check current APPROVED state before serving; cancellation revokes the token and completion removes ticket availability. Public verification reveals only booking title, facility, status, schedule, and current validity, never identity or uploaded documents.

## Event handling reliability
Lifecycle notifications currently use the database channel synchronously inside the booking transaction for atomicity. The scheduled `bookings:complete-expired` command locks each candidate row, appends the COMPLETED event, and preserves occupancy; it runs every minute. Email/push/other asynchronous delivery, retries, and richer event-driven integrations remain future work. The UI shows mutation success only after the API succeeds.
