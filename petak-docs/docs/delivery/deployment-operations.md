# Deployment, operations and security checklist

For the free demo topology, follow [Render + Supabase](render-supabase.md).
It serves React and Laravel on one HTTPS origin and stores proposals in a private S3-compatible bucket.
The Render Free scheduler runs only while the container is awake; this is a demo limitation, not a production uptime guarantee.

## Environments
Local / staging / production separate app DB, storage, OAuth client, domain, secrets and logs. Deploy approval by operator; no use of real student data on staging.

## Infrastructure
- Frontend built static and served over HTTPS.
- Laravel backend PHP-FPM behind Nginx; `APP_DEBUG=false`, `APP_ENV=production`, restrict storage.
- PostgreSQL with automated encrypted backups and restore drills.
- Worker and scheduler supervised; file storage private with backup/retention plan.
- Configured OAuth production redirect URI and allowed origin/cookie domains; test in actual browser.
- Rate-limit login/API/QR; logging with sanitized fields; CSRF and CSP headers.
- Provide third-party map attribution, proper tile provider for expected traffic.

## Monitoring
Health checks (liveness/readiness), error counts, slow queries, queue depth, task failures, booking conflicts, storage capacity, auth failure anomalies. Warn on repeated exclusion errors beyond normal competing requests.

## Backup/restore
Perform daily encrypted DB backup minimum (subject to institutional policy), weekly restore test, signed/controlled migration. Preserve documents and hashes in private storage. Retention period is a policy item, not arbitrarily claimed compliant.

## Release gate
Migrations tested, OAuth verified with real domain policy, facility scope seeded, admin access manually confirmed, 409 concurrency test passes, PDF/QR verified, responsive smoke, Chrome/Firefox/Safari status tracked, rollback plan, no secrets in bundle or logs.
