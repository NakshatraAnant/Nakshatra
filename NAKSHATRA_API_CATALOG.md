# Nakshatra API catalogue

_Generated 2026-12-05 from the source on branch `product-evolution` (including uncommitted changes) by parsing every `app.get/post/patch/put/delete` call in `src/server/modules/*.ts` and `src/server/app.ts`. **Evidence type: verified implementation** (static reading of code). Whether each route behaves correctly is a separate question, covered by the test evidence in the master report §18._

## How to read this

- **Guards** are detected from calls inside the handler: `auth` = `requireAuth`; `staff:<cap>` = `requireCapability` (see `STAFF_CAPABILITIES` in `src/server/lib/auth.ts`); `role:` = `requireRole`; `circle`, `circleAdmin`, `creator`, `org`, `orgAdmin`, `seller`, `datingEligible`, `feature` = module-specific helpers; `signature` = HMAC check on a webhook; `cron-secret` = `x-cron-secret` header; `local-only` = loopback only. **none** means the handler calls no guard; every such route was reviewed by hand and is listed in §3.
- **Module** comes from the API prefixes in `src/shared/modules.ts`. When a module is disabled, an `onRequest` hook answers its prefixes with `404 module_disabled` (`src/server/services/modules.ts`).
- **Effects**: `xp` awardXp, `notify` in-app/email notification, `event` analytics `track()`, `audit` audit log, `email` direct email, `payment` checkout, `txn` database transaction.
- **Rate**: per-route limit `max/window` where the route overrides the global limit (600 requests/minute per IP, `src/server/app.ts:87`).
- Every state-changing request also needs the CSRF header that matches the `nk_csrf` cookie (double-submit), enforced globally in `src/server/app.ts`.

## 1. Totals

| Measure | Count |
|---|---|
| Routes | 575 |
| Files | 42 |
| By method | GET 232, POST 267, PUT 19, DELETE 35, PATCH 22 |
| By guard | auth 368, staff 87, none 53, auth+circle 19, auth+circleAdmin 12, creator 9, seller 4, auth+org 4, auth+orgAdmin 4, auth+feature 3, auth+creator 3, auth+datingEligible 3, auth+circle+circleAdmin 2, signature 2, local-only 1, cron-secret 1 |

## 2. Routes per module

| Module | Default | Routes |
|---|---|---|
| (platform) | always registered (not module-gated) | 158 |
| astrology | on by default | 56 |
| circles | on by default | 49 |
| thoughts | core (always on) | 40 |
| weddings | off by default | 34 |
| play | on by default | 28 |
| experts | off by default | 25 |
| learning | off by default | 21 |
| matchmaking | off by default | 19 |
| premium | on by default | 15 |
| ads | off by default | 14 |
| orgs | off by default | 14 |
| creators | on by default | 12 |
| dating | off by default | 12 |
| identity | core (always on) | 12 |
| messages | off by default | 9 |
| partners | off by default | 9 |
| gamification | core (always on) | 8 |
| merch | off by default | 7 |
| community | off by default | 7 |
| marketplace | off by default | 5 |
| referrals | core (always on) | 5 |
| journal | on by default | 5 |
| yearReview | on by default | 5 |
| people | on by default | 3 |
| rituals | core (always on) | 3 |

`(platform)` covers auth, account, settings, notifications, search, support, admin, payments, uploads, health, internal cron and other routes outside every module prefix.

## 3. Routes with no guard (public by design)

Each was read by hand. All are either public pages, public catalogue reads, token-addressed links (the token is the secret), sign-in flows, or machine endpoints with their own secret.

| Method | Path | Where | Why it is public |
|---|---|---|---|
| POST | `/api/v1/client-errors` | modules/account.ts:295 | Error beacon; message and route only, rate-limited |
| GET | `/api/v1/charts/configs` | modules/astro.ts:83 | Public catalogue, reference data or preview |
| GET | `/api/v1/panchang` | modules/astro.ts:195 | Public catalogue, reference data or preview |
| GET | `/api/v1/calendar/month` | modules/astro.ts:202 | Public catalogue, reference data or preview |
| GET | `/api/v1/calendar/festivals` | modules/astro.ts:215 | Public catalogue, reference data or preview |
| GET | `/api/v1/calendar/export.ics` | modules/astro.ts:221 | Public catalogue, reference data or preview |
| GET | `/api/v1/muhurat` | modules/astro.ts:238 | Public catalogue, reference data or preview |
| GET | `/api/v1/moon-phases` | modules/astro.ts:247 | Public catalogue, reference data or preview |
| GET | `/api/v1/rituals` | modules/astro.ts:301 | Public catalogue, reference data or preview |
| GET | `/api/v1/auth/csrf` | modules/auth.ts:93 | Sign-in and recovery flow (rate-limited 10/min) |
| POST | `/api/v1/auth/signup` | modules/auth.ts:98 | Sign-in and recovery flow (rate-limited 10/min) |
| POST | `/api/v1/auth/login` | modules/auth.ts:142 | Sign-in and recovery flow (rate-limited 10/min) |
| POST | `/api/v1/auth/logout` | modules/auth.ts:175 | Sign-in and recovery flow (rate-limited 10/min) |
| GET | `/api/v1/auth/me` | modules/auth.ts:181 | Sign-in and recovery flow (rate-limited 10/min) |
| POST | `/api/v1/auth/verify-email` | modules/auth.ts:187 | Sign-in and recovery flow (rate-limited 10/min) |
| POST | `/api/v1/auth/forgot-password` | modules/auth.ts:210 | Sign-in and recovery flow (rate-limited 10/min) |
| POST | `/api/v1/auth/reset-password` | modules/auth.ts:221 | Sign-in and recovery flow (rate-limited 10/min) |
| GET | `/api/v1/dev/mailbox` | modules/auth.ts:361 | Development mailbox: never registered in production; needs `MAIL_TRANSPORT=dev_mailbox`; loopback requests only, proxied requests refused |
| GET | `/api/v1/shared-reports/link/:token` | modules/bonds.ts:382 | Addressed by an unguessable token or serial |
| GET | `/api/v1/features` | modules/circles.ts:28 | Public catalogue, reference data or preview |
| GET | `/api/v1/circle-invites/:token` | modules/circles.ts:164 | Addressed by an unguessable token or serial |
| GET | `/api/v1/products` | modules/commerce.ts:153 | Public catalogue, reference data or preview |
| GET | `/api/v1/products/:slug` | modules/commerce.ts:170 | Public profile or share page; server applies the owner's visibility settings |
| GET | `/api/v1/subscriptions` | modules/commerce.ts:430 | Public catalogue, reference data or preview |
| GET | `/api/v1/dating/safety` | modules/dating.ts:275 | Public catalogue, reference data or preview |
| POST | `/api/v1/discover/cosmic-id` | modules/discover.ts:80 | Public catalogue, reference data or preview |
| GET | `/api/v1/discover/sample` | modules/discover.ts:89 | Public catalogue, reference data or preview |
| POST | `/api/v1/discover/events` | modules/discover.ts:108 | Public catalogue, reference data or preview |
| GET | `/api/v1/experts` | modules/experts.ts:100 | Public catalogue, reference data or preview |
| GET | `/api/v1/experts/:id` | modules/experts.ts:132 | Public catalogue, reference data or preview |
| GET | `/api/v1/experts/:id/availability` | modules/experts.ts:152 | Public catalogue, reference data or preview |
| GET | `/api/v1/gifts/claim/:token` | modules/gifts.ts:16 | Addressed by an unguessable token or serial |
| POST | `/api/v1/payments/webhook/:provider` | modules/index.ts:53 | Machine endpoint; verified by HMAC signature |
| POST | `/api/v1/internal/cron/tick` | modules/internal.ts:14 | Machine endpoint; `x-cron-secret` |
| GET | `/api/v1/courses` | modules/learning.ts:63 | Public catalogue, reference data or preview |
| GET | `/api/v1/courses/:slug` | modules/learning.ts:90 | Public profile or share page; server applies the owner's visibility settings |
| GET | `/api/v1/certificates/:serial` | modules/learning.ts:249 | Addressed by an unguessable token or serial |
| GET | `/api/v1/merch/products` | modules/merch.ts:109 | Public catalogue, reference data or preview |
| GET | `/api/v1/org-invites/:token` | modules/orgs.ts:180 | Addressed by an unguessable token or serial |
| POST | `/api/v1/partners/postback/:partnerId` | modules/partners.ts:56 | Machine endpoint; verified by HMAC signature |
| GET | `/api/v1/play/games` | modules/play.ts:160 | Public catalogue, reference data or preview |
| GET | `/api/v1/places` | modules/profile.ts:142 | Public catalogue, reference data or preview |
| GET | `/api/v1/timezone` | modules/profile.ts:147 | Public catalogue, reference data or preview |
| GET | `/api/v1/avatars/:id` | modules/profile.ts:227 | Public profile or share page; server applies the owner's visibility settings |
| GET | `/api/v1/u/:handle` | modules/profile.ts:259 | Public profile or share page; server applies the owner's visibility settings |
| GET | `/api/v1/personality/questions` | modules/studio.ts:78 | Public catalogue, reference data or preview |
| POST | `/api/v1/personality/preview` | modules/studio.ts:87 | Public catalogue, reference data or preview |
| GET | `/api/v1/identity/u/:handle` | modules/studio.ts:170 | Public profile or share page; server applies the owner's visibility settings |
| GET | `/api/v1/share/:slug` | modules/studio.ts:273 | Public profile or share page; server applies the owner's visibility settings |
| GET | `/api/v1/rsvp/:token` | modules/weddings.ts:302 | Addressed by an unguessable token or serial |
| POST | `/api/v1/rsvp/:token` | modules/weddings.ts:311 | Addressed by an unguessable token or serial |
| GET | `/api/v1/vendors` | modules/weddings.ts:324 | Public catalogue, reference data or preview |
| GET | `/api/v1/vendors/:id` | modules/weddings.ts:333 | Public catalogue, reference data or preview |
| GET | `/api/v1/year-cards/:slug` | modules/yearReview.ts:121 | Public profile or share page; server applies the owner's visibility settings |
| GET | `/api/health` | app.ts:146 | Health and capability probe; no personal data |
| GET | `/api/v1/integrations` | app.ts:152 | Health and capability probe; no personal data |
| GET | `/uploads/public/:name` | app.ts:158 | Public catalogue, reference data or preview |

## 4. Full route list by source file

### src/server/app.ts (3)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 146 | GET | `/api/health` | — | none |  |  |  |  |  |
| 152 | GET | `/api/v1/integrations` | — | none |  |  |  |  |  |
| 158 | GET | `/uploads/public/:name` | — | none | params |  |  |  |  |

### src/server/modules/account.ts (20)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 29 | GET | `/api/v1/notifications` | — | auth | query | notifications |  |  | ---------- Notifications ---------- |
| 37 | POST | `/api/v1/notifications/read` | — | auth | body | notifications |  |  |  |
| 45 | GET | `/api/v1/notification-preferences` | — | auth |  | notificationPreferences, notificationSettings |  |  |  |
| 57 | PUT | `/api/v1/notification-preferences` | — | auth | body | notificationPreferences, notificationSettings |  |  |  |
| 74 | GET | `/api/v1/consents` | — | auth |  | consentRecords |  |  | ---------- Consents ---------- |
| 82 | POST | `/api/v1/consents` | — | auth | body | consentRecords, birthProfiles, assessmentResults, profiles, chartShareGrants | audit |  |  |
| 99 | POST | `/api/v1/privacy/export` | — | auth |  | users, profiles, birthProfiles, charts, savedInsights, timelineEvents, ritualCompletions, bonds | audit | 5/1 hour | ---------- Data export ---------- |
| 168 | POST | `/api/v1/privacy/delete-account` | — | auth | body | users |  | 5/1 hour | ---------- Account deletion ---------- |
| 179 | GET | `/api/v1/search` | — | auth | query | profiles, users, expertProfiles, courses, products, events, vendors, groups |  |  | ---------- Global search ---------- |
| 214 | GET | `/api/v1/search/history` | — | auth |  | searchHistory, savedSearches |  |  |  |
| 221 | DELETE | `/api/v1/search/history` | — | auth |  | searchHistory |  |  |  |
| 227 | POST | `/api/v1/search/saved` | — | auth | body | savedSearches |  |  |  |
| 234 | DELETE | `/api/v1/search/saved/:id` | — | auth | params | savedSearches |  |  |  |
| 242 | GET | `/api/v1/support/tickets` | — | auth |  | supportTickets |  |  | ---------- Support & appeals ---------- |
| 248 | POST | `/api/v1/support/tickets` | — | auth | body | supportTickets, ticketMessages | txn | 10/1 hour |  |
| 259 | GET | `/api/v1/support/tickets/:id` | — | auth | params | supportTickets, ticketMessages |  |  |  |
| 268 | POST | `/api/v1/support/tickets/:id/messages` | — | auth | body, params | supportTickets, ticketMessages |  |  |  |
| 280 | GET | `/api/v1/appeals` | — | auth |  | moderationActions, appeals |  |  |  |
| 287 | POST | `/api/v1/appeals` | — | auth | body | appeals |  | 5/1 day |  |
| 295 | POST | `/api/v1/client-errors` | — | none | body | deletionRequests, birthProfiles, charts, savedInsights, timelineEvents, chartShareGrants, bonds, bondNotes | event, txn | 30/1 minute | ---------- Client error reporting (no personal data) ---------- |

### src/server/modules/admin.ts (54)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 26 | GET | `/api/v1/admin/overview` | — | staff:users.view |  | users, reports, verificationRequests, refunds, disputes, supportTickets, courses, products |  |  | ---------- Overview ---------- |
| 42 | GET | `/api/v1/admin/users` | — | staff:users.view | query | users, profiles, userRoles |  |  | ---------- Users ---------- |
| 54 | GET | `/api/v1/admin/users/:id` | — | staff:users.view | params | users, profiles, userRoles, reports, moderationActions, birthProfiles | audit |  | Admin user detail intentionally excludes birth date/time/place. |
| 68 | POST | `/api/v1/admin/users/:id/status` | — | staff:moderation | body, params | userRoles, users, sessions, moderationActions | notify, audit, txn |  |  |
| 86 | POST | `/api/v1/admin/users/:id/roles` | — | staff:users.manage | body, params | userRoles | audit |  |  |
| 98 | GET | `/api/v1/admin/reports` | — | staff:moderation | query | reports, posts, comments, messages, datingProfiles |  |  | ---------- Moderation ---------- |
| 116 | POST | `/api/v1/admin/reports/:id/action` | — | staff:moderation | body, params | reports, posts, comments, messages, reviews, userRoles, users, sessions | notify, audit, txn |  |  |
| 148 | GET | `/api/v1/admin/appeals` | — | staff:moderation |  | appeals |  |  |  |
| 155 | POST | `/api/v1/admin/appeals/:id/decide` | — | staff:moderation | body, params | appeals, moderationActions, users, datingProfiles | notify, audit |  |  |
| 178 | GET | `/api/v1/admin/verifications` | — | staff:verification | query | verificationRequests, expertProfiles, expertCredentials, vendors |  |  | ---------- Verification ---------- |
| 192 | GET | `/api/v1/admin/verifications/:id/evidence/:index` | — | staff:verification | params | verificationRequests, uploads | audit |  |  |
| 204 | POST | `/api/v1/admin/verifications/:id/decide` | — | staff:verification | body, params | verificationRequests, datingProfiles, matchmakingProfiles, expertProfiles, expertCredentials, userRoles, vendors | notify, audit, txn |  |  |
| 232 | GET | `/api/v1/admin/bookings` | — | staff:refunds |  | bookings |  |  | ---------- Bookings, disputes, refunds, payouts ---------- |
| 238 | GET | `/api/v1/admin/disputes` | — | staff:refunds |  | disputes |  |  |  |
| 244 | POST | `/api/v1/admin/disputes/:id/resolve` | — | staff:refunds | body, params | disputes, bookings | notify, audit |  |  |
| 270 | GET | `/api/v1/admin/refunds` | — | staff:refunds | query | refunds, payments |  |  |  |
| 277 | POST | `/api/v1/admin/refunds/:id/decide` | — | staff:refunds | body, params | payments | notify |  |  |
| 287 | POST | `/api/v1/admin/payouts/generate` | — | staff:refunds | body | payouts, bookings | audit |  |  |
| 310 | POST | `/api/v1/admin/payouts/:id/mark-paid` | — | staff:refunds | body, params | payouts | notify, audit |  |  |
| 321 | GET | `/api/v1/admin/payouts` | — | staff:refunds |  | payouts |  |  |  |
| 327 | GET | `/api/v1/admin/products` | — | staff:commerce |  | products, productVariants |  |  | ---------- Commerce ---------- |
| 334 | POST | `/api/v1/admin/products/:id/status` | — | staff:commerce | body, params | products | audit |  |  |
| 344 | POST | `/api/v1/admin/variants/:id/stock` | — | staff:commerce | body, params | productVariants, inventoryMovements | audit |  |  |
| 355 | GET | `/api/v1/admin/orders` | — | staff:commerce |  | orders |  |  |  |
| 361 | POST | `/api/v1/admin/orders/:id/shipment` | — | staff:commerce | body, params | orders, shipments | notify, audit |  |  |
| 375 | POST | `/api/v1/admin/returns/:id` | — | staff:commerce | body, params | returnRequests, orderItems, productVariants, inventoryMovements, orders | audit |  |  |
| 397 | GET | `/api/v1/admin/subscriptions` | — | staff:commerce |  | subscriptions |  |  |  |
| 402 | POST | `/api/v1/admin/discounts` | — | staff:commerce | body | discounts | audit |  |  |
| 411 | GET | `/api/v1/admin/discounts` | — | staff:commerce |  | discounts |  |  |  |
| 417 | GET | `/api/v1/admin/courses` | — | staff:content |  | courses |  |  | ---------- Courses, creators, vendors, weddings ---------- |
| 422 | POST | `/api/v1/admin/courses/:id/review` | — | staff:content | body, params | courses, products, productVariants | notify, audit |  |  |
| 440 | GET | `/api/v1/admin/vendors` | — | staff:verification |  | vendors |  |  |  |
| 445 | POST | `/api/v1/admin/vendors/:id/status` | — | staff:verification | body, params | vendors | audit |  |  |
| 455 | POST | `/api/v1/admin/experts/:id/status` | — | staff:verification | body, params | expertProfiles | audit |  |  |
| 465 | GET | `/api/v1/admin/wedding-bookings` | — | staff:refunds |  | vendorBookings |  |  |  |
| 470 | POST | `/api/v1/admin/reviews/:id/status` | — | staff:moderation | body, params | reviews | audit |  |  |
| 480 | GET | `/api/v1/admin/reviews` | — | staff:moderation |  | reviews |  |  |  |
| 486 | GET | `/api/v1/admin/interpretations` | — | staff:content | query | interpretationContent |  |  | ---------- Interpretation content & calculation configs ---------- |
| 493 | POST | `/api/v1/admin/interpretations/:ruleKey/versions` | — | staff:content | body, params | interpretationContent | audit, txn |  |  |
| 509 | GET | `/api/v1/admin/calculation-configs` | — | staff:content |  | calculationConfigs |  |  |  |
| 514 | POST | `/api/v1/admin/calculation-configs/:key` | — | staff:content | body, params | calculationConfigs | audit |  |  |
| 527 | GET | `/api/v1/admin/notification-templates` | — | staff:content |  | notificationTemplates |  |  | ---------- Notification templates, flags, settings ---------- |
| 532 | PUT | `/api/v1/admin/notification-templates/:key` | — | staff:content | body, params | notificationTemplates | audit |  |  |
| 542 | GET | `/api/v1/admin/flags` | — | staff:flags |  | featureFlags, experiments |  |  |  |
| 547 | PUT | `/api/v1/admin/flags/:key` | — | staff:flags | body, params | featureFlags | audit |  |  |
| 558 | GET | `/api/v1/admin/settings` | — | staff:flags |  | platformSettings |  |  |  |
| 563 | PUT | `/api/v1/admin/settings/:key` | — | staff:flags | body, params |  | audit |  |  |
| 574 | GET | `/api/v1/admin/tickets` | — | staff:support | query | supportTickets |  |  | ---------- Support & privacy requests ---------- |
| 582 | GET | `/api/v1/admin/tickets/:id` | — | staff:support | params | supportTickets, ticketMessages |  |  |  |
| 590 | POST | `/api/v1/admin/tickets/:id/reply` | — | staff:support | body, params | supportTickets, ticketMessages | notify |  |  |
| 602 | GET | `/api/v1/admin/privacy-requests` | — | staff:privacy |  | dataExportRequests, deletionRequests |  |  |  |
| 609 | POST | `/api/v1/admin/users/:id/delete` | — | staff:users.manage | body, params |  | audit |  |  |
| 621 | GET | `/api/v1/admin/audit` | — | staff:audit | query | auditLogs |  |  | ---------- Audit log ---------- |
| 629 | GET | `/api/v1/admin/analytics` | — | staff:analytics | query | name, label, anonymous |  |  | ---------- Analytics ---------- |

### src/server/modules/ads.ts (14)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 32 | GET | `/api/v1/ads/slot` | ads | auth | query | profiles, adCampaigns, adAdvertisers, adHides, adDelivery |  | 60/1 minute | One sponsored card for this feed position, or none. Eligible: approved, inside its dates, advertiser active, contextual match, not hidden by |
| 62 | POST | `/api/v1/ads/:id/click` | ads | auth | body, params | adDelivery |  | 60/1 minute |  |
| 75 | POST | `/api/v1/ads/:id/hide` | ads | auth | body, params | adCampaigns, adHides | event |  |  |
| 89 | GET | `/api/v1/ads/sponsored` | ads | auth | query | profiles, adCampaigns, adAdvertisers, adHides, adParticipation |  | 60/1 minute | Live sponsored quizzes or challenges for this member, with their own progress. No rewards are attached. |
| 127 | POST | `/api/v1/ads/:id/quiz` | ads | auth | body, params | adParticipation |  | 20/10 minutes | Answer a sponsored quiz once. Scored on the server; the sponsor only ever sees totals. |
| 143 | POST | `/api/v1/ads/:id/quest` | ads | auth | body, params | adParticipation, adCampaigns |  | 30/10 minutes | Join, finish or leave a sponsored challenge. Self-reported, and it earns nothing. |
| 187 | GET | `/api/v1/admin/ads` | ads | staff:moderation |  | adAdvertisers, adCampaigns, adDelivery, adHides, adParticipation |  |  |  |
| 207 | POST | `/api/v1/admin/ads/advertisers` | ads | staff:commerce | body | adAdvertisers | audit |  |  |
| 215 | POST | `/api/v1/admin/ads/advertisers/:id/status` | ads | staff:moderation | body, params | adAdvertisers | audit |  |  |
| 225 | POST | `/api/v1/admin/ads/campaigns` | ads | staff:commerce | body | adAdvertisers, adCampaigns | audit |  |  |
| 238 | PATCH | `/api/v1/admin/ads/campaigns/:id` | ads | staff:commerce | body, params | adCampaigns | audit |  | Any edit returns the campaign to draft, so changed creative is always reviewed again. |
| 251 | POST | `/api/v1/admin/ads/campaigns/:id/submit` | ads | staff:commerce | params | adCampaigns | audit |  |  |
| 264 | POST | `/api/v1/admin/ads/campaigns/:id/review` | ads | staff:moderation | body, params | adCampaigns | audit |  | Four-eyes review: whoever wrote or submitted a campaign can't approve it. |
| 278 | POST | `/api/v1/admin/ads/campaigns/:id/status` | ads | staff:moderation | body, params | adCampaigns | audit |  |  |

### src/server/modules/astro.ts (33)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 74 | GET | `/api/v1/charts/me` | astrology | auth | query |  |  |  |  |
| 83 | GET | `/api/v1/charts/configs` | astrology | none |  |  |  |  |  |
| 88 | POST | `/api/v1/charts/explored` | astrology | auth | body | userLocations | xp, event |  |  |
| 98 | POST | `/api/v1/charts/snapshots` | astrology | auth | body | charts |  |  |  |
| 111 | GET | `/api/v1/charts/snapshots` | astrology | auth |  | charts |  |  |  |
| 118 | GET | `/api/v1/charts/snapshots/:id` | astrology | auth | params | charts |  |  |  |
| 126 | DELETE | `/api/v1/charts/snapshots/:id` | astrology | auth | params | charts |  |  |  |
| 135 | POST | `/api/v1/charts/calculate` | astrology | auth | body |  |  | 30/1 minute | Ad-hoc chart for arbitrary data (not stored) — e.g. learning or checking an event time. |
| 152 | GET | `/api/v1/charts/me/transits` | astrology | auth | query |  |  |  |  |
| 168 | GET | `/api/v1/charts/me/progressions` | astrology | auth |  |  |  |  |  |
| 175 | GET | `/api/v1/charts/me/solar-return` | astrology | auth | query | userLocations |  |  |  |
| 185 | GET | `/api/v1/numerology/me` | astrology | auth |  | profiles |  |  |  |
| 195 | GET | `/api/v1/panchang` | astrology | none | query |  |  |  |  |
| 202 | GET | `/api/v1/calendar/month` | astrology | none | query |  |  |  |  |
| 215 | GET | `/api/v1/calendar/festivals` | astrology | none | query |  |  |  |  |
| 221 | GET | `/api/v1/calendar/export.ics` | astrology | none | query |  |  |  |  |
| 238 | GET | `/api/v1/muhurat` | astrology | none | query |  |  |  |  |
| 247 | GET | `/api/v1/moon-phases` | astrology | none | query |  |  |  |  |
| 263 | GET | `/api/v1/daily` | astrology | auth |  | lessonProgressDaily, ritualCompletions | event |  |  |
| 286 | POST | `/api/v1/daily/lesson/:key/complete` | astrology | auth | body, params | lessonProgressDaily | xp, event |  |  |
| 301 | GET | `/api/v1/rituals` | astrology | none |  |  |  |  |  |
| 303 | POST | `/api/v1/rituals/complete` | astrology | auth | body | ritualCompletions | xp, event |  |  |
| 322 | GET | `/api/v1/rituals/history` | astrology | auth | query | ritualCompletions |  |  |  |
| 331 | GET | `/api/v1/insights` | astrology | auth |  | savedInsights |  |  |  |
| 337 | POST | `/api/v1/insights` | astrology | auth | body | savedInsights | xp, event |  |  |
| 353 | PATCH | `/api/v1/insights/:id` | astrology | auth | body, params | savedInsights |  |  |  |
| 362 | DELETE | `/api/v1/insights/:id` | astrology | auth | params | savedInsights |  |  |  |
| 376 | GET | `/api/v1/timeline` | astrology | auth | query | timelineEvents |  |  |  |
| 412 | POST | `/api/v1/timeline` | astrology | auth | body | timelineEvents | xp, event |  |  |
| 424 | PATCH | `/api/v1/timeline/:id` | astrology | auth | body, params | timelineEvents |  |  |  |
| 433 | DELETE | `/api/v1/timeline/:id` | astrology | auth | params | timelineEvents |  |  |  |
| 441 | GET | `/api/v1/timeline/export` | astrology | auth |  | timelineEvents |  |  |  |
| 451 | GET | `/api/v1/recap` | astrology | auth | query | xpLedger, ritualCompletions, timelineEvents, savedInsights, bonds, lessonProgress, userAchievements, charAt |  |  |  |

### src/server/modules/auth.ts (19)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 93 | GET | `/api/v1/auth/csrf` | — | none |  |  |  |  |  |
| 98 | POST | `/api/v1/auth/signup` | — | none | body | users, profiles, consentRecords, notificationSettings, notificationPreferences, referrals, identityShares | event, audit, email, txn |  |  |
| 142 | POST | `/api/v1/auth/login` | — | none | body | users, auditLogs | notify, event, audit |  |  |
| 175 | POST | `/api/v1/auth/logout` | — | none |  | sessions |  |  |  |
| 181 | GET | `/api/v1/auth/me` | — | none |  |  |  |  |  |
| 187 | POST | `/api/v1/auth/verify-email` | — | none | body | authTokens, users | event, txn |  |  |
| 202 | POST | `/api/v1/auth/resend-verification` | — | auth |  |  | email |  |  |
| 210 | POST | `/api/v1/auth/forgot-password` | — | none | body | users | email |  |  |
| 221 | POST | `/api/v1/auth/reset-password` | — | none | body | authTokens, users, sessions | notify, audit, txn |  |  |
| 239 | POST | `/api/v1/auth/change-password` | — | auth | body | users, sessions, authTokens | notify, audit |  |  |
| 252 | GET | `/api/v1/auth/sessions` | — | auth |  | sessions |  |  |  |
| 262 | DELETE | `/api/v1/auth/sessions/:id` | — | auth | params | sessions | audit |  |  |
| 271 | POST | `/api/v1/auth/mfa/setup` | — | auth |  | users |  |  |  |
| 283 | POST | `/api/v1/auth/mfa/enable` | — | auth | body | users, sessions | notify, audit |  |  |
| 296 | POST | `/api/v1/auth/mfa/disable` | — | auth | body | users, sessions | notify, audit |  |  |
| 319 | POST | `/api/v1/auth/mfa/verify` | — | auth | body | users, sessions | audit |  |  |
| 334 | GET | `/api/v1/auth/mfa/recovery-codes` | — | auth |  |  |  |  |  |
| 340 | POST | `/api/v1/auth/mfa/recovery-codes` | — | auth | body | users | notify, audit |  | New set of recovery codes. Needs the password and a current authenticator code; old codes stop working. |
| 361 | GET | `/api/v1/dev/mailbox` | — | local-only | query | emailOutbox |  |  |  |

### src/server/modules/bonds.ts (18)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 70 | GET | `/api/v1/bonds` | astrology | auth |  | bonds, bondInvitations |  |  |  |
| 94 | POST | `/api/v1/bonds` | astrology | auth | body | birthProfiles, bonds, profiles, users, bondInvitations, chartShareGrants | xp, notify, event, txn |  | Creates a Bond. Either invites an existing user (consent-based) or stores a private bond with self-entered birth data. |
| 165 | GET | `/api/v1/bonds/invitations/by-token/:token` | astrology | auth | params | bondInvitations, bonds |  |  |  |
| 175 | POST | `/api/v1/bonds/invitations/:id/respond` | astrology | auth | body, params | bondInvitations, bonds, chartShareGrants | xp, notify, event, txn |  |  |
| 210 | GET | `/api/v1/bonds/:id` | astrology | auth | params | bondNotes, bondMilestones |  |  |  |
| 229 | GET | `/api/v1/bonds/:id/compatibility` | astrology | auth | params | compatibilityResults | event |  |  |
| 253 | PATCH | `/api/v1/bonds/:id` | astrology | auth | body, params | bonds |  |  |  |
| 264 | POST | `/api/v1/bonds/:id/sharing` | astrology | auth | body, params | chartShareGrants | audit, txn |  | Changes what the caller shares with the partner, or revokes the bond entirely. |
| 279 | POST | `/api/v1/bonds/:id/revoke` | astrology | auth | params | chartShareGrants, bonds, reportShares | audit, txn |  |  |
| 292 | DELETE | `/api/v1/bonds/:id` | astrology | auth | params | bonds, chartShareGrants, compatibilityResults, birthProfiles | audit, txn |  |  |
| 307 | POST | `/api/v1/bonds/:id/notes` | astrology | auth | body, params | bondNotes |  |  |  |
| 316 | DELETE | `/api/v1/bonds/:id/notes/:noteId` | astrology | auth | params | bondNotes |  |  |  |
| 324 | POST | `/api/v1/bonds/:id/milestones` | astrology | auth | body, params | bondMilestones | notify |  |  |
| 335 | POST | `/api/v1/bonds/:id/share-report` | astrology | auth | body, params | compatibilityResults, profiles, reportShares | notify, event |  |  |
| 355 | DELETE | `/api/v1/report-shares/:id` | astrology | auth | params | reportShares |  |  |  |
| 373 | GET | `/api/v1/shared-reports/:id` | astrology | auth | params | reportShares, compatibilityResults |  |  |  |
| 382 | GET | `/api/v1/shared-reports/link/:token` | astrology | none | params | reportShares, compatibilityResults |  |  |  |
| 391 | GET | `/api/v1/bonds/graph` | astrology | auth |  | bonds |  |  | Permission-aware relationship graph for the 3D constellation. |

### src/server/modules/circleMarket.ts (9)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 46 | GET | `/api/v1/circles/:id/listings` | circles | auth, circle | query, params | circleListings, listingInterests |  |  |  |
| 64 | POST | `/api/v1/circles/:id/listings` | circles | auth, circle | body, params | uploads, circleListings | event | 20/1 hour |  |
| 86 | GET | `/api/v1/circles/:id/listings/:listingId` | circles | auth | params | listingInterests, listingMessages |  |  |  |
| 108 | PATCH | `/api/v1/circles/:id/listings/:listingId` | circles | auth | body, params | circleListings |  |  |  |
| 125 | POST | `/api/v1/circles/:id/listings/:listingId/remove` | circles | auth | body, params | circleListings | notify, audit |  | Circle owners and moderators can remove any listing (audited, seller told). |
| 141 | POST | `/api/v1/circles/:id/listings/:listingId/interest` | circles | auth | body, params | listingInterests | notify | 30/1 hour |  |
| 158 | DELETE | `/api/v1/circles/:id/listings/:listingId/interest` | circles | auth | params | listingInterests |  |  |  |
| 167 | POST | `/api/v1/circles/:id/listings/:listingId/interests/:userId` | circles | auth | body, params | listingInterests, circleListings | notify |  | Seller accepts one member (the listing becomes reserved and a private thread opens) or declines. |
| 190 | POST | `/api/v1/circles/:id/listings/:listingId/messages` | circles | auth | body, params | listingInterests, listingMessages | notify | 60/10 minutes |  |

### src/server/modules/circleSpaces.ts (20)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 36 | GET | `/api/v1/circles/:id/channels` | circles | auth, circle | params | circleChannels, posts, circleTiers |  |  |  |
| 63 | POST | `/api/v1/circles/:id/channels` | circles | auth, circleAdmin | body, params | circleChannels | audit | 20/1 hour |  |
| 79 | PATCH | `/api/v1/circles/:id/channels/:channelId` | circles | auth, circleAdmin | body, params | circleChannels, posts, circleTierPurchases, groups, circleMemberTiers, creatorLedger, circleTiers | notify, event, audit |  |  |
| 140 | GET | `/api/v1/circles/:id/tiers` | circles | auth, circle | params | circleTiers, circleMemberTiers |  |  |  |
| 158 | POST | `/api/v1/circles/:id/tiers` | circles | auth, circleAdmin | body, params | circleTiers | audit | 20/1 hour |  |
| 173 | PATCH | `/api/v1/circles/:id/tiers/:tierId` | circles | auth, circleAdmin, circle | body, params | circleTiers, circleChannels, circleMemberTiers | audit |  |  |
| 197 | POST | `/api/v1/circles/:id/tiers/:tierId/purchase` | circles | auth, circle | body, params | circleTiers, circleMemberTiers, circleTierPurchases | payment, txn | 10/10 minutes | Starts buying a tier pass. The tier is given only when a verified payment succeeds. |
| 222 | GET | `/api/v1/circles/:id/earnings` | circles | auth, circle | params | circleTierPurchases, creatorLedger |  |  | The owner's held share from tier passes. Nothing can be paid out yet. |
| 235 | PUT | `/api/v1/circles/:id/members/:userId/tier` | circles | auth, circleAdmin | body, params | circleMemberTiers, circleTiers, eventTickets, events, eventRsvps, scheduledReminders, creatorLedger | notify, event, audit |  | Give a member a tier, or clear it (tierId: null). They're told about a new tier. |
| 300 | POST | `/api/v1/circles/:id/events/:eventId/ticket` | circles | auth, circle | body, params | events, eventTickets, eventRsvps | payment, txn | 10/10 minutes | Buy a ticket to a paid circle event. You're going only once a verified payment succeeds. |
| 331 | GET | `/api/v1/circles/:id/events` | circles | auth, circle | params | events, eventRsvps, eventSeries, eventTickets |  |  |  |
| 354 | POST | `/api/v1/circles/:id/events` | circles | auth, circleAdmin, circle | body, params | events, eventSeries, groupMembers | notify, event | 20/1 hour |  |
| 398 | POST | `/api/v1/circles/:id/events/:eventId/cancel` | circles | auth, circleAdmin | params | events, eventRsvps, eventTickets, scheduledReminders | notify, audit |  | Cancel one occurrence (or a one-off event). People who said they're going are told. |
| 414 | POST | `/api/v1/circles/:id/series/:seriesId/end` | circles | auth, circleAdmin | params | eventSeries, events, scheduledReminders | audit |  | Stop a repeating event: no new occurrences, and upcoming ones are cancelled. |
| 428 | GET | `/api/v1/circles/:id/moderation` | circles | auth, circleAdmin | params | circleTimeouts, groupMembers, auditLogs, posts, comments | audit |  |  |
| 480 | POST | `/api/v1/circles/:id/moderation/reports/:reportId` | circles | auth, circleAdmin | body, params | reports, posts, comments, circleReportReviews | audit |  | Circle moderators decide for their circle. The platform report stays open for Nakshatra's own review. |
| 500 | POST | `/api/v1/circles/:id/posts/:postId/remove` | circles | auth, circleAdmin | params |  |  |  |  |
| 509 | POST | `/api/v1/circles/:id/timeouts` | circles | auth, circleAdmin | body, params | circleTimeouts | notify, audit |  | Pause a member's posting and commenting in this circle. Owners can pause moderators; moderators can't. |
| 525 | DELETE | `/api/v1/circles/:id/timeouts/:userId` | circles | auth, circleAdmin | params | circleTimeouts | audit |  |  |
| 535 | POST | `/api/v1/circles/:id/bans` | circles | auth, circleAdmin | body, params | groupMembers, circleTimeouts, circleMemberTiers | audit |  | Ban: removes the member and stops them rejoining through invite links. Unban lets them be invited again. |

### src/server/modules/circles.ts (16)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 28 | GET | `/api/v1/features` | — | none |  |  |  |  | Which product areas are switched on for this viewer (feature flags, server-authoritative). |
| 40 | GET | `/api/v1/circles` | circles | auth |  | groups, groupMembers, gameSessions |  |  |  |
| 53 | POST | `/api/v1/circles` | circles | auth, feature | body | groups, groupMembers | event, txn | 10/1 hour |  |
| 71 | GET | `/api/v1/circles/:id` | circles | auth, circle | params | groupMembers, profiles, circleMemberTiers, circleTiers |  |  |  |
| 95 | PATCH | `/api/v1/circles/:id` | circles | auth, circle | body, params | groups |  |  |  |
| 109 | DELETE | `/api/v1/circles/:id` | circles | auth, circle | params | groups, circleInvites | audit |  |  |
| 122 | POST | `/api/v1/circles/:id/invites` | circles | auth, circle | params | circleInvites | event | 20/1 hour |  |
| 134 | GET | `/api/v1/circles/:id/invites` | circles | auth, circle | params | circleInvites |  |  |  |
| 143 | DELETE | `/api/v1/circles/:id/invites/:inviteId` | circles | auth, circle | params | circleInvites, groups |  |  |  |
| 164 | GET | `/api/v1/circle-invites/:token` | circles | none | params | groupMembers |  | 60/1 minute | Public preview of an invite: only the circle name, theme, size and inviter. No members, posts or activity. |
| 174 | POST | `/api/v1/circle-invites/:token/accept` | circles | auth, feature | params | groupMembers, orgMembers, circleInvites | notify, event, txn | 20/1 minute |  |
| 204 | POST | `/api/v1/circles/:id/leave` | circles | auth, circle | params | groupMembers, groups, circleMemberTiers |  |  |  |
| 218 | POST | `/api/v1/circles/:id/members/:userId` | circles | auth, circle | body, params | groupMembers, circleMemberTiers, groups | audit, txn |  |  |
| 252 | GET | `/api/v1/circles/:id/common-ground/:userId` | circles | auth, circle | params | profiles, assessmentResults |  |  | Common Ground card between you and another member of the same circle: shared labels, similar and different dimensions, and a few conversatio |
| 274 | GET | `/api/v1/circles/:id/feed` | circles | auth, circle | query, params | posts, blocks |  |  |  |
| 290 | GET | `/api/v1/circles/:id/recap` | circles | auth, circle | params | posts, ritualResponses, gameSessions, groupMembers |  |  | Weekly recap built only from real activity in the last 7 days. |

### src/server/modules/collabs.ts (11)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 54 | GET | `/api/v1/collabs` | thoughts | auth |  | collabMembers, collabDrops |  |  |  |
| 62 | GET | `/api/v1/collabs/invitable` | thoughts | auth |  |  |  |  | People the owner may invite: connections (you follow each other), minus blocks. |
| 71 | POST | `/api/v1/collabs` | thoughts | auth | body | collabDrops |  | 10/1 hour |  |
| 82 | GET | `/api/v1/collabs/:id` | thoughts | auth |  |  |  |  |  |
| 84 | PATCH | `/api/v1/collabs/:id` | thoughts | auth | body | collabDrops |  |  |  |
| 95 | POST | `/api/v1/collabs/:id/invite` | thoughts | auth | body | collabMembers | notify | 30/1 hour |  |
| 115 | POST | `/api/v1/collabs/:id/respond` | thoughts | auth | body | collabMembers |  |  |  |
| 127 | PUT | `/api/v1/collabs/:id/line` | thoughts | auth | body | collabMembers, collabDrops |  |  | An accepted collaborator writes (or rewrites) their one line. |
| 140 | DELETE | `/api/v1/collabs/:id/members/:userId` | thoughts | auth | params | collabMembers |  |  | The owner removes someone, or a collaborator leaves. Either way their line is dropped. |
| 152 | POST | `/api/v1/collabs/:id/cancel` | thoughts | auth |  | collabDrops |  |  |  |
| 161 | POST | `/api/v1/collabs/:id/publish` | thoughts | auth |  | collabDrops | notify | 10/1 hour |  |

### src/server/modules/collections.ts (11)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 23 | GET | `/api/v1/close-friends` | — | auth |  | closeFriends |  |  | People you're connected with (you follow each other), marked if they're on your list. |
| 35 | PUT | `/api/v1/close-friends/:userId` | — | auth | body, params | closeFriends, postCollections, profiles, collectionItems |  | 120/10 minutes | Add or remove someone. They are not told either way. |
| 79 | GET | `/api/v1/collections` | — | auth |  | savedPosts |  |  |  |
| 85 | POST | `/api/v1/collections` | — | auth | body | postCollections | event | 30/1 hour |  |
| 96 | PATCH | `/api/v1/collections/:id` | — | auth | body, params | postCollections |  |  |  |
| 106 | DELETE | `/api/v1/collections/:id` | — | auth | params | postCollections |  |  |  |
| 119 | GET | `/api/v1/collections/:id` | — | auth | params | postCollections, collectionItems, posts |  |  | A collection with the posts this viewer may see. Every post is checked with the normal visibility rules, so a public collection never shows  |
| 142 | POST | `/api/v1/collections/:id/items` | — | auth | body, params | posts, collectionItems, savedPosts, postCollections |  | 120/10 minutes | Add a post you can see. Adding also saves it, so it shows under Saved too. |
| 158 | DELETE | `/api/v1/collections/:id/items/:postId` | — | auth | params | collectionItems |  |  |  |
| 167 | GET | `/api/v1/posts/:id/collections` | thoughts | auth | params | postCollections, collectionItems |  |  | Which of your collections hold this post (for the "Save to…" picker). |
| 176 | GET | `/api/v1/users/:userId/collections` | thoughts | auth | params |  |  |  | Someone's public collections (for their profile). |

### src/server/modules/commerce.ts (28)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 153 | GET | `/api/v1/products` | premium | none | query | products, productVariants, reviews |  |  | ---------- Catalogue ---------- |
| 170 | GET | `/api/v1/products/:slug` | premium | none | params | products, productVariants, reviews, savedProducts, entitlements |  |  |  |
| 191 | POST | `/api/v1/products/:id/save` | premium | auth | body, params | savedProducts |  |  |  |
| 200 | GET | `/api/v1/saved-products` | premium | auth |  | products, savedProducts |  |  |  |
| 207 | GET | `/api/v1/cart` | premium | auth | query |  |  |  | ---------- Cart & checkout ---------- |
| 220 | PUT | `/api/v1/cart/items` | premium | auth | body | cartItems, productVariants, products |  |  |  |
| 237 | POST | `/api/v1/checkout` | premium | auth | body | orders, payments, assessmentResults, birthProfiles, productVariants, inventoryMovements, entitlements, orderItems | event, payment, txn | 20/1 hour |  |
| 299 | GET | `/api/v1/orders` | premium | auth |  | orders |  |  |  |
| 305 | GET | `/api/v1/orders/:id` | premium | auth | params | orders, orderItems, payments, shipments, refunds, returnRequests, reportDocuments, entitlements |  |  |  |
| 319 | POST | `/api/v1/orders/:id/cancel` | premium | auth | params | orders, payments | txn |  |  |
| 334 | POST | `/api/v1/orders/:id/refund-request` | premium | auth | body, params | orders |  |  |  |
| 345 | POST | `/api/v1/orders/:id/returns` | premium | auth | body, params | orders, orderItems, returnRequests |  |  |  |
| 357 | POST | `/api/v1/products/:id/review` | premium | auth | body, params | orderItems, orders, reviews |  |  |  |
| 370 | GET | `/api/v1/library` | premium | auth |  | entitlements, products, reportDocuments |  |  | ---------- Digital library & reports ---------- |
| 386 | POST | `/api/v1/library/:entitlementId/generate` | premium | auth | params | entitlements, reportDocuments, products |  | 10/1 minute | Generates the document for a report you are entitled to but which could not be built yet. |
| 406 | GET | `/api/v1/reports/:id` | — | auth | params | reportDocuments, entitlements |  |  |  |
| 415 | POST | `/api/v1/reports/generate` | — | auth | body | reportDocuments |  |  | Nakshatra+ members may generate included reports without a separate purchase. |
| 430 | GET | `/api/v1/subscriptions` | — | none |  | subscriptionPlans, subscriptions |  |  | ---------- Subscriptions ---------- |
| 436 | POST | `/api/v1/subscriptions` | — | auth | body | subscriptionPlans, subscriptions | payment, txn |  |  |
| 457 | POST | `/api/v1/subscriptions/:id/cancel` | — | auth | params | subscriptions |  |  |  |
| 465 | POST | `/api/v1/subscriptions/:id/resume` | — | auth | params | subscriptions |  |  |  |
| 473 | POST | `/api/v1/subscriptions/:id/renew` | — | auth | params | subscriptions, subscriptionPlans | payment |  |  |
| 484 | GET | `/api/v1/payments/:id` | — | auth | params | payments, paymentEvents, profiles, creatorTips, creatorPurchases, events, eventTickets, circleTierPurchases |  |  | ---------- Payments (user-facing) ---------- |
| 516 | GET | `/api/v1/storefronts/:handle` | marketplace | auth | params | profiles, products |  |  | ---------- Seller storefronts ---------- |
| 531 | GET | `/api/v1/seller/products` | marketplace | seller |  | products, productVariants |  |  |  |
| 538 | POST | `/api/v1/seller/products` | marketplace | seller | body | courses, products, productVariants | txn |  |  |
| 565 | POST | `/api/v1/seller/products/:id/images` | marketplace | seller | params, upload | products, uploads |  |  |  |
| 578 | GET | `/api/v1/seller/orders` | marketplace | seller |  | orderItems, orders |  |  |  |

### src/server/modules/creators.ts (12)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 114 | GET | `/api/v1/creators/me` | creators | auth |  | creatorProfiles, profiles, creatorOfferings, creatorOfferingInterests, creatorTips, posts, creatorLedger, creatorPurchases |  |  |  |
| 137 | PUT | `/api/v1/creators/me` | creators | auth, creator | body | creatorProfiles, creatorOfferings | event | 30/10 minutes |  |
| 193 | POST | `/api/v1/creators/me/offerings` | creators | auth, creator | body | creatorOfferings |  | 20/1 hour |  |
| 204 | PATCH | `/api/v1/creators/me/offerings/:id` | creators | auth, creator | body, params | creatorOfferings |  |  |  |
| 223 | GET | `/api/v1/creators` | creators | auth | query | creatorProfiles, profiles, blocks |  |  |  |
| 241 | GET | `/api/v1/creators/:handle` | creators | auth | params | creatorOfferings, creatorOfferingInterests, creatorTips |  |  |  |
| 264 | POST | `/api/v1/creators/:handle/offerings/:id/interest` | creators | auth | body, params | creatorOfferings, creatorOfferingInterests |  | 60/10 minutes |  |
| 278 | POST | `/api/v1/creators/:handle/offerings/:id/purchase` | creators | auth | body, params | creatorOfferings, creatorPurchases | payment, txn | 10/10 minutes | Starts a paid unlock. Access is given only when a verified payment event arrives. |
| 300 | GET | `/api/v1/creators/unlocks/mine` | creators | auth |  | creatorPurchases, creatorOfferings, profiles, creatorLedger |  |  | Everything you've unlocked, with its content. |
| 310 | POST | `/api/v1/creators/:handle/tips` | creators | auth | body, params | creatorTips | payment, txn | 10/10 minutes | Starts a tip. It is only recorded as paid when a verified payment event arrives. |
| 336 | GET | `/api/v1/admin/creators` | creators | staff:moderation |  | creatorProfiles, profiles, creatorLedger |  |  |  |
| 348 | POST | `/api/v1/admin/creators/:userId/status` | creators | staff:moderation | body, params | creatorProfiles | notify, audit |  |  |

### src/server/modules/dating.ts (12)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 74 | GET | `/api/v1/dating/profile` | dating | auth |  | datingProfiles |  |  |  |
| 80 | PUT | `/api/v1/dating/profile` | dating | auth, datingEligible | body | datingProfiles, consentRecords | event |  |  |
| 102 | POST | `/api/v1/dating/profile/pause` | dating | auth | body | datingProfiles |  |  |  |
| 109 | POST | `/api/v1/dating/photos` | dating | auth | upload | datingProfiles, uploads |  |  |  |
| 123 | DELETE | `/api/v1/dating/photos` | dating | auth | body | datingProfiles |  |  |  |
| 132 | POST | `/api/v1/dating/verification` | dating | auth | upload | uploads, verificationRequests, datingProfiles |  |  |  |
| 143 | GET | `/api/v1/dating/discover` | dating | auth, datingEligible | query | datingProfiles, datingActions |  |  |  |
| 203 | POST | `/api/v1/dating/actions` | dating | auth, datingEligible | body | datingProfiles, datingActions, datingMatches | notify, event, txn | 120/1 hour |  |
| 233 | GET | `/api/v1/dating/matches` | dating | auth |  | datingMatches, datingProfiles |  |  |  |
| 249 | GET | `/api/v1/dating/matches/:id/compatibility` | dating | auth | params | datingMatches, datingProfiles |  |  |  |
| 264 | POST | `/api/v1/dating/matches/:id/unmatch` | dating | auth | params | datingMatches, conversations | audit |  |  |
| 275 | GET | `/api/v1/dating/safety` | dating | none |  |  |  |  |  |

### src/server/modules/discover.ts (5)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 80 | POST | `/api/v1/discover/cosmic-id` | astrology | none | body |  | event | 20/1 minute | Account-free Cosmic ID. Calculates in memory and returns the result; nothing about the birth moment is stored or logged. Same validation and |
| 89 | GET | `/api/v1/discover/sample` | astrology | none |  |  |  |  | A labelled sample (fictional person) so the landing page shows real output before asking for anything. Not tracked. |
| 94 | GET | `/api/v1/cosmic-id/me` | astrology | auth |  |  |  |  |  |
| 101 | POST | `/api/v1/cosmic-id/shared` | astrology | auth | body |  | event |  |  |
| 108 | POST | `/api/v1/discover/events` | astrology | none | body |  | event | 30/1 minute |  |

### src/server/modules/experts.ts (25)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 100 | GET | `/api/v1/experts` | experts | none | query | expertProfiles, users, reviews, expertServices |  |  | ---------- Discovery ---------- |
| 132 | GET | `/api/v1/experts/:id` | experts | none | params | expertProfiles, expertServices, expertCredentials, reviews, courses, events |  |  |  |
| 152 | GET | `/api/v1/experts/:id/availability` | experts | none | query, params | expertServices |  |  |  |
| 162 | POST | `/api/v1/bookings` | experts | auth | body | expertServices, expertProfiles, bookings, payments, bookingStatusHistory, chartShareGrants | event, payment, txn | 20/1 hour | ---------- Booking ---------- |
| 198 | GET | `/api/v1/bookings` | experts | auth | query | bookings, expertServices, expertProfiles |  |  |  |
| 208 | GET | `/api/v1/bookings/:id` | experts | auth | params | bookings, expertServices, expertProfiles, bookingStatusHistory, payments, reviews, consultationNotes, disputes |  |  |  |
| 231 | POST | `/api/v1/bookings/:id/cancel` | experts | auth | body, params | bookings | notify |  |  |
| 254 | POST | `/api/v1/bookings/:id/start` | experts | auth | params | bookings |  |  |  |
| 265 | POST | `/api/v1/bookings/:id/complete` | experts | auth | params | bookings, chartShareGrants | notify, event |  |  |
| 279 | POST | `/api/v1/bookings/:id/review` | experts | auth | body, params | bookings, reviews |  |  |  |
| 290 | POST | `/api/v1/bookings/:id/dispute` | experts | auth | body, params | bookings, disputes | notify |  |  |
| 304 | POST | `/api/v1/bookings/:id/refund-request` | experts | auth | body, params | bookings |  |  |  |
| 314 | POST | `/api/v1/bookings/:id/notes` | experts | auth | body, params | bookings, consultationNotes |  |  |  |
| 325 | GET | `/api/v1/bookings/:id/customer-chart` | experts | auth | params | bookings, chartShareGrants |  |  | The customer's shared chart, visible to the expert only while the booking grant is active. |
| 345 | GET | `/api/v1/expert/me` | experts | auth |  | expertProfiles, expertServices, availabilityRules, availabilityExceptions, expertCredentials |  |  |  |
| 356 | PUT | `/api/v1/expert/me` | experts | auth | body | expertProfiles |  |  |  |
| 366 | POST | `/api/v1/expert/credentials` | experts | auth | upload | uploads, expertCredentials |  |  |  |
| 378 | POST | `/api/v1/expert/submit-verification` | experts | auth |  | expertProfiles, expertCredentials, verificationRequests |  |  |  |
| 390 | POST | `/api/v1/expert/services` | experts | auth | body | expertProfiles, expertServices |  |  |  |
| 400 | PATCH | `/api/v1/expert/services/:id` | experts | auth | body, params | expertServices |  |  |  |
| 409 | PUT | `/api/v1/expert/availability` | experts | auth | body | availabilityRules | txn |  |  |
| 420 | POST | `/api/v1/expert/exceptions` | experts | auth | body | availabilityExceptions |  |  |  |
| 427 | DELETE | `/api/v1/expert/exceptions/:id` | experts | auth | params | availabilityExceptions |  |  |  |
| 434 | GET | `/api/v1/expert/analytics` | experts | auth |  | bookings, reviews, payouts |  |  |  |
| 452 | POST | `/api/v1/expert/reviews/:id/respond` | experts | auth | body, params | reviews |  |  |  |

### src/server/modules/gifts.ts (4)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 16 | GET | `/api/v1/gifts/claim/:token` | referrals | none | params | giftClaims, products |  | 30/1 minute | Public preview of a gift link: product, sender's display name, masked recipient email, status. |
| 30 | POST | `/api/v1/gifts/claim/:token` | referrals | auth | params | giftClaims | txn | 10/1 minute | Claim while signed in with the verified email the gift was sent to. |
| 40 | GET | `/api/v1/gifts/received` | referrals | auth |  | giftClaims, products |  |  | Gifts addressed to me: claims any that are ready (verified email) and lists the rest. |
| 50 | GET | `/api/v1/gifts/sent` | referrals | auth |  | giftClaims, products |  |  | Gifts I sent, with their claim status. |

### src/server/modules/index.ts (4)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 53 | POST | `/api/v1/payments/webhook/:provider` | — | signature | params |  |  |  | Provider webhooks: signature-verified and idempotent (see lib/payments.ts). |
| 62 | GET | `/api/v1/payments/:id/razorpay` | — | auth | params | payments, users |  |  | Public checkout parameters for Razorpay Checkout (key id is public; the secret never leaves the server). |
| 71 | POST | `/api/v1/payments/:id/razorpay/verify` | — | auth | body, params | payments |  |  | Confirms the Checkout signature. Payment state still changes only via the signed webhook. |
| 85 | POST | `/api/v1/payments/dev/:id/simulate` | — | auth | body, params |  |  |  |  |

### src/server/modules/insights.ts (4)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 54 | GET | `/api/v1/admin/funnel` | — | staff:analytics | query | analyticsEvents, users |  |  |  |
| 84 | GET | `/api/v1/admin/assessment` | — | staff:analytics |  | assessmentResults, featureFlags, analyticsEvents, reports, merchVariants, codOrders |  |  |  |
| 163 | GET | `/api/v1/admin/launch-readiness` | — | staff:analytics |  |  |  |  |  |
| 170 | GET | `/api/v1/admin/performance` | — | staff:analytics |  |  |  |  |  |

### src/server/modules/internal.ts (1)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 14 | POST | `/api/v1/internal/cron/tick` | — | cron-secret |  |  |  | 30/10 minutes | External cron for hosts that sleep when idle (e.g. a free Render instance): wakes the app and runs the due scheduled jobs. Authenticated by  |

### src/server/modules/journal.ts (5)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 21 | GET | `/api/v1/journal` | journal | auth | query | journalEntries |  |  |  |
| 33 | POST | `/api/v1/journal` | journal | auth | body | journalEntries | event | 30/10 minutes |  |
| 49 | PATCH | `/api/v1/journal/:id` | journal | auth | body, params | journalEntries |  |  |  |
| 58 | DELETE | `/api/v1/journal/:id` | journal | auth | params | journalEntries |  |  |  |
| 70 | GET | `/api/v1/me/calendar` | journal | auth | query | vibeCheckins, journalEntries, posts, events, eventRsvps, gameSessions, gameParticipants |  |  | Identity calendar: your own month at a glance — mood check-ins, journal days, Thought Drops, circle events you said you'd attend, and games  |

### src/server/modules/journey.ts (3)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 84 | GET | `/api/v1/journey` | gamification | auth |  | userAchievements, xpLedger |  |  |  |
| 102 | POST | `/api/v1/journey/achievements/:key/seen` | gamification | auth | params | userAchievements |  |  |  |
| 111 | POST | `/api/v1/journey/checkin` | gamification | auth |  | userLocations, meaningfulActions | xp |  | Optional daily check-in: a gentle, skippable acknowledgement. Missing days never matter. |

### src/server/modules/learning.ts (21)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 63 | GET | `/api/v1/courses` | learning | none | query | courses, lessons, reviews, enrollments, profiles |  |  |  |
| 90 | GET | `/api/v1/courses/:slug` | learning | none | params | courses, courseChapters, lessons, quizzes, lessonProgress, quizAttempts, certificates, lessonBookmarks |  |  |  |
| 121 | POST | `/api/v1/courses/:id/enroll` | learning | auth | params | courses, entitlements, products | event |  |  |
| 140 | GET | `/api/v1/lessons/:id` | learning | auth | params | lessons, courses, quizzes, lessonProgress, lessonNotes, quizAttempts |  |  |  |
| 161 | GET | `/api/v1/lessons/:id/media` | learning | auth | params | lessons, courses, uploads |  |  |  |
| 173 | POST | `/api/v1/lessons/:id/complete` | learning | auth | params | lessons, courses, lessonProgress | xp, event |  |  |
| 191 | POST | `/api/v1/quizzes/:id/attempt` | learning | auth | body, params | quizzes, lessons, courses, quizAttempts | xp, event | 20/1 hour |  |
| 216 | POST | `/api/v1/lessons/:id/bookmark` | learning | auth | body, params | lessonBookmarks |  |  |  |
| 225 | POST | `/api/v1/lessons/:id/notes` | learning | auth | body, params | lessons, lessonNotes |  |  |  |
| 235 | GET | `/api/v1/learning/me` | learning | auth |  | enrollments, courses, certificates, lessons, lessonBookmarks, lessonProgress |  |  |  |
| 249 | GET | `/api/v1/certificates/:serial` | learning | none | params | certificates, courses |  |  |  |
| 256 | POST | `/api/v1/courses/:id/review` | learning | auth | body, params | reviews, courses |  |  |  |
| 279 | GET | `/api/v1/creator/courses` | learning | creator |  | courses, enrollments, payouts |  |  |  |
| 291 | POST | `/api/v1/creator/courses` | learning | creator | body | courses |  |  |  |
| 299 | PATCH | `/api/v1/creator/courses/:id` | learning | creator | body, params | courses |  |  |  |
| 309 | POST | `/api/v1/creator/courses/:id/chapters` | learning | creator | body, params | courseChapters |  |  |  |
| 319 | POST | `/api/v1/creator/courses/:id/lessons` | learning | creator | body, params | courseChapters, lessons, quizzes | txn |  |  |
| 336 | POST | `/api/v1/creator/lessons/:id/media` | learning | creator | params, upload | lessons, uploads |  |  |  |
| 350 | DELETE | `/api/v1/creator/lessons/:id` | learning | creator | params | lessons |  |  |  |
| 361 | POST | `/api/v1/creator/courses/:id/submit` | learning | creator | params | lessons, courses |  |  |  |
| 372 | POST | `/api/v1/creator/courses/:id/unpublish` | learning | creator | params | courses |  |  |  |

### src/server/modules/matchmaking.ts (19)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 54 | GET | `/api/v1/matchmaking/profile` | matchmaking | auth |  | matchmakingProfiles |  |  |  |
| 60 | PUT | `/api/v1/matchmaking/profile` | matchmaking | auth | body | matchmakingProfiles, consentRecords |  |  |  |
| 77 | GET | `/api/v1/matchmaking/discover` | matchmaking | auth | query | matchmakingProfiles, birthProfiles, users |  |  |  |
| 122 | GET | `/api/v1/matchmaking/shortlist` | matchmaking | auth |  | mmShortlist |  |  |  |
| 128 | POST | `/api/v1/matchmaking/shortlist` | matchmaking | auth | body | mmShortlist, matchmakingProfiles |  |  |  |
| 140 | POST | `/api/v1/matchmaking/connect` | matchmaking | auth | body | matchmakingProfiles, mmConnections, chartShareGrants | notify, event | 20/1 day |  |
| 154 | GET | `/api/v1/matchmaking/connections` | matchmaking | auth |  | mmConnections |  |  |  |
| 160 | POST | `/api/v1/matchmaking/connections/:id/respond` | matchmaking | auth | body, params | mmConnections, chartShareGrants, mmStageHistory | notify, txn |  |  |
| 183 | POST | `/api/v1/matchmaking/connections/:id/share-chart` | matchmaking | auth | body, params | mmConnections, chartShareGrants |  |  |  |
| 196 | GET | `/api/v1/matchmaking/connections/:id/kundli` | matchmaking | auth | params | mmConnections, chartShareGrants, matchmakingProfiles, compatibilityResults |  |  | Kundli matching report — only when both sides have shared their charts in this connection. |
| 215 | POST | `/api/v1/matchmaking/connections/:id/stage` | matchmaking | auth | body, params | mmConnections, mmStageHistory | notify |  |  |
| 231 | GET | `/api/v1/family` | matchmaking | auth |  | familyMembers |  |  | ---------- Family Bridge ---------- |
| 243 | POST | `/api/v1/family/invite` | matchmaking | auth | body | familyMembers | audit, email |  |  |
| 254 | POST | `/api/v1/family/accept` | matchmaking | auth | body | familyMembers | notify |  |  |
| 265 | PATCH | `/api/v1/family/:id` | matchmaking | auth | body, params | familyMembers | audit |  |  |
| 277 | GET | `/api/v1/family/view/:principalId` | matchmaking | auth | params | familyMembers, matchmakingProfiles, mmShortlist, reportShares |  |  | Family view of a principal — scoped strictly to granted permissions. |
| 301 | POST | `/api/v1/family/view/:principalId/suggest` | matchmaking | auth | body, params | familySuggestions | notify |  |  |
| 311 | POST | `/api/v1/family/share-report` | matchmaking | auth | body | familyMembers, compatibilityResults, reportShares | notify |  |  |
| 323 | GET | `/api/v1/family/suggestions` | matchmaking | auth |  | familySuggestions |  |  |  |

### src/server/modules/memberships.ts (8)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 38 | GET | `/api/v1/membership` | — | auth |  | subscriptionPlans, subscriptions, subscriptionMembers, profiles, studentVerifications |  |  |  |
| 65 | POST | `/api/v1/membership/duo/invite` | — | auth |  | subscriptions, subscriptionPlans, subscriptionMembers | audit | 10/1 hour | Duo owner creates a one-time invite link (7 days) for the second seat. |
| 80 | POST | `/api/v1/membership/duo/join` | — | auth | body | subscriptionMembers, subscriptions | notify, audit, txn | 10/10 minutes |  |
| 101 | POST | `/api/v1/membership/duo/members/:id/end` | — | auth | params | subscriptionMembers, subscriptions | audit |  | Owner removes a member, or a member leaves. Benefits stop immediately. |
| 111 | POST | `/api/v1/membership/duo/leave` | — | auth |  | subscriptionMembers |  |  |  |
| 119 | POST | `/api/v1/membership/student` | — | auth | body | studentVerifications |  | 5/1 day | Student plan: request with a verified institution email; staff approve. |
| 131 | GET | `/api/v1/admin/student-verifications` | — | staff:support |  | studentVerifications, profiles |  |  |  |
| 138 | POST | `/api/v1/admin/student-verifications/:id` | — | staff:support | body, params | studentVerifications | notify, audit |  |  |

### src/server/modules/merch.ts (13)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 109 | GET | `/api/v1/merch/products` | merch | none |  | merchProducts, merchVariants |  |  |  |
| 121 | POST | `/api/v1/merch/orders` | merch | auth | body | codOrders, merchVariants, merchProducts, codOrderItems, codOrderEvents | txn | 20/10 minutes | Step 1: a draft with server-calculated totals. Nothing is reserved yet. Same idempotency key → same draft. |
| 162 | POST | `/api/v1/merch/orders/:id/place` | merch | auth | params |  |  |  | Step 2: place it. Stock is reserved now; the order waits for our confirmation (usually a call or message). |
| 169 | POST | `/api/v1/merch/orders/:id/cancel` | merch | auth | body, params |  |  |  |  |
| 177 | POST | `/api/v1/merch/orders/:id/return` | merch | auth | body, params |  |  |  |  |
| 185 | GET | `/api/v1/merch/orders` | merch | auth |  | codOrders |  |  |  |
| 192 | GET | `/api/v1/merch/orders/:id` | merch | auth | params |  |  |  |  |
| 199 | GET | `/api/v1/admin/merch/orders` | — | staff:commerce | query | codOrders |  |  | ---------- Staff: fulfilment ---------- |
| 208 | GET | `/api/v1/admin/merch/orders/:id` | — | staff:commerce | params | codOrders, codOrderEvents |  |  |  |
| 218 | POST | `/api/v1/admin/merch/orders/:id/transition` | — | staff:commerce | body, params |  |  |  |  |
| 226 | GET | `/api/v1/admin/merch/products` | — | staff:commerce |  | merchProducts, merchVariants |  |  |  |
| 233 | POST | `/api/v1/admin/merch/products` | — | staff:commerce | body | merchProducts, merchVariants, merchInventoryMovements | audit, txn |  |  |
| 250 | POST | `/api/v1/admin/merch/variants/:id/stock` | — | staff:commerce | body, params | merchVariants, merchInventoryMovements | audit |  | Stock count correction or restock. Never below what is already reserved for placed orders. |

### src/server/modules/messaging.ts (9)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 37 | GET | `/api/v1/conversations` | messages | auth |  | conversationMembers, conversations, messages |  |  |  |
| 61 | POST | `/api/v1/conversations` | messages | auth | body | users, conversationMembers, messages, conversations | notify, event, txn | 20/1 hour | Direct conversation: connections connect immediately; anyone else receives a message request. |
| 111 | POST | `/api/v1/conversations/:id/respond` | messages | auth | body, params | conversationMembers |  |  |  |
| 121 | GET | `/api/v1/conversations/:id/messages` | messages | auth | query, params | conversations, messages, conversationMembers |  |  |  |
| 144 | POST | `/api/v1/conversations/:id/messages` | messages | auth | body, params, upload | conversations, conversationMembers, uploads, messages | notify, event | 60/1 minute |  |
| 180 | GET | `/api/v1/conversations/:id/attachments/:messageId` | messages | auth | params | messages, uploads |  |  |  |
| 191 | DELETE | `/api/v1/messages/:id` | messages | auth | params | messages |  |  |  |
| 199 | POST | `/api/v1/conversations/:id/settings` | messages | auth | body, params | conversationMembers |  |  |  |
| 209 | GET | `/api/v1/conversations/unread-count` | messages | auth |  |  |  |  |  |

### src/server/modules/orgs.ts (14)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 37 | GET | `/api/v1/admin/orgs` | orgs | staff:commerce |  | organisations, orgMembers |  |  |  |
| 45 | POST | `/api/v1/admin/orgs` | orgs | staff:commerce | body | users, organisations, orgMembers | audit, txn |  | Staff set up an organisation and name its owner (an existing member, by email). |
| 59 | PATCH | `/api/v1/admin/orgs/:id` | orgs | staff:commerce | body, params | organisations | audit |  |  |
| 71 | GET | `/api/v1/orgs` | orgs | auth |  | organisations, orgMembers |  |  |  |
| 78 | GET | `/api/v1/orgs/:id` | orgs | auth, org | params | orgMembers, groups, groupMembers |  |  |  |
| 96 | PUT | `/api/v1/orgs/:id/aggregate` | orgs | auth, org | body, params | orgMembers |  |  |  |
| 106 | POST | `/api/v1/orgs/:id/leave` | orgs | auth, org | params | orgMembers, groups, groupMembers | txn |  | Leaving removes you from the organisation's circles too. Owners hand over first. |
| 134 | POST | `/api/v1/orgs/:id/members/:userId` | orgs | auth, orgAdmin | body, params | orgMembers | audit, txn |  |  |
| 159 | POST | `/api/v1/orgs/:id/invites` | orgs | auth, orgAdmin | body, params | orgInvites, organisations |  | 20/1 hour |  |
| 180 | GET | `/api/v1/org-invites/:token` | orgs | none | params |  |  | 60/1 minute | Preview shows only the name and kind — no members or content. |
| 186 | POST | `/api/v1/org-invites/:token/accept` | orgs | auth | params | orgMembers, orgInvites | event, txn | 20/1 minute |  |
| 209 | POST | `/api/v1/orgs/:id/circles` | orgs | auth, orgAdmin | body, params | groups, groupMembers | audit, txn | 20/1 hour |  |
| 227 | POST | `/api/v1/orgs/:id/circles/:circleId/join` | orgs | auth, org | params | groups, groupMembers |  |  | Any member of the organisation can join its circles; nobody else can. |
| 243 | GET | `/api/v1/orgs/:id/insights` | orgs | auth, orgAdmin | params | orgMembers, analyticsEvents, groups, posts, gameSessions |  |  |  |

### src/server/modules/partners.ts (9)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 21 | GET | `/api/v1/perks` | partners | auth | query | partnerOffers, partners, affiliateClicks |  |  |  |
| 37 | POST | `/api/v1/perks/:id/go` | partners | auth | params | partnerOffers, partners, affiliateClicks | event | 30/1 minute | Follow a perk: records a click with an opaque reference and returns the partner link (and code, if any). |
| 56 | POST | `/api/v1/partners/postback/:partnerId` | partners | signature | body, params | partners, affiliateClicks, partnerOffers, affiliateConversions |  | 120/1 minute | Conversion postback. Signed with the partner's secret: header x-nakshatra-signature = HMAC-SHA256(secret, raw body). Idempotent per (partner |
| 86 | GET | `/api/v1/admin/partners` | partners | staff:commerce |  | partners, partnerOffers, affiliateClicks, affiliateConversions |  |  |  |
| 100 | POST | `/api/v1/admin/partners` | partners | staff:commerce | body | partners | audit |  |  |
| 110 | POST | `/api/v1/admin/partners/:id/status` | partners | staff:commerce | body, params | partners | audit |  |  |
| 120 | POST | `/api/v1/admin/partners/offers` | partners | staff:commerce | body | partners, partnerOffers | audit |  |  |
| 136 | POST | `/api/v1/admin/partners/offers/:id/status` | partners | staff:commerce | body, params | partnerOffers | audit |  |  |
| 148 | POST | `/api/v1/admin/partners/conversions/:id` | partners | staff:commerce | body, params | affiliateConversions | audit |  |  |

### src/server/modules/people.ts (3)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 19 | GET | `/api/v1/people/settings` | people | auth |  | profiles |  |  |  |
| 25 | PUT | `/api/v1/people/settings` | people | auth | body | profiles | event, audit |  |  |
| 38 | GET | `/api/v1/people/discover` | people | auth | query | profiles, blocks, users, assessmentResults, follows |  | 60/1 minute |  |

### src/server/modules/play.ts (11)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 160 | GET | `/api/v1/play/games` | play | none |  |  |  |  |  |
| 165 | GET | `/api/v1/play/sessions` | play | auth | query | gameSessions, gameParticipants, groups |  |  |  |
| 189 | POST | `/api/v1/play/sessions` | play | auth, feature | body | gameSessions, gameParticipants, groupMembers | notify, txn | 20/1 minute |  |
| 212 | POST | `/api/v1/play/sessions/:id/join` | play | auth | body, params | gameParticipants, gameSessions |  |  |  |
| 231 | POST | `/api/v1/play/sessions/:id/leave` | play | auth | params | gameSessions, gameParticipants | txn |  |  |
| 261 | POST | `/api/v1/play/sessions/:id/start` | play | auth | params | gameSessions | notify, event |  |  |
| 288 | POST | `/api/v1/play/sessions/:id/submit` | play | auth | body, params | gameSessions, gameSubmissions | event, txn | 60/1 minute |  |
| 332 | POST | `/api/v1/play/sessions/:id/rematch` | play | auth | params | gameSessions, gameParticipants | notify, event, txn | 10/1 minute | Rematch: a player of a finished game opens a new lobby of the same game in the same circle and the other players are invited (notified). Nob |
| 360 | POST | `/api/v1/play/sessions/:id/withdraw` | play | auth | params | gameSubmissions |  |  | Withdraw your line before the round closes (submission rounds only). |
| 372 | POST | `/api/v1/play/sessions/:id/advance` | play | auth | params | gameSessions | txn |  | Host moves on when someone is away. Needs at least one answer, except turn rounds whose player is absent. |
| 391 | GET | `/api/v1/play/sessions/:id` | play | auth | params | gameParticipants, groups |  |  |  |

### src/server/modules/profile.ts (18)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 122 | GET | `/api/v1/role-applications/:role` | — | auth | params | verificationRequests |  |  |  |
| 129 | POST | `/api/v1/role-applications` | — | auth | body | verificationRequests | audit |  |  |
| 142 | GET | `/api/v1/places` | — | none | query |  |  |  |  |
| 147 | GET | `/api/v1/timezone` | — | none | query |  |  |  |  |
| 152 | GET | `/api/v1/birth-profile` | — | auth |  |  |  |  |  |
| 165 | PUT | `/api/v1/birth-profile` | — | auth | body |  |  |  |  |
| 170 | GET | `/api/v1/profile` | — | auth |  | profiles |  |  |  |
| 176 | PATCH | `/api/v1/profile` | — | auth | body | profiles, profileHistory |  |  |  |
| 193 | GET | `/api/v1/profile/history` | — | auth |  | profileHistory |  |  |  |
| 203 | GET | `/api/v1/profile/avatar-builder` | — | auth |  | profiles |  |  |  |
| 210 | PUT | `/api/v1/profile/avatar-builder` | — | auth | body | profiles | event | 30/10 minutes | Saves the built avatar and makes it your picture (replacing any uploaded photo). |
| 220 | DELETE | `/api/v1/profile/avatar` | — | auth |  | profiles |  |  | Removes your picture (built or uploaded); your built avatar is kept so you can switch it back on. |
| 227 | GET | `/api/v1/avatars/:id` | identity | none | params | profiles |  | 600/1 minute | A member's built avatar as an image — only while it is their picture. Drawn from fixed parts only. |
| 236 | POST | `/api/v1/profile/avatar` | — | auth | upload | uploads, profiles |  |  |  |
| 248 | POST | `/api/v1/profile/share` | — | auth |  | profiles, users | xp, event |  |  |
| 259 | GET | `/api/v1/u/:handle` | — | none | params | profiles, users, follows, userAchievements | event |  | Public profile with server-enforced privacy. |
| 309 | GET | `/api/v1/location` | — | auth |  | userLocations |  |  |  |
| 315 | PUT | `/api/v1/location` | — | auth | body | userLocations, notificationSettings |  |  |  |

### src/server/modules/progression.ts (6)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 15 | GET | `/api/v1/progress` | gamification | auth |  |  |  |  | Everything on the Progress page: XP, level, streaks, vibe, quests and season track. |
| 20 | POST | `/api/v1/quests/:key/claim` | gamification | auth | params |  |  | 30/1 minute |  |
| 26 | POST | `/api/v1/seasons/:key/milestones/:at/claim` | gamification | auth | params |  |  | 30/1 minute |  |
| 32 | POST | `/api/v1/vibe` | gamification | auth | body |  |  | 20/1 minute |  |
| 39 | GET | `/api/v1/progress/inventory` | gamification | auth |  | userAchievements |  |  | Reward inventory: badges, card styles, themes and achievements, each with how it was unlocked. |
| 50 | POST | `/api/v1/admin/xp/:id/reverse` | — | staff:users.manage | body, params |  |  |  | Staff: reverse one XP award (e.g. farming or a bug) with an audited correction. |

### src/server/modules/quizzes.ts (5)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 41 | POST | `/api/v1/play/quizzes` | play | auth | body | groupMembers, memberQuizzes | event | 10/1 hour |  |
| 61 | GET | `/api/v1/play/quizzes` | play | auth |  | groupMembers, blocks, memberQuizzes, memberQuizAttempts |  |  | Quizzes you can take: members-wide ones and those in your circles, newest first. |
| 76 | GET | `/api/v1/play/quizzes/:id` | play | auth | params | memberQuizzes, memberQuizAttempts |  |  |  |
| 107 | POST | `/api/v1/play/quizzes/:id/attempts` | play | auth | body, params | memberQuizzes, memberQuizAttempts | event | 30/10 minutes | One saved attempt per person (taking it again replaces it). Authors can't answer their own quiz. |
| 124 | DELETE | `/api/v1/play/quizzes/:id` | play | auth | params | memberQuizzes | audit |  | Authors remove their quiz; moderators can remove any (audited). |

### src/server/modules/referrals.ts (1)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 11 | GET | `/api/v1/referrals` | referrals | auth |  | users, referrals |  |  |  |

### src/server/modules/rituals.ts (3)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 44 | GET | `/api/v1/social-rituals` | rituals | auth |  | ritualResponses, groups, groupMembers |  |  |  |
| 79 | POST | `/api/v1/social-rituals/:key/respond` | rituals | auth | body, params | ritualResponses | xp, event, txn | 30/1 minute |  |
| 121 | GET | `/api/v1/social-rituals/history` | rituals | auth |  | ritualResponses |  |  | Personal ritual history (private to you). |

### src/server/modules/social.ts (41)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 144 | POST | `/api/v1/follows/:userId` | thoughts | auth | params | profiles, users, follows | notify, event |  | ---------- Follows ---------- |
| 159 | DELETE | `/api/v1/follows/:userId` | thoughts | auth | params | follows |  |  |  |
| 166 | GET | `/api/v1/follows/requests` | thoughts | auth |  | follows |  |  |  |
| 173 | POST | `/api/v1/follows/requests/:userId` | thoughts | auth | body, params | follows |  |  |  |
| 182 | GET | `/api/v1/users/:userId/connections` | thoughts | auth | params | follows |  |  |  |
| 193 | POST | `/api/v1/blocks/:userId` | thoughts | auth | params | blocks, follows, closeFriends, chartShareGrants, bonds, datingMatches | txn |  | ---------- Blocks & mutes ---------- |
| 209 | DELETE | `/api/v1/blocks/:userId` | thoughts | auth | params | blocks |  |  |  |
| 216 | GET | `/api/v1/blocks` | thoughts | auth |  | blocks, mutes, penMutes |  |  |  |
| 230 | DELETE | `/api/v1/pen-mutes/:ref` | thoughts | auth | params | penMutes |  |  |  |
| 240 | POST | `/api/v1/mutes/:userId` | thoughts | auth | params | mutes |  |  |  |
| 246 | DELETE | `/api/v1/mutes/:userId` | thoughts | auth | params | mutes |  |  |  |
| 273 | POST | `/api/v1/posts/image` | thoughts | auth | upload | uploads |  |  |  |
| 283 | POST | `/api/v1/posts/audio` | thoughts | auth | upload | uploads |  | 20/10 minutes | Voice note upload (≤ 60 s, ≤ 1.5 MB). Type is detected from the bytes, not the browser's claim. |
| 293 | POST | `/api/v1/posts` | thoughts | auth | body | uploads, profiles, groupMembers, groups, circleChannels, posts, pollOptions, userLocations | xp, event, txn | 20/1 minute |  |
| 365 | PATCH | `/api/v1/posts/:id` | thoughts | auth | body, params | posts |  |  | Edit text within the edit window; edits are re-screened and marked as edited. |
| 382 | POST | `/api/v1/posts/:id/mute-author` | thoughts | auth | params | posts, profiles, penMutes, mutes | event |  | Mute the author of a post without revealing who they are (works for pseudonymous posts). |
| 399 | GET | `/api/v1/feed` | thoughts | auth | query | follows, groupMembers, posts, reactions, comments, reports, profiles, feedFeedback |  |  |  |
| 449 | GET | `/api/v1/stories` | community | auth |  | follows, posts |  |  |  |
| 459 | GET | `/api/v1/users/:userId/posts` | thoughts | auth | params | posts |  |  |  |
| 468 | GET | `/api/v1/posts/:id` | thoughts | auth | params | posts, comments |  |  |  |
| 480 | DELETE | `/api/v1/posts/:id` | thoughts | auth | params | posts |  |  |  |
| 488 | POST | `/api/v1/posts/:id/react` | thoughts | auth | body, params | posts, reactions | notify |  |  |
| 505 | POST | `/api/v1/posts/:id/vote` | thoughts | auth | body, params | posts, pollOptions, pollVotes |  |  |  |
| 518 | POST | `/api/v1/posts/:id/comments` | thoughts | auth | body, params | posts, comments | xp, notify, event, txn | 30/1 minute |  |
| 555 | DELETE | `/api/v1/comments/:id` | thoughts | auth | params | comments |  |  |  |
| 563 | POST | `/api/v1/posts/:id/save` | thoughts | auth | body, params | posts, savedPosts |  |  |  |
| 574 | GET | `/api/v1/saved-posts` | thoughts | auth |  | posts, savedPosts |  |  |  |
| 582 | POST | `/api/v1/posts/:id/feedback` | thoughts | auth | body, params | posts, feedFeedback |  |  |  |
| 593 | GET | `/api/v1/groups` | community | auth | query | groupMembers, groups |  |  | ---------- Groups & creator channels ---------- |
| 604 | POST | `/api/v1/groups` | community | auth | body | groups, groupMembers | txn |  |  |
| 618 | GET | `/api/v1/groups/:slug` | community | auth | params | groups, groupMembers, posts, events, eventRsvps |  |  |  |
| 646 | POST | `/api/v1/groups/:id/join` | community | auth | params | groups, groupMembers | xp, notify |  |  |
| 664 | POST | `/api/v1/groups/:id/leave` | community | auth | params | groupMembers |  |  |  |
| 673 | POST | `/api/v1/groups/:id/members/:userId` | community | auth | body, params | groupMembers | audit |  |  |
| 693 | GET | `/api/v1/events` | circles | auth |  | events, eventRsvps |  |  | ---------- Events ---------- |
| 702 | POST | `/api/v1/events` | circles | auth | body | groupMembers, events |  |  |  |
| 719 | POST | `/api/v1/events/:id/rsvp` | circles | auth | body, params | events, eventRsvps, scheduledReminders |  |  |  |
| 740 | POST | `/api/v1/events/:id/attendance` | circles | auth | body, params | events, eventRsvps | xp |  | Host marks attendance; attendance drives the events achievement (server-verified). |
| 757 | GET | `/api/v1/events/:id/attendees` | circles | auth | params | events, eventRsvps |  |  |  |
| 768 | POST | `/api/v1/reports` | — | auth | body | posts, memberQuizzes, circleListings, tournaments, comments, messages, conversationMembers, gameSubmissions | event | 20/1 hour | ---------- Reports ---------- |
| 802 | GET | `/api/v1/reports/mine` | — | auth |  | reports |  |  |  |

### src/server/modules/studio.ts (11)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 78 | GET | `/api/v1/personality/questions` | identity | none |  |  |  |  |  |
| 87 | POST | `/api/v1/personality/preview` | identity | none | body |  | event | 30/1 minute | Account-free preview: scored in memory, nothing stored. |
| 94 | POST | `/api/v1/personality/assessment` | identity | auth | body | assessmentResults, profiles | xp, event, txn | 10/1 minute |  |
| 111 | GET | `/api/v1/identity/me` | identity | auth |  | assessmentResults, profiles |  |  |  |
| 133 | PATCH | `/api/v1/identity/me` | identity | auth | body | profiles | audit |  |  |
| 170 | GET | `/api/v1/identity/u/:handle` | identity | none | params | profiles, users, follows, assessmentResults |  |  | Shareable identity for a handle. Respects profile visibility and per-attribute visibility; never includes birth details, chart positions, pe |
| 204 | GET | `/api/v1/identity/timeline` | identity | auth |  | assessmentResults, vibeCheckins, userAchievements, groupMembers, groups |  |  | Identity Evolution Timeline (private to you): every saved result with how each dimension moved since the previous one, your recent vibe chec |
| 236 | POST | `/api/v1/share/identity` | identity | auth | body | assessmentResults, profiles, users, identityShares | event | 20/1 hour | Creates a public share link for an archetype card. Signed in: built from your latest saved result; your display name is included only if you |
| 266 | GET | `/api/v1/share/mine` | identity | auth |  | identityShares |  |  |  |
| 273 | GET | `/api/v1/share/:slug` | identity | none | params | identityShares | event | 120/1 minute | Public, unauthenticated view of a share: archetype only (+ display name if the owner chose it). |
| 283 | DELETE | `/api/v1/share/:slug` | identity | auth | params | identityShares |  |  |  |

### src/server/modules/tournaments.ts (13)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 55 | POST | `/api/v1/play/tournaments` | play | auth | body | tournaments, blocks, tournamentEntries, groupMembers | notify, event, txn | 5/1 hour |  |
| 110 | POST | `/api/v1/play/tournaments/:id/cancel` | play | auth | params | tournaments, tournamentEntries | notify, audit |  | Host (or a moderator, audited) calls it off before it closes. Entrants are told. |
| 126 | GET | `/api/v1/play/tournaments/invitable` | play | auth |  | blocks |  |  | People you can invite: you follow each other, minus blocks. |
| 137 | GET | `/api/v1/play/tournaments` | play | auth |  | groupMembers, tournamentEntries, blocks, tournaments |  |  |  |
| 161 | GET | `/api/v1/play/tournaments/:id` | play | auth | params | tournamentEntries |  |  |  |
| 187 | GET | `/api/v1/play/tournaments/history` | play | auth |  | tournamentEntries, tournaments |  |  | Your finished tournaments with final (or current) placing. |
| 201 | POST | `/api/v1/play/tournaments/:id/join` | play | auth | params | tournamentEntries | event |  |  |
| 217 | POST | `/api/v1/play/tournaments/:id/decline` | play | auth | params | tournamentEntries |  |  |  |
| 229 | POST | `/api/v1/play/tournaments/:id/start` | play | auth | params | tournamentEntries |  | 20/1 minute | Starts your one run. The server clock starts now and does not restart: opening it again returns the same questions with the same deadline. Q |
| 245 | POST | `/api/v1/play/tournaments/:id/submit` | play | auth | body, params | tournamentEntries | event, audit | 10/1 minute |  |
| 269 | POST | `/api/v1/admin/tournaments/:id/entries/:userId/clear` | — | staff:moderation | params | tournamentEntries | audit |  | Moderators can release an entry held for review back into the ranking (audited). |
| 285 | GET | `/api/v1/play/leaderboards/season` | play | auth | query | groupMembers, follows, blocks, profiles |  |  | Season points (XP earned this season) among people you already share a space with: a circle you're in, or the people you follow. There is no |
| 314 | PUT | `/api/v1/play/leaderboards/settings` | play | auth | body | profiles |  |  |  |

### src/server/modules/weddings.ts (34)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 83 | GET | `/api/v1/weddings` | weddings | auth |  | weddingProjects, weddingMembers |  |  | ---------- Projects ---------- |
| 90 | POST | `/api/v1/weddings` | weddings | auth | body | bonds, weddingProjects, weddingTasks | event |  |  |
| 108 | GET | `/api/v1/weddings/:id` | weddings | auth | params | weddingMembers, weddingTasks, weddingEvents, weddingBudgetItems, weddingGuests, vendorInquiries, vendors, vendorQuotes |  |  |  |
| 142 | PATCH | `/api/v1/weddings/:id` | weddings | auth | body, params | weddingProjects, weddingMembers, scheduledReminders |  |  |  |
| 161 | POST | `/api/v1/weddings/:id/members` | weddings | auth | body, params | weddingMembers | audit, email |  |  |
| 174 | POST | `/api/v1/weddings/join` | weddings | auth | body | weddingMembers, weddingProjects | notify |  |  |
| 186 | PATCH | `/api/v1/weddings/:id/members/:memberId` | weddings | auth | body, params | weddingMembers | audit |  |  |
| 199 | POST | `/api/v1/weddings/:id/tasks` | weddings | auth | body, params | weddingTasks, scheduledReminders | notify |  | ---------- Tasks, budget, events ---------- |
| 210 | PATCH | `/api/v1/weddings/:id/tasks/:taskId` | weddings | auth | body, params | weddingTasks |  |  |  |
| 223 | DELETE | `/api/v1/weddings/:id/tasks/:taskId` | weddings | auth | params | weddingTasks |  |  |  |
| 231 | POST | `/api/v1/weddings/:id/budget` | weddings | auth | body, params | weddingBudgetItems |  |  |  |
| 246 | DELETE | `/api/v1/weddings/:id/budget/:itemId` | weddings | auth | params | weddingBudgetItems |  |  |  |
| 254 | POST | `/api/v1/weddings/:id/events` | weddings | auth | body, params | weddingEvents |  |  |  |
| 263 | DELETE | `/api/v1/weddings/:id/events/:eventId` | weddings | auth | params | weddingEvents |  |  |  |
| 272 | POST | `/api/v1/weddings/:id/guests` | weddings | auth | body, params | weddingGuests |  |  | ---------- Guests & RSVP ---------- |
| 281 | DELETE | `/api/v1/weddings/:id/guests/:guestId` | weddings | auth | params | weddingGuests |  |  |  |
| 289 | POST | `/api/v1/weddings/:id/guests/:guestId/invite` | weddings | auth | params | weddingGuests | email |  |  |
| 302 | GET | `/api/v1/rsvp/:token` | weddings | none | params | weddingGuests, weddingProjects, weddingEvents |  |  |  |
| 311 | POST | `/api/v1/rsvp/:token` | weddings | none | body, params | weddingGuests, weddingProjects | notify | 10/1 hour |  |
| 324 | GET | `/api/v1/vendors` | weddings | none | query | vendors, vendorUnavailability, reviews |  |  | ---------- Vendors ---------- |
| 333 | GET | `/api/v1/vendors/:id` | weddings | none | params | vendors, reviews, vendorUnavailability |  |  |  |
| 342 | POST | `/api/v1/weddings/:id/inquiries` | weddings | auth | body, params | vendors, vendorInquiries, messages | notify, event, txn | 30/1 day |  |
| 361 | POST | `/api/v1/weddings/:id/quotes/:quoteId/respond` | weddings | auth | body, params | vendorQuotes, vendorInquiries, vendorUnavailability, vendorBookings, vendorPaymentMilestones, vendors | notify, txn |  |  |
| 398 | POST | `/api/v1/weddings/:id/milestones/:milestoneId/pay` | weddings | auth | params | vendorPaymentMilestones, vendorBookings | payment |  |  |
| 409 | POST | `/api/v1/weddings/:id/vendor-bookings/:bookingId/cancel` | weddings | auth | body, params | vendorBookings, vendorPaymentMilestones, vendors | notify |  |  |
| 425 | POST | `/api/v1/weddings/:id/vendor-bookings/:bookingId/dispute` | weddings | auth | body, params | vendorBookings, disputes |  |  |  |
| 437 | POST | `/api/v1/weddings/:id/vendor-bookings/:bookingId/review` | weddings | auth | body, params | vendorBookings, reviews |  |  |  |
| 450 | GET | `/api/v1/vendor/me` | weddings | auth |  | vendors, vendorInquiries, vendorQuotes, vendorBookings, vendorPaymentMilestones, weddingProjects |  |  | ---------- Vendor side ---------- |
| 461 | POST | `/api/v1/vendor/listings` | weddings | auth | body | vendors, verificationRequests |  |  |  |
| 473 | POST | `/api/v1/vendor/listings/:id/images` | weddings | auth | params, upload | uploads, vendors |  |  |  |
| 485 | POST | `/api/v1/vendor/listings/:id/unavailability` | weddings | auth | body, params | vendorUnavailability |  |  |  |
| 495 | POST | `/api/v1/vendor/inquiries/:id/quote` | weddings | auth | body, params | vendorInquiries, vendorQuotes | notify, txn |  |  |
| 515 | POST | `/api/v1/vendor/inquiries/:id/decline` | weddings | auth | params | vendorInquiries | notify |  |  |
| 526 | POST | `/api/v1/vendor/bookings/:id/complete` | weddings | auth | params | vendorBookings |  |  |  |

### src/server/modules/yearReview.ts (5)

| Line | Method | Path | Module | Guards | Inputs | Tables touched | Effects | Rate | Note |
|---|---|---|---|---|---|---|---|---|---|
| 66 | GET | `/api/v1/year-review` | yearReview | auth | query |  | event |  |  |
| 83 | POST | `/api/v1/year-review/cards` | yearReview | auth | body | yearCards, profiles | event | 10/1 hour |  |
| 106 | GET | `/api/v1/year-review/cards` | yearReview | auth |  | yearCards |  |  |  |
| 112 | DELETE | `/api/v1/year-review/cards/:slug` | yearReview | auth | params | yearCards |  |  |  |
| 121 | GET | `/api/v1/year-cards/:slug` | yearReview | none | params | yearCards | event | 120/1 minute | Public, unauthenticated: the snapshot the member chose, and their display name only if they asked. |

## 5. Limits of this catalogue

- Guards are found by static pattern matching. A guard applied through a shared helper with a different name would be missed; the "none" list was therefore checked by hand.
- "Tables touched" lists up to eight `s.<table>` references in the handler body. Work done in services the handler calls is not listed.
- Razorpay checkout and verify routes are only registered when `PAYMENT_PROVIDER=razorpay` (`src/server/modules/index.ts`). They appear here because the code exists, not because they are live.
- Request and response schemas are zod objects inside each handler; read the handler for exact fields.
