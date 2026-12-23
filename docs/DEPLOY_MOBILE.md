# Deploying the server behind the Android app

Nothing here has been done. It needs your accounts and money. `render.yaml` describes the present free website and is **not** suitable for the app: that plan sleeps when idle, and a sleeping server means missed turns, late notifications and a slow first screen.

## What to run

| Part | Need | Why |
|---|---|---|
| Server | One always-on instance, 1 GB memory or more, Singapore or Mumbai | One process also runs the scheduled jobs, so it must never sleep |
| PostgreSQL 16+ | Managed, **same region**, daily backups and point-in-time recovery | Every screen makes several queries; distance to the database is felt at once |
| Photos and voice | A private S3-compatible bucket in the same region | The server serves the files itself; the bucket must not be public |
| Email | SMTP with a verified sending domain | Sign-up needs it |
| Push | Firebase Cloud Messaging | Free |

Start with one instance. More than one works, because the scheduler takes a lease and the seat races are locked in the database, but it has not been tested under load.

## Settings

Everything in `docs/DEPLOYMENT_AND_OPERATIONS.md`, plus:

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `APP_SECRET`, `SESSION_SECRET` | Two different random values. **Keep a copy of `APP_SECRET` offline**: without it, journals cannot be read again |
| `FIELD_ENCRYPTION_KEYS` | `v1:<32 random bytes in base64>`; also keep offline |
| `APP_ORIGIN` | `https://your-domain`, the same address the app is built with |
| `TRUST_PROXY` | `1` behind one proxy |
| `PAYMENTS_ENABLED`, `PAYMENT_PROVIDER` | `false`, `none` |
| `STORAGE_DRIVER` | `s3`, with the five `S3_*` values |
| `MAIL_TRANSPORT`, `SMTP_URL`, `MAIL_FROM` | `smtp`, the address from your provider, `Nakshatra <hello@your-domain>` |
| `PUSH_PROVIDER`, `FCM_SERVICE_ACCOUNT` | `fcm`, the service-account file as one line |
| `ANDROID_CERT_SHA256` | The fingerprints of Play's app-signing key and your upload key, comma separated |
| `APP_MIN_VERSION`, `APP_LATEST_VERSION` | `1.0.0` |
| `SUPPORT_EMAIL`, `SAFETY_EMAIL`, `GRIEVANCE_OFFICER`, `SUPPORT_HELPLINES` | Real, answered contacts |

In production the server refuses to start with the development mailbox, the payment simulator, or a missing secret, and never loads sample accounts. A production app build refuses a local or non-https server.

## First release

1. Create the database and bucket. Turn on backups **before** the first user.
2. Set the values above and start the Docker image. Migrations run before the server accepts requests.
3. Open `/api/health` (must say `ok`), `/.well-known/assetlinks.json` (must show your fingerprints), `/child-safety` and `/delete-account` (must show real contacts).
4. In Admin, check that only the modules of version 1 are on.
5. Set the repository variable `PRODUCTION_API_URL`, build, and upload the bundle.

## Every later release

1. All checks on GitHub are green.
2. Take a backup: `pg_dump "$DATABASE_URL" -Fc -f before-<version>.dump`.
3. Release the server first, then the app. Older apps stay on phones for weeks, so the server must keep answering them.
4. Watch the first ten minutes: health, error rate, and Admin → Analytics → client errors.

## Rollback

- **Server:** start the previous image. Migrations only add things, so the older version runs on the newer database.
- **App:** Play cannot take a version back. Stop the staged rollout, then release a fixed build with a higher version code. If a version is harmful, raise `APP_MIN_VERSION`; those phones will be asked to update.
- **One feature:** turn its module off in Admin. The app hides it the next time it opens.
- **Data:** restore into a **new** database, check it, then point the server to it. Never restore over the live one.

## Backup and restore

The database holds everything except photos and voice notes. The bucket needs its own versioning or daily copy.

`scripts/backup-drill.sh` backs up one database, restores into an empty one, and compares every table. GitHub runs it on each push, then starts the production server on the restored copy. Run it yourself every month:

```bash
SOURCE_URL="$DATABASE_URL" RESTORE_URL="postgres://…/empty_database" bash scripts/backup-drill.sh
```

**Use dump tools of the same major version as the database.** Version 17 tools against a version 16 database fail on restore (seen in our own test), and older tools refuse to run. Without matching tools installed, use the database's own image: `docker run --rm --network host -e SOURCE_URL -e RESTORE_URL -v "$PWD/scripts:/scripts:ro" postgres:16 bash /scripts/backup-drill.sh`

A backup is only useful with `APP_SECRET` and `FIELD_ENCRYPTION_KEYS`. Keep all three, in different places.

## Watching it

| Watch | Tell someone when |
|---|---|
| `GET /api/health` from outside, each minute | Not `ok` for 2 minutes |
| Share of 5xx replies | Above 1% for 5 minutes |
| Database connections and storage | Above 80% |
| Failed emails (Admin) | More than 5 in an hour |
| Reports past their due time (Admin → Moderation) | Any |
| Play Console → Android vitals | Crash rate above 1.09%, or "app not responding" above 0.47% (Play's thresholds) |

Logs hold no cookies, tokens, passwords or post text.
