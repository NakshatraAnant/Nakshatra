# Nakshatra: remaining work

_Updated 2026-12-04. Every item was checked against the code on this date. Severity: **Critical** blocks a public launch; **High** should be done before launch; **Medium** before growth; **Low** when convenient._

## Owner actions (engineering can't do these)

| # | Item | Severity | Depends on | Exact action |
|---|---|---|---|---|
| O1 | Real payments | Critical (only if paid items launch) | Razorpay account | Create Razorpay test keys, set `PAYMENT_PROVIDER=razorpay`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, add the webhook (see `NAKSHATRA_DEPLOYMENT_RUNBOOK.md`), then run one test purchase per paid purpose. Until then, paid items run only in the labelled simulator (development) or are switched off. |
| O2 | Email delivery | Critical | SMTP account | Set `MAIL_TRANSPORT=smtp`, `SMTP_URL`, `MAIL_FROM`. Production refuses the dev mailbox, so sign-up verification can't work without this. |
| O3 | Legal review | Critical | A lawyer | Review `/legal/terms` and `/legal/privacy` (`src/web/pages/misc.tsx`). Both are marked "Draft for review" in the app. Cover DPDP readiness, user-generated content, pen names, referrals, refunds and the 18+ rule. Publish a grievance officer name and contact address, which Indian intermediary rules require. The terms say one will be published before launch. |
| O4 | Production database | Critical | Supabase owner | Restore the hibernated Supabase project "Nakshatra" (or create one) and follow `docs/DEPLOY_RENDER_SUPABASE.md`. It has never been reachable from here, so its schema, RLS and storage are unaudited. |
| O5 | Real-PostgreSQL test run | High | A PostgreSQL 16 server (or WSL 2 + Docker) | `TEST_DATABASE_URL=postgres://… npm test`. Tests here use embedded PGlite, which runs one statement at a time, so row locks (`SELECT … FOR UPDATE` on game rounds, refunds and payments) have never been tested under real concurrency. |
| O6 | Independent penetration test | High | A security firm | Focus on invite tokens, pen-name boundaries, game-state endpoints, payment webhooks and the partner postback. No security certification is claimed. |
| O7 | Trademark check | Medium | Counsel | Archetype names and the brand. |
| O8 | Push to GitHub and deploy | High | Repository access | `main` exists on GitHub (NakshatraAnant/Nakshatra) and may auto-deploy, so merging `product-evolution` into it is a release decision for the owner. |
| O9 | Grievance and support inbox | High | Owner | Choose the address shown on the terms page and in emails. |

## Engineering items

| # | Item | Severity | Cause | Exact action |
|---|---|---|---|---|
| E1 | One uninterrupted Playwright run, and a flaky spec | Medium | All 58 tests passed on 2026-12-04, but across three runs (see `NAKSHATRA_TEST_RESULTS.md`). `s-close-friends-collections` failed once under load ("element not found" after 15 s) and passed on its own. | With nothing else running: `npm run build`, then `npm run test:e2e`. If close friends fails again, check that the close-friends list refreshes after a new mutual follow. |
| E2 | Join race on game seats | Low | `POST /play/sessions/:id/join` counts players outside a transaction, so two simultaneous joins can exceed `maxPlayers` by one. | Lock the session row (`SELECT … FOR UPDATE`) in a transaction around the count and insert. Only matters for real concurrency (see O5). |
| E3 | Monthly referral cap is approximate under concurrency | Low | Two activations at the same instant can both see room under the cap. XP itself can't be awarded twice (unique ledger key). | Lock the referrer's referral rows while counting, once real PostgreSQL is available. |
| E4 | Paid circle earnings follow the current owner | Low (product decision) | When an org circle passes to a new owner (removal or leaving), future tier and ticket income goes to the new owner. Past held income stays with the original owner. | Confirm this is wanted; if not, store the payee on each purchase. |
| E5 | `drizzle-kit` advisories | Low | Development tool only; npm's only fix is a breaking downgrade. | Revisit when drizzle-kit releases a fix. Production dependencies have no known advisories. |
| E6 | Realtime transport | Low (by design) | Games and chat poll every few seconds. | Add WebSocket/SSE only if measured usage needs it. |
| E7 | Push notifications | Medium | No provider integrated; in-app notifications only. The UI says so. | Choose a provider (Web Push with VAPID keys needs none), add an adapter behind `PUSH_PROVIDER`. |
| E8 | Object storage in production | Medium | `STORAGE_DRIVER=s3` exists but has never run against a real bucket. | Set the `S3_*` variables against a test bucket and upload, read and delete one photo. |

## Deliberately not built (would need a provider, licence or product decision)

- **AI features.** No feature uses a language model, and the privacy policy promises "No AI". Every personality, astrology, ranking and game result comes from deterministic, tested code. Adding a model would contradict a published commitment, so it needs a product decision and a policy change first.
- Creator payouts and real settlement (needs KYC and a payout provider). Held earnings are recorded in a ledger only.
- Market escrow and payments (needs a licensed escrow provider).
- Self-serve ad billing.
- Creator memberships, workshops and newsletters (need recurring billing or scheduling).
- 3D: rigged avatars, WebGPU, a GLB/KTX2 pipeline (no model assets exist), measurements on real phones.

## Fixed in this pass (no longer remaining)

See `NAKSHATRA_FINAL_COMPLETION_REPORT.md` → "Work completed in this pass".
