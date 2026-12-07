# Nakshatra technical architecture

_2026-12-05. Reverse-engineered from the code on branch `product-evolution` (commit `807f3c5` plus uncommitted work). Statements are verified implementation **[code]** unless labelled: **[doc]** documentation claim, **[test]** run on 2026-12-05, **[hist]** earlier run, **[obs]** engineering observation, **[rec]** recommendation._

## 1. Shape of the system

**One repository, one language (TypeScript), one deployable [code].**

| Part | Path | Lines (incl. colocated tests) | Role |
|---|---|---|---|
| Server | `src/server` | 18,422 | Fastify HTTP API, scheduler, database access |
| Web | `src/web` | 20,536 | React single-page app, 3D scenes |
| Shared domain | `src/shared` | 3,632 | Pure, deterministic rules used by server and web: personality, progression, games, rituals, money maths |
| Astrology engine | `src/astro` | 3,580 | Charts, houses, ayanamsa, panchang, compatibility, numerology |
| Content | `src/content` | 912 | Daily briefings and lesson text |
| Tests | `tests/`, `e2e/` | 8,587 | Integration (Vitest + PGlite) and browser (Playwright) |

In production the server also serves the built web app and the uploads. There is no separate front-end host and no micro-services.

```mermaid
flowchart LR
  subgraph Browser
    SPA[React 19 SPA\nTanStack Query\nthree.js scenes]
  end
  subgraph Node["Node 22 process"]
    F[Fastify 5] --> MOD[41 route modules]
    MOD --> SVC[22 services]
    MOD --> SH[src/shared + src/astro]
    SVC --> SH
    SCH[Scheduler, 60 s, DB lease] --> SVC
  end
  SPA <-->|/api/v1 JSON, cookies| F
  F --> STATIC[Static web build + /uploads]
  MOD --> DB[(PostgreSQL 16\nor PGlite)]
  SVC --> DB
  SVC --> ST[(Storage driver)]
  SVC --> MAIL[SMTP outbox]
  SVC <--> PAY[Payment provider]
  CRON[GitHub Actions cron] -->|POST /internal/cron/tick| F
```

## 2. Server

### 2.1 Boot and configuration

**Start-up:** `src/server/main.ts` builds the app (`buildApp`, `src/server/app.ts:48`), starts the scheduler (`startScheduler`, every 60 s, `services/scheduler.ts:158`) and listens.

**Configuration:** `src/server/config.ts` validates the environment with zod. The server **refuses to start** on unsafe production settings:

| Refused setting | Where |
|---|---|
| Missing `APP_SECRET` or `APP_ORIGIN` | `:101-103` |
| The payment simulator under `NODE_ENV=production` | `:104-105` |
| Razorpay without `PAYMENTS_ENABLED=true` or without all three Razorpay keys | `:108-111` |
| SMTP without a URL; S3 without endpoint, bucket and keys | `:113-115` |
| The development mailbox in production, unless explicitly overridden | `:117-118` |
| Invalid field-encryption keys | `:123` |

**Environment variables** (names only; no values are recorded here):

| Area | Variables |
|---|---|
| Runtime | `NODE_ENV`, `HOST`, `PORT`, `TRUST_PROXY`, `LOG_LEVEL`, `APP_ORIGIN`, `MODULE_SCOPE`, `SEED_DEMO_DATA` |
| Secrets | `APP_SECRET`, `SESSION_SECRET`, `FIELD_ENCRYPTION_KEYS`, `CRON_SECRET` |
| Database | `DATABASE_URL`, `DATABASE_CA_CERT`, `DATABASE_POOL_MAX`, `DATABASE_SCHEMA`, `DATABASE_FILE_MAX_MB`, `PGLITE_DIR` |
| Email | `MAIL_TRANSPORT` (`dev_mailbox` / `smtp`), `SMTP_URL`, `MAIL_FROM` |
| Payments | `PAYMENTS_ENABLED`, `PAYMENT_PROVIDER` (`dev_simulator` / `razorpay` / `none`), `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` |
| Storage | `STORAGE_DRIVER`, `UPLOAD_DIR`, `MAX_UPLOAD_MB`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_PREFIX`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` |
| Declared, not integrated | `PUSH_PROVIDER`, `VIDEO_PROVIDER` |

### 2.2 Request pipeline (`src/server/app.ts`)

| Order | Stage | Detail |
|---|---|---|
| 1 | helmet | CSP: `default-src 'self'`; scripts from self (plus Razorpay only when configured); `frame-ancestors 'none'`; `object-src 'none'`; styles allow `'unsafe-inline'` and Google Fonts (`:69-86`) |
| 2 | Rate limit | 600 requests a minute per IP globally (`:87`); stricter per route (sign-in 10/min, export 5/h, appeals 5/day, support 10/h, client errors 30/min) |
| 3 | Metrics | `recordRequest(route, ms, status)` (`services/metrics.ts`) feeds Admin → Performance |
| 4 | Session | `resolveSession` reads `nk_session`, compares the token hash, and sets `req.auth` (user, roles, `mfaPending`, `suspended`) |
| 5 | CSRF | Double-submit: a random `nk_csrf` cookie, which unsafe methods must echo in a header (`:114-130`) |
| 6 | Module gate | Maps the path to a registry module; if it is off, `404 module_disabled` (`:133`) |
| 7 | Handler | `parse(zodSchema, req.body)` → guard (`requireAuth`, `requireCapability`, scope helpers) → services → database |
| 8 | Errors | `setErrorHandler` (`:136`) turns `AppError` into `{ error: { code, message } }` with its status. Unknown errors become 500 with the stack logged, not sent |
| 9 | Static fallback | Unknown `/api`, `/uploads`, `/assets` → JSON 404. Other paths → the SPA `index.html` |

### 2.3 Modules, services and the registry

**Route modules:** 41 files in `src/server/modules`, 575 routes (`NAKSHATRA_API_CATALOG.md`). Each exports `xxxRoutes(app, ctx)`.

**Services:** 22 files in `src/server/services` hold logic shared across routes:

| Service | Holds |
|---|---|
| entitlements | Who owns what |
| eventTickets | Paid tickets, refunds on cancellation |
| ranking | Feed scoring |
| referrals | Approval, caps, release |
| scheduler | Background jobs |
| moderation | Content checks |
| identity, progress, progression | Identity and reward views |
| activation | When a member counts as active |
| metrics | Request timings |
| reencrypt | Key rotation |
| mfaRecovery | Recovery codes |
| settings | Platform settings |
| modules | Module gate |
| shell | App shell data |
| and others | |

**Module registry** (`src/shared/modules.ts`, modules-v1): 25 modules, each with API and page prefixes, a default, a core flag and dependencies. It is enforced at five points:
- the API gate
- the scheduler
- navigation
- the page "unavailable" state
- the Admin Flags screen (`feature_flags` rows)

`MODULE_SCOPE` can narrow the installation further.

**Context object `ctx`:** config, database handle, logger, field keyring, storage driver. Passed explicitly; no global state [code].

### 2.4 Cross-cutting libraries (`src/server/lib`)

| File | Responsibility |
|---|---|
| `auth.ts` | Cookies, `requireAuth`, `requireRole`, `requireCapability`, `STAFF_CAPABILITIES` |
| `crypto.ts` | scrypt passwords; SHA-256 and HMAC; AES-256-GCM `encryptField` / `decryptField` with a keyring for rotation; TOTP |
| `http.ts` | `AppError` and helpers (`badRequest` … `unavailable` = 503 `integration_unavailable`), `parse`, `parsePatch`, cursor pagination |
| `context.ts` | `track()` analytics into `events` with `EVENT_TAXONOMY` (about 100 events); `audit()` into `audit_logs` |
| `notify.ts` | In-app notifications (14 categories), email outbox, `deliverOutbox` |
| `rewards.ts` | `awardXp` (idempotent), `evaluateAchievements`, `grantAchievement`, `totalXp` |
| `payments.ts` | Provider-neutral payments: create, webhook handling (`payment_events`, idempotent), refunds |
| `razorpay.ts` | Razorpay order creation, checkout parameters, signature verification |
| `storage.ts` | `LocalStorage`, `DatabaseStorage`, `S3Storage` (hand-written SigV4), `detectType`, `stripImageMetadata` |

### 2.5 Background work

**Scheduler:** `services/scheduler.ts` runs 11 idempotent jobs:

| Job | Does |
|---|---|
| emailsSent | Delivers the email outbox |
| reminders | Sends due reminders |
| expiredBookings | Expires stale bookings (legacy) |
| cancelledOrders | Cancels unpaid orders |
| subscriptionsEnded | Ends lapsed subscriptions |
| expiredInvitations | Expires invitations |
| expiredGifts | Expires unclaimed gifts |
| eventOccurrences | Creates occurrences for recurring events |
| ticketRefunds | Refunds tickets for cancelled events |
| heldReferrals | Releases referrals held by the monthly cap |
| retention | Applies data retention |

Jobs of disabled modules are skipped.

**Lease:** a database lease (`scheduler_leases`, migration 0031) ensures that only one pass runs at a time across instances. It uses the database clock (`:126-153`).

**Cron tick:** `POST /api/v1/internal/cron/tick` with `x-cron-secret` runs one pass. This suits hosts that sleep when idle, and is driven by `.github/workflows/cron.yml`.

**Realtime:** none. Games and messages poll [code]. A WebSocket or SSE layer is not built [doc].

## 3. Web client

| Concern | Implementation |
|---|---|
| Routing | react-router 7 data router (`src/web/routes.tsx`), 127 routes, all pages lazy. Shells `PublicShell` and `AppShell`; wrappers `pub()` and `authed({onboarding, staff})` |
| Server state | TanStack Query 5; session from `/auth/me` (`src/web/lib/session.tsx`) |
| Styling | Tailwind 4 plus CSS custom properties: themes, motion tokens, light tokens (`src/web/styles/app.css`); "Neel & Kora" system (`NAKSHATRA_DESIGN_SYSTEM.md`) |
| Motion | Six layers. Tokens declared once in CSS and mirrored in `src/web/lib/motionTokens.ts`, with a test keeping them identical. Reduced motion collapses all animation |
| 3D | three.js 0.180, @react-three/fiber 9, drei 10, through a guarded canvas (`src/web/three/core.tsx`): WebGL detection, error boundary with 2D fallback, context-loss recovery, off-screen pause, adaptive pixel ratio, five quality levels (`three/quality.ts`). More than a dozen scenes (`NAKSHATRA_3D_AND_MOTION_ARCHITECTURE.md`) |
| Sound and haptics | Off by default; only after a user action (`lib/sound.ts`, `lib/haptics.ts`) |
| Accessibility | axe checks in e2e (no serious or critical findings [hist]); keyboard focus test; 2D equivalents for every 3D view |
| Bundles | three.js (706 kB raw) and r3f (277 kB) are lazy chunks; the landing emblem chunk is 6 kB [hist] |
| Client telemetry | Only `CLIENT_EVENTS` and an error beacon (`POST /client-errors`: message and route, no personal data). No third-party scripts |

## 4. Data layer

**Engine:** PostgreSQL 16 in production. PGlite (embedded Postgres compiled to WebAssembly) for local development and **all** automated tests. One schema serves both.

**ORM:** Drizzle. Schema in 18 files under `src/server/db/schema` (192 tables, 1,617 columns). SQL migrations in `drizzle/0000` … `0031`, all additive.

**Conventions:**
- UUID primary keys (`defaultRandom`).
- `timestamptz` everywhere.
- Money in integer paise.
- `deleted_at` soft deletes for restorable content.
- Status columns documented inline (for example orders: pending_payment → paid → fulfilling → shipped → delivered → completed | cancelled | refunded).

**Idempotency:**
- `xp_ledger` is unique on (user, rule, source key).
- `payment_events` is unique per provider event.
- Referrals are unique per referred user.

**Concurrency:**
- Merch stock uses conditional updates.
- Some counters are not locked: game seats and the monthly referral cap [doc]. PGlite cannot test row locks.

**Encryption:** application-level AES-256-GCM on `journal_entries.body_enc`, `users.mfa_secret` and `partners.postback_secret_enc`. Rotation is done by `services/reencrypt.ts`. Birth data is in plain columns.

**Operations:** `npm run db:migrate | db:seed | db:reset | db:backup | db:restore`. A `schema-isolation.test` checks that `DATABASE_SCHEMA` keeps installations apart.

Details: `NAKSHATRA_DATABASE_DICTIONARY.md`.

## 5. Domain engines (pure code)

| Engine | File | Key property |
|---|---|---|
| Personality v2 | `src/shared/personality.ts` | Deterministic cosine matching plus fixed offsets; quality flags; v1 kept for audit |
| Progression | `src/shared/gamification.ts`, `progression.ts` | Declarative rules; the server evaluates and the client only displays |
| Games | `src/shared/play/engine.ts`, `content.ts` | One `GameDefinition` interface; seeded RNG; secrets stripped before reaching clients (`publicRound`) |
| Rituals | `src/shared/rituals.ts` | Deterministic prompt rotation per period and time zone |
| Ranking | `src/server/services/ranking.ts` | Weights in code with unit tests; reasons returned |
| Money | `src/shared/monetisation.ts`, `paidAccess.ts`, `merch.ts` | Integer paise; tested commission and revenue-share maths |
| Astrology | `src/astro/*` | Reference-tested positions; versioned (`ENGINE_VERSION` 1.0.1, `compat-v1`, `archetype-v1`, `pythagorean-v1`) |

All results carry a version so stored results stay explainable after rules change [code].

## 6. Security architecture

**Authentication:**
- Server sessions with hashed tokens, a 30-day cookie, listed and revocable.
- TOTP with encrypted secrets and single-use recovery codes.
- Lockout after 8 failures in 15 minutes.

**Authorisation layers:**
1. Module gate.
2. `requireAuth`, with suspended and MFA-pending handling.
3. Staff capabilities.
4. Resource scope: circle, org, creator, seller, family permissions.
5. Row ownership checks in handlers.

**Input:** zod on every body and query. Uploads are typed by content, with metadata stripped.

**Browser:** strict CSP, CSRF double-submit, `frame-ancestors 'none'`.

**Secrets:** environment only; a repository secret scan (`scripts/secret-scan.ts`).

**Audit:** security and staff actions go to `audit_logs`, which survive account deletion in pseudonymised form.

**Gaps:** no penetration test; birth data not field-encrypted; draft legal pages [doc, code].

## 7. Testing architecture

| Layer | Tool | Scope | Current result |
|---|---|---|---|
| Unit | Vitest | Pure engines, 3D helpers, tokens (36 files) | Part of 514/514 [test] |
| Integration | Vitest + PGlite | `tests/integration/harness.ts` boots the real Fastify app on a fresh database and drives HTTP (42 files) | Part of 514/514 [test] |
| End to end | Playwright on Edge | `scripts/e2e-server.ts` serves a production build on port 4410. 48 spec files, projects desktop, mobile (Pixel 7), widths, perf, legacy | Smoke and Journey A 5/5 [test]. Full suite in groups on 2026-12-04 [hist] |
| Static | tsc, eslint, secret scan | Whole repository | Pass on 2026-12-04 [hist] |

**CI** (`.github/workflows/ci.yml`): on pushes and pull requests to `main` and `product-evolution`, runs `npm ci`, typecheck, lint and Vitest against a `postgres:16` service (`TEST_DATABASE_URL`) [code]. CI passed on real PostgreSQL 16 on 2026-11-29 for commit `807f3c5` (the current branch tip) and for the `main` merge `656ffac`: typecheck, lint and the full Vitest suite all succeeded (GitHub Actions runs 46301253034 and 46301275863, read through the public GitHub API on 2026-12-08) [hist]. The uncommitted work in the tree (38 files) has not been through CI.

**Not present:** coverage measurement, Playwright in CI, load testing, contract tests against Razorpay or S3 [obs].

## 8. Deployment topology (defined, not yet live)

```mermaid
flowchart LR
  GH[GitHub repo] -->|main may auto-deploy| R[Render web service\nrender.yaml]
  R --> PG[(Supabase PostgreSQL)]
  R --> S3[(S3-compatible bucket)]
  R --> SMTP[SMTP provider]
  ACT[GitHub Actions cron.yml] -->|cron tick| R
```

**Alternatives:** `Dockerfile` and `docker-compose.yml` (app plus Postgres). Build: `npm run build` (Vite, then esbuild bundles server, migrate and seed into `dist/server`). Start: `node dist/server/main.js`.

**Status [doc]:**
- Not deployed from this branch.
- The Supabase project was hibernated.
- The runbook is `NAKSHATRA_DEPLOYMENT_RUNBOOK.md`.

## 9. Architectural strengths and risks

**Strengths [obs]:**
- One typed code base; shared pure domain logic.
- Every rule is versioned and deterministic.
- A module registry contains the pivot.
- Idempotent ledgers.
- Integration tests through the real HTTP stack.
- Configuration refuses unsafe production setups.

**Risks [obs]:**

| Risk | Note |
|---|---|
| Single process | Scheduler, API and static files share one Node process; it scales horizontally thanks to the lease |
| Polling | Polling costs grow with active games |
| Search | `ILIKE` search won't scale without an index |
| Legacy surface | 132 legacy routes and their tables remain |
| External integrations | Hand-written integration clients (SigV4, Razorpay) are untested against the real services |
| PostgreSQL | Verified in CI for the committed code (2026-11-29); not on this machine, and not for the uncommitted work |

**[rec]:** run the integration suite against PostgreSQL 16 (`TEST_DATABASE_URL`); add trigram indexes before opening search to a large audience; decide whether to delete or extract the legacy modules.
