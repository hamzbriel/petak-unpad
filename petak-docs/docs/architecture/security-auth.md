# Authentication and security design

## Google login (sole provider)
`GET /auth/google/redirect` → Google OAuth authorization code + state and PKCE where supported → `GET /auth/google/callback` → server exchanges code/validates OIDC ID token → checks issuer, audience, expiry, nonce/state, `email_verified` and exact allowed domain → upsert user with provider `sub` as stable identity → login session → redirect `/app`. Ignore frontend-provided role/email. Restrict redirect URI and origins to configured allowlist.

**IMPORTANT:** `hd=mail.unpad.ac.id` is a UX *hint*, not an access control. Server must compare normalized verified email suffix using `email.split('@')` and exact domain equality. `mail.unpad.ac.id` alone is not proof of active university affiliation. Admin must be pre-provisioned and limited by facility assignments. **No password column needed** and no local register, email OTP or password reset.

The implementation requests `openid email profile`, uses Socialite's state and PKCE handling, adds a per-login OIDC nonce, and sends `prompt=select_account` so Google shows the account chooser on every new login. No `login_hint` is sent. It verifies the signed ID token against Google's published keys and accepts only the configured client audience and Google issuer, a valid token lifetime, matching nonce, and boolean `email_verified=true`. The application then lowercases the email and requires its domain to equal `ALLOWED_GOOGLE_EMAIL_DOMAIN` exactly. The `hd` value is sent only as a domain-selection hint; it is not required or trusted as an identity claim because the institutional email domain may be an alias. Confirm Google Workspace policy with Unpad before production; a verified mailbox domain does not establish current student/staff affiliation.

OAuth redirect and callback routes are throttled to 10 requests per minute. Token-exchange and Google signing-key network failures are converted to a generic retryable sign-in error; provider response bodies and credentials are not forwarded to the browser or logs.

Accounts are looked up by Google `sub` first. A record with a matching verified email and no Google subject may be linked; a conflicting existing subject or a second local email owner is rejected. New accounts always receive `USER`. Existing role values are never updated during login. Provision `SARPRAS_ADMIN` only from the backend command `php artisan petak:provision-admin <email> <facility-id...>`, which requires an already-linked active Google user and at least one existing facility. The administrator receives access only to those assigned facilities.

## Session
Laravel Sanctum stateful SPA cookie with `HttpOnly`, `Secure` in deployed HTTPS, appropriate `SameSite`, CSRF/XSRF protections, session rotation after sign-in, server-side logout. Cross-origin if split frontend/backend hosts requires correctly scoped allowed origins/credentialed CORS; test in staging. Use session-based routes, not browser-stored bearer token. Login/logout rate limits.

`/api/v1/me` and `POST /api/v1/logout` use the session guard; logout invalidates only the PetaK session and does not sign the user out of Google. Logout is throttled to 10 requests per minute. The SPA fetches `/sanctum/csrf-cookie` before logout and sends the XSRF token in `X-XSRF-TOKEN`; all API fetches include credentials. `FRONTEND_URL` is the sole configured CORS origin, and `SANCTUM_STATEFUL_DOMAINS` must contain the frontend/backend development hosts or exact deployed hosts. `SESSION_SECURE_COOKIE` defaults on when `APP_ENV=production`; retain `HttpOnly=true` and `SameSite=lax`. Do not store session or OAuth tokens in Web Storage.

## Authorization
- `USER` accesses self-owned records only; `SARPRAS_ADMIN` accesses assigned facility records only; deny by default.
- Never trust IDs in URLs, ticket numbers or client; policies verify ownership/scope.
- Private file URL signed for short time OR streamed after policy check; do not expose storage path.
- Public QR verification uses unguessable token and shows only event label, facility, scheduled time and validity, not contact/PIC/NPM/proposal.
- The public campus-event feed is a separate, rate-limited endpoint and returns only admin-published title, description, facility name, and schedule. It does not expose creator/user IDs, bookings, or documents; management endpoints require an active scoped Sarpras admin.
- QR lookup stores a SHA-256 token hash; the copy used to regenerate an e-ticket is Laravel-encrypted at rest. The public verifier is rate-limited and never returns either token representation.

## Threat controls
- Server FormRequest validation + DB constraints + policy checks.
- PDF sniffing and extension checks, limits, private storage, optional malware scanning before approval; random filenames.
- SQL injection: parameterized Eloquent/Query Builder; HTML XSS: escaped React text; CSP and URL allowlist.
- CSRF on cookie sessions; rate limits on auth/booking/verification; safe logging with redaction.
- Never store Google passwords, raw OAuth access tokens unnecessarily, or secrets in repo.
- Audit all admin writes; database backup encryption; retention policies need institutional approval.

## Test assertions
Disallowed domain or `email_verified=false` denied; spoofed `hd` denied; forged role rejected; user A unable to read B booking/PDF; admin outside facility scope denied; OAuth state mismatch denied; session expires and logout revokes authorization; PDF URL not public.

Sprint 3 tests additionally cover ID-token signature/issuer/audience/expiry/nonce validation with local test keys, verified-domain edge cases, repeat login and safe account linking, session rotation/invalidation, CORS/CSRF configuration, disabled accounts, and admin facility scope. Automated tests do not use real Google credentials.
