# Nakshatra user journeys

_2026-12-05. Twenty journeys traced through the code: screen (`src/web/routes.tsx`), API route (file:line under `src/server/modules/`), tables written, and the rules that apply._

**Evidence labels:**
- **[test]**: a test that ran on 2026-12-05. Vitest passed 514 of 514; the Playwright smoke and Journey A run passed 5 of 5.
- **[hist]**: a recorded earlier run (Playwright, 2026-12-04).
- **[code]**: read in code only.

Status codes are the same as in `NAKSHATRA_COMPLETE_FEATURE_CATALOG.md`.

---

## J1. Anonymous visitor previews their archetype

**Actor:** visitor with no account. **Status:** FV.

| Step | Screen | API | Data |
|---|---|---|---|
| 1 | `/` landing (first-visit film once, then the brand emblem) | none | none |
| 2 | `/personality`: 20 statements | `GET /api/v1/personality/questions` (`studio.ts:78`) | none |
| 3 | Preview the result | `POST /api/v1/personality/preview` (`studio.ts:87`, no guard) | Nothing stored |
| 4 | Prompt to sign up and keep the result | none | none |

**Rules [code]:**
- At least 15 answers are needed.
- Answer quality can make the result "inconclusive" (`shared/personality.ts:148`).

**Evidence:**
- e2e `sweep` and `perf` [hist]
- `personality.test` [test]

## J2. Sign up and onboard

**Actor:** new member. **Status:** FV.

| Step | Screen | API | Data |
|---|---|---|---|
| 1 | `/signup` | `GET /auth/csrf`, then `POST /auth/signup` (`auth.ts:98`) | `users`, `profiles`, `notification_settings`, `sessions`; `referrals` if a code was used |
| 2 | Verification email | Outbox → SMTP (dev mailbox locally, `/dev/mailbox`) | `auth_tokens`, outbox rows |
| 3 | `/verify-email` | `POST /auth/verify-email` (`auth.ts:187`) | `users.email_verified_at` |
| 4 | `/onboarding` | `PATCH /profile` (`profile.ts:176`), and either `POST /personality/assessment` or `PUT /birth-profile` | `profiles.onboarding_completed_at` is set by either (`studio.ts:101`, `profile.ts:101`) |

**Rules:**
- 18+ and terms are required (`auth.ts:28-29`).
- The handle is generated from the name (`auth.ts:38`).
- Sign-up is rate-limited to 10 a minute.

**Evidence:**
- e2e `a-new-user` [test, 2026-12-05]
- `core.test`, `smtp.test` [test]

## J3. Save the assessment, retake later

**Status:** FV.

**Steps:**
1. `POST /personality/assessment` (`studio.ts:94`) stores the result, with the scoring version, in the identity tables.
2. It awards `assessment_completed` (50 XP, once) and the "Signal Found" achievement.
3. `/identity` reads `GET /identity/me` (`studio.ts:111`).
4. A retake adds a new point to `GET /identity/timeline` (`studio.ts:204`).

**Rules:**
- Results are deterministic.
- v1 results stay explainable (`personality.ts:187`).

**Evidence:** `features.test`, `progression.test` [test].

## J4. Share the identity card, then revoke it

**Status:** FV.

**Steps:**
1. `/identity` → share. `POST /share/identity` (`studio.ts:236`) creates a slug.
2. The public page is `/s/:slug` (`GET /share/:slug`, `studio.ts:273`). The member page is `/i/:handle`.
3. Revoke with `DELETE /share/:slug` (`studio.ts:283`).
4. Sharing counts toward the `weekly_share` quest and the `profile_shared` XP (once a day).

**Rules:**
- The share shows only what the owner's visibility settings allow.
- Astrology share cards omit sidereal longitudes (`discover.ts` header).

**Evidence:** `sharing.test` [test].

## J5. Add birth details and see the Cosmic ID

**Status:** FV.

| Step | Screen | API |
|---|---|---|
| 1 | Place search | `GET /places`, `GET /timezone` (`profile.ts:142-147`) |
| 2 | Save birth details | `PUT /birth-profile` (`profile.ts:165`). Writes `birth_profiles` and a `consent_records` row (`birth_data_processing`), and calculates both charts |
| 3 | `/cosmic-id`, `/chart`, `/today`, `/calendar` | `GET /cosmic-id/me` (`discover.ts:94`), the chart routes, `GET /daily` (`astro.ts:263`) |

**Rules:**
- Time precision is recorded.
- Times before 1956 can use the Bombay or Calcutta standard, or local mean time (`astro/time.ts`).

**Evidence:**
- e2e `a-new-user` [test]
- `birth-time-standard.test`, `discover.test`, `reference.test` [test]

## J6. Create a Bond with a friend

**Status:** FV.

**Steps:**
1. `/bonds` → `POST /bonds` (`bonds.ts:94`) creates an invitation with a token.
2. The friend opens `/bonds/invite/:token` (`GET /bonds/invitations/by-token/:token`, `bonds.ts:165`).
3. The friend responds (`POST /bonds/invitations/:id/respond`, `:175`).
4. `GET /bonds/:id/compatibility` (`:229`) uses each side's chart only if that side allows it.
5. Sharing can be changed (`:264`) or revoked (`:279`).

**XP:**
- `bond_created` (25)
- `bond_accepted` (40)

**Evidence:**
- e2e `b-relationship`, `i-privacy` [hist]
- `journeys.test` [test]

## J7. Post a Thought Drop under a pen name

**Status:** FV.

**Steps:**
1. Set a pen name: `PATCH /identity/me` (`studio.ts:133`; 3–24 characters, `studio.ts:137`), stored in `profiles.pseudonym`. This completes the `explore_pen_name` quest.
2. `/create` → `POST /posts` (`social.ts:293`), with a kind such as `confession` and `pseudonymous: true`.
3. Others reply with `POST /posts/:id/comments` (`:518`). The author gets `reply_received` (3 XP) once per replier, never from their own replies.
4. A viewer can mute the pen name without learning who it is (`DELETE /pen-mutes/:ref`, `:230`).

**Rules:** ranking uses no author signals for pseudonymous posts (`ranking.ts`).

**Evidence:**
- `security-regressions.test`, `social.test` [test]
- e2e `k-social` [hist]

## J8. Read the feed and tune it

**Status:** FV.

**Steps:**
1. `/home` → `GET /feed` (`social.ts:399`). Each item is scored by `scorePost` (`ranking.ts`) and comes back with its reasons.
2. React with `POST /posts/:id/react` (`:488`) and save with `POST /posts/:id/save` (`:563`).
3. Send "more" or "less" with `POST /posts/:id/feedback` (`:582`).

**Rules:**
- At most 3 posts per author.
- A reported post scores −5.
- An unanswered question under 48 h gets +1.5.

**Evidence:** `social.test` [test].

## J9. Found a circle and bring friends in

**Status:** FV.

| Step | API | Data |
|---|---|---|
| Create | `POST /circles` (`circles.ts:53`) | `groups` (kind circle), `group_members` |
| Invite | `POST /circles/:id/invites` (`:122`) | invite with token and expiry |
| Friend previews | `GET /circle-invites/:token` (`:164`, public) | none |
| Friend accepts | `POST /circle-invites/:token/accept` (`:174`) | membership |
| Activity | circle feed, channels, ritual answers | posts, ritual responses |

**Rewards:**
- When three members have contributed, the founder gets `circle_activated` (50 XP) and the "Circle Founder" achievement.
- The `found_a_circle` quest needs a circle, two friends who joined, and one finished game.

**Evidence:**
- `features.test`, `circle-spaces.test`, `progression.test` [test]
- e2e `r-circle-spaces` [hist]

## J10. Play a game in a circle

**Status:** FV for the shared engine (per-game edge cases are IV).

**Steps:**
1. `/play` → choose a game. `POST /play/sessions` (`play.ts:189`) creates the session in `lobby`.
2. Friends join with `POST /play/sessions/:id/join` (`:212`) and accept the consents (reuse, identity) where the game asks.
3. The host starts the game (`:261`) once the minimum number of players is met. Rounds come from `plan()`.
4. Players submit (`:288`). Each answer is validated by the game's `validate`. Rounds close; `reveal` and `score` run.
5. The game ends in `completed`. Each player who acted in at least half the rounds gets `game_completed` (20 XP).
6. Rematch with `:332`.

**Risks [doc, code]:**
- Joins are not locked, so a race can exceed the seat limit by one.
- Updates come by polling.

**Evidence:**
- `features.test`, `progression.test`, `security-regressions.test` [test]
- e2e `z8-game-hub` [hist]

## J11. Answer the daily rituals

**Status:** FV.

**Steps:**
1. Home shows today's rituals: `GET /social-rituals` (`rituals.ts:44`). The prompt is chosen deterministically for the period in the member's time zone.
2. Answer with `POST /social-rituals/:key/respond` (`:79`).
3. For Daily Choice, the response shows the aggregate split only.
4. For a Circle Question, other members' answers unlock after you answer.

**XP:**
- `ritual_response` (5) per ritual
- `ritual_completed` (10) once a day

**Evidence:** `social.test` [test].

## J12. Quests, streak and season

**Status:** FV.

**Steps:**
1. `/progress` → `GET /progress` (`progression.ts:15`). Progress is computed from real activity, never from counts the browser reports.
2. Vibe check-in: `POST /vibe` (`:32`).
3. Claim a quest: `POST /quests/:key/claim` (`:20`). The amount comes from the quest definition, once per period.
4. Claim a season milestone: `POST /seasons/:key/milestones/:at/claim` (`:26`). This grants a badge collectible.

**Rules:** one grace day a week; nothing is ever taken away.

**Evidence:**
- `progression.test` [test]
- e2e `h-progress` [hist]

## J13. Invite a friend who activates

**Status:** FV.

**Steps:**
1. `/invite` → `GET /referrals` (`referrals.ts:11`) shows the code and link.
2. The friend signs up with the code, which creates a `referrals` row: `pending`, channel `signup`.
3. Within 30 days the friend verifies their email, gets an identity, and takes one social action.
4. The referral moves to `approved`. The referrer gets `referral_activated` (100 XP) and the `bring_a_friend` quest step.
5. Over the monthly cap the referral is held; the scheduler's `heldReferrals` job releases it later.
6. A matching canonical email moves it to `rejected`.

**Evidence:** `social.test`, `sharing.test`, `modules.test` [test].

## J14. Buy the Expanded Identity Report (simulator), then get a refund

**Status:** PD. The full flow works with the **payment simulator**; it is not a real gateway.

| Step | Screen | API |
|---|---|---|
| 1 | `/shop/p/:slug` | product read (public) |
| 2 | Checkout | `POST /checkout` (`commerce.ts:237`). Creates an order (`pending_payment`) and a payment (`created`) |
| 3 | `/pay/dev/:id` | `POST /payments/dev/:id/simulate` (`modules/index.ts:85`). Only with `PAYMENT_PROVIDER=dev_simulator` |
| 4 | Webhook | `POST /payments/webhook/:provider`, signed and idempotent (`payment_events`). The payment succeeds, the order is paid and the entitlement is granted |
| 5 | `/shop/library` | `GET /library` (`commerce.ts:370`), `POST /library/:entitlementId/generate` (`:386`) builds the report |
| 6 | Refund | Member: `POST /orders/:id/refund-request` (`:334`). Staff: `POST /admin/refunds/:id/decide` (`admin.ts:277`), capability `refunds`. Inserts into `refunds` (`lib/payments.ts:209`) |

**With Razorpay**, steps 3–4 use `/pay/razorpay/:id` and Razorpay's checkout script. The CSP allows it only when that provider is set. This path is CV.

**Evidence:** `journeys.test`, `razorpay.test`, `paid-access.test` [test].

## J15. Join a paid circle tier or buy an event ticket

**Status:** PD (simulator; earnings are held, never paid out).

**Steps:**
1. Tier: `POST /circles/:id/tiers/:tierId/purchase` (`circleSpaces.ts:197`) → checkout → entitlement. The member's tier is set, and channels marked for the tier unlock.
2. Ticket: `POST /circles/:id/events/:eventId/ticket` (`:300`).
3. Cancelling the event (`:398`) triggers ticket refunds (scheduler `ticketRefunds`).
4. The owner sees held earnings at `GET /circles/:id/earnings` (`:222`).

**Evidence:**
- `circle-tiers.test`, `event-tickets.test`, `paid-access.test` [test]
- e2e `w-circle-tiers`, `z4-event-tickets` [hist]

## J16. Turn on two-factor authentication, then sign in with a recovery code

**Status:** FV.

**Steps:**
1. `/settings/security` → `POST /auth/mfa/setup` (`auth.ts:271`) returns an `otpauth://` URI. The secret is encrypted.
2. `POST /auth/mfa/enable` (`:283`) with a code. Recovery codes are issued.
3. Sign out. Sign in: the first answer is `mfaRequired`. Then `POST /auth/login` with `recoveryCode` consumes one code and audits `auth.mfa_recovery_used`.
4. A notification reports the new sign-in.

**Evidence:**
- `mfa-recovery.test`, `core.test` [test]
- e2e `n-recovery` [hist]

## J17. Report content; moderation; appeal

**Status:** FV.

**Steps:**
1. A member reports content: `POST /reports` (`social.ts:768`).
2. Staff open `/admin/reports` and act with `POST /admin/reports/:id/action` (`admin.ts:116`): remove, warn or suspend. The action is audited.
3. A suspended member can still sign in to appeal (`allowSuspended`): `POST /appeals` (`account.ts:287`, 5 a day).
4. Staff decide with `POST /admin/appeals/:id/decide` (`admin.ts:155`).
5. Inside a circle, admins use the circle's own queue (`circleSpaces.ts:428-535`).

**Evidence:**
- `journeys.test`, `production-audit.test`, `circle-spaces.test`, `core.test` [test]

## J18. Export my data and delete my account

**Status:** FV.

**Steps:**
1. `/settings/data` → `POST /privacy/export` (`account.ts:99`, 5 an hour) returns JSON of the member's own records. Eight integration test files check that their feature's data is included.
2. `POST /privacy/delete-account` (`account.ts:168`) needs the password and the typed word `DELETE`.
3. `deleteAccount` (`:303`) works in one transaction:
   - records a `deletion_requests` row
   - hard-deletes personal records, such as birth profiles
   - anonymises what must remain: the profile becomes `deleted-…` / "Deleted user"; the email is replaced and the password disabled (`account.ts:391-392`); finished cash-on-delivery orders lose their address
   - **keeps** orders, payments, refunds, bookings (pseudonymised, for accounting) and security audit entries (`:397`)
   - removes stored files from disk or the bucket after the commit
4. The cookie is cleared.

**Evidence:** `journeys.test`, `production-audit.test`, `robustness.test` [test].

## J19. Staff switch a module on or off

**Status:** FV.

**Steps:**
1. `/admin/flags` → `GET /admin/flags` (`admin.ts:542`) → `PUT /admin/flags/:key` (`:547`). This writes `feature_flags` and is audited.
2. The effect is immediate:
   - the API prefixes answer `404 module_disabled` (`app.ts:133`)
   - the menu entry disappears
   - the page shows "unavailable"
   - the module's scheduler jobs skip
3. Dependencies are respected. Dating needs messages; matchmaking needs astrology and messages.

**Evidence:**
- `modules.test` [test]
- e2e `legacy-modules` [hist]
- e2e smoke admin sections [test]

## J20. Keep a private journal and share a year card

**Status:** FV.

**Steps:**
1. `/journal` → `POST /journal` (`journal.ts:33`). The body is encrypted (`journal_entries.body_enc`) and readable by nobody else.
2. `/year` → `GET /year-review` (`yearReview.ts:66`). It is computed from counts only, never content.
3. The member picks cards to share: `POST /year-review/cards` (`:83`). Each card gets a public page at `/y/:slug` (`GET /year-cards/:slug`, `:121`).
4. Moods and journal entries are never put on a card.
5. A card can be revoked (`DELETE /year-review/cards/:slug`, `:112`).

**Evidence:**
- `journal.test`, `field-encryption.test`, `year-review.test` [test]
- e2e `y-journal`, `z-year-review` [hist]

---

## Summary

| Status | Journeys |
|---|---|
| FV | 18 (J1–J13, J16–J20) |
| PD (simulator payments) | 2 (J14, J15) |

| Evidence | Journeys |
|---|---|
| Tested through the API on 2026-12-05 [test] | All 20 |
| Tested in the browser on 2026-12-05 [test] | J2 and J5 (Journey A), and the screens of all journeys (route smoke) |
| Browser flows from 2026-12-04 [hist] | The rest |

**Journeys that depend on external services in production (CV):**
- J2: verification email needs SMTP.
- J14 and J15: live payments need Razorpay.
