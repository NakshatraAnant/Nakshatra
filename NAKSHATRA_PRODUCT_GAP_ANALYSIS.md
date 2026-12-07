# Nakshatra product gap analysis

_2026-12-05. Every gap below was checked against the code on this date. **Labels:**_
- _**[code]** verified in code_
- _**[doc]** documentation claim_
- _**[test]** 2026-12-05 run_
- _**[obs]** engineering judgement_
- _**[rec]** recommendation_

_Effort is a rough engineering size, not a promise:_
- _**S**: up to 2 days_
- _**M**: up to 2 weeks_
- _**L**: more than 2 weeks, or needs an outside party_

_Severity:_
- _**Critical** blocks a public launch_
- _**High** before launch_
- _**Medium** before growth_
- _**Low** when convenient_

## 1. Launch blockers

These are mostly owner actions, not code.

| # | Gap | Severity | Evidence | What closing it takes | Effort |
|---|---|---|---|---|---|
| G1 | No email delivery provider | Critical | `config.ts:117` refuses the dev mailbox in production; verification email needs SMTP [code] | Choose a provider; set `MAIL_TRANSPORT=smtp`, `SMTP_URL`, `MAIL_FROM`; send one real verification | S + owner |
| G2 | No production database | Critical | Never reached from here; Supabase project hibernated [doc] | Restore or create the database, run migrations, follow `docs/DEPLOY_RENDER_SUPABASE.md` | S + owner |
| G3 | Legal pages are drafts | Critical | `/legal/terms` and `/legal/privacy` say "Draft for review" (`pages/misc.tsx`) [code] | Legal review: DPDP Act, user-generated content, pseudonymity, referrals, 18+ | L (outside) |
| G4 | No security assessment | High | No penetration test report in the repository; none is claimed [doc] | Independent test focused on invite tokens, pen-name boundaries, game endpoints, webhooks and postbacks | L (outside) |
| G5 | Uncommitted work not yet tested on real PostgreSQL | Medium | Local tests use PGlite (`tests/integration/harness.ts:28`). CI passed on real PostgreSQL 16 on 2026-11-29 for commit `807f3c5` (the current branch tip) and for the `main` merge `656ffac`: typecheck, lint and the full Vitest suite all succeeded (GitHub Actions runs 46301253034 and 46301275863, read through the public GitHub API on 2026-12-08) [hist]. The uncommitted work in the tree (38 files) has not been through CI. | Commit and push; CI then runs it on PostgreSQL 16 | S |
| G6 | Large uncommitted change set | High | 38 modified files and 19 new paths before this report [code: `git status`] | Review, commit in logical pieces, decide the release scope | S |
| G7 | Support and grievance contact not chosen | High | [doc] `NAKSHATRA_REMAINING_WORK.md` O9 | Owner picks an address; it appears on the terms page and in emails | S |

## 2. Product gaps

| # | Gap | Severity | Evidence | Notes | Effort |
|---|---|---|---|---|---|
| P1 | No live payments | High, only if paid items launch | Simulator only; Razorpay adapter never called live; production refuses the simulator (`config.ts:104`) [code] | Razorpay test keys first, then the live webhook | M + owner |
| P2 | No push notifications | Medium | `PUSH_PROVIDER` declared, unused [code] | Web Push with VAPID keys needs no vendor | M |
| P3 | No realtime updates | Low now | Games and messages poll [code] | Server-sent events would cover games; add once usage is measured | M |
| P4 | No social sign-in | Medium | Email and password only [code] | Google sign-in would reduce sign-up friction; needs a privacy review | M |
| P5 | No payouts for creators, circle owners or experts | Medium | Earnings held in a ledger; admin "mark paid" only (`admin.ts:287-321`) [code] | Needs KYC and a payout provider | L |
| P6 | Expanded Identity Report and card packs can't be sold | Medium | Revenue models 6 and 15 are `ready` but need P1 [code] | Unlocks automatically once P1 is done | — |
| P7 | Experiments half-built | Low | `experiment_assignments` read (`admin.ts:664`) but never written [code] | Build assignment, or remove the view | S |
| P8 | Search is substring-only | Medium at scale | `ILIKE '%q%'` (`account.ts:190`) [code] | Add `pg_trgm` indexes or full-text search | S–M |
| P9 | Age gate is self-declared | Medium (legal) | zod literal `confirmAdult: true` (`auth.ts:28`) [code] | Depends on the legal advice in G3 | M |
| P10 | No in-app support chat | Low | Ticket system only (`account.ts:242-268`) [code] | Tickets may be enough at launch | — |
| P11 | Native apps | Low | Responsive web only [code] | Could install as a web app; there is no manifest or service-worker strategy beyond what exists [obs] | L |
| P12 | Business modules off | Business decision | ads, partners, orgs, merch default off (`modules.ts:35-47`) [code] | Each needs contracts, stock, a courier or a sales motion first | — |

## 3. Privacy and security gaps

| # | Gap | Severity | Evidence | Recommendation [rec] | Effort |
|---|---|---|---|---|---|
| S1 | Birth date, time and place in plain columns | Medium | `birth_profiles`; not in `reencrypt.ts:10` targets [code] | Decide with counsel. Field-encrypt `birth_time` and the coordinates at least; the chart cache would need review | M |
| S2 | CSP allows inline styles | Low | `styleSrc 'unsafe-inline'` (`app.ts:75`) [code] | Needed for theme variables; a nonce strategy would remove it | M |
| S3 | Hand-written S3 SigV4 and Razorpay clients | Medium | Tested against published examples and doubles only [code, test] | Run once against a test bucket and Razorpay test mode | S each |
| S4 | No coverage measurement | Low | No coverage configuration [code] | Add `vitest --coverage` to find untested branches | S |
| S5 | `drizzle-kit` development advisories | Low | [doc] REMAINING_WORK E5 | Wait for an upstream fix | — |

## 4. Engineering gaps

| # | Gap | Severity | Evidence | Fix | Effort |
|---|---|---|---|---|---|
| E1 | Game seat race | Low | `play.ts:212` counts outside a locked transaction [doc, code] | `SELECT … FOR UPDATE` on the session row | S |
| E2 | Referral cap approximate under concurrency | Low | [doc] REMAINING_WORK E3 | Lock the referrer's referral rows when approving | S |
| E3 | Untested flows | Low–Medium | No test found for: session list and revoke, change password, notification preferences, support tickets, search history, profile history, client error beacon, backup and restore [code, by search] | Add integration tests | S–M |
| E4 | Per-game scoring edge cases | Low | Games are exercised through the session API; no per-game unit tests [code] | Table-driven tests per `GameDefinition` | M |
| E5 | 132 legacy routes kept | Medium | Dating, matchmaking, experts, learning, weddings, marketplace, community, messages [code] | Delete, or move to a separate package, once the pivot is final | M–L |
| E6 | One uninterrupted e2e run missing | Medium | All specs passed on 2026-12-04, but in groups; one flaky spec under load [hist]. 2026-12-05 smoke 5/5 [test] | Run `npm run test:e2e` on an unloaded machine or in CI | S |
| E7 | CI has no browser tests or secret scan | Low | `ci.yml` runs `npm ci`, typecheck, lint and Vitest (on PostgreSQL 16) [code]; Playwright and `audit:secrets` run only by hand | Add the secret scan and the smoke e2e to CI | S |
| E8 | Observability | Medium | pino logs, audit log, admin performance view; no alerting or APM [code] | Pick a log drain and uptime alerting at deploy time | S–M |
| E9 | Desktop landing INP during 3D setup | Low | 400 ms median [hist]; owner decision pending | Make the emblem opt-in on desktop, or defer it further | S |
| E10 | Overlapping status documents | Low | `docs/*` plus root `NAKSHATRA_*` files make overlapping claims [code] | Keep one current status file; archive the rest | S |

## 5. Business and evidence gaps

These can't be closed in code.

| # | Gap | Evidence |
|---|---|---|
| B1 | No usage, retention or revenue data | None in the repository; no claims made |
| B2 | Pricing is unvalidated | ₹99 and ₹29 set in the seed only (`db/seed.ts`) |
| B3 | Archetype names not checked for trademarks | [doc] REMAINING_WORK O7 |
| B4 | Personality model not psychometrically validated | Stated in code (`personality.ts:18-19`) and on the methodology page; offsets fitted on simulated data only |
| B5 | Content moderation staffing | Tools exist (reports, appeals, circle moderation); the operating model is undefined [obs] |

## 6. Suggested order [rec]

1. **G6** Commit the work.
2. **G5** Push the work so CI tests it on PostgreSQL 16.
3. **E7** Add the secret scan and smoke e2e to CI.
4. **G1 + G2** SMTP and a database, then deploy to a test environment.
5. **G3 + S1 + P9** Legal review, including the birth-data and age decisions.
6. **G4** Penetration test.
7. **P1** Payments, if paid items are in the launch scope.
8. **P8, E1, E2, E3** Hardening.
9. **E5** Remove the legacy modules.

## 7. What is *not* a gap

These are deliberate design choices, and the code enforces them:
- No AI features: the privacy policy promises "No AI".
- No escrow or checkout in the circle market.
- No ad profiling: contextual only, HMAC viewer keys.
- No engagement-maximising feed.
- No real-money prediction market: play points only.
