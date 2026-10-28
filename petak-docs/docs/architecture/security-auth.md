# Authentication and security design

## Google login (sole provider)
`GET /auth/google/redirect` → Google OAuth authorization code + state and PKCE where supported → `GET /auth/google/callback` → server exchanges code/validates OIDC ID token → checks issuer, audience, expiry, nonce/state, `email_verified` and exact allowed domain → upsert user with provider `sub` as stable identity → login session → redirect `/app`. Ignore frontend-provided role/email. Restrict redirect URI and origins to configured allowlist.

**IMPORTANT:** `hd=mail.unpad.ac.id` is a UX *hint*, not an access control. Server must compare normalized verified email suffix using `email.split('@')` and exact domain equality. `mail.unpad.ac.id` alone is not proof of active university affiliation. Admin must be pre-provisioned and limited by facility assignments. **No password column needed** and no local register, email OTP or password reset.

## Session
Laravel Sanctum stateful SPA cookie with `HttpOnly`, `Secure` in deployed HTTPS, appropriate `SameSite`, CSRF/XSRF protections, session rotation after sign-in, server-side logout. Cross-origin if split frontend/backend hosts requires correctly scoped allowed origins/credentialed CORS; test in staging. Use session-based routes, not browser-stored bearer token. Login/logout rate limits.

## Authorization
- `USER` accesses self-owned records only; `SARPRAS_ADMIN` accesses assigned facility records only; deny by default.
- Never trust IDs in URLs, ticket numbers or client; policies verify ownership/scope.
- Private file URL signed for short time OR streamed after policy check; do not expose storage path.
- Public QR verification uses unguessable token and shows only event label, facility, scheduled time and validity, not contact/PIC/NPM/proposal.

## Threat controls
- Server FormRequest validation + DB constraints + policy checks.
- PDF sniffing and extension checks, limits, private storage, optional malware scanning before approval; random filenames.
- SQL injection: parameterized Eloquent/Query Builder; HTML XSS: escaped React text; CSP and URL allowlist.
- CSRF on cookie sessions; rate limits on auth/booking/verification; safe logging with redaction.
- Never store Google passwords, raw OAuth access tokens unnecessarily, or secrets in repo.
- Audit all admin writes; database backup encryption; retention policies need institutional approval.

## Test assertions
Disallowed domain or `email_verified=false` denied; spoofed `hd` denied; forged role rejected; user A unable to read B booking/PDF; admin outside facility scope denied; OAuth state mismatch denied; session expires and logout revokes authorization; PDF URL not public.
