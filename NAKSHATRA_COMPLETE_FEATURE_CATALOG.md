# Nakshatra complete feature catalogue

_2026-12-05. Branch `product-evolution`, including uncommitted changes. Built by reading the code. The companion documents are `NAKSHATRA_API_CATALOG.md` (all 575 routes), `NAKSHATRA_ROUTE_AND_SCREEN_CATALOG.md` (all 127 screens) and `NAKSHATRA_DATABASE_DICTIONARY.md` (all 192 tables)._

## How to read this

**Status codes** (from the due-diligence brief):

| Code | Meaning | Rule used here |
|---|---|---|
| **FV** | Fully implemented and verified | Server code, a screen, and at least one automated test that exercises the feature through the API or the browser. The test ran in the 2026-12-05 Vitest run, or in the 2026-12-04 Playwright runs (historical) |
| **IV** | Implemented, not fully verified | Server and screen exist, but no test exercising this specific behaviour was found |
| **P** | Partially implemented | Works for part of the stated scope; the missing part is named |
| **FE** | Frontend only | A screen or control with no server behaviour behind it |
| **BE** | Backend only | Server behaviour with no screen that uses it |
| **PD** | Placeholder or demo | Works only in simulation or with sample data |
| **DOC** | Planned or documented only | Described in documents or definitions; no working code path |
| **DEP** | Deprecated or unused | A legacy module, off by default and outside the current direction; code and tests remain |
| **BR** | Broken | Observed failing |
| **CV** | Cannot verify | Depends on an external service or device not available here |

**Evidence labels** used in notes: _verified implementation_ (read in code), _current test_ (2026-12-05 run), _historical test_ (earlier documented run), _documentation claim_, _engineering observation_.

Test file names refer to `tests/integration/*.test.ts` (Vitest with embedded PGlite), colocated `src/**/*.test.ts` unit tests, and `e2e/*.spec.ts` (Playwright on Edge).

---

## A. Authentication and account security

| ID | Feature | Status | Evidence (code) | Tests | Notes |
|---|---|---|---|---|---|
| A1 | Email and password sign-up with 18+ confirmation and terms acceptance | FV | `modules/auth.ts:98`; age and terms checks are zod literals at `auth.ts:28-29` | `core.test`, e2e `a-new-user` | Adult-only product. The 18+ check is self-declared; there is no age verification |
| A2 | Password hashing | FV | `lib/crypto.ts:10`, scrypt with a per-password salt and NFKC normalisation | Every sign-in test | |
| A3 | Sign-in with lockout after 8 failures in 15 minutes | FV | `auth.ts:142-149`, counted from `audit_logs` | `security-regressions.test` | Plus a per-route limit of 10 per minute (`auth.ts:91`) |
| A4 | Server sessions (`nk_session`, 30 days, token stored hashed) | FV | `auth.ts:48-52`, `lib/auth.ts` `resolveSession` | All authenticated tests | |
| A5 | List and revoke own sessions | IV | `auth.ts:252`, `auth.ts:262` | none found | Screen in Settings → Security |
| A6 | Email verification | FV | `auth.ts:187`, `auth.ts:202` | `smtp.test`, `production-audit.test` | Real delivery needs SMTP (CV in production) |
| A7 | Forgot and reset password | FV | `auth.ts:210`, `auth.ts:221` | `production-audit.test`, e2e `smoke` | |
| A8 | Change password | IV | `auth.ts:239` | none found | |
| A9 | TOTP two-factor authentication (set up, enable, disable) | FV | `auth.ts:271-314`; secret encrypted with `encryptField` | `core.test`, `mfa-recovery.test`, `security-regressions.test` | |
| A10 | Single-use MFA recovery codes | FV | `services/mfaRecovery.ts`, `auth.ts:15` | `mfa-recovery.test`, e2e `n-recovery` | |
| A11 | New sign-in security notification | IV | `auth.ts:171` | indirect | In-app, plus email when SMTP is configured |
| A12 | CSRF double-submit protection | FV | `app.ts:114-130` | `security-regressions.test` | |
| A13 | Staff roles and capabilities | FV | `lib/auth.ts` `STAFF_CAPABILITIES`, `requireCapability` | `ops.test`, `journeys.test` | Roles: admin, moderator, support, expert, creator, vendor, seller |
| A14 | Suspended-account handling | FV | `requireAuth(req, {allowSuspended})`; appeals (`account.ts:280-287`) | `core.test` (appeals) | |
| A15 | Social sign-in (Google and others) | DOC | none | none | Not built |

## B. Onboarding

| ID | Feature | Status | Evidence | Tests | Notes |
|---|---|---|---|---|---|
| B1 | Onboarding flow (handle, name, interests, optional birth details) | FV | `/onboarding` route, `pages/auth.tsx`; `requireOnboarded` gate in `routes.tsx` | e2e `a-new-user`, `j-discover`, `k-social`, `mobile` | |
| B2 | Unique handle generation from the display name | FV | `auth.ts:38` | `core.test` | |
| B3 | Activation tracking (assessment, first social action, circle) | IV | `services/activation.ts` | indirect through `referrals` | Feeds referral approval |
| B4 | Starter content and recommendations for new members | IV | `services/content.ts`, `pages/home.tsx` | e2e `a-new-user` (renders) | |
| B5 | First-visit cinematic film | FV | `three/intro.tsx`, `pages/landing.tsx` | e2e `z12-cinematic-intro`, `intro.test` | Skippable; plays once |

## C. Identity Studio (the 24 archetypes)

| ID | Feature | Status | Evidence | Tests | Notes |
|---|---|---|---|---|---|
| C1 | 20-statement assessment on 5 dimensions | FV | `shared/personality.ts:37-58` | `personality.test`, `features.test`, e2e `a-new-user` | Likert 1–5; at least 15 answers needed (`personality.ts:183`) |
| C2 | personality-v2 scoring (cosine similarity plus calibrated offsets, strength, margin, blend) | FV | `personality.ts:294-318`, offsets `:246-271`, thresholds `:273-282` | `personality.test` | Deterministic. Offsets were fitted offline to a simulated population (`scripts/assessment-distribution.ts`), not to user data |
| C3 | Answer-quality checks (straight-lined, near centre, low variance, patterned, inconsistent, incomplete) | FV | `personality.ts:125-156` | `personality.test` | Weak answer sheets get "inconclusive" or "low" confidence instead of a confident label |
| C4 | personality-v1 kept for auditing stored results | FV | `personality.ts:187-213` | `personality.test` | |
| C5 | Anonymous preview before sign-up (`/personality`) | FV | `studio.ts:87` `POST /personality/preview` (no guard) | e2e `sweep`, `perf` | |
| C6 | Save the result and view own identity | FV | `studio.ts:94`, `studio.ts:111` | `features.test`, `sharing.test` | Awards `assessment_completed` (50 XP, once) |
| C7 | Identity timeline across retakes | FV | `studio.ts:204` | `features.test` | |
| C8 | Self-chosen identity labels (31) | FV | `personality.ts:327-333`, `studio.ts:133` | `features.test` | Shown as "you said" |
| C9 | Public identity page and share links | FV | `studio.ts:170`, `:236-283`; `/i/:handle`, `/s/:slug` | `sharing.test` | Revocable share slugs |
| C10 | Identity card styles (earned and paid) | FV | `shared/gamification.ts:157-162`; unlock is checked on the server | `paid-access.test`, e2e `z3-avatar-paid` | Paid styles need payments enabled (see L) |
| C11 | 24 data-driven 3D archetype worlds and identity reveal | FV | `three/archetypeWorlds.ts`, `three/identity.tsx` | `archetypeWorlds.test`, e2e `z6-identity-universe` | 2D fallback when there is no WebGL |
| C12 | Expanded Identity Report (₹99 product, 20 sections) | PD | Product in `db/seed.ts`; revenue model 6 `ready` (`shared/monetisation.ts:47`) | `journeys.test` (simulator checkout) | Buyable only through the payment simulator unless Razorpay is configured (CV) |
| C13 | Simulated reference distribution ("how common is your result") | FV | `modules/insights.ts` (deterministic simulated population) | `features.test` | Labelled as simulated, not real members |
| C14 | Avatar builder | FV | `profile.ts:203-210`, `pages/avatarCreator.tsx`, `three/avatarFigure.tsx` | `avatar.test`, e2e `z3-avatar-paid` | |
| C15 | Theme studio (appearance, motion, sound, haptics, 3D quality) | FV | `pages/themeStudio.tsx`, `shared/appearance.ts` | `appearance.test`, e2e `z2-theme-studio`, `z13` | Haptics unit-tested only (CV on a device) |

The 24 archetypes, with their prototype vectors, are listed in the master report §7.

## D. Astrology (optional Cosmic ID)

| ID | Feature | Status | Evidence | Tests | Notes |
|---|---|---|---|---|---|
| D1 | Birth profile with time precision and pre-1956 Indian time standards | FV | `profile.ts:152-165`, `astro/time.ts:18-29` | `birth-time-standard.test` | Bombay, Calcutta or local mean time before 1956 |
| D2 | Place search and time-zone lookup | FV | `profile.ts:142-147` (all-the-cities, geo-tz) | `core.test` | |
| D3 | Vedic chart (sidereal, Lahiri by default, whole-sign houses) | FV | `astro/index.ts:55`, `astro/chart.ts:73`, `astro/ayanamsa.ts` | `reference.test`, `rules.test` | Ephemeris from astronomy-engine |
| D4 | Western chart (tropical, Placidus) | FV | `astro/index.ts:73`, `astro/houses.ts:74` | `reference.test` | |
| D5 | Nakshatras, dignities, nodes (true or mean) | FV | `astro/constants.ts:112`, `chart.ts:12`, `ephemeris.ts:84` | `rules.test` | |
| D6 | Cosmic ID (element and modality archetype from the chart) | FV | `astro/archetype.ts:53`, `modules/discover.ts` | `archetype.test`, `discover.test` | Share cards omit sidereal longitudes so a birth moment cannot be reconstructed |
| D7 | Panchang, festivals and muhurat | FV | `astro/vedic/panchang.ts`, `festivals.ts`, `muhurat.ts` | `reference.test`, `rules.test`, `core.test` | |
| D8 | Calendar with month view and ICS export | FV | `modules/astro.ts` (calendar month, festivals, `export.ics`) | `core.test`, e2e `smoke` | Public |
| D9 | Moon phases | FV | `ephemeris.ts:116-120` | `robustness.test` | |
| D10 | Numerology (Pythagorean) | FV | `astro/numerology.ts:38` | `rules.test` | |
| D11 | Bonds (two-person compatibility with consent) | FV | `modules/bonds.ts`, `astro/compatibility.ts:103` | `journeys.test`, e2e `b-relationship`, `i-privacy` | Each side's chart is only used if that person permits it |
| D12 | Daily briefing and Today page | FV | `src/content/briefing.ts`, `daily.ts`, `pages/today.tsx` | e2e `smoke` | |
| D13 | Interpretation rules with versioning (staff editable) | FV | `admin.ts:486-493` | `journeys.test` | |
| D14 | Configurable calculation settings (staff) | IV | `admin.ts:509-514` | none found | |

## E. Profiles and social identity

| ID | Feature | Status | Evidence | Tests | Notes |
|---|---|---|---|---|---|
| E1 | Profile with visibility per field | FV | `profile.ts:170-193` | `core.test`, `social.test` | |
| E2 | Profile change history | IV | `profile.ts:193` | none found | |
| E3 | Public member page `/u/:handle` | FV | `profile.ts:259` | e2e `smoke` | Respects visibility and blocks |
| E4 | Avatar photo upload with metadata stripping | FV | `profile.ts:236`, `lib/storage.ts` `stripImageMetadata` | `launch-features.test` | |
| E5 | Follows, follow requests, mutual connections | FV | `social.ts:144-182` | `connections.test` | Connections need a mutual follow (commit 2411240) |
| E6 | Blocks and mutes | FV | `social.ts:193-246` | many (blocks appear in 8 test files) | |
| E7 | Pen name (pseudonym) | FV | set with `PATCH /identity/me` (`studio.ts:133-137`); `social.ts:100-104` | `security-regressions.test` | Ranking ignores author signals for pseudonymous posts (`ranking.ts`) |
| E8 | Location (approximate) | IV | `profile.ts:309-315` | none found | |
| E9 | Role applications (creator, expert, vendor…) | IV | `profile.ts:122-129` | indirect | |

## F. Thought Network (posts and feed)

| ID | Feature | Status | Evidence | Tests | Notes |
|---|---|---|---|---|---|
| F1 | Thought Drops: thought, question, dilemma, confession, prompt | FV | `social.ts:28`, `social.ts:293` | `social.test`, `journeys.test`, e2e `k-social` | |
| F2 | Text, image, voice, poll and Cosmic Card posts | FV | `social.ts:255`, `:273` (image), `:283` (audio) | `launch-features.test`, `journeys.test` (votes) | Voice notes up to 1.5 MB |
| F3 | Pseudonymous posting with a pen name | FV | `social.ts:52-104` | `security-regressions.test` | |
| F4 | Comments and reactions (star, moon, sun, heart) | FV | `social.ts:488`, `:518` | `social.test` | |
| F5 | Ranked feed with explanations | FV | `services/ranking.ts:8-24` (`FEED_WEIGHTS`), `social.ts:399` | `social.test` | Transparent weights; never optimises time spent; at most 3 posts per author |
| F6 | "More like this / less like this" feedback | FV | `social.ts:582` | `social.test` | |
| F7 | Saved posts and collections | FV | `social.ts:563-574`, `modules/collections.ts` | `collections.test`, e2e `s-close-friends-collections` | |
| F8 | Close friends audience | FV | `modules/collections.ts` | `collections.test`, e2e `s-close-friends-collections` | |
| F9 | Collaborative Drops (co-written posts) | FV | `modules/collabs.ts` | `collabs.test`, e2e `z13-studio-collab-motion` | Only connected, unblocked members can be invited |
| F10 | Edit and delete own posts and comments | FV | `social.ts:365`, `:480`, `:555` | `social.test` | |
| F11 | Content reports | FV | `social.ts:768-802` | `journeys.test`, `production-audit.test` | |
| F12 | Stories (24 hours) | DEP | `social.ts:449` | none current | Part of the legacy `community` module |
| F13 | Sponsored cards in the feed | P | `modules/ads.ts` | `ads.test`, e2e `t-ads` | Off by default; no ad billing (see S) |

## G. Circles

| ID | Feature | Status | Evidence | Tests | Notes |
|---|---|---|---|---|---|
| G1 | Create, edit and delete private circles | FV | `circles.ts:40-109` | `features.test`, `circle-spaces.test` | |
| G2 | Invite links with expiry; accept and preview | FV | `circles.ts:122-174` | `features.test`, `orgs.test`, e2e `r-circle-spaces` | Token-addressed public preview |
| G3 | Members, roles, leave and remove | FV | `circles.ts:204-218` | `circle-spaces.test` | |
| G4 | Common ground between two members | FV | `circles.ts:252`, `shared/commonGround.ts` | `features.test` | |
| G5 | Circle feed and weekly recap | FV | `circles.ts:274-290` | `social.test` | |
| G6 | Channels | FV | `circleSpaces.ts:36-79` | `circle-spaces.test`, e2e `r-circle-spaces` | |
| G7 | Paid membership tiers | PD | `circleSpaces.ts:140-235` | `circle-tiers.test`, `paid-access.test`, e2e `w-circle-tiers` | Payment through the simulator or Razorpay. Earnings are held in a ledger; there are no payouts |
| G8 | Circle events, recurring series and tickets | PD | `circleSpaces.ts:300-414`, `services/eventTickets.ts` | `event-tickets.test`, e2e `z4-event-tickets` | Tickets are paid through the simulator; refunds when cancelled |
| G9 | Circle moderation (reports, removal, timeouts, bans) | FV | `circleSpaces.ts:428-535` | `circle-spaces.test` | |
| G10 | Circle market (member listings, no payments) | FV | `modules/circleMarket.ts` | `circle-market.test`, `market.test`, e2e `x-circle-market` | Deliberately has no checkout or escrow |
| G11 | Circle activation reward (3 contributing members) | FV | `XP_RULES.circle_activated` (`gamification.ts:41`) | `progression.test` | |
| G12 | Circle environments (3D) | FV | `components/StarWorlds.tsx` | e2e `z7-star-worlds` | Shows opted-in members only |

## H. Play (social games)

All 12 games are defined in `src/shared/play/engine.ts:440` and share one session engine (`modules/play.ts`: create, join, leave, start, submit, advance, rematch, withdraw). Randomness is seeded and deterministic (`engine.ts:83-99`). Games poll for updates; there is no realtime transport.

| ID | Game | Players | Category | Status | Evidence | Notes |
|---|---|---|---|---|---|---|
| H1 | Who Said It? | 3–12 | guessing | FV | `engine.ts:140` | Asks consent to reuse lines |
| H2 | Pick Your Chaos | 1–20 | opinions | FV | `engine.ts:177` | |
| H3 | The Honest Vote | 3–12 | opinions | FV | `engine.ts:188` | |
| H4 | One-Line Confessions | 2–12 | opinions | FV | `engine.ts:207` | Revealed without names |
| H5 | Archetype Showdown | 3–10 | identity | FV | `engine.ts:218` | Asks consent to share identity |
| H6 | Friend Decoder | 2–8 | guessing | FV | `engine.ts:241` | |
| H7 | This or That (Circle Edition) | 2–20 | opinions | FV | `engine.ts:281` | |
| H8 | Plot Twist | 2–8 | storytelling | FV | `engine.ts:308` | |
| H9 | Hot Take Arena | 3–12 | opinions | FV | `engine.ts:328` | Anonymous verdicts |
| H10 | Prediction Market (play points) | 2–12 | prediction | FV | `engine.ts:352`, `settlePrediction` `:385` | Pretend points only (start with 10); no money |
| H11 | Memory Lane | 3–12 | guessing | FV | `engine.ts:399` | Sources lines from earlier games |
| H12 | The Compatibility Lab | 2–8 | identity | FV | `engine.ts:419` | |
| H13 | Game sessions, reveals, scoring and summaries | FV | `modules/play.ts:160-391` | `features.test`, `progression.test`, `security-regressions.test`, e2e `z8-game-hub` | The engine is exercised in the integration tests through the API, not game by game in unit tests |
| H14 | Tournaments | FV | `modules/tournaments.ts`, `shared/tournament.ts` | `tournaments.test`, `tournament.test`, e2e `p-tournament` | |
| H15 | Member quizzes | FV | `modules/quizzes.ts`, `shared/quiz.ts` | `quizzes.test`, `quiz.test`, e2e `o-quiz-membership` | |
| H16 | Sponsored quiz and quest | P | migration 0028, `modules/ads.ts` | `sponsored.test`, e2e `z5-sponsored-quiz` | No billing |
| H17 | Leaderboard | IV | `/play/leaderboard`, `pages/play.tsx` | e2e `sweep` (renders) | |
| H18 | Seat-limit race when joining | — | `play.ts:212` | — | Engineering observation (from `NAKSHATRA_REMAINING_WORK.md` E2): two joins at the same moment can exceed `maxPlayers` by one |

The per-game rules (`validate`, `reveal`, `score`) are covered as a group by the play integration tests above. **Not every game has its own dedicated test**, so treat each row as FV for the shared engine and session flow, and IV for game-specific scoring edge cases.

## I. Rituals

| ID | Feature | Status | Evidence | Tests | Notes |
|---|---|---|---|---|---|
| I1 | Daily Choice (would-you-rather, aggregate split only) | FV | `shared/rituals.ts:33` | `social.test` | |
| I2 | Daily Thought (private, or post as a Thought Drop) | FV | `rituals.ts:34` | `social.test` | |
| I3 | Micro-challenge | FV | `rituals.ts:35` | `social.test` | |
| I4 | Circle Question (answers unlock after you answer) | FV | `rituals.ts:36` | `social.test` | |
| I5 | Weekly Reflection | FV | `rituals.ts:37` | `social.test` | |
| I6 | Deterministic prompt rotation per period and time zone | FV | `rituals.ts:51-75` (`coprimeStride`, `periodFor`) | `social.test` | |
| I7 | Ritual history | IV | `modules/rituals.ts:121` | none found | |

## J. Gamification and progression

| ID | Feature | Status | Evidence | Tests | Notes |
|---|---|---|---|---|---|
| J1 | XP ledger with 27 rules and idempotent awards | FV | `shared/gamification.ts:15-49`, `lib/rewards.ts` | `progression.test`, `core.test` | Unique (user, rule, source) key prevents double awards |
| J2 | Levels and 5 ranks | FV | `gamification.ts:51-72` | `progression.test` | threshold(L) = 100·(L−1)·L/2 |
| J3 | 28 achievements, each with a constellation | FV | `gamification.ts:87-117` | `progression.test`, `visual.test` | |
| J4 | 12 quests (daily, weekly, one-time) | FV | `shared/progression.ts:27-43` | `progression.test`, e2e `h-progress` | |
| J5 | Vibe check-in (8 vibes) | FV | `progression.ts:47` | `progression.test` | |
| J6 | Season 1 "First Light" with 5 badge milestones | FV | `progression.ts:64-76` | `progression.test` | Runs 2026-11-01 to 2027-01-31. Premium track defined but disabled |
| J7 | Streaks with one grace day a week | FV | `progression.ts:95-117` | `progression.test` | Missing a day never removes anything earned |
| J8 | Challenges, including festival-window challenges | FV | `gamification.ts:132-140`, `modules/journey.ts` | `core.test` | |
| J9 | Collectibles (themes, frames, card styles, badges) | FV | `gamification.ts:144-169` | `progression.test` | |
| J10 | Staff XP reversal (audited) | IV | `XP_RULES.reversal` | indirect | |
| J11 | Achievement gallery (3D) | FV | `three/gallery.tsx` | e2e `z10-showcase-sound` | |

## K. Referrals and gifts

| ID | Feature | Status | Evidence | Tests | Notes |
|---|---|---|---|---|---|
| K1 | Referral code at sign-up | FV | `auth.ts:110` | `sharing.test`, `social.test` | |
| K2 | Approval only after verification, identity and a social action within 30 days | FV | `services/referrals.ts:10-25` | `social.test`, `modules.test` | 100 XP to the referrer; no cash value |
| K3 | Alias detection (canonical email, Gmail dots and +tags) | FV | `referrals.ts:28` | `social.test` | |
| K4 | Monthly cap (default 10, platform setting) with held referrals | FV | `referrals.ts:24-25`; scheduler `heldReferrals` | `social.test` | Cap check is not locked under concurrency (REMAINING_WORK E3) |
| K5 | Gifts (claim links for digital items) | P | `modules/gifts.ts` (4 routes), `services/gifts.ts` | `security-regressions.test` | Gift purchase depends on payments |

## L. Commerce and payments

| ID | Feature | Status | Evidence | Tests | Notes |
|---|---|---|---|---|---|
| L1 | Product catalogue and variants | FV | `modules/commerce.ts` | `journeys.test`, `razorpay.test` | |
| L2 | Checkout and orders | PD | `commerce.ts`, `lib/payments.ts` | `journeys.test`, `paid-access.test` | **Payment simulator** (`dev_simulator`) in development and tests. It is not a payment gateway |
| L3 | Razorpay adapter (order, checkout, verify, signed webhook) | CV | `lib/razorpay.ts`, `modules/index.ts` (registered only when `PAYMENT_PROVIDER=razorpay`) | `razorpay.test` (signature and flow logic with test doubles) | Never run against Razorpay's servers here. Needs keys (owner action) |
| L4 | Idempotent payment webhooks | FV | `lib/payments.ts:135` (`payment_events`) | `core.test`, `razorpay.test` | |
| L5 | Refunds (staff decision) | FV (simulator) | `lib/payments.ts:209`, `admin.ts:270-277` | `paid-access.test`, `razorpay.test` | |
| L6 | Entitlements (product, subscription, event, circle tier) | FV | `services/entitlements.ts` | `paid-access.test`, `memberships.test` | |
| L7 | Membership plans (Plus, student with domain check, join links) | PD | `modules/memberships.ts` (student domains `:1`) | `memberships.test`, e2e `o-quiz-membership` | Plans are `infrastructure` in the revenue catalogue; needs live payments |
| L8 | Discount codes | IV | `admin.ts:402-411` | indirect | |
| L9 | Creator tips (10% platform fee) | PD | `modules/creators.ts`, `shared/creator.ts` | `creators.test` | No payouts |
| L10 | Paid unlocks of creator posts | PD | migration 0026, `shared/paidAccess.ts` | `paid-access.test`, `paidAccess.test` | |
| L11 | Payouts to creators, sellers or experts | P | `admin.ts:287-321` (generate, mark paid) | indirect | Records only; nothing is paid out. Needs KYC and a payout provider |
| L12 | Revenue model catalogue (50 models) | DOC | `shared/monetisation.ts:41-91` | `monetisation.test` | A planning register: 2 `ready`, 22 `infrastructure`, 14 `future`, 12 `not_at_scale` |
| L13 | Commission and revenue-share maths | FV | `monetisation.ts:99-114` (integer paise) | `monetisation.test` | |
| L14 | Merch, cash on delivery | FV (off by default) | `modules/merch.ts` (`transitionCod`, conditional stock reservation) | `cod.test`, `merch.test`, e2e `m-cod` | Needs stock and a courier |

## M. Notifications

| ID | Feature | Status | Evidence | Tests | Notes |
|---|---|---|---|---|---|
| M1 | In-app notifications in 14 categories | FV | `lib/notify.ts`, `account.ts:29-37` | many (notifications appear in 10+ test files) | |
| M2 | Email delivery through an outbox | FV / CV | `lib/notify.ts` `deliverOutbox`, scheduler `emailsSent` | `smtp.test` | Production needs SMTP |
| M3 | Notification preferences | IV | `account.ts:45-57` | none found | |
| M4 | One-click unsubscribe tokens | IV | `auth.ts:123` | none found | |
| M5 | Push notifications | DOC | `PUSH_PROVIDER` variable only | — | No provider integrated; the UI says so |

## N. Administration and operations

| ID | Feature | Status | Evidence | Tests | Notes |
|---|---|---|---|---|---|
| N1 | Admin overview | FV | `admin.ts:26` | e2e `smoke` | |
| N2 | User management (status, roles, delete) | FV | `admin.ts:42-98`, `:609` | e2e `smoke`, `journeys.test` | |
| N3 | Reports and appeals queues | FV | `admin.ts:98-155` | `journeys.test`, `production-audit.test` | |
| N4 | Verification review with evidence | IV | `admin.ts:178-204` | legacy flows | |
| N5 | Orders, shipments, returns, refunds, discounts | FV (simulator) | `admin.ts:270-411` | `cod.test`, `journeys.test` | |
| N6 | Feature flags (module on/off) | FV | `admin.ts:542`, `services/modules.ts` | `modules.test`, e2e `legacy-modules` | |
| N7 | Platform settings | IV | `admin.ts:558` | indirect | |
| N8 | Support tickets (member and staff) | IV | `account.ts:242-268`, `admin.ts:574-590` | none found | |
| N9 | Privacy requests queue | FV | `admin.ts:602` | `journeys.test` | |
| N10 | Audit log viewer | FV | `admin.ts:621` | e2e `smoke`, `journeys.test` | |
| N11 | Analytics (funnels, event taxonomy) | P | `admin.ts:629`, `lib/context.ts` `EVENT_TAXONOMY` | `journeys.test` | **The experiments view reads `experiment_assignments`, which nothing writes** |
| N12 | Admin pages for ads, merch, ops, insights | FV | `pages/adminAds.tsx`, `adminMerch.tsx`, `adminOps.tsx`, `adminInsights.tsx` | `ads.test`, `cod.test`, `ops.test` | |
| N13 | Scheduler with 11 jobs and a lease | FV | `services/scheduler.ts` | `cron-storage.test`, `ops.test` | |
| N14 | Cron tick endpoint for hosts that sleep | FV | `POST /api/v1/internal/cron/tick` (`x-cron-secret`) | `cron-storage.test` | |
| N15 | Backup, restore and reset commands | IV | `db/backup-cli.ts`, `restore-cli.ts`, `reset-cli.ts` | none found | |
| N16 | Secret scan | FV | `scripts/secret-scan.ts` | run on 2026-12-04 (historical) | |

## O. Search and discovery

| ID | Feature | Status | Evidence | Tests | Notes |
|---|---|---|---|---|---|
| O1 | Global search (people, posts, groups, events and legacy types) | FV | `account.ts:179-213` (`ILIKE`, blocks excluded, public profiles only) | `security-regressions.test`, `social.test` | Substring match, no full-text index |
| O2 | Search history and saved searches | IV | `account.ts:214-234` | none found | |
| O3 | People discovery (opt-in and reciprocal) | FV | `modules/people.ts` | `launch-features.test`, e2e `l-create-discover` | Only members who list themselves can browse |
| O4 | Public Discover page and sample Cosmic ID | FV | `modules/discover.ts` | `discover.test`, e2e `j-discover` | |
| O5 | Explore page | FV | `pages/explore.tsx` | e2e `smoke` | |

## P. Files and media

| ID | Feature | Status | Evidence | Tests | Notes |
|---|---|---|---|---|---|
| P1 | File type detection from content (magic bytes) | FV | `lib/storage.ts` `detectType` | `launch-features.test` | |
| P2 | Image metadata stripping (EXIF and location) | FV | `stripImageMetadata` | `launch-features.test` | |
| P3 | Storage drivers: local disk, database, S3 | P | `LocalStorage`, `DatabaseStorage`, `S3Storage` (SigV4) | `cron-storage.test` (S3 signing against AWS's published example) | S3 never run against a real bucket (CV) |
| P4 | Voice notes (webm, ogg, mp4, mpeg, 1.5 MB) | FV | `VOICE_MAX_BYTES` | `launch-features.test` | |
| P5 | Public and private upload paths | FV | `app.ts` `/uploads/public/:name` | `launch-features.test` | |

## Q. Settings and privacy

| ID | Feature | Status | Evidence | Tests | Notes |
|---|---|---|---|---|---|
| Q1 | Settings tabs (profile, privacy, security, notifications, data) | FV | `pages/settings.tsx`, `/settings/:tab` | e2e `i-privacy`, `smoke` | |
| Q2 | Consent records | FV | `account.ts:74-82` | `journeys.test`, e2e `i-privacy` | |
| Q3 | Data export (JSON) | FV | `account.ts:99` (5 an hour) | 8 integration files check their data appears in the export | |
| Q4 | Account deletion (password and typed "DELETE") | FV | `account.ts:168`, `deleteAccount` `:303-397` | `journeys.test`, `production-audit.test`, `robustness.test` | One transaction: hard-deletes personal data, anonymises the profile and user rows, keeps pseudonymised accounting records and the audit log, then removes files |
| Q5 | Retention job | IV | scheduler `retention` | `ops.test` | |
| Q6 | Encrypted journal | FV | `modules/journal.ts`, `journal_entries.body_enc` | `journal.test`, `field-encryption.test` | |
| Q7 | Encryption key rotation | FV | `services/reencrypt.ts` | `field-encryption.test` | |
| Q8 | Legal pages | P | `/legal/terms`, `/legal/privacy` (`pages/misc.tsx`) | e2e `smoke` | Marked "Draft for review" in the app; no legal review yet |
| Q9 | Methodology page | FV | `/about/methodology` | e2e `smoke` | Explains scoring and limits |

## R. Creators, collections and personal spaces

| ID | Feature | Status | Evidence | Tests | Notes |
|---|---|---|---|---|---|
| R1 | Opt-in creator pages and creator studio | FV | `modules/creators.ts`, `/creator-studio` | `creators.test`, e2e `q-creator` | |
| R2 | Unlocks page | FV | `/unlocks` | `paid-access.test` | |
| R3 | Private journal with prompts | FV | `modules/journal.ts` | `journal.test`, e2e `y-journal` | |
| R4 | Personal identity calendar | FV | `/api/v1/me/calendar` | `journal.test` | |
| R5 | Year in review and shareable year cards | FV | `modules/yearReview.ts` (counts only, never content) | `year-review.test`, `yearReview.test`, e2e `z-year-review`, `z9-year-film` | |
| R6 | Cosmic Wrapped (journey) | IV | `/journey/wrapped` | indirect | |

## S. Brand and partner revenue (off by default)

| ID | Feature | Status | Evidence | Tests | Notes |
|---|---|---|---|---|---|
| S1 | Contextual sponsored cards, reviewed by staff | P | `modules/ads.ts` (pseudonymous viewer key) | `ads.test`, e2e `t-ads` | No billing; off by default |
| S2 | Partner perks with tracked links and signed postbacks | P | `modules/partners.ts` | `partners.test`, e2e `u-perks` | Off by default; no partner contracts |

## T. Organisations (off by default)

| ID | Feature | Status | Evidence | Tests | Notes |
|---|---|---|---|---|---|
| T1 | Organisation workspaces, invites, org circles, aggregate-only insights | FV (off by default) | `modules/orgs.ts`, `shared/orgs.ts` | `orgs.test`, e2e `v-orgs` | Set up by staff |

## W. Legacy modules (all off by default)

These have code, screens and tests, but sit outside the current identity-and-friends direction. Turning one on is an Admin → Flags decision.

| ID | Module | Status | Evidence | Tests |
|---|---|---|---|---|
| W1 | Community groups, events and stories (`/social`) | DEP | `social.ts:593-757` | `journeys.test` |
| W2 | Direct messages | DEP | `modules/messaging.ts` (9 routes) | `connections.test`, `journeys.test` |
| W3 | Dating (needs messages) | DEP | `modules/dating.ts` (12) | `journeys.test`, `robustness.test`, e2e `legacy/d-dating` |
| W4 | Matchmaking and Family Bridge (needs astrology and messages) | DEP | `modules/matchmaking.ts` (19) | `journeys.test` |
| W5 | Expert consultations, bookings, payouts | DEP | `modules/experts.ts` (25) | `journeys.test`, e2e `legacy/e-expert-booking`, `legacy-modules` |
| W6 | Courses, lessons, quizzes, certificates | DEP | `modules/learning.ts` (21) | `journeys.test`, e2e `legacy/c-learning-h-gamification` |
| W7 | Seller marketplace and storefronts | DEP | `/seller`, `/store/:handle` | e2e `legacy/f-commerce` |
| W8 | Weddings and vendors | DEP | `modules/weddings.ts` (34) | `journeys.test`, e2e `legacy/g-wedding` |

## X. Not built (verified absent)

| Feature | Status | Note |
|---|---|---|
| AI or language-model features | DOC (deliberately excluded) | The privacy policy promises "No AI". No model calls exist in the code |
| Realtime transport (WebSocket or SSE) | DOC | Games and chat poll |
| Push notifications | DOC | `PUSH_PROVIDER` is declared but unused |
| Video calls | DOC | `VIDEO_PROVIDER` is declared but unused |
| Native mobile apps | DOC | Responsive web only |
| Payouts and settlement | P | Ledger records only |
| Escrow for the circle market | DOC | Deliberately excluded |
| Self-serve ad billing | DOC | |

---

## Status counts

Computed by a script over every row with a feature ID (A1 … W8, including H1–H17; H18 is an observation and has no status). Section X (not built) is counted separately.

| Status | Rows |
|---|---|
| FV (including rows marked "off by default" or "simulator") | 142 |
| FV / CV (works in tests; production needs an external service) | 1 |
| IV | 22 |
| P | 9 |
| PD | 7 |
| CV | 1 |
| DEP | 9 |
| DOC | 3 |
| FE | 0 |
| BE | 0 |
| BR | 0 observed |
| **Total with an ID** | **194** |
| Section X, not built | 7 DOC, 1 P |

**What FV rests on.** The 2026-12-05 Vitest run passed **514 of 514 tests in 78 files** (current test). Playwright was not rerun in full for this report; e2e evidence comes from the 2026-12-04 runs in `NAKSHATRA_TEST_RESULTS.md` and `NAKSHATRA_VISUAL_QA_REPORT.md` (historical test), plus the smoke check in the master report §18.

**FE 0 and BE 0** mean no orphan was found at module level: every enabled server module has a screen, and every screen calls a server route. Some helper routes may have no screen; the API catalogue lists every route.

**No percentage is given here.** The master report §23 explains why a single completion figure would mislead, and gives a weighted view with its method.
