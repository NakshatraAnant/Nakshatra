# Nakshatra: complete product intelligence report

_Technical and product due diligence, 2026-12-05. Branch `product-evolution` at commit `807f3c5`, plus uncommitted work in the tree (listed in §25). The product was reverse-engineered from its code; earlier documents were used only as claims to check._

**Companion documents** (same date, same method):

| Document | Contents |
|---|---|
| `NAKSHATRA_COMPLETE_FEATURE_CATALOG.md` | 194 features with a status and evidence each |
| `NAKSHATRA_ROUTE_AND_SCREEN_CATALOG.md` | All 127 front-end routes |
| `NAKSHATRA_API_CATALOG.md` | All 575 HTTP routes, generated from code |
| `NAKSHATRA_DATABASE_DICTIONARY.md` | All 192 tables and 1,617 columns, generated from code |
| `NAKSHATRA_TECHNICAL_ARCHITECTURE.md` | Architecture in depth |
| `NAKSHATRA_USER_JOURNEYS.md` | 20 journeys traced through code |
| `NAKSHATRA_PRODUCT_GAP_ANALYSIS.md` | Gaps, risks and what each would take |
| `NAKSHATRA_PRODUCT_GLOSSARY.md` | Product and technical terms |

**Evidence labels.** Every claim carries one of these:

| Label | Meaning |
|---|---|
| **[code]** | Verified implementation: read in the source, with a file reference |
| **[doc]** | Documentation claim: stated in a project document, not re-verified |
| **[hist]** | Historical test evidence: a test run recorded before 2026-12-05 |
| **[test]** | Current test result: a run on 2026-12-05 for this report |
| **[obs]** | Engineering observation: a judgement from reading the code |
| **[rec]** | Recommendation |
| **[future]** | Future possibility, not built |

**No source code or test was modified for this report.** The only files written are the nine documents above.

---

## 1. Executive summary

1. **What it is [code].** Nakshatra is a web app for adults (18+) about identity and friendship, built for an Indian audience (₹, Asia/Kolkata, Vedic astrology).
   - A member takes a 20-statement personality assessment and is placed in one of **24 archetypes**.
   - They can optionally add their birth details for a "Cosmic ID" (Vedic and Western charts, panchang).
   - They then use that identity with friends: Thought Drops (short posts, optionally under a pen name), private **circles**, **12 turn-based party games**, daily **rituals**, and a progression system (XP, quests, seasons).
2. **Scale of the build [code].**

   | Measure | Count |
   |---|---|
   | HTTP routes | 575 |
   | Database tables | 192 |
   | Additive migrations | 32 |
   | Front-end routes | 127 |
   | Server module files | 41 |
   | Switchable product modules | 25 |
   | Lines of TypeScript under `src` | about 47,000 |
   | Lines in `tests/` and `e2e/` | 8,600 |

   The project is one TypeScript code base: a Fastify server and a React single-page app. History is 57 commits, starting 2026-10-07.
3. **Quality signal [test].** On 2026-12-05 the full Vitest suite passed **514 of 514 tests in 78 files** (399 s).
   - Most tests are integration tests that drive the real HTTP API against a real PostgreSQL-compatible database (embedded PGlite).
   - The Playwright end-to-end suite (48 spec files, 5 of them for legacy modules) last passed in groups on 2026-12-04 [hist]. A smoke rerun on 2026-12-05 passed 5 of 5 [test] (§18).
4. **Product direction [code].** The code shows a deliberate pivot.
   - Eight earlier verticals remain in the code but are **switched off by default**: dating, matchmaking, experts, courses, weddings, seller marketplace, community groups, direct messages.
   - The current core is identity + friends + games. The module registry (`src/shared/modules.ts`) makes this explicit and enforces it at five layers.
5. **Money [code].** **No real money moves today.**
   - Payments run through a built-in **payment simulator** (`dev_simulator`), which is not a payment gateway.
   - A Razorpay adapter exists and is unit-tested against test doubles, but has never been connected to Razorpay [obs].
   - 50 revenue models are catalogued. Only 2 are marked `ready` (₹99 Expanded Identity Report, ₹29 card-style pack), and both still need live payments.
   - There are no users, revenue or traffic figures in the repository, and none are claimed here.
6. **Trust posture [code].** These protections are in place:
   - scrypt passwords, TOTP 2FA with recovery codes, CSRF double-submit, a strict CSP, rate limits
   - AES-256-GCM field encryption for the journal and MFA secrets
   - data export and account deletion
   - explicit consent for pseudonymity and game reuse
   - transparent, deterministic ranking, and "No AI" by design

   **Birth details are not field-encrypted** [code]. No penetration test or certification exists [doc].
7. **Readiness.** The code is well tested and largely complete for its current scope. Launch is blocked by owner actions, not engineering [doc, confirmed by code]:
   - SMTP for verification email
   - a production database
   - a legal review of the draft terms and privacy pages
   - Razorpay keys, if paid items launch
   - a penetration test

## 2. What is Nakshatra

**Product promise [code]** (`src/web/pages/landing.tsx`, `NAKSHATRA_DESIGN_SYSTEM.md`): "A universe within you."
- Discover who you are with a transparent, non-clinical personality model.
- Optionally layer astrology on top.
- Then share it with friends in small, private, playful spaces.

**What it explicitly is not [code]:**
- **Not a psychometric instrument.** "Not a validated psychometric instrument, a diagnosis, or a prediction" (`src/shared/personality.ts:18-19`).
- **Not an AI product.** No model calls exist; the privacy page promises it.
- **Not an engagement-maximising feed.** "Ranking never optimises for time spent" (`src/server/services/ranking.ts:3`).
- **Not a children's product.** 18+ only (`src/server/modules/auth.ts:28`).

## 3. Vision and positioning

These are inferred from code and copy [obs]. No positioning document was re-verified.

| Dimension | What the code shows |
|---|---|
| Audience | Young adults in India who are curious about identity. The labels include "Chai over coffee", "Cricket fan", and both "Astrology curious" and "Astrology sceptic" (`personality.ts:327-333`) |
| Wedge | A shareable archetype result, with a public preview before sign-up (`POST /personality/preview` needs no account) |
| Retention loop | Rituals (daily prompts), quests, streaks with grace days, seasons and circle games |
| Network effect | Circles activate at three contributing members. Referrals reward only real activation |
| Differentiation | Personality and astrology side by side; games designed for friends; privacy-first defaults (pen names, aggregate-only reveals, opt-in discovery); visible and explainable scoring |
| Brand | The "Neel & Kora" visual system, 3D brand emblem, cinematic first visit (see `NAKSHATRA_DESIGN_SYSTEM.md`) |

## 4. Product overview

**Primary navigation [code]** (`src/web/components/layout/AppShell.tsx:30-35`): Home, Discover (`/explore`), Create, Circles, Play, Profile (`/identity`).

The menu (`AppShell.tsx:39-72`) has a "You" group of 17 items, an "Astrology, if you want it" group (Cosmic ID, Today, Chart, Calendar, Bonds) and a "Nakshatra Labs" group for legacy modules. The "You" group holds:
- **Personal:** Progress, Journal, Year, Theme, Avatar, Thoughts
- **Saved and audience:** Saved, Unlocks, Close friends
- **Growth and shop:** Invite, Journey, Shop, Merch, Membership
- **Business:** Creator studio, Perks, Orgs

Items whose module is off are hidden.

**Product modules and defaults [code]** (`src/shared/modules.ts:31-55`):

| Group | Modules |
|---|---|
| Core (cannot be disabled) | identity, thoughts, rituals, gamification, referrals |
| On by default | circles, creators, journal, yearReview, people, play, premium, astrology |
| Off by default (ready, awaiting a business decision) | ads, partners, orgs, merch |
| Legacy, off by default | community, messages, dating (needs messages), matchmaking (needs astrology and messages), experts, learning, marketplace, weddings |

When a module is off [code]:
- its API prefixes answer `404 module_disabled` (`src/server/app.ts:133`)
- its scheduler jobs skip
- its navigation entries disappear
- its pages show "unavailable"

Staff switch modules in Admin → Flags.

## 5. Feature inventory

The full inventory is `NAKSHATRA_COMPLETE_FEATURE_CATALOG.md`: 194 features in sections A–T and W.

| Status | Rows | Meaning |
|---|---|---|
| FV | 142 | Fully implemented and verified |
| FV/CV | 1 | Verified in tests; production needs an external service |
| IV | 22 | Implemented, not fully verified |
| P | 9 | Partial |
| PD | 7 | Placeholder or demo |
| CV | 1 | Cannot verify |
| DEP | 9 | Deprecated or legacy |
| DOC | 3 | Documented only |
| FE / BE / BR | 0 | None found |

Eight further capabilities are verified **absent**: AI features, realtime transport, push, video calls, native apps, escrow, ad billing, and payouts (records only).

## 6. Module-by-module analysis (A–Q)

Each entry gives the purpose, how it works, its state and its weaknesses. File references are relative to `src/`.

### A. Authentication

**How it works [code]:**
- **Sign-up** (`server/modules/auth.ts:98`) requires typed confirmation of 18+ and acceptance of the terms (zod literals). It hashes with scrypt (`server/lib/crypto.ts:10`), issues a referral code, and creates notification settings.
- **Sign-in** (`:142`):
  - Locks the account after 8 failed attempts in 15 minutes, counted from the audit log.
  - Supports TOTP or a single-use recovery code.
  - Creates a server session: random token, SHA-256 hash stored, cookie `nk_session`, 30 days.
- **CSRF** uses a double-submit cookie `nk_csrf` (`app.ts:114`).
- **Staff access** uses capabilities, not raw roles (`server/lib/auth.ts` `STAFF_CAPABILITIES`).

**State:** FV for the core flows. Session listing and change-password have no dedicated test.

**Weaknesses [obs]:**
- No social sign-in.
- The age gate is self-declared.
- Email verification needs SMTP, and production refuses the development mailbox.

### B. Onboarding

**How it works [code]:**
- After sign-up, `/onboarding` sets the handle, name and interests, and optionally birth details.
- Routes behind `requireOnboarded` redirect until it is done (`web/routes.tsx`).
- `server/services/activation.ts` decides when a member has "activated": verified, has an identity, and has taken one social action. Referrals depend on this.

**State:** FV (e2e `a-new-user` [hist]; `core.test` [test]).

### C. Identity Studio

**How it works [code]:**
- **Questions:** 20 Likert statements, 4 per dimension (`shared/personality.ts:37-58`), two reverse-keyed in each dimension.
- **Dimensions:**

  | Dimension | Low end | High end |
  |---|---|---|
  | energy | Recharger | Spark |
  | compass | Logic-led | Feeling-led |
  | voice | Guarded | Open book |
  | tempo | Planner | Improviser |
  | horizon | Anchor | Explorer |

- **Dimension score:** Σ key·(answer − 3) / (2 · answered), in the range −1 to +1. A dimension needs 3 of its 4 answers; the assessment needs 15 of 20.
- **Matching (personality-v2, `:294`):**
  - cosine similarity between the score vector and each archetype prototype, plus a fixed calibration offset of at most ±0.12 per archetype (`:246-271`)
  - the offsets were fitted offline on a *simulated* population (`scripts/assessment-distribution.ts`), never on user data
  - **strength** = vector length
  - **margin** = gap between the top two matches
  - confidence: high needs strength ≥ 1.0 and margin ≥ 0.06; medium needs ≥ 0.7 and ≥ 0.03
  - a margin under 0.02 gives a **blend** of the top two
- **Quality checks (`:125-156`):** straight-lined or near-centre answers return "inconclusive". Low variance, a pattern, inconsistency or missing answers cap confidence at "low".
- **Why v1 was replaced (`:229-234`):** v1's Euclidean nearest-prototype matching sent about a quarter of random answer sheets to "Calm in the Chaos". v1 is kept to explain stored results.
- **Around the result:**
  - a public preview before sign-up
  - a timeline across retakes
  - 31 self-chosen labels
  - revocable share links (`/s/:slug`)
  - public identity pages (`/i/:handle`)
  - card styles (earned or paid)
  - avatar builder, theme studio
  - 24 data-driven 3D archetype worlds with 2D fallbacks

**State:** FV. Scoring is unit-tested (`shared/personality.test.ts` [test]).

**Weaknesses [obs]:**
- The model is not validated psychometrically, and the code says so.
- The archetype names have had no trademark check [doc].

### D. Astrology

**How it works [code]:**
- **Engine** (`src/astro`, about 3,600 lines with tests):
  - positions from astronomy-engine, with nutation and obliquity
  - true or mean lunar nodes (`ephemeris.ts`)
  - ayanamsa: Lahiri by default, others available (`ayanamsa.ts`)
  - house systems including whole-sign and Placidus (`houses.ts`)
  - dignities and nakshatras (`chart.ts`, `constants.ts`)
  - panchang, festivals and muhurat (`astro/vedic/*`)
  - Pythagorean numerology
  - synastry compatibility (`compatibility.ts`, `compat-v1`)
  - element-and-modality Cosmic ID archetype (`archetype.ts`)
- **Birth time:**
  - handles time precision (exact, within 15 minutes, within 1 hour, unknown)
  - handles pre-1956 Indian time standards: Bombay, Calcutta, local mean time (`time.ts:18-29`, commit 38f9129)
- **Defaults** (`types.ts:17-18`):
  - Vedic: sidereal, whole-sign houses, true node, Lahiri
  - Western: tropical, Placidus
- **Privacy:** share cards omit sidereal longitudes, so a published card cannot reveal a birth moment (`server/modules/discover.ts` header).
- **Bonds** combine two people's charts only with each side's consent (`server/modules/bonds.ts`).

**State:** FV. Reference positions and rules are tested (`reference.test`, `rules.test` [test]).

**Weaknesses [obs]:**
- Birth details are stored in plain columns (not field-encrypted).
- Interpretations are rule-based text, editable and versioned by staff.

### E. Profiles and social identity

**How it works [code]:**
- Profiles have per-field visibility.
- Public member pages respect blocks.
- Avatar uploads have EXIF and location metadata removed.
- Follows support requests. **Connections require a mutual follow** (commit 2411240).
- Blocks and mutes are available.
- A pen name supports pseudonymous posting.

**State:** FV, except profile history and location, which are IV.

### F. Thought Network

**How it works [code]:**
- **Post kinds:** thought, question, dilemma, confession, prompt, text, image, voice, poll, Cosmic Card (`server/modules/social.ts:28,255`).
- **Pseudonymous posts** show the pen name. Ranking deliberately ignores author signals for them, so the order can't hint at who wrote them (`ranking.ts`).
- **Feed score** (`ranking.ts:8-24`):
  - follow +3, group +2, interests up to +3, recency up to +4 (half-life 36 h), engagement up to +3
  - feedback: "more" +2, "less" −3; a reported post −5
  - an unanswered question under 48 h +1.5
  - at most 3 posts per author
  - each item carries its "reasons"
- **Also:** reactions (star, moon, sun, heart), comments, saves and collections, close friends, Collaborative Drops (co-authored, only between connected and unblocked members), reports.

**State:** FV (`social.test`, `collabs.test`, `collections.test` [test]).

### G. Circles

**How it works [code]:**
- **Basics:** private groups with expiring invite links, roles, channels, a weekly recap, and "common ground" between two members.
- **Events and tickets:** circle events and recurring series. Paid tickets are refunded when an event is cancelled.
- **Paid tiers:** membership tiers whose earnings are *held in a ledger*.
- **Moderation:** reports, removal, timeouts and bans.
- **Circle market:** member-to-member listings with **no payments and no checkout**, by design.
- **Reward:** the founder gets 50 XP when three members have each contributed.

**State:**
- FV for the core.
- PD for paid tiers and tickets: they work through the simulator, and there are no payouts.

### H. Play

**How it works [code]:**
- One engine (`shared/play/engine.ts`) runs 12 games through a common `GameDefinition` interface: plan, extend, validate, reveal, score, summary.
- Randomness is seeded and deterministic (`engine.ts:83`).
- Sessions move through lobby → active → completed or abandoned (`db/schema/play.ts:47`).
- Some games ask for consent before reusing lines or showing identity.

**The games:**

| Game | Players | Notes |
|---|---|---|
| Who Said It? | 3–12 | |
| Pick Your Chaos | 1–20 | |
| The Honest Vote | 3–12 | |
| One-Line Confessions | 2–12 | |
| Archetype Showdown | 3–10 | |
| Friend Decoder | 2–8 | |
| This or That | 2–20 | |
| Plot Twist | 2–8 | |
| Hot Take Arena | 3–12 | |
| Prediction Market | 2–12 | Pretend play points only |
| Memory Lane | 3–12 | |
| The Compatibility Lab | 2–8 | |

**Around the games:** tournaments, member quizzes, sponsored quizzes and quests (off), a leaderboard, and a 3D game hub.

**Rewards:** XP `game_completed` (20) only for players who acted in at least half of the rounds open to them (`gamification.ts:37`).

**State:**
- FV through the session API tests.
- Game-specific scoring edges are not unit-tested per game [obs].

**Known race [doc, matches code]:** two simultaneous joins can exceed the seat limit by one (`play.ts:212`).

### I. Rituals

**The five rituals** (`shared/rituals.ts:32-37`):

| Ritual | What happens |
|---|---|
| Daily Choice | Only the aggregate split is shown |
| Daily Thought | Private, or posted as a Thought Drop |
| Micro-Challenge | Private |
| Circle Question | Answers unlock after you answer |
| Weekly Reflection | Private |

Prompts rotate deterministically per period in the member's time zone (`coprimeStride`, `periodFor`).

**State:** FV (`social.test` [test]).

### J. Gamification

**How it works [code]:**
- **XP:** 27 rules (`shared/gamification.ts:15-49`), each with a repeat policy: once, per day or per source. A unique ledger key makes awards idempotent (`server/lib/rewards.ts`).
- **Levels:** threshold(L) = 100·(L−1)·L/2.
- **Ranks:** New Signal (1), Orbiting (3), Inner Circle (6), Supernova (10), Constellation Keeper (15).
- **Other definitions:**
  - 28 achievements with constellations
  - 12 quests (`shared/progression.ts:27-43`)
  - 8 vibes
  - Season 1 "First Light", 2026-11-01 to 2027-01-31, with 5 badges; the premium track is disabled
  - 7 challenges, including Navratri and Diwali windows from the panchang engine
  - 24 collectibles
- **Design rules** (`progression.ts:6-8`):
  - reward participation, not volume
  - missing a day never removes anything
  - streaks allow one grace day a week

**State:** FV (`progression.test` [test]).

### K. Referrals

**How it works [code]** (`server/services/referrals.ts:10-25`, referrals-v1):
- A referral starts `pending` at sign-up.
- It is approved only if, within 30 days, the referred person:
  1. verifies their email
  2. gets an identity
  3. takes one social action
- **Rejection:** when canonical emails match. Gmail dots and +tags are normalised.
- **Monthly cap:** 10 by default. Referrals over the cap are held, and released by the scheduler.
- **Reward:** 100 XP. No cash value.
- **Lifecycle:** pending → approved | rejected | reversed (`db/schema/platform.ts:317`).

**State:** FV. The cap is approximate under concurrency [doc].

### L. Commerce

**How it works [code]:**
- **Catalogue and orders:** products and variants, orders (pending_payment → paid → … → completed | cancelled | refunded), payments (created → succeeded | failed | …), subscriptions, entitlements, discount codes, refunds (staff), payouts (records only).
- **Payment provider:** `PAYMENT_PROVIDER` is dev_simulator, razorpay or none, and `PAYMENTS_ENABLED` gates live charges (`server/config.ts`).
- **Webhooks:** idempotent through `payment_events` (`lib/payments.ts:135`).
- **Money:** stored as integer paise; commission maths is tested (`shared/monetisation.ts:99-114`).
- **Merch:** cash on delivery, with conditional stock reservation so the last unit is never oversold (`server/modules/merch.ts`). Off by default.

**State:**
- The flows are FV **in simulator mode**.
- Razorpay is CV.
- The revenue catalogue is a planning document in code.

### M. Notifications

**How it works [code]:**
- In-app notifications in 14 categories (`server/lib/notify.ts`).
- Email through an outbox that the scheduler delivers (`emailsSent` job).
- Per-category preferences and unsubscribe tokens.
- **No push**: `PUSH_PROVIDER` is declared but unused.

**State:** FV in-app; email is FV with a test SMTP server (`smtp.test`) and CV in production.

### N. Admin

**How it works [code]:**
- 54 staff routes (`server/modules/admin.ts`) covering:
  - users and roles
  - reports and appeals
  - verifications
  - orders, returns, refunds, payouts, discounts
  - courses, vendors and experts (legacy)
  - interpretations and calculation settings
  - notification templates, flags, settings
  - support tickets, privacy requests, audit log, analytics
- Separate staff pages for ads, merch, ops and insights.
- Every staff route checks a capability.

**State:** mostly FV.

**Gaps [code]:**
- The analytics "experiments" view reads `experiment_assignments`, which nothing writes.
- Support tickets have no test.

### O. Search and discovery

**How it works [code]:**
- Global search uses `ILIKE` substring matching over public, active profiles. It excludes blocks in both directions and covers posts, groups, events and the legacy types (`server/modules/account.ts:179-213`).
- There is no full-text index.
- People discovery is opt-in and reciprocal (`server/modules/people.ts`).
- A public Discover page shows a sample Cosmic ID.

**State:** FV.

**Scaling note [obs]:** `ILIKE '%q%'` scans the table; it needs a trigram or full-text index at scale.

### P. Files and media

**How it works [code]:**
- File type is detected from content (magic bytes), not the extension.
- Image metadata is stripped.
- **Allowed types:** images (png, jpeg, webp), PDF documents, mp3 and mp4 media, and voice notes (webm, ogg, mp4, mpeg; up to 1.5 MB).
- **Storage drivers:** local disk, database (`stored_files`), S3 (hand-written SigV4).

**State:**
- FV for local and database storage.
- S3 is CV: the signing is tested against AWS's published example, but has never run against a real bucket [doc].

### Q. Settings and privacy

**How it works [code]:**
- Settings tabs, consent records, JSON data export (5 per hour), and account deletion (password plus typed "DELETE"). Deletion is one transaction: personal data is hard-deleted, the profile and user rows are anonymised, and orders, payments, refunds, bookings and the security audit log are kept in pseudonymised form for accounting (`account.ts:303-397`).
- A retention job.
- An encrypted journal, with key rotation (`server/services/reencrypt.ts`).
- Legal pages are present but marked **"Draft for review"**.

**State:** FV, except the legal pages, which are P.

## 7. Inventory of the 24 archetypes

Source: `src/shared/personality.ts:78-103` [code]. The prototype vectors give energy, compass, voice, tempo and horizon in that order, each from −1 to +1. The v2 offset is the calibration added to the cosine match (`:246-271`).

| # | Key | Name | Signature | Prototype (E, C, V, T, H) | v2 offset |
|---|---|---|---|---|---|
| 1 | midnight_philosopher | The Midnight Philosopher | Best thoughts arrive after 11 pm | −0.8, −0.4, 0.2, 0.2, 0.8 | +0.0455 |
| 2 | chaos_diplomat | The Chaos Diplomat | Calms a group chat, starts a new one | 0.8, 0.6, 0.6, 0.6, 0.4 | +0.1177 |
| 3 | unbothered_overthinker | The Unbothered Overthinker | Calm outside, seventeen tabs inside | −0.4, −0.6, −0.6, −0.4, 0 | −0.0064 |
| 4 | lore_keeper | The Lore Keeper | Remembers every inside joke | −0.4, 0, −0.2, −0.6, −0.8 | −0.0199 |
| 5 | soft_launch_romantic | The Soft-Launch Romantic | Deeply feeling, carefully revealing | −0.2, 0.8, −0.4, 0, 0.2 | −0.0564 |
| 6 | human_plot_twist | The Human Plot Twist | Nobody knows what you'll do next | 0.6, 0, 0.4, 0.9, 0.9 | +0.0700 |
| 7 | professional_disappearing_act | The Professional Disappearing Act | Here, magnificent, then gone to recharge | −0.9, 0, −0.7, 0.4, 0.2 | −0.0644 |
| 8 | emotional_archivist | The Emotional Archivist | Keeps the screenshots and the feelings | −0.4, 0.8, 0.4, −0.4, −0.6 | −0.0294 |
| 9 | delulu_strategist | The Delulu Strategist | Big dreams, colour-coded plans | 0.2, 0.6, 0.2, −0.8, 0.6 | −0.0352 |
| 10 | accidental_therapist | The Accidental Therapist | People tell you what they never said aloud | 0.2, 0.9, 0.8, 0, −0.2 | +0.0699 |
| 11 | quiet_instigator | The Quiet Instigator | Says little, suggests one thing | −0.6, −0.2, 0.6, 0.6, 0.6 | +0.0373 |
| 12 | social_battery_economist | The Social Battery Economist | Every plan judged on return on energy | 0, −0.4, −0.2, −0.8, 0 | +0.0289 |
| 13 | group_chat_mayor | The Group Chat Mayor | Keeps the chat alive and plans happening | 0.9, 0.2, 0.8, 0.2, 0 | +0.0919 |
| 14 | spreadsheet_optimist | The Spreadsheet Optimist | It'll work out; three scenarios modelled | 0.4, −0.6, 0.4, −0.8, 0.4 | −0.0028 |
| 15 | main_character_trainee | The Main Character in Training | Living out loud, learning every scene | 0.6, 0, 0.8, 0.2, 0.9 | +0.1200 |
| 16 | calm_in_the_chaos | The Calm in the Chaos | When things go sideways, people look for you | 0, −0.2, −0.4, −0.2, −0.4 | −0.1097 |
| 17 | side_quest_collector | The Side Quest Collector | Went for milk, came back with a hobby | 0.2, 0.4, 0, 0.7, 0.9 | +0.0630 |
| 18 | kind_truth_teller | The Brutally Kind Truth-Teller | Honest enough to say it, kind enough to say it well | 0.2, −0.8, 0.9, 0, 0 | −0.0023 |
| 19 | cosy_contrarian | The Cosy Contrarian | Blanket, tea, and a well-argued unpopular opinion | −0.6, −0.6, 0.6, −0.2, −0.2 | −0.0693 |
| 20 | loyal_night_owl | The Loyal Night Owl | Awake for every 2 am call | −0.2, 0.6, −0.2, 0.4, −0.6 | −0.1200 |
| 21 | hype_engineer | The Hype Engineer | Builds confidence in others (unpaid) | 0.9, 0.6, 0.6, −0.2, 0.2 | +0.0834 |
| 22 | gentle_detective | The Gentle Detective | Notices what changed first | −0.6, −0.4, −0.2, −0.2, 0.6 | +0.0493 |
| 23 | plan_b_poet | The Plan B Poet | Finds the beautiful version when plans fail | −0.2, 0.6, 0.2, 0.6, 0.4 | +0.0730 |
| 24 | steady_signal | The Steady Signal | Consistent, dependable, there every week | 0.2, −0.2, 0, −0.6, −0.8 | −0.0453 |

Each archetype also defines three traits, an "in circles" line and a growth note. Each has a data-driven 3D world (`src/web/three/archetypeWorlds.ts`, tested by `archetypeWorlds.test` [test]).

**Separate archetype system [code].** The astrology Cosmic ID has its own element × modality archetype (`src/astro/archetype.ts`, archetype-v1). The two systems are independent and must not be confused.

## 8. Route inventory

There are 127 front-end routes (`src/web/routes.tsx`). Every one is listed in `NAKSHATRA_ROUTE_AND_SCREEN_CATALOG.md`.

| Group | Routes |
|---|---|
| Public | 20 |
| Signed in, no onboarding needed | 2 |
| Member area (AppShell) | about 103 |
| Catch-all (Not Found) | 1 |

Of the member routes, about 40 belong to legacy modules that are off by default.

There are 575 API routes. The guard breakdown:

| Guard | Routes |
|---|---|
| Member auth only | 368 |
| Staff capability | 87 |
| No guard | 53 |
| Circle or org scoped | 41 |
| Creator, seller or other module-specific helper | 22 |
| Machine secret | 4 |

The 53 routes with no guard were each reviewed: all are intentionally public (`NAKSHATRA_API_CATALOG.md` §3).

## 9. User journeys

Twenty journeys are traced through screens, API calls and tables in `NAKSHATRA_USER_JOURNEYS.md`. They range from the anonymous archetype preview to staff refunds and account deletion. Each records its evidence and status.

## 10. Frontend architecture

**Stack [code]:** React 19, react-router 7, TanStack Query 5, Tailwind 4, Vite 7.

**Structure:**
- 48 page modules in `src/web/pages`, all lazy-loaded.
- **Shells:** `PublicShell` and `AppShell` (`components/layout/AppShell.tsx`).
- **Session:** `src/web/lib/session.tsx`, which uses `/auth/me`.
- **3D:** three.js 0.180 with @react-three/fiber and drei, through one guarded canvas (`src/web/three/core.tsx`). It handles:
  - WebGL detection and an error boundary with a 2D fallback
  - context loss
  - pausing when off screen
  - adaptive pixel ratio
  - five quality levels
- **Bundles:** three.js and r3f are lazy chunks (706 kB and 277 kB raw) [hist].
- **Other:**
  - i18n keys (`nav.*`)
  - sound (off by default) and haptics (off by default, `src/web/lib/haptics.ts`)
  - motion tokens shared by CSS and TS (`src/web/lib/motionTokens.ts`)

Details: `NAKSHATRA_TECHNICAL_ARCHITECTURE.md` §3 and `NAKSHATRA_3D_AND_MOTION_ARCHITECTURE.md`.

## 11. Backend architecture

**Stack [code]:** Fastify 5 with helmet (CSP), rate-limit and cookie. Drizzle ORM. zod 4 validation. pino logging.

**Request path:**

```
helmet → global rate limit (600/min) → session resolve → CSRF check
  → module gate → route handler (zod parse → guard → service → db)
  → AppError mapping
```

**Layers:**
- **Routes:** 41 module files.
- **Services:** 22 files, including entitlements, ranking, scheduler, referrals, moderation, eventTickets.
- **Shared logic:** `src/shared` and `src/astro`, used by both server and web, and deterministic.

**Background work:** an in-process scheduler with a database lease (migration 0031), plus an HTTP cron tick for hosts that sleep (`.github/workflows/cron.yml`).

**Database:** PostgreSQL 16 in production; embedded PGlite for local development and tests (same schema and migrations).

## 12. Database

**Size [code]:**
- 192 tables and 1,617 columns in 18 schema files.
- 32 additive migrations.

**Conventions:**
- UUID keys.
- Timestamps with time zone.
- Integer paise for money.
- Soft delete (`deleted_at`) where content can be restored.
- Unique ledger keys for idempotency (XP, payment events).

**Largest domains:** commerce (32 tables), platform (30), social (30), experts and learning (21, legacy).

**Findings [code]:**
- One table is read but never written: `experiment_assignments`.
- Only three columns are field-encrypted.

The full dictionary is `NAKSHATRA_DATABASE_DICTIONARY.md`.

## 13. API inventory

575 routes: GET 232, POST 267, PATCH 22, PUT 19, DELETE 35 [code]. The biggest owners are the platform routes (158: auth, account, admin, payments), astrology (56), circles (49) and thoughts (40). The legacy modules hold 132 routes. The full list is `NAKSHATRA_API_CATALOG.md`.

## 14. Business rules

All rules are verified implementation [code] unless marked otherwise.

| Area | Rule | Where |
|---|---|---|
| Eligibility | 18+ self-declared; terms accepted at sign-up | `auth.ts:28-29` |
| Sign-in | 8 failed attempts in 15 minutes locks sign-in for 15 minutes | `auth.ts:148-149` |
| Assessment | At least 15 of 20 answers; a dimension needs 3 of 4 | `personality.ts:183`, `:193` |
| Assessment | Straight-lined or near-centre answers are "inconclusive" | `personality.ts:148` |
| XP | Each award is unique per (user, rule, source key) | `lib/rewards.ts`, `xp_ledger` index |
| XP | Game XP only if the player acted in at least half the rounds open to them | `gamification.ts:37` |
| XP | Reply XP once per (post, replier), and never for replying to yourself | `gamification.ts:35` |
| Circles | The circle "activates" at three contributing members (founder +50 XP) | `gamification.ts:41` |
| Streaks | One grace day per rolling 7 days; today not yet active does not break the streak | `progression.ts:86-117` |
| Seasons | Season points = XP earned in the window; premium track disabled | `progression.ts:58-61` |
| Referrals | Approved only after verification, identity and a social action within 30 days | `referrals.ts:10-25` |
| Referrals | 10 a month by default; extra referrals held | `referrals.ts:24-25` |
| Referrals | Matching canonical emails are rejected | `referrals.ts:28` |
| Feed | Max 3 posts per author; reported posts −5; pseudonymous posts get no author signals | `ranking.ts:8-24` |
| People discovery | You must list yourself to browse; blocks hide both ways | `people.ts` header |
| Collaborative Drops | Only connected, unblocked members can be invited; only the owner publishes | `collabs.ts` header |
| Circle market | No payments or checkout | `circleMarket.ts` header |
| Merch | Stock reserved with a conditional update, so two orders never take the last unit | `merch.ts` `transitionCod` |
| Payments | Live charges need `PAYMENTS_ENABLED=true`; webhooks are idempotent | `config.ts`, `payments.ts:135` |
| Money | Commission = floor(gross·bps/10000) + fixed, clamped to at most the gross | `monetisation.ts:99-104` |
| Tips | 10% platform fee | `monetisation.ts:71` |
| Students | Only institution email domains (`.ac.in`, `.edu`, `.edu.in`, `.ac.uk`, `.edu.au`), then staff review | `memberships.ts` |
| Year review | Counts only, never content; moods and journal never shared | `yearReview.ts` header |
| Ads | Viewer key is an HMAC; the raw member id is never stored with ad data | `ads.ts` header |
| Data export | 5 an hour; account deletion needs the password and the typed word DELETE | `account.ts:99`, `:168` |

## 15. Integrations

| Integration | State | Configuration (names only) | Evidence |
|---|---|---|---|
| PostgreSQL 16 | Code ready; production database never reached from here [doc] | `DATABASE_URL`, `DATABASE_CA_CERT`, `DATABASE_POOL_MAX`, `DATABASE_SCHEMA` | `db/client.ts`, `deploy-config.test` |
| PGlite (embedded) | Used locally and in all tests [test] | `PGLITE_DIR` | |
| SMTP email | Code tested against a local SMTP server [test]; no provider configured | `MAIL_TRANSPORT`, `SMTP_URL`, `MAIL_FROM` | `smtp.test` |
| Razorpay | Adapter built and tested with doubles; never called live (CV) | `PAYMENT_PROVIDER`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `PAYMENTS_ENABLED` | `lib/razorpay.ts`, `razorpay.test` |
| S3-compatible storage | SigV4 signing tested; never used with a real bucket (CV) | `STORAGE_DRIVER`, `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_PREFIX`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | `lib/storage.ts`, `cron-storage.test` |
| GitHub Actions cron | Workflow present | `CRON_SECRET` | `.github/workflows/cron.yml` |
| Render | Blueprint present | see the runbook | `render.yaml`, `docs/DEPLOY_RENDER_SUPABASE.md` |
| Docker | Image definition present | | `Dockerfile`, `docker-compose.yml` |
| Google Fonts | Allowed by the CSP | | `app.ts:75-76` |
| Push and video | Not integrated | `PUSH_PROVIDER`, `VIDEO_PROVIDER` (declared only) | `config.ts` |
| Partner postbacks | HMAC-signed endpoint; no partners signed [obs] | per-partner secret, encrypted | `partners.ts` |
| Local data packages | Bundled | | astronomy-engine, all-the-cities, geo-tz |

## 16. Authentication and permissions

**Members [code]:**
- Cookie sessions, MFA optional.
- `requireAuth` has options for suspended accounts (appeals and export only) and pending MFA.

**Staff:** capabilities, mapped to roles in `STAFF_CAPABILITIES`. For example, refunds are allowed for admin and support.

**Scoped permissions:**
- circle member and circle admin
- org member and org admin
- creator, seller
- dating eligibility (legacy)
- module feature checks
- **family permissions** in matchmaking: family members see only what the principal allowed (`matchmaking.ts` header)

## 17. Security and privacy

### Controls in place [code]

- **Passwords:** scrypt with a salt.
- **Sessions:** tokens stored hashed; listed and revocable.
- **MFA:** TOTP, encrypted secret, single-use recovery codes.
- **Account abuse:** lockout after failed sign-ins; per-route rate limits (sign-in, export, appeals, support, client errors) on top of 600/min globally.
- **Browser protections:**
  - CSRF double-submit
  - CSP: `default-src 'self'`, no inline scripts, `frame-ancestors 'none'`, `object-src 'none'`
  - helmet headers
- **Encryption:**
  - AES-256-GCM field encryption with rotatable keys (`FIELD_ENCRYPTION_KEYS`)
  - covers `journal_entries.body_enc`, `users.mfa_secret`, `partners.postback_secret_enc`
- **Uploads:** content-sniffed; EXIF and location removed.
- **Privacy by design:**
  - pseudonymity boundaries (pen names; ranking never leaks the author)
  - aggregate-only reveals (Daily Choice, confessions)
  - opt-in discovery
  - consent before a game reuses lines or shows identity
- **Data rights:** export and deletion.
- **Audit and repo hygiene:** an audit log of security events; secret scanning in the repository.

### Gaps [obs]

- Birth date, time and place are plain columns, protected only by access control and encryption at rest at the database.
- The CSP allows `'unsafe-inline'` styles (needed for theme variables).
- No penetration test [doc]. No certification is claimed or held.
- The privacy and terms pages are drafts awaiting legal review (DPDP Act readiness is not established) [code: "Draft for review"].
- The age gate is self-declared.

## 18. Testing and QA

### Current results (2026-12-05) [test]

| Suite | Command | Result |
|---|---|---|
| Unit and integration | `npx vitest run --maxWorkers=3` | **78 files, 514 tests, all passed**, 399 s |
| E2E smoke subset | `npx playwright test smoke a-new-user --retries=0` | **5 tests, all passed**, 4.8 min, on Edge with the 2026-12-04 build (product code unchanged since). Covered: every public route renders; every member route renders without errors; every admin section renders for an administrator and is refused to members; unknown routes show Not Found; Journey A (sign-up → onboarding → chart → Cosmic ID → save insight → sign out and in → data persists) |

The rest of the Playwright suite (43 further spec files) was not rerun for this report.

### Historical results [hist]

From `NAKSHATRA_TEST_RESULTS.md` and `NAKSHATRA_VISUAL_QA_REPORT.md`, 2026-12-04:
- All 58 desktop e2e tests passed, across three grouped runs.
- `s-close-friends-collections` failed once under load.
- typecheck, lint and the secret scan (636 files) passed.
- Core Web Vitals:
  - CLS met everywhere
  - desktop LCP met
  - desktop landing INP was 400 ms median during 3D setup (target 200)
  - phone LCP was inconclusive on a loaded machine

### Test inventory [code]

| Kind | Files | Covers |
|---|---|---|
| Unit | 36 colocated `*.test.ts` | astro reference positions and rules, personality, progression, monetisation, quiz, tournament, market, merch, paid access, 3D helpers, brand, motion, haptics |
| Integration | 42 in `tests/integration` (plus the shared `harness.ts`) | the real Fastify app against PGlite, through HTTP |
| End to end | 48 spec files: 43 in `e2e/` and 5 in `e2e/legacy/` | the browser, including axe accessibility, widths, mobile, resilience (no WebGL, context loss) and vitals |

### Coverage gaps (no test found) [obs]

- session list and revoke
- change password
- notification preferences
- support tickets
- search history
- profile history
- client error beacon
- backup and restore commands
- per-game scoring edge cases

No line-coverage tool is configured, so no coverage percentage exists.

### Testing limits [doc, obs]

- PGlite runs one statement at a time, so row-lock races (E2, E3) cannot be exercised.
- No test has run against real PostgreSQL on this machine. CI passed on real PostgreSQL 16 on 2026-11-29 for commit `807f3c5` (the current branch tip) and for the `main` merge `656ffac`: typecheck, lint and the full Vitest suite all succeeded (GitHub Actions runs 46301253034 and 46301275863, read through the public GitHub API on 2026-12-08) [hist]. The uncommitted work in the tree (38 files) has not been through CI.

## 19. UI/UX audit

Observations from code, and from the 2026-12-04 screenshots [hist]:

**Strengths:**
- One design system ("Neel & Kora") with light and dark themes.
- Motion tokens and reduced-motion support everywhere.
- A 2D fallback for every 3D scene.
- axe checks with no serious or critical issues.
- Consistent 6-tab navigation on phone and desktop.
- An honest "unavailable" state for modules that are off.

**Weaknesses [obs]:**
- **Navigation:** beyond the 6 primary tabs, the menu has 17 "You" items, 5 astrology items and a "Nakshatra Labs" group for legacy modules that are switched on.
- **Load:** the landing page loads a 3D scene on desktop, which costs INP during setup.
- **Copy:** copy for legacy modules still exists in the bundle.
- **Accessibility:** screen readers were never tested on real devices.
- **Content:** the legal pages are drafts.

## 20. Analytics

**Events [code]:**
- `track()` writes to an events table (`server/lib/context.ts`).
- `EVENT_TAXONOMY` defines about 100 events, each flagged as meaningful or not.
- `CLIENT_EVENTS` limits what the browser may send.

**Admin analytics** (`admin.ts:629`) shows funnels: activation, circle activation, game completion.

**No third-party analytics:** no SDK is loaded, and the CSP would block one.

**Gaps:**
- There is no experiment framework: the table exists, but nothing assigns members to experiments.
- No dashboards beyond the admin page.

## 21. Infrastructure

**Build [code]:**
- `vite build` for the web app.
- esbuild bundles the server, migrate and seed commands into `dist/server`.
- Node ≥ 22.12.

**Hosting definitions:**
- `render.yaml` (Render web service)
- `Dockerfile` and `docker-compose.yml` (app plus PostgreSQL)
- a Supabase deployment guide (`docs/DEPLOY_RENDER_SUPABASE.md`)
- `NAKSHATRA_DEPLOYMENT_RUNBOOK.md`

**Operations:**
- Health endpoint `/api/health`.
- `/api/v1/integrations` reports which integrations are configured.
- Backup and restore commands.
- Scheduler lease, so several instances never run a job twice.
- Cron tick for hosts that sleep.

**Current state [doc]:**
- Never deployed from this branch.
- The Supabase project was hibernated.
- `main` on GitHub may auto-deploy, so merging is an owner decision.

## 22. Business model

**Built [code]:**
- an entitlements layer
- the payment simulator and the Razorpay adapter
- product, subscription, ticket, tip and unlock flows
- a cash-on-delivery merch flow
- a sponsored-card system and a partner postback system, both off and unbilled

**Planned [code: catalogue]** — 50 revenue models in 8 groups (`shared/monetisation.ts:41-91`):

| Launch status | Models | Note |
|---|---|---|
| ready | 2 | Both need live payments |
| infrastructure | 22 | Data model exists; needs a business decision or provider |
| future | 14 | |
| not_at_scale | 12 | |

**Prices in the seed [code]:**
- Expanded Identity Report: ₹99
- Card-style pack: ₹29

**Not in the repository:** revenue, conversion or user figures. The financial model is unvalidated [obs].

## 23. Maturity assessment

**Method.** Each feature row in the catalogue has one status, based on evidence: code read, a screen present, and an automated test found. Two ratios follow from those counts. They measure **verified coverage of the features that exist**, not distance to a finished product.

| Measure | Calculation | Result |
|---|---|---|
| Verified share of all catalogued features | (FV 142 + FV/CV 1) ÷ 194 | **74%** |
| Verified share, current direction (legacy excluded) | 143 ÷ (194 − 9 DEP) | **77%** |
| Built but not fully verified | IV 22 ÷ 185 | 12% |
| Partial, placeholder or external | (P 9 + PD 7 + CV 1) ÷ 185 | 9% |

**Launch readiness.** This is a qualitative rating per dimension, with its evidence.

| Dimension | Rating | Evidence |
|---|---|---|
| Core features (identity, thoughts, circles, play, rituals, progress) | Strong | FV across the board [test] |
| Code quality and tests | Strong | 514 passing tests; typecheck and lint clean [hist] |
| Security controls | Good, unaudited | See §17. No penetration test |
| Privacy and legal | Not ready | Draft legal pages; birth data in plain columns |
| Payments | Not ready (by choice) | Simulator only; Razorpay CV |
| Email | Not ready | No SMTP provider |
| Infrastructure | Defined, unproven | Never deployed; S3 and Postgres CV |
| Observability | Basic | pino logs, audit log, admin analytics; no APM or alerting |
| Scale | Unknown | No load test. Search uses `ILIKE`; games poll |
| CI | Working | Typecheck, lint and Vitest on PostgreSQL 16 for every push and pull request (`ci.yml`); last runs passed on 2026-11-29 for the committed code [hist]; no browser tests in CI |

## 24. Missing features

Verified absent [code]:
- social sign-in
- push notifications
- realtime transport
- video calls
- native apps
- payouts and KYC
- escrow
- ad billing
- an experiment framework (half-built)
- full-text search
- an AI layer (deliberately excluded)
- age verification
- an in-app support chat

Priorities and effort are in `NAKSHATRA_PRODUCT_GAP_ANALYSIS.md`.

## 25. Technical debt and risks

| # | Item | Type | Severity [obs] |
|---|---|---|---|
| 1 | Large uncommitted work in the tree (38 modified files and 19 new paths before this report, including server fixes and the visual pass; this investigation adds 9 documents) | Process | High: risk of loss and an unclear release scope |
| 2 | 132 legacy routes and their tables kept behind flags | Complexity | Medium: attack surface and upkeep |
| 3 | Seat-join race in games; approximate referral cap under concurrency | Concurrency | Low [doc] |
| 4 | `experiment_assignments` read but never written | Dead path | Low |
| 5 | `ILIKE` search with no index | Scale | Medium at scale |
| 6 | Polling games and messages | Scale and cost | Low now |
| 7 | Birth data not field-encrypted | Privacy | Medium |
| 8 | No coverage measurement; some flows untested (see §18) | Quality | Low–medium |
| 9 | Hand-written SigV4 and Razorpay clients never run against the real services | Integration | Medium |
| 10 | `drizzle-kit` development advisories | Supply chain | Low [doc] |
| 11 | Desktop landing INP 400 ms during 3D setup | Performance | Low; owner decision pending |
| 12 | Many overlapping status documents (`docs/` plus the root `NAKSHATRA_*` files) | Docs | Low: risk of stale claims |

## 26. Future opportunities

All of these are [future]. None is built.

- **Compatibility Report** between two members (revenue model 8), using existing bonds and consent.
- **Nakshatra Plus** subscription once payments are live; the entitlements already exist.
- **Campus packages** (model 49) using the organisations module that already exists.
- **Web Push** with VAPID keys, which needs no vendor.
- **Server-sent events** for games when usage justifies it.
- **Trigram search** on the existing columns.
- **Turning on** merch, ads or partners once their business prerequisites are met.

## 27. Architecture diagrams

### System context

```mermaid
flowchart LR
  U[Member browser] -->|HTTPS, cookie session + CSRF header| W[React SPA - Vite build]
  W -->|JSON /api/v1| A[Fastify server]
  A --> DB[(PostgreSQL 16 / PGlite)]
  A --> FS[(Storage: local, DB or S3)]
  A -->|SMTP outbox| M[Mail provider - not configured]
  A <-->|orders, signed webhooks| R[Razorpay - adapter, not live]
  GH[GitHub Actions cron] -->|x-cron-secret| A
  P[Partners] -->|HMAC postback| A
  S[Staff browser] -->|capabilities| A
```

### Request lifecycle

```mermaid
sequenceDiagram
  participant B as Browser
  participant F as Fastify
  participant G as Guards
  participant H as Handler
  participant D as Database
  B->>F: POST /api/v1/... (nk_session, x-csrf)
  F->>F: helmet, rate limit (600/min), resolveSession
  F->>F: CSRF double-submit check
  F->>F: module gate (404 module_disabled if off)
  F->>H: route
  H->>H: zod parse(body)
  H->>G: requireAuth / requireCapability / scope helper
  H->>D: transaction (domain writes, xp_ledger, audit, events)
  H-->>B: JSON or AppError {code, message}
```

### Module map (current direction)

```mermaid
flowchart TB
  subgraph Core
    ID[Identity Studio] --- TH[Thought Drops]
    RI[Rituals] --- GA[Gamification]
    RE[Referrals]
  end
  subgraph Default_on
    CI[Circles] --- PL[Play]
    AS[Astrology] --- BO[Bonds]
    JO[Journal] --- YR[Year review]
    CR[Creators] --- PR[Premium catalogue]
    PE[People]
  end
  subgraph Off_ready
    AD[Ads] --- PA[Partners] --- OR[Orgs] --- ME[Merch]
  end
  subgraph Legacy_off
    DA[Dating] --> MS[Messages]
    MM[Matchmaking] --> MS
    MM --> AS
    EX[Experts] --- LE[Learning] --- MK[Marketplace] --- WE[Weddings] --- CO[Community]
  end
  ID --> PL
  CI --> PL
  GA --> RE
```

### Referral lifecycle

```mermaid
stateDiagram-v2
  [*] --> pending: sign-up with a valid code
  pending --> approved: verified + identity + social action within 30 days, under the monthly cap
  pending --> pending: over the cap (held, released by the scheduler)
  pending --> rejected: same canonical email
  approved --> reversed: later invalidated
```

### Game session lifecycle

```mermaid
stateDiagram-v2
  [*] --> lobby: host creates
  lobby --> active: start (min players met)
  active --> active: submit / advance round
  active --> completed: last round revealed, XP for eligible players
  lobby --> abandoned
  active --> abandoned
```

### Paid order (simulator or Razorpay)

```mermaid
sequenceDiagram
  participant M as Member
  participant A as API
  participant P as Provider (dev_simulator or Razorpay)
  M->>A: checkout
  A->>A: order pending_payment, payment created
  A->>P: create order
  M->>P: pay (simulator page /pay/dev/:id)
  P->>A: signed webhook
  A->>A: payment_events (idempotent), payment succeeded, order paid, entitlement granted
  A-->>M: library or unlock
```

## 28. Final assessment

Nakshatra is a large, coherent and unusually well-tested pre-launch product [test, obs].
- **Strengths:**
  - the identity model is transparent and deterministic
  - the social design consistently protects privacy
  - the engineering is disciplined: one code base, typed end to end, migrations, idempotent ledgers, module flags, integration tests through the real HTTP stack
- **Main risks are not code risks:**
  - no live email, payments or production database
  - draft legal pages
  - no security audit
  - unproven demand
  - a large uncommitted change set
- **Pivot:** the earlier verticals are contained behind flags. They should eventually be deleted or spun out, to reduce surface area [rec].

**Recommended next actions, in order [rec]:**
1. Commit and review the uncommitted work.
2. Configure SMTP and a production PostgreSQL, then run the suite against real PostgreSQL.
3. Get a legal review of the terms and privacy pages; decide on field-encrypting birth data.
4. Commission a penetration test.
5. Only then decide on payments: Razorpay test keys first.

## 29. Glossary

The full glossary is `NAKSHATRA_PRODUCT_GLOSSARY.md`. The terms used most often:

| Term | Meaning |
|---|---|
| Archetype | One of the 24 personality types from the assessment |
| Cosmic ID | The optional astrology-based identity |
| Thought Drop | A short post |
| Pen name | Pseudonym for posts |
| Circle | A private friend group |
| Ritual | A daily or weekly prompt |
| Bond | A two-person astrology compatibility view |
| XP ledger | The append-only reward record |
| Module | A switchable product area |
| Simulator | `dev_simulator`, the fake payment provider used in development and tests |

## 30. Evidence and file references

| Topic | Primary files |
|---|---|
| Module registry | `src/shared/modules.ts`, `src/server/services/modules.ts`, `src/server/app.ts:133` |
| Personality | `src/shared/personality.ts`, `src/server/modules/studio.ts`, `src/server/modules/insights.ts` |
| Astrology | `src/astro/*`, `src/astro/vedic/*`, `src/server/modules/astro.ts`, `discover.ts`, `bonds.ts` |
| Thoughts and feed | `src/server/modules/social.ts`, `src/server/services/ranking.ts`, `collabs.ts`, `collections.ts` |
| Circles | `src/server/modules/circles.ts`, `circleSpaces.ts`, `circleMarket.ts`, `src/server/services/eventTickets.ts` |
| Play | `src/shared/play/engine.ts`, `src/shared/play/content.ts`, `src/server/modules/play.ts`, `tournaments.ts`, `quizzes.ts` |
| Rituals | `src/shared/rituals.ts`, `src/server/modules/rituals.ts` |
| Progression | `src/shared/gamification.ts`, `src/shared/progression.ts`, `src/server/lib/rewards.ts`, `src/server/modules/progression.ts`, `journey.ts` |
| Referrals | `src/server/services/referrals.ts`, `src/server/modules/referrals.ts` |
| Commerce | `src/server/modules/commerce.ts`, `src/server/lib/payments.ts`, `razorpay.ts`, `src/shared/monetisation.ts`, `memberships.ts`, `merch.ts` |
| Auth and security | `src/server/modules/auth.ts`, `src/server/lib/auth.ts`, `crypto.ts`, `src/server/app.ts`, `src/server/services/mfaRecovery.ts`, `reencrypt.ts` |
| Account and privacy | `src/server/modules/account.ts`, `src/server/modules/journal.ts` |
| Admin | `src/server/modules/admin.ts`, `src/web/pages/admin*.tsx` |
| Storage | `src/server/lib/storage.ts` |
| Notifications | `src/server/lib/notify.ts` |
| Analytics | `src/server/lib/context.ts` |
| Scheduler | `src/server/services/scheduler.ts`, `src/server/modules/internal.ts` |
| Config | `src/server/config.ts` |
| Web routes | `src/web/routes.tsx`, `src/web/components/layout/AppShell.tsx` |
| Tests | `tests/integration/*`, `src/**/*.test.ts`, `e2e/*` |
| Earlier claims checked | `NAKSHATRA_IMPLEMENTATION_STATUS.md`, `NAKSHATRA_REMAINING_WORK.md`, `NAKSHATRA_TEST_RESULTS.md`, `NAKSHATRA_VISUAL_QA_REPORT.md`, `docs/*` |
