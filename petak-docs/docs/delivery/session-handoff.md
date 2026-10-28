# Sprint 3 handoff — Google authentication

## Status
**IN_REVIEW.** Implementation, local automated checks, and user testing of the live Google login/account chooser have succeeded. Keep the sprint in review until production deployment settings and acceptance are confirmed.

## Delivered
- Google OIDC callback with OAuth state, PKCE, nonce, signature/issuer/audience/lifetime validation, verified-email requirement, and exact normalized `mail.unpad.ac.id` domain check.
- Additive user identity, active status, role, and administrator facility-scope schema. Existing roles are preserved during login; new users are `USER`.
- Sanctum stateful sessions, CSRF/CORS configuration, session rotation and invalidation, `/api/v1/me`, logout throttling, active-account checks, role/scope middleware, and CLI-only scoped-admin provisioning.
- Google-only frontend sign-in, current-session recovery, logout, protected application routes, admin-role routing, and access/error states. Public landing route remains public; catalog and location APIs require an active session per D-012.
- Safe retryable handling for token-exchange and Google signing-key network failures without forwarding provider response details or credentials.

## Verification
- Backend: `php artisan test` — 24 tests and 145 assertions passed.
- PHP: Pint formatting check passed for the changed PHP files.
- Frontend: `npm run lint` passed with the existing `FacilityDetailPage.tsx` `react(set-state-in-effect)` warning; `npm run build` passed.
- Browser: login rendered and both exported authentication images loaded. Viewports 375, 402, 768, 1024, 1280, and 1440px had no horizontal overflow. An unauthenticated catalog deep link redirected to `/login` with the session API's expected 401 response.
- User confirmed live testing succeeded: Google account selection and login flow worked. The chooser is requested on every PetaK login with `prompt=select_account`; logout ends the PetaK session without signing out of Google.
- Production Google Cloud settings, Workspace policy, and deployment cookie/CORS configuration still require deployment-owner verification.

## Next actions
1. Verify migrations and cookie/CORS settings against the target PostgreSQL and HTTPS deployment environment.
2. Record deployment-owner acceptance of the live OAuth setup and account eligibility policy.
3. Keep booking functionality unchanged; proceed to Sprint 4 only after Sprint 3 review is accepted.
