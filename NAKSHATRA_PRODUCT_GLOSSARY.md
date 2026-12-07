# Nakshatra product glossary

_2026-12-05. Terms as the code uses them, with the file where each is defined. Product terms first, then technical terms._

## Product terms

| Term | Meaning | Defined in |
|---|---|---|
| **Nakshatra** | The product. Also a Vedic lunar mansion: one of 27 segments of 13°20′ of the zodiac | `src/astro/constants.ts:112-124` |
| **Archetype** | One of 24 personality types, chosen by matching assessment scores to prototypes (for example "The Midnight Philosopher") | `src/shared/personality.ts:78-103` |
| **Secondary archetype** | The second-best match | `personality.ts` `PersonalityResult.secondary` |
| **Blend** | Shown when the top two archetypes are nearly tied (margin < 0.02). The primary keeps its name, with a weight | `personality.ts:307-314` |
| **Dimension** | One of five tendencies: energy (Recharger ↔ Spark), compass (Logic-led ↔ Feeling-led), voice (Guarded ↔ Open book), tempo (Planner ↔ Improviser), horizon (Anchor ↔ Explorer) | `personality.ts:24-33` |
| **Assessment** | The 20-statement questionnaire (Likert 1–5) | `personality.ts:37-58` |
| **Confidence** | high, medium, low or inconclusive, from strength, margin and answer quality | `personality.ts:294-306` |
| **Strength** | Length of the score vector (0 to √5): how strongly someone leans overall | `personality.ts:172` |
| **Margin** | Gap between the best and second-best archetype match | `personality.ts:173` |
| **Response quality** | Flags for low-information answer sheets: straight_lined, near_centre, low_variance, patterned, inconsistent, incomplete | `personality.ts:111-156` |
| **personality-v1 / v2** | Scoring versions. v2 (current) uses cosine matching plus calibrated offsets; v1 (Euclidean) is kept to explain old results | `personality.ts:1-21`, `:228-245` |
| **Identity labels** | 31 self-chosen tags shown as "you said" | `personality.ts:327-333` |
| **Identity Studio** | The `/identity` area: result, labels, card, timeline, sharing | `src/web/pages/studio.tsx` |
| **Identity card / card style** | The shareable card; styles are earned or bought | `src/shared/gamification.ts:157-162` |
| **Share link** | A revocable public page for an identity (`/s/:slug`) | `src/server/modules/studio.ts:236-283` |
| **Cosmic ID** | The optional astrology identity, built from Vedic and Western charts. It has its own element × modality archetype (not one of the 24) | `src/astro/archetype.ts`, `src/server/modules/discover.ts` |
| **Birth profile** | Birth date, time, precision, time standard and place | `birth_profiles` table |
| **Time standard** | The clock a birth time was read from: zone, bombay, calcutta or lmt (for times before 1956) | `src/astro/time.ts:18-29` |
| **Ayanamsa** | Offset between the tropical and sidereal zodiacs; Lahiri by default | `src/astro/ayanamsa.ts` |
| **Panchang** | Vedic almanac: tithi, nakshatra, yoga, karana and festivals | `src/astro/vedic/panchang.ts` |
| **Muhurat** | An auspicious time window | `src/astro/vedic/muhurat.ts` |
| **Bond** | A two-person compatibility view with consent for each side's data | `src/server/modules/bonds.ts` |
| **Thought Drop** | A short post: thought, question, dilemma, confession or prompt | `src/server/modules/social.ts:28` |
| **Pen name** | A member's pseudonym for posting without their name | `profiles.pseudonym`, `studio.ts:137` |
| **Pen mute** | Muting a pen name without learning who it is | `social.ts:230` |
| **Cosmic Card** | A post kind that shares an identity or astrology card | `social.ts:255` |
| **Collaborative Drop** | A post written by several connected members | `src/server/modules/collabs.ts` |
| **Close friends** | A smaller audience for posts | `src/server/modules/collections.ts` |
| **Collection** | A named folder of saved posts | `collections.ts` |
| **Connection** | A mutual follow | `social.ts:182` |
| **Circle** | A private friend group with invites, channels, events, rituals and games | `src/server/modules/circles.ts` |
| **Circle activation** | When three members have each contributed; the founder gets 50 XP | `gamification.ts:41` |
| **Common ground** | What two circle members share (labels, answers) | `src/shared/commonGround.ts` |
| **Circle tier** | A paid membership level inside a circle | `circleSpaces.ts:140-235` |
| **Circle market** | Member-to-member listings inside a circle; no payments | `src/server/modules/circleMarket.ts` |
| **Ritual** | A recurring prompt: Daily Choice, Daily Thought, Micro-Challenge, Circle Question, Weekly Reflection | `src/shared/rituals.ts:32-37` |
| **Vibe check** | A one-word daily check-in, from 8 vibes | `src/shared/progression.ts:47` |
| **Game / session / round** | One of 12 social games; a played instance; one step of it | `src/shared/play/engine.ts` |
| **Play points** | Pretend points in Prediction Market (start with 10); no money value | `engine.ts:350` |
| **Tournament** | A bracket or series of game sessions | `src/server/modules/tournaments.ts` |
| **Member quiz** | A quiz written by a member | `src/server/modules/quizzes.ts` |
| **XP** | Experience points from defined actions, recorded in the XP ledger | `gamification.ts:15-49` |
| **Level / rank** | Level from total XP. Ranks: New Signal, Orbiting, Inner Circle, Supernova, Constellation Keeper | `gamification.ts:51-72` |
| **Achievement** | One of 28 milestones, each drawn as a constellation | `gamification.ts:87-117` |
| **Quest** | A daily, weekly or one-time goal with steps and an XP reward | `progression.ts:27-43` |
| **Season** | A dated period with milestone badges; Season 1 is "First Light" (2026-11-01 to 2027-01-31) | `progression.ts:64-76` |
| **Streak / grace day** | Consecutive active days; one missed day a week is forgiven | `progression.ts:86-117` |
| **Challenge** | A weekly, monthly or festival goal | `gamification.ts:132-140` |
| **Collectible** | A theme, frame, card style or badge, unlocked by level, achievement, purchase, subscription or season | `gamification.ts:144-169` |
| **Journey / Cosmic Wrapped** | The astrology-era progress area and its yearly summary | `src/server/modules/journey.ts` |
| **Year in review / year card** | A member's own year computed from counts; cards they choose to share | `src/server/modules/yearReview.ts` |
| **Journal** | A private, encrypted diary with prompts | `src/server/modules/journal.ts` |
| **Referral** | An invitation that earns 100 XP only when the friend activates | `src/server/services/referrals.ts` |
| **Activation** | Verified email, plus an identity, plus one social action | `src/server/services/activation.ts` |
| **Gift** | A digital item sent through a claim link | `src/server/modules/gifts.ts` |
| **Entitlement** | A record that a member owns something: a product, subscription, event ticket or circle tier | `src/server/services/entitlements.ts` |
| **Expanded Identity Report** | A ₹99 product with 20 sections on the five dimensions | `src/server/db/seed.ts`, `src/shared/monetisation.ts:47` |
| **Membership / Plus** | Subscription plans; student plan restricted by email domain | `src/server/modules/memberships.ts` |
| **Unlock** | A paid unlock of a creator post | `src/shared/paidAccess.ts` |
| **Creator page** | An opt-in public page with listings and tips | `src/server/modules/creators.ts` |
| **Perks** | Disclosed partner offers (module off by default) | `src/server/modules/partners.ts` |
| **Sponsored card** | A staff-reviewed contextual ad in the feed (module off by default) | `src/server/modules/ads.ts` |
| **Organisation** | A workspace for a team, college or community with its own circles (module off by default) | `src/server/modules/orgs.ts` |
| **COD merch** | Physical merchandise paid on delivery (module off by default) | `src/server/modules/merch.ts` |
| **Nakshatra Labs** | The menu group for legacy modules that staff have switched on | `src/web/components/layout/AppShell.tsx:66` |
| **Legacy modules** | Earlier verticals kept in code, off by default: community, messages, dating, matchmaking, experts, learning, marketplace, weddings | `src/shared/modules.ts:48-55` |
| **Family Bridge** | Matchmaking feature letting family see only what the principal allows (legacy) | `src/server/modules/matchmaking.ts` |

## Technical terms

| Term | Meaning | Defined in |
|---|---|---|
| **Module** | A switchable product area with API and page prefixes, a default and dependencies | `src/shared/modules.ts` |
| **Core module** | A module that cannot be disabled | `modules.ts` (`core: true`) |
| **Module gate** | The check that returns `404 module_disabled` for a disabled module's API | `src/server/app.ts:133` |
| **Feature flag** | A database row that overrides a module's default | `feature_flags` table, Admin → Flags |
| **ctx** | The server context object: config, database, logger, keys, storage | `src/server/lib/context.ts` |
| **AppError** | Typed HTTP error with a code, sent as `{ error: { code, message } }` | `src/server/lib/http.ts` |
| **requireAuth / requireCapability** | Member and staff guards | `src/server/lib/auth.ts` |
| **Capability** | A staff permission mapped to roles (for example `refunds` → admin, support) | `STAFF_CAPABILITIES` |
| **CSRF double-submit** | A random cookie that unsafe requests must echo in a header | `app.ts:114` |
| **Field encryption** | AES-256-GCM on selected columns with rotatable keys | `src/server/lib/crypto.ts:165`, `services/reencrypt.ts` |
| **XP ledger** | Append-only reward table, unique on (user, rule, source key) | `xp_ledger`, `src/server/lib/rewards.ts` |
| **Source key** | The idempotency key of an XP award (for example the post id or the date) | `rewards.ts` |
| **Payment simulator (`dev_simulator`)** | A fake payment provider for development and tests. **Not a payment gateway**; refused in production | `src/server/lib/payments.ts`, `config.ts:104` |
| **Payment event** | A stored provider webhook, unique, for idempotency | `payment_events` |
| **Paise** | 1/100 of a rupee; every amount is stored in integer paise | `src/shared/monetisation.ts` |
| **Outbox** | Queued emails delivered by the scheduler | `src/server/lib/notify.ts` |
| **Scheduler / lease** | Background jobs every 60 s; a database lease keeps it to one pass at a time | `src/server/services/scheduler.ts` |
| **Cron tick** | HTTP trigger for one scheduler pass (`x-cron-secret`) | `POST /api/v1/internal/cron/tick` |
| **PGlite** | Embedded PostgreSQL (WebAssembly), used locally and in tests | `@electric-sql/pglite` |
| **Drizzle** | The TypeScript ORM; schema in `src/server/db/schema`, migrations in `drizzle/` | |
| **Event taxonomy** | The list of about 100 analytics events, each marked meaningful or not | `src/server/lib/context.ts` |
| **Audit log** | Record of security and staff actions | `audit_logs`, `audit()` |
| **Guarded canvas (`Scene3D`)** | The three.js wrapper with fallbacks and quality control | `src/web/three/core.tsx` |
| **Graphics level** | Automatic, Eco, Balanced, High or Ultra | `src/web/three/quality.ts` |
| **Emblem mode** | Whether the landing emblem is flat SVG or 3D | `src/web/lib/brand.ts` `emblemMode` |
| **Motion tokens** | Shared durations and easings for CSS and scenes | `src/web/lib/motionTokens.ts`, `app.css` |
| **Harness** | The integration test bootstrap: real app plus a fresh database | `tests/integration/harness.ts` |
| **Status codes in these reports** | FV, IV, P, FE, BE, PD, DOC, DEP, BR, CV | `NAKSHATRA_COMPLETE_FEATURE_CATALOG.md` |
