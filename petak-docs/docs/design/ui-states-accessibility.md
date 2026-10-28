# UI states and accessibility

## Required per module
- `loading`: skeleton/spinner with accessible label.
- `empty`: understandable message and next action (reset search/try another date).
- `error`: retry button, no raw stack trace or OAuth secrets.
- `success`: clear confirmation, ticket number returned by server.
- `validation`: input-level text, `aria-describedby`, focus error summary on submit.
- `forbidden`: branded 403, redirect to sign-in or access help.
- `offline`: visible connectivity feedback, disable risky repeat submissions.
- `conflict`: 409 explain schedule and offer alternatives.

## Core accessibility
Semantic headings, labels, visible keyboard focus, 44px touch targets, keyboard-usable date pickers and maps (alternative list), meaningful icon labels, `aria-live` for async updates, reduced-motion support, no information only via color. Target WCAG 2.2 AA; test measured contrast for token combinations.

## Form wizard
Step indicators explicitly name `1. Info Kegiatan`, `2. Jadwal & Dokumen`, `3. Review`; preserve unsent data when moving back; clear per-field error; submit button shows pending and is protected against duplicate requests using `Idempotency-Key`.

## E-ticket
Screen reader-friendly text version next to QR; PDF includes facility/date/time/ticket ID/status and verification URL; do not embed personal ID or private proposal in public QR verification.
