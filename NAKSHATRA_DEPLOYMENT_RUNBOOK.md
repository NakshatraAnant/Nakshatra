# Nakshatra deployment runbook

_Updated 2026-12-04. This consolidates the operational steps. The detailed guides it links to stay the source for each step:_
- _`docs/DEPLOY_RENDER_SUPABASE.md`: click-by-click Render and Supabase setup_
- _`docs/DEPLOYMENT_AND_OPERATIONS.md`: topology, variables, runbooks_
- _`docs/LOCAL_SETUP.md`: development machine setup_

## 1. What gets deployed

One Node 22 process (`dist/server/main.js`) serves the API and the built React app. PostgreSQL 16 holds all data. Uploads go to a local volume or an S3-compatible bucket. Migrations in `drizzle/` run automatically before the server starts listening.

```
HTTPS proxy (Render / Caddy / Nginx)
  └─ node dist/server/main.js   (1+ instances)
       ├─ PostgreSQL 16          (DATABASE_URL; Supabase in the reference setup)
       ├─ uploads                (UPLOAD_DIR volume, or STORAGE_DRIVER=s3)
       └─ SMTP                   (MAIL_TRANSPORT=smtp)
```

## 2. Fresh local environment (development)

Needs Node ≥ 22.12. No database server is needed: embedded PGlite is used when `DATABASE_URL` is empty.

```powershell
npm ci
```
```powershell
copy .env.example .env
```
```powershell
npm run dev
```

- Web: http://localhost:5173. API: the port in `.env` (4500 on this machine, because port 4000 is used by another project).
- Mail lands in the dev mailbox (`/dev/mailbox`, answered only from this machine).
- Payments: `PAYMENT_PROVIDER=dev_simulator` gives a clearly labelled simulator; `none` switches paid items off.
- Optional sample data: `npm run db:seed` with `SEED_DEMO_DATA=true`.
- A ready-to-use local login: `npm run guest` (app must be running on http://localhost:4500; the password goes to the git-ignored `.data/dev-credentials.json`).

## 3. Production configuration

Production refuses to start with unsafe settings: no `APP_SECRET`, the payment simulator, the dev mailbox, or links pointing at localhost.

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `APP_SECRET` | ≥ 32 random characters. **Back it up outside the host**: it encrypts journals and two-step secrets; losing it makes them unreadable |
| `SESSION_SECRET` | Optional; short-lived signatures only |
| `FIELD_ENCRYPTION_KEYS` | Optional `v2:<b64>,v1:<b64>`; after rotating run `scripts/reencrypt-fields.ts` |
| `APP_ORIGIN` | Public `https://` origin (Render falls back to `RENDER_EXTERNAL_URL`) |
| `DATABASE_URL` | PostgreSQL URI (Supabase: Session pooler, port 5432) |
| `DATABASE_CA_CERT` | PEM of the database CA, so TLS is verified |
| `DATABASE_SCHEMA` | `nakshatra` on the shared Supabase project |
| `DATABASE_POOL_MAX` | `5` on Supabase free |
| `HOST` / `PORT` / `TRUST_PROXY` | `0.0.0.0` / `4000` / `1` behind one proxy |
| `PAYMENT_PROVIDER` | `none` until Razorpay is set up, then `razorpay` with `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` |
| `MAIL_TRANSPORT`, `SMTP_URL`, `MAIL_FROM` | `smtp` and the provider's URL |
| `STORAGE_DRIVER` + `S3_*` | `s3` for a bucket; otherwise a persistent `UPLOAD_DIR` |
| `CRON_SECRET` | Enables `POST /api/v1/internal/cron/tick` for hosts that sleep |
| `LOG_LEVEL` | `info` |

Razorpay webhook: `https://<APP_ORIGIN>/api/v1/payments/webhook/razorpay` for `payment.captured`, `payment.failed`, `refund.processed`, `refund.failed`.

## 4. Database and migrations

- Migrations: `drizzle/0000` … `drizzle/0031`, additive only. They run on boot. To run them by hand: `node dist/server/migrate-cli.js`, or `npm run db:migrate` in development.
- On boot the app also loads reference data (games, prompts, offers) and, on Supabase, turns on row level security and revokes the Supabase API roles from its schema.
- Never edit an applied migration. New schema changes: change `src/server/db/schema`, then `npm run db:generate`, review the SQL, and commit it.

## 5. Build and release

```powershell
npm ci
```
```powershell
npm run typecheck
```
```powershell
npm run lint
```
```powershell
npm test
```
```powershell
npm run audit:secrets
```
```powershell
npm run build
```
```powershell
npm run test:e2e
```

Run Vitest and Playwright one after the other, never at the same time: together they cause timeouts on ordinary machines. `test:e2e` serves `dist/web`, so build first.

Release steps:
1. Back up the database (`pg_dump -Fc`, or Supabase's backup).
2. Deploy. On Render, `render.yaml` deploys `main` automatically, so merging to `main` **is** the release.
3. Watch the logs for `Nakshatra API listening`.
4. Verify (section 6).

**Rollback:** redeploy the previous build (on Render: *Manual Deploy → previous commit*). Migrations are additive, so the previous version runs against the newer schema. If a migration itself must be undone, restore the pre-release backup.

## 6. Verification after deploy

| Check | Expect |
|---|---|
| `GET /api/health` | `{"status":"ok","dbOk":true}`; returns 503 if the database is unreachable |
| `GET /api/v1/integrations` | Payments, email and video status as configured; `aiFeatures: "none"` |
| Sign up with a real address | Verification email arrives; the link signs in |
| Admin → Launch readiness | Every check green, or explained |
| One paid item (only once Razorpay is on) | Test-mode payment completes; entitlement appears; refund reverses it |

## 7. Scheduled work

Time-based jobs (reminders, expiring holds and orders, subscriptions, gift expiry, event series, ticket refunds, releasing cap-held referrals, retention) run in-process. A scheduler lease (migration 0031) makes sure only one instance runs them at a time.

On hosts that sleep (Render free), `.github/workflows/cron.yml` calls `POST /api/v1/internal/cron/tick` every 15 minutes with the `x-cron-secret` header. Set the repository secrets `CRON_URL` and `CRON_SECRET`, and the same `CRON_SECRET` on the server.

## 8. Monitoring

- Logs: pino JSON on stdout with request id, status and timing. Cookies, auth headers, passwords, tokens and one-time links are redacted.
- Client errors: reported as `client_error` events, visible in Admin → Analytics.
- Audit trail: Admin → Audit log (every staff action).
- Suggested alerts:
  - health not OK for 2 minutes
  - 5xx rate above 1%
  - webhook signature failures
  - refund failures
  - `scheduled job failed` log lines

## 9. Backup and recovery

| Store | Backup | Restore |
|---|---|---|
| PostgreSQL | Daily `pg_dump -Fc` plus provider point-in-time recovery | `pg_restore --clean -d <db> <file>`; test monthly into a scratch database |
| PGlite (single-machine installs) | `npm run db:backup` with the server stopped | `npm run db:restore -- <file>`. Verified 2026-11-11: a backup was opened and migrated forward with counts intact |
| Uploads | Daily volume snapshot, or bucket versioning | Copy back |
| `APP_SECRET` / `FIELD_ENCRYPTION_KEYS` | Password manager, outside the host | Re-enter in host settings |

## 10. Troubleshooting

| Symptom | Cause and fix |
|---|---|
| Server exits at start with a config error | A production guard tripped (missing `APP_SECRET`/`APP_ORIGIN`, simulator or dev mailbox in production). Read the message; set the variable |
| `/api/health` returns 503 | Database unreachable: check `DATABASE_URL`, the pooler host and the CA certificate |
| Payment taken but nothing unlocked | Check `payment_events` for the event; replay it from the Razorpay dashboard (processing is idempotent) |
| Emails not arriving | Check the email outbox in Admin; failed sends retry on each scheduler run |
| Scheduled work not happening on Render | Cron workflow secrets missing, or `CRON_SECRET` differs between GitHub and Render |
| Journals or two-step codes unreadable after a change | `APP_SECRET` was changed. Restore the old value |
