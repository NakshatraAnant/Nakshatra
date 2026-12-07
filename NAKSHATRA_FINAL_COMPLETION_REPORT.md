# Nakshatra: final completion report

_2026-12-04, branch `product-evolution`. Facts in this report come from the code and from commands run on this date. Test numbers are in `NAKSHATRA_TEST_RESULTS.md`._

## 1. Product overview

Nakshatra is a personality-led social app for adults in India. A member:
- takes a 20-statement assessment and gets one of 24 archetypes
- posts short Thought Drops, optionally under a pen name
- joins private circles with people they know
- plays turn-based social games and answers daily prompts
- earns points, ranks and cosmetic rewards

Astrology (Cosmic ID) is an optional second path that calculates real birth charts. Paid items, memberships, creator tips and circle passes all go through one payment boundary. Locally that boundary uses a clearly labelled simulator; in production it is off until Razorpay keys are added.

## 2. Feature inventory (verified present in code)

| Area | What exists |
|---|---|
| Size | 41 server modules, 575 API routes, 127 web routes, 192 tables, 32 migrations |
| Identity Studio | Assessment (personality-v2, v1 kept), resume, deterministic scoring with confidence and blends, 24 archetypes, labels, pen names, card styles, share cards, public identity page with per-field visibility, community-derived signals from Archetype Showdown |
| Astrology | Birth details with historical time zones, and Bombay/Calcutta/local mean time before 1956. Vedic and Western charts (astronomy-engine), compatibility, daily sky, moon phases, tithi, nakshatra |
| Social | Thought Drops (text, poll, photo, voice), replies with depth limit, reactions, saves and collections, search, ranking without author signals for pen-name posts, follows, mutual-follow connections, close friends, blocks, mutes, reports, edits, deletion, stories, messaging with requests |
| Circles | Create, invite links (hashed, 7-day expiry, 20 uses, revocable), roles, private feed, channels, members-only tiers (free and paid), events with repeats and paid tickets, moderator dashboard, market (sell, swap, free, wanted), recaps, activation |
| Play | One engine, 12 games: Who Said It, Pick Your Chaos, Honest Vote, One-Line Confessions, Archetype Showdown, Friend Decoder, This or That, Plot Twist, Hot Take Arena, Prediction Market (play points only), Memory Lane (consent-gated), Compatibility Lab. Also quizzes, async tournaments and season leaderboards |
| Rituals and progress | Daily and circle rituals (non-repeating selection), XP ledger with unique keys, ranks, achievements, quests, streaks, collectibles, seasons |
| Referrals | Codes and links, activation rule (verified email + identity + one social action within 30 days), alias detection, monthly cap with held queue, history |
| Commerce | Products and variants, orders, entitlements (₹29 card style pack, ₹99 expanded identity report), memberships (Plus, Duo, Student, Founding), creator tips and unlocks, circle passes, event tickets, refunds, disputes, gifts, COD merch (module off) |
| Organisations | Staff-created workspaces, seats, domain invites, org-only circles, aggregate-only team insights (minimum 5 people) |
| Admin | Users, moderation queues, appeals, verification, refunds and disputes, orders, products, feature flags, platform settings, analytics and funnels, launch readiness, performance, audit log, privacy requests |
| Privacy | Data export, account deletion (removes data across features), encrypted journal, retention jobs, redacted logs |
| Providers | Payments (simulator / Razorpay / none), email (dev mailbox / SMTP), storage (local / S3), cron tick endpoint for hosts that sleep. Video and push report themselves as not integrated |

## 3. Work completed in this pass

This pass was an adversarial audit of the riskiest paths: money, rewards, authorization, games and edits. Each fix below has a regression test. The market test was confirmed failing before its fix. The timeline and tier edits are covered through the shared `parsePatch` unit test rather than their own integration tests.

### Bugs fixed

| # | Problem (user-visible effect) | Cause | Fix | Test |
|---|---|---|---|---|
| 1 | **Edits silently reset other fields** in five places:<br>• renaming an announcements channel turned it into a discussion channel anyone could post in<br>• renaming a public collection made it private<br>• editing a tier reset its colour and description<br>• editing a timeline entry wiped its text and tags<br>• "Mark as done" on a for-sale listing was refused (before that change, it wiped the price) | Zod 4's `.partial()` still applies `.default()`s, so fields that weren't sent arrived as their defaults and were written | New `parsePatch` helper (`src/server/lib/http.ts`) keeps only the fields the client sent; used by all five PATCH routes. Same bug class as the earlier offering and campaign fixes | `src/server/lib/http.test.ts`, `circle-spaces`, `collections`, `circle-market` integration tests |
| 2 | Accepting a second buyer on a reserved listing returned 400 instead of "You've already accepted someone" (409) | New check ran before the duplicate check | Reordered; re-accepting the same person is harmless | `circle-market.test.ts` (was failing) |
| 3 | A retried checkout could reopen a purchase for a cancelled or started event, an archived tier, an unlisted offering, or a creator who switched tips off | `resumeCheckout` ran before those checks | Resume now runs after the validity checks and before only the checks the first attempt's own pending row would trip (capacity, daily cap, already owned). Expired checkouts are refused (409) | `creators.test.ts` retry test |
| 4 | Someone removed or banned from a circle could still open that circle's games and read members' answers | `loadSession` accepted any past participant | Circle games need current membership | `production-audit.test.ts` |
| 5 | A game stalled after a player or the host was removed from the circle | Removed players still counted as active; the host stayed host | Removed players no longer count; hosting passes to a remaining player | same test |
| 6 | A friend whose last activation step was adding birth details didn't credit the referrer until the referrer happened to open their invite page | The birth-details route didn't re-check the referral | Re-checked inside the same transaction | `social.test.ts` |
| 7 | Referrals held by the monthly cap waited forever unless someone opened a page; the terms promise a review the next month | No scheduled job | `releaseHeldReferrals` scheduler job, skipping referrers still at their cap. Exactly one XP award, guaranteed by the ledger key | `social.test.ts` |

### Uncommitted work found and kept (reviewed, tested)
- **Retry-safe checkouts** for subscriptions, tier passes, tickets, unlocks and tips.
- **Org removals:** circles owned by someone leaving or removed pass to the org owner or the removing admin.
- **Org join:** a pending org-circle join request becomes membership.
- **Gift claims:** run in a savepoint so a failed claim can't undo a payment.
- **Market edits:** follow the same price and condition rules as creating a listing.

### Content
- Terms of use gained an **Inviting friends** section that describes exactly what the code does. It still carries the "Draft for review" banner.

## 4. Architecture

No rebuilds: the existing architecture (one Fastify app, module-per-feature, shared services, one payment boundary, one game engine, idempotent XP ledger) is sound, and the audit found no structural defects. The one new shared abstraction is `parsePatch`, which removes a recurring bug class instead of fixing instances one by one.

## 5. Security

Checked in this pass:
- **Auth on every route:** a scripted check of all 575 routes found every one that skips the standard check is either public by design or uses its own guard (seller, creator, local-only mailbox, HMAC-signed postback).
- **Buyer-set prices:** no route takes a price from the buyer.
- **XP and referral rewards:** can't be issued twice (unique ledger keys).
- **Circle content:** now closed to removed members (fix 4).

Earlier passes covered pen-name boundaries, invite tokens, refunds, webhooks, CSRF, rate limits and log redaction (`docs/PRODUCTION_AUDIT_2026-11-24.md`). No penetration test or certification is claimed; see `NAKSHATRA_REMAINING_WORK.md`.

## 6. Database

No schema change was needed. 32 migrations, additive only. The fixes above stop real data loss from partial edits. Concurrency (row locks) is only provable on real PostgreSQL (remaining item O5).

## 7. UX

Checked in the browser on 2026-12-04, signed out:
- landing page, including at 375 px with no horizontal overflow
- the full 20-question assessment and the archetype result with its 3D reveal
- protected-route redirect to sign-in
- no console errors

Signed-in pages were covered by the Playwright suite (see test results), not by hand in this pass.

## 8. Performance

Not changed in this pass. The last measurements are in `docs/3d-report/perf.json`, and Admin → Performance shows them live. three.js stays in its own lazy chunk.

## 9. Testing

See `NAKSHATRA_TEST_RESULTS.md` for every command and count. Summary:
- typecheck: pass
- lint: 0 findings
- secret scan: clean
- build: pass
- Vitest: 491/491 across 75 files (final run, every change in place)
- Playwright: all 58 passed across three runs. Four specs (tournament, close friends, Collaborative Drop, reduced motion) were out of date after the 29–30 November mutual-follow and design changes; their setup was updated, and no assertions were removed. Close friends failed once under load and then passed on its own.

## 10. Operational readiness

`NAKSHATRA_DEPLOYMENT_RUNBOOK.md` covers:
- setup and configuration
- migrations, release and rollback
- verification and scheduled work
- monitoring, backup and recovery
- troubleshooting

## 11. Assessment

The product is functionally complete for its intended launch scope, and its core rules are enforced on the server and covered by tests. This pass found and fixed seven real defects. The most serious was a bug class that silently changed members' settings, including making a public collection private and opening announcements channels to everyone.

What stands between this code and a public launch is owner work, not engineering:
- an SMTP account
- legal review and a grievance contact
- a reachable production database
- Razorpay keys, if paid items launch
- a real-PostgreSQL test run and a penetration test
