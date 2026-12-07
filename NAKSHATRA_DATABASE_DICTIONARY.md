# Nakshatra database dictionary

_Generated 2026-12-05 by parsing every `pgTable(...)` in `src/server/db/schema/*.ts`. **Evidence type: verified implementation.** Migrations live in `drizzle/` (0000_init … 0031_scheduler_leases, 32 files, additive). Production runs PostgreSQL 16; local development and tests run the same schema on embedded PGlite._

## 1. Totals

| Measure | Count |
|---|---|
| Tables | 192 |
| Columns | 1617 |
| Foreign keys | 282 |
| Indexes and unique constraints | 229 |

## 2. Tables per schema file

| File | Area | Tables |
|---|---|---|
| `src/server/db/schema/ads.ts` | ads | 5: ad_advertisers, ad_campaigns, ad_delivery, ad_hides, ad_participation |
| `src/server/db/schema/astro.ts` | astrology | 9: calculation_configs, charts, chart_placements, interpretation_content, saved_insights, timeline_events, ritual_completions, user_locations, daily_lesson_progress |
| `src/server/db/schema/auth.ts` | platform (accounts, sessions) | 9: users, user_roles, sessions, auth_tokens, profiles, profile_history, birth_profiles, consent_records, mfa_recovery_codes |
| `src/server/db/schema/circles.ts` | circles | 8: circle_channels, event_series, circle_timeouts, circle_report_reviews, circle_tiers, circle_member_tiers, circle_tier_purchases, event_tickets |
| `src/server/db/schema/collections.ts` | thoughts / creators (collections, close friends) | 3: close_friends, post_collections, collection_items |
| `src/server/db/schema/commerce.ts` | premium / marketplace / payments | 32: products, product_variants, inventory_movements, cart_items, saved_products, discounts, orders, order_items, shipments, return_requests, payments, payment_events, refunds, subscription_plans, subscriptions, subscription_members, student_verifications, entitlements, gift_claims, report_documents, wedding_projects, wedding_members, wedding_tasks, wedding_budget_items, wedding_events, wedding_guests, vendors, vendor_unavailability, vendor_inquiries, vendor_quotes, vendor_bookings, vendor_payment_milestones |
| `src/server/db/schema/creators.ts` | creators | 6: creator_profiles, creator_offerings, creator_offering_interests, creator_tips, creator_ledger, creator_purchases |
| `src/server/db/schema/experts.ts` | experts / learning (legacy) | 21: expert_profiles, expert_credentials, expert_services, availability_rules, availability_exceptions, bookings, booking_status_history, consultation_notes, reviews, disputes, payouts, courses, course_chapters, lessons, quizzes, enrollments, lesson_progress, quiz_attempts, lesson_bookmarks, lesson_notes, certificates |
| `src/server/db/schema/journal.ts` | journal | 1: journal_entries |
| `src/server/db/schema/market.ts` | circles (circle market) | 3: circle_listings, listing_interests, listing_messages |
| `src/server/db/schema/match.ts` | dating / matchmaking (legacy) | 10: dating_profiles, dating_actions, dating_matches, verification_requests, matchmaking_profiles, mm_shortlist, mm_connections, mm_stage_history, family_members, family_suggestions |
| `src/server/db/schema/merch.ts` | merch | 6: merch_products, merch_variants, merch_inventory_movements, cod_orders, cod_order_items, cod_order_events |
| `src/server/db/schema/orgs.ts` | orgs | 3: organisations, org_members, org_invites |
| `src/server/db/schema/partners.ts` | partners | 4: partners, partner_offers, affiliate_clicks, affiliate_conversions |
| `src/server/db/schema/platform.ts` | platform (notifications, flags, audit, analytics, gamification…) | 30: xp_ledger, quest_claims, vibe_checkins, season_claims, user_achievements, challenge_progress, user_collectibles, daily_checkins, notifications, notification_preferences, notification_settings, notification_templates, scheduled_reminders, email_outbox, data_export_requests, deletion_requests, audit_logs, analytics_events, feature_flags, experiments, experiment_assignments, platform_settings, support_tickets, ticket_messages, search_history, saved_searches, uploads, stored_files, scheduler_leases, referrals |
| `src/server/db/schema/play.ts` | play | 11: assessment_results, circle_invites, game_sessions, game_participants, game_submissions, ritual_responses, identity_shares, member_quizzes, member_quiz_attempts, tournaments, tournament_entries |
| `src/server/db/schema/social.ts` | thoughts / community / messages | 30: bonds, bond_invitations, chart_share_grants, compatibility_results, report_shares, bond_notes, bond_milestones, blocks, mutes, pen_mutes, follows, groups, group_members, posts, poll_options, poll_votes, reactions, comments, saved_posts, feed_feedback, events, event_rsvps, conversations, conversation_members, messages, reports, moderation_actions, appeals, collab_drops, collab_members |
| `src/server/db/schema/yearReview.ts` | yearReview | 1: year_cards |

## 3. Data-quality observations

- **Tables with no server use outside the schema and seed:** experiment_assignments. (Engineering observation.)
- **`experiment_assignments`** is read by the admin analytics route (`src/server/modules/admin.ts:664`) but nothing in the server writes to it, so the experiments view is always empty. (Engineering observation, verified by search.)
- `payment_events`, `refunds`, `audit_logs` and `stored_files` are written through directly imported tables (`lib/payments.ts:135`, `lib/payments.ts:209`, `lib/context.ts:141`, `lib/storage.ts:169`), not through the `s.` namespace.
- Exactly three columns are encrypted at the application layer (AES-256-GCM, keys from `FIELD_ENCRYPTION_KEYS`, `src/server/lib/crypto.ts:165`): `journal_entries.body_enc`, `users.mfa_secret` and `partners.postback_secret_enc` (list in `src/server/services/reencrypt.ts:10`, which also re-encrypts them after key rotation). **Birth date, time and place are stored in plain columns** (`birth_profiles`), protected by access control and database-level encryption at rest only. (Verified implementation.)
- Money is stored as integer paise (`*_paise` / `pricePaise`), never floating point.

## 4. Table reference

### src/server/db/schema/ads.ts

#### `ad_advertisers`

Defined at `src/server/db/schema/ads.ts:5` (`adAdvertisers`). Used in: `modules/ads.ts`.

Advertisers are added by Nakshatra staff (no self-serve accounts or ad billing yet).

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| name | text | no |  |  |  |
| website | text | no |  |  |  |
| contact_email | text | no |  |  |  |
| status | text | no | default 'active' |  | active \| suspended |
| created_by | uuid | no |  | users.id (restrict) |  |
| created_at | timestamptz | no | default defaultNow |  |  |

#### `ad_campaigns`

Defined at `src/server/db/schema/ads.ts:16` (`adCampaigns`). Used in: `modules/ads.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| advertiser_id | uuid | no |  | adAdvertisers.id (restrict) |  |
| name | text | no |  |  |  |
| headline | text | no |  |  |  |
| body | text | no | default '' |  |  |
| cta_label | text | no | default 'Learn more' |  |  |
| destination_url | text | no |  |  |  |
| placement | text | no | default 'feed' |  | feed \| quiz \| quest |
| content | jsonb | yes |  |  | Sponsored quiz (trivia QuizDefinition) or challenge ({ title, description, steps }); null for feed cards. |
| targeting | jsonb | no | default { topics: [], languages: [] } |  | { topics: AdTopic[], languages: string[] } — contextual only |
| starts_at | timestamptz | no |  |  |  |
| ends_at | timestamptz | no |  |  |  |
| frequency_cap_per_day | integer | no | default 2 |  |  |
| status | text | no | default 'draft' |  | draft \| in_review \| approved \| rejected \| paused \| ended |
| created_by | uuid | no |  | users.id (restrict) |  |
| submitted_by | uuid | yes |  |  |  |
| reviewed_by | uuid | yes |  |  |  |
| reviewed_at | timestamptz | yes |  |  |  |
| review_note | text | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(status,startsAt)`

#### `ad_delivery`

Defined at `src/server/db/schema/ads.ts:48` (`adDelivery`). Used in: `modules/account.ts`, `modules/ads.ts`, `services/scheduler.ts`.

Daily delivery counters per campaign and viewer. The viewer is an HMAC of the member id (never the id itself), kept only to apply frequency caps and hides. Rows older than 30 days are deleted by the retention job. /

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| campaign_id | uuid | no |  | adCampaigns.id (cascade) |  |
| viewer_key | text | no |  |  |  |
| day | date | no |  |  |  |
| impressions | integer | no | default 0 |  |  |
| clicks | integer | no | default 0 |  |  |

Indexes: `PK(campaignId,viewerKey,day)`, `INDEX(day)`

#### `ad_hides`

Defined at `src/server/db/schema/ads.ts:57` (`adHides`). Used in: `modules/account.ts`, `modules/ads.ts`.

"Hide this ad": the campaign is never shown to that viewer again.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| campaign_id | uuid | no |  | adCampaigns.id (cascade) |  |
| viewer_key | text | no |  |  |  |
| reason | text | no | default 'not_relevant' |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(campaignId,viewerKey)`

#### `ad_participation`

Defined at `src/server/db/schema/ads.ts:68` (`adParticipation`). Used in: `modules/account.ts`, `modules/ads.ts`, `services/scheduler.ts`.

Taking part in a sponsored quiz or challenge, keyed by the same pseudonymous viewer key as ads (never the member id). kind: quiz (score set) \| quest_accepted \| quest_done. Sponsors see totals only. Deleted after 90 days. /

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| campaign_id | uuid | no |  | adCampaigns.id (cascade) |  |
| viewer_key | text | no |  |  |  |
| kind | text | no |  |  |  |
| score | integer | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(campaignId,viewerKey,kind)`

### src/server/db/schema/astro.ts

#### `calculation_configs`

Defined at `src/server/db/schema/astro.ts:5` (`calculationConfigs`). Used in: `modules/admin.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| key | text | no | PK |  |  |
| system | text | no |  |  |  |
| config | jsonb | no |  |  |  |
| label | text | no |  |  |  |
| is_default | boolean | no | default false |  |  |
| active | boolean | no | default true |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |

#### `charts`

Defined at `src/server/db/schema/astro.ts:15` (`charts`). Used in: `modules/account.ts`, `modules/astro.ts`, `modules/bonds.ts`, `modules/discover.ts`, `modules/matchmaking.ts`, `services/identity.ts`, `services/reports.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| birth_profile_id | uuid | no |  | birthProfiles.id (cascade) |  |
| system | text | no |  |  |  |
| config_key | text | no |  |  |  |
| config | jsonb | no |  |  |  |
| engine_version | text | no |  |  |  |
| content_version | text | no |  |  |  |
| result | jsonb | no |  |  | Full calculated result snapshot (reproducible record of what was shown). |
| is_snapshot | boolean | no | default false |  | Snapshots are user-saved copies kept even if the birth profile changes. |
| label | text | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(userId)`, `INDEX(birthProfileId,system)`

#### `chart_placements`

Defined at `src/server/db/schema/astro.ts:32` (`chartPlacements`). Used in: `services/identity.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| chart_id | uuid | no |  | charts.id (cascade) |  |
| body | text | no |  |  |  |
| longitude | doublePrecision | no |  |  |  |
| sign | integer | no |  |  |  |
| house | integer | yes |  |  |  |
| nakshatra | integer | yes |  |  |  |
| pada | integer | yes |  |  |  |
| retrograde | boolean | no |  |  |  |

Indexes: `INDEX(chartId)`, `INDEX(body,sign)`

#### `interpretation_content`

Defined at `src/server/db/schema/astro.ts:44` (`interpretationContent`). Used in: `modules/admin.ts`, `services/content.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| rule_key | text | no |  |  |  |
| version | integer | no |  |  |  |
| system | text | no |  |  |  |
| group_key | text | no |  |  |  |
| condition | jsonb | no |  |  |  |
| importance | integer | no |  |  |  |
| title_en | text | no |  |  |  |
| body_en | text | no |  |  |  |
| title_hi | text | yes |  |  |  |
| body_hi | text | yes |  |  |  |
| caveat | text | yes |  |  |  |
| source | text | no |  |  |  |
| factor_label | text | no |  |  |  |
| status | text | no |  |  | draft \| published \| retired |
| edited_by | uuid | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(ruleKey,version)`, `INDEX(status)`

#### `saved_insights`

Defined at `src/server/db/schema/astro.ts:65` (`savedInsights`). Used in: `modules/account.ts`, `modules/astro.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| chart_id | uuid | yes |  | charts.id (set null) |  |
| rule_key | text | no |  |  |  |
| rule_version | integer | no |  |  |  |
| title | text | no |  |  |  |
| body | text | no |  |  |  |
| factor | text | no |  |  |  |
| note | text | no | default '' |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(userId)`, `UNIQUE(userId,ruleKey,chartId)`

#### `timeline_events`

Defined at `src/server/db/schema/astro.ts:78` (`timelineEvents`). Used in: `lib/rewards.ts`, `modules/account.ts`, `modules/astro.ts`, `modules/journey.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| kind | text | no |  |  | milestone \| reflection \| intention \| annotation |
| title | text | no |  |  |  |
| body | text | no | default '' |  |  |
| event_date | date | no |  |  |  |
| mood | text | yes |  |  |  |
| tags | text[] | no | default sql`'{}'::text[]` |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(userId,eventDate)`

#### `ritual_completions`

Defined at `src/server/db/schema/astro.ts:92` (`ritualCompletions`). Used in: `lib/rewards.ts`, `modules/account.ts`, `modules/astro.ts`, `modules/journey.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| ritual_key | text | no |  |  |  |
| local_date | date | no |  |  |  |
| note | text | no | default '' |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(userId,localDate)`

#### `user_locations`

Defined at `src/server/db/schema/astro.ts:101` (`userLocations`). Used in: `modules/account.ts`, `modules/astro.ts`, `modules/journey.ts`, `modules/profile.ts`, `modules/rituals.ts`, `modules/social.ts`, `services/progression.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| user_id | uuid | no | PK | users.id (cascade) |  |
| place_name | text | no |  |  |  |
| latitude | doublePrecision | no |  |  |  |
| longitude | doublePrecision | no |  |  |  |
| timezone | text | no |  |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |

#### `daily_lesson_progress`

Defined at `src/server/db/schema/astro.ts:110` (`lessonProgressDaily`). Used in: `lib/rewards.ts`, `modules/astro.ts`, `modules/journey.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| user_id | uuid | no |  | users.id (cascade) |  |
| lesson_key | text | no |  |  |  |
| completed_at | timestamptz | no | default defaultNow |  |  |
| quiz_correct | boolean | yes |  |  |  |

Indexes: `UNIQUE(userId,lessonKey)`

### src/server/db/schema/auth.ts

#### `users`

Defined at `src/server/db/schema/auth.ts:4` (`users`). Used in: `lib/notify.ts`, `lib/razorpay.ts`, `modules/account.ts`, `modules/admin.ts`, `modules/auth.ts`, `modules/bonds.ts`, `modules/collections.ts`, `modules/dating.ts`, `modules/experts.ts`, `modules/index.ts` and 13 more.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| email | text | no |  |  |  |
| password_hash | text | no |  |  |  |
| email_verified_at | timestamptz | yes |  |  |  |
| status | text | no | default 'active' |  | active \| suspended \| deleted |
| suspended_reason | text | yes |  |  |  |
| mfa_secret | text | yes |  |  |  |
| mfa_enabled | boolean | no | default false |  |  |
| age_confirmed_at | timestamptz | yes |  |  |  |
| referral_code | text | no |  |  |  |
| referred_by | uuid | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |
| deleted_at | timestamptz | yes |  |  |  |

Indexes: `UNIQUE(sql`lower(${email})`, `UNIQUE(referralCode)`

#### `user_roles`

Defined at `src/server/db/schema/auth.ts:25` (`userRoles`). Used in: `modules/account.ts`, `modules/auth.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| user_id | uuid | no |  | users.id (cascade) |  |
| role | text | no |  |  | admin \| moderator \| support \| expert \| creator \| vendor \| seller |
| granted_by | uuid | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(userId,role)`

#### `sessions`

Defined at `src/server/db/schema/auth.ts:33` (`sessions`). Used in: `lib/auth.ts`, `modules/account.ts`, `modules/admin.ts`, `modules/auth.ts`, `modules/experts.ts`, `modules/play.ts`, `modules/studio.ts`, `services/scheduler.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| token_hash | text | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| last_seen_at | timestamptz | no | default defaultNow |  |  |
| expires_at | timestamptz | no |  |  |  |
| revoked_at | timestamptz | yes |  |  |  |
| ip | text | yes |  |  |  |
| user_agent | text | yes |  |  |  |
| mfa_passed | boolean | no | default false |  |  |

Indexes: `UNIQUE(tokenHash)`, `INDEX(userId)`

#### `auth_tokens`

Defined at `src/server/db/schema/auth.ts:46` (`authTokens`). Used in: `modules/account.ts`, `modules/auth.ts`, `services/scheduler.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| purpose | text | no |  |  | verify_email \| reset_password |
| token_hash | text | no |  |  |  |
| expires_at | timestamptz | no |  |  |  |
| used_at | timestamptz | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(tokenHash)`

#### `profiles`

Defined at `src/server/db/schema/auth.ts:57` (`profiles`). Used in: `lib/rewards.ts`, `modules/account.ts`, `modules/admin.ts`, `modules/ads.ts`, `modules/astro.ts`, `modules/bonds.ts`, `modules/circles.ts`, `modules/collections.ts`, `modules/commerce.ts`, `modules/dating.ts` and 10 more.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| user_id | uuid | no | PK | users.id (cascade) |  |
| handle | text | no |  |  |  |
| display_name | text | no |  |  |  |
| full_name | text | yes |  |  |  |
| bio | text | no | default '' |  |  |
| status_text | text | no | default '' |  |  |
| avatar_url | text | yes |  |  |  |
| avatar_config | jsonb | yes |  |  | Avatar creator parts (src/shared/avatar.ts); null until the member builds one. |
| theme | text | no | default 'midnight' |  | Cosmic ID theme key |
| emblem | text | no | default 'orbit' |  |  |
| background | text | no | default 'nebula' |  |  |
| profile_music_url | text | yes |  |  |  |
| interests | text[] | no | default sql`'{}'::text[]` |  |  |
| featured_badges | text[] | no | default sql`'{}'::text[]` |  |  |
| featured_insights | text[] | no | default sql`'{}'::text[]` |  |  |
| visibility | text | no | default 'private' |  | public \| private |
| field_visibility | jsonb | no | default {} |  | Per-field visibility: { sunSign: 'public'\|'connections'\|'private', … } |
| language | text | no | default 'en' |  |  |
| color_scheme | text | no | default 'system' |  |  |
| appearance | jsonb | no | default {} |  | Theme studio: { accent, textSize, corners } from the safe presets in src/shared/appearance.ts. |
| reduced_motion | boolean | no | default false |  |  |
| preferred_system | text | no | default 'vedic' |  |  |
| onboarding_completed_at | timestamptz | yes |  |  |  |
| pseudonym | text | yes |  |  | Optional public pen name used for pseudonymous Thought Drops (the account link stays server-side). |
| identity_labels | text[] | no | default sql`'{}'::text[]` |  | Self-selected identity labels (shown separately from calculated results). |
| card_style | text | no | default 'classic' |  | Identity-card style key; premium styles require an entitlement (checked server-side). |
| discoverable | boolean | no | default false |  | Opt-in: listed in Discover → People. Off by default; never inferred. |
| leaderboard_visible | boolean | no | default true |  | What the member is open to (friends, game partners, …) — self-chosen, shown only while discoverable. Shown on circle and following season leaderboards (on by de |
| connection_intents | text[] | no | default sql`'{}'::text[]` |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(sql`lower(${handle})`, `UNIQUE(sql`lower(${pseudonym})`, `INDEX(discoverable)`

#### `profile_history`

Defined at `src/server/db/schema/auth.ts:102` (`profileHistory`). Used in: `modules/account.ts`, `modules/profile.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| changes | jsonb | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(userId)`

#### `birth_profiles`

Defined at `src/server/db/schema/auth.ts:109` (`birthProfiles`). Used in: `modules/account.ts`, `modules/auth.ts`, `modules/bonds.ts`, `modules/commerce.ts`, `modules/matchmaking.ts`, `modules/profile.ts`, `services/identity.ts`, `services/referrals.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| label | text | no | default 'Me' |  |  |
| is_primary | boolean | no | default false |  |  |
| is_third_party | boolean | no | default false |  | Self-entered data about a person not on the platform (private bond); never shown to anyone else. |
| birth_date | date | no |  |  |  |
| birth_time | text | yes |  |  |  |
| time_precision | text | no |  |  | exact \| within_15m \| within_1h \| unknown |
| time_standard | text | no | default 'zone' |  | Clock the birth time was read from: zone (IANA rules) \| bombay \| calcutta \| lmt. See src/astro/time.ts. |
| place_name | text | no |  |  |  |
| country_code | text | yes |  |  |  |
| latitude | doublePrecision | no |  |  |  |
| longitude | doublePrecision | no |  |  |  |
| timezone | text | no |  |  |  |
| utc_offset_minutes | integer | no |  |  |  |
| birth_utc | timestamptz | no |  |  |  |
| location_source | text | no |  |  | geonames \| manual |
| created_at | timestamptz | no | default defaultNow |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(userId)`

#### `consent_records`

Defined at `src/server/db/schema/auth.ts:135` (`consentRecords`). Used in: `modules/account.ts`, `modules/auth.ts`, `modules/dating.ts`, `modules/matchmaking.ts`, `modules/profile.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| purpose | text | no |  |  | terms \| privacy \| birth_data_processing \| marketing_email \| analytics \| dating_terms \| matchmaking_terms |
| granted | boolean | no |  |  |  |
| policy_version | text | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(userId,purpose)`

#### `mfa_recovery_codes`

Defined at `src/server/db/schema/auth.ts:146` (`mfaRecoveryCodes`). Used in: `modules/account.ts`, `services/mfaRecovery.ts`.

One-time MFA recovery codes. Only an HMAC of each code is stored; a used code is kept (used_at) for audit.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| code_hash | text | no |  |  |  |
| used_at | timestamptz | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(codeHash)`, `INDEX(userId)`

### src/server/db/schema/circles.ts

#### `circle_channels`

Defined at `src/server/db/schema/circles.ts:6` (`circleChannels`). Used in: `modules/circleSpaces.ts`, `modules/social.ts`, `services/circleSpaces.ts`.

Topic channels inside a circle. Posts with no channel are in "General". Archived, never deleted.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| circle_id | uuid | no |  | groups.id (cascade) |  |
| name | text | no |  |  |  |
| description | text | no | default '' |  |  |
| kind | text | no | default 'discussion' |  | discussion (any member posts) \| announcements (only owner/moderators post) |
| position | integer | no | default 0 |  |  |
| tier_id | uuid | yes |  |  | Members-only channel: open to this tier and higher tiers (plus owners/moderators). Null = everyone in the circle. |
| created_by | uuid | no |  | users.id (cascade) |  |
| archived_at | timestamptz | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(circleId)`

#### `event_series`

Defined at `src/server/db/schema/circles.ts:22` (`eventSeries`). Used in: `modules/account.ts`, `modules/circleSpaces.ts`, `services/circleSpaces.ts`.

A recurring circle event. Occurrences are materialised into `events` (series_id) a few weeks ahead.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| circle_id | uuid | no |  | groups.id (cascade) |  |
| host_id | uuid | no |  | users.id (cascade) |  |
| title | text | no |  |  |  |
| description | text | no | default '' |  |  |
| mode | text | no |  |  |  |
| location | text | yes |  |  |  |
| live_url | text | yes |  |  |  |
| capacity | integer | yes |  |  |  |
| frequency | text | no |  |  | weekly \| fortnightly \| monthly |
| first_starts_at | timestamptz | no |  |  |  |
| duration_minutes | integer | no |  |  |  |
| timezone | text | no |  |  |  |
| until | timestamptz | yes |  |  |  |
| ended_at | timestamptz | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(circleId)`

#### `circle_timeouts`

Defined at `src/server/db/schema/circles.ts:43` (`circleTimeouts`). Used in: `modules/circleSpaces.ts`, `services/circleSpaces.ts`.

A member paused from posting and commenting in one circle until a time.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| circle_id | uuid | no |  | groups.id (cascade) |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| until | timestamptz | no |  |  |  |
| reason | text | no | default '' |  |  |
| by_user_id | uuid | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(circleId,userId)`

#### `circle_report_reviews`

Defined at `src/server/db/schema/circles.ts:53` (`circleReportReviews`). Used in: `modules/circleSpaces.ts`.

A circle moderator's decision on a report about content in their circle. Platform review is unaffected.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| report_id | uuid | no | PK | reports.id (cascade) |  |
| circle_id | uuid | no |  | groups.id (cascade) |  |
| decision | text | no |  |  | removed \| kept |
| reviewer_id | uuid | no |  |  |  |
| note | text | no | default '' |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(circleId)`

#### `circle_tiers`

Defined at `src/server/db/schema/circles.ts:64` (`circleTiers`). Used in: `modules/account.ts`, `modules/circles.ts`, `modules/circleSpaces.ts`, `services/circleSpaces.ts`.

Membership tiers inside a circle (e.g. "Core crew"). Higher position = higher tier. A price makes it buyable as a pass.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| circle_id | uuid | no |  | groups.id (cascade) |  |
| name | text | no |  |  |  |
| description | text | no | default '' |  |  |
| color | text | no | default 'saffron' |  | Badge colour token: saffron \| jade \| dusk \| ember \| monsoon |
| position | integer | no |  |  |  |
| price_paise | integer | yes |  |  | Price of a pass in paise (set by the owner); null = assigned by admins only. |
| archived_at | timestamptz | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(circleId)`

#### `circle_member_tiers`

Defined at `src/server/db/schema/circles.ts:79` (`circleMemberTiers`). Used in: `modules/account.ts`, `modules/circles.ts`, `modules/circleSpaces.ts`, `services/circleSpaces.ts`.

One tier per member per circle: assigned by owners/moderators, or bought as a pass (expiresAt set).

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| circle_id | uuid | no |  | groups.id (cascade) |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| tier_id | uuid | no |  | circleTiers.id (cascade) |  |
| assigned_by | uuid | no |  |  |  |
| source | text | no | default 'assigned' |  | assigned \| purchase |
| expires_at | timestamptz | yes |  |  | Passes end here; null = assigned without an end. |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(circleId,userId)`

#### `circle_tier_purchases`

Defined at `src/server/db/schema/circles.ts:92` (`circleTierPurchases`). Used in: `modules/account.ts`, `modules/circleSpaces.ts`, `modules/commerce.ts`.

A bought tier pass. Access is granted only when a verified payment succeeds.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| circle_id | uuid | no |  | groups.id (cascade) |  |
| tier_id | uuid | no |  | circleTiers.id (cascade) |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| amount_paise | integer | no |  |  |  |
| status | text | no | default 'pending' |  | pending \| paid \| failed \| refunded |
| payment_id | uuid | yes |  |  |  |
| starts_at | timestamptz | yes |  |  |  |
| expires_at | timestamptz | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(userId)`, `INDEX(circleId)`

#### `event_tickets`

Defined at `src/server/db/schema/circles.ts:107` (`eventTickets`). Used in: `modules/account.ts`, `modules/circleSpaces.ts`, `modules/commerce.ts`, `services/eventTickets.ts`, `services/scheduler.ts`.

A ticket to a paid circle event. Going is recorded only when a verified payment succeeds.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| event_id | uuid | no |  | events.id (restrict) |  |
| user_id | uuid | no |  | users.id (restrict) |  |
| amount_paise | integer | no |  |  |  |
| status | text | no | default 'pending' |  | pending \| paid \| failed \| refund_due \| refunded |
| payment_id | uuid | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(eventId,status)`, `INDEX(userId)`

### src/server/db/schema/collections.ts

#### `close_friends`

Defined at `src/server/db/schema/collections.ts:6` (`closeFriends`). Used in: `modules/account.ts`, `modules/collections.ts`, `modules/social.ts`.

Close friends: the owner's private list. Members on it see the owner's close-friends posts. Never notified.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| owner_id | uuid | no |  | users.id (cascade) |  |
| friend_id | uuid | no |  | users.id (cascade) |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(ownerId,friendId)`, `INDEX(friendId)`

#### `post_collections`

Defined at `src/server/db/schema/collections.ts:13` (`postCollections`). Used in: `modules/account.ts`, `modules/collections.ts`.

Named collections of saved posts. Private by default; a public one appears on the owner's profile.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| owner_id | uuid | no |  | users.id (cascade) |  |
| name | text | no |  |  |  |
| description | text | no | default '' |  |  |
| visibility | text | no | default 'private' |  | private \| public |
| created_at | timestamptz | no | default defaultNow |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(ownerId)`

#### `collection_items`

Defined at `src/server/db/schema/collections.ts:24` (`collectionItems`). Used in: `modules/account.ts`, `modules/collections.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| collection_id | uuid | no |  | postCollections.id (cascade) |  |
| post_id | uuid | no |  | posts.id (cascade) |  |
| note | text | no | default '' |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(collectionId,postId)`, `INDEX(postId)`

### src/server/db/schema/commerce.ts

#### `products`

Defined at `src/server/db/schema/commerce.ts:5` (`products`). Used in: `modules/account.ts`, `modules/admin.ts`, `modules/commerce.ts`, `modules/gifts.ts`, `modules/learning.ts`, `modules/merch.ts`, `services/gifts.ts`, `services/progress.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| seller_id | uuid | yes |  | users.id (restrict) | null = sold by the platform; otherwise a seller/creator/vendor storefront owner. |
| slug | text | no |  |  |  |
| title | text | no |  |  |  |
| description | text | no | default '' |  |  |
| category | text | no |  |  | report \| digital_course \| book \| resource \| audio \| ritual_supplies \| lifestyle \| gemstone \| rudraksha \| puja_service \| consultation \| class \| event \| wedding_s |
| fulfilment | text | no |  |  | physical \| digital \| service |
| images | text[] | no | default sql`'{}'::text[]` |  |  |
| model_url | text | yes |  |  | Optional glTF model; only set when a real asset exists. |
| certification | text | yes |  |  | Verifiable certification text for gemstones/Rudraksha; shown only when present. |
| materials | text | yes |  |  |  |
| dimensions | text | yes |  |  |  |
| commercial_disclosure | text | yes |  |  | Disclosure shown when a listing is promoted or linked to a paid relationship. |
| digital_asset | jsonb | yes |  |  | Digital deliverable: report template key, course id or file path. |
| tags | text[] | no | default sql`'{}'::text[]` |  |  |
| status | text | no | default 'draft' |  | draft \| active \| archived |
| is_sample | boolean | no | default false |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(slug)`, `INDEX(category,status)`

#### `product_variants`

Defined at `src/server/db/schema/commerce.ts:35` (`productVariants`). Used in: `modules/admin.ts`, `modules/commerce.ts`, `services/scheduler.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| product_id | uuid | no |  | products.id (cascade) |  |
| sku | text | no |  |  |  |
| name | text | no |  |  |  |
| price_paise | integer | no |  |  |  |
| compare_at_paise | integer | yes |  |  |  |
| stock | integer | yes |  |  | null = unlimited (digital). |
| attributes | jsonb | no | default {} |  |  |
| active | boolean | no | default true |  |  |

Indexes: `UNIQUE(sku)`, `INDEX(productId)`

#### `inventory_movements`

Defined at `src/server/db/schema/commerce.ts:48` (`inventoryMovements`). Used in: `modules/admin.ts`, `modules/commerce.ts`, `services/scheduler.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| variant_id | uuid | no |  | productVariants.id (cascade) |  |
| delta | integer | no |  |  |  |
| reason | text | no |  |  | order \| refund \| restock \| adjustment |
| ref_id | uuid | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

#### `cart_items`

Defined at `src/server/db/schema/commerce.ts:58` (`cartItems`). Used in: `modules/account.ts`, `modules/commerce.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| user_id | uuid | no |  | users.id (cascade) |  |
| variant_id | uuid | no |  | productVariants.id (cascade) |  |
| quantity | integer | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(userId,variantId)`

#### `saved_products`

Defined at `src/server/db/schema/commerce.ts:65` (`savedProducts`). Used in: `modules/account.ts`, `modules/commerce.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| user_id | uuid | no |  | users.id (cascade) |  |
| product_id | uuid | no |  | products.id (cascade) |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(userId,productId)`

#### `discounts`

Defined at `src/server/db/schema/commerce.ts:71` (`discounts`). Used in: `modules/admin.ts`, `modules/commerce.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| code | text | no |  |  |  |
| kind | text | no |  |  | percent \| fixed |
| value | integer | no |  |  |  |
| min_order_paise | integer | no | default 0 |  |  |
| max_uses | integer | yes |  |  |  |
| used_count | integer | no | default 0 |  |  |
| starts_at | timestamptz | yes |  |  |  |
| ends_at | timestamptz | yes |  |  |  |
| active | boolean | no | default true |  |  |

Indexes: `UNIQUE(sql`upper(${code})`

#### `orders`

Defined at `src/server/db/schema/commerce.ts:85` (`orders`). Used in: `lib/notify.ts`, `lib/razorpay.ts`, `modules/account.ts`, `modules/admin.ts`, `modules/auth.ts`, `modules/commerce.ts`, `modules/insights.ts`, `modules/learning.ts`, `modules/memberships.ts`, `modules/merch.ts` and 3 more.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| number | text | no |  |  |  |
| user_id | uuid | no |  | users.id (restrict) |  |
| status | text | no |  |  | pending_payment \| paid \| fulfilling \| shipped \| delivered \| completed \| cancelled \| refunded \| partially_refunded |
| subtotal_paise | integer | no |  |  |  |
| discount_paise | integer | no | default 0 |  |  |
| shipping_paise | integer | no | default 0 |  |  |
| tax_paise | integer | no | default 0 |  |  |
| total_paise | integer | no |  |  |  |
| currency | text | no | default 'INR' |  |  |
| discount_code | text | yes |  |  |  |
| shipping_address | jsonb | yes |  |  |  |
| is_gift | boolean | no | default false |  |  |
| gift_message | text | yes |  |  |  |
| gift_recipient_email | text | yes |  |  |  |
| payment_id | uuid | yes |  |  |  |
| idempotency_key | text | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(number)`, `UNIQUE(userId,idempotencyKey)`, `INDEX(userId,createdAt)`

#### `order_items`

Defined at `src/server/db/schema/commerce.ts:108` (`orderItems`). Used in: `modules/admin.ts`, `modules/commerce.ts`, `services/gifts.ts`, `services/scheduler.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| order_id | uuid | no |  | orders.id (cascade) |  |
| product_id | uuid | no |  | products.id (restrict) |  |
| variant_id | uuid | no |  | productVariants.id (restrict) |  |
| seller_id | uuid | yes |  |  |  |
| title | text | no |  |  |  |
| variant_name | text | no |  |  |  |
| unit_price_paise | integer | no |  |  |  |
| quantity | integer | no |  |  |  |
| fulfilment | text | no |  |  |  |
| refunded_quantity | integer | no | default 0 |  |  |

Indexes: `INDEX(orderId)`

#### `shipments`

Defined at `src/server/db/schema/commerce.ts:122` (`shipments`). Used in: `modules/admin.ts`, `modules/commerce.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| order_id | uuid | no |  | orders.id (cascade) |  |
| carrier | text | yes |  |  |  |
| tracking_number | text | yes |  |  |  |
| status | text | no | default 'preparing' |  | preparing \| shipped \| in_transit \| delivered \| returned |
| updated_at | timestamptz | no | default defaultNow |  |  |

#### `return_requests`

Defined at `src/server/db/schema/commerce.ts:132` (`returnRequests`). Used in: `modules/admin.ts`, `modules/commerce.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| order_id | uuid | no |  | orders.id (cascade) |  |
| order_item_id | uuid | no |  | orderItems.id (cascade) |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| quantity | integer | no |  |  |  |
| reason | text | no |  |  |  |
| status | text | no | default 'requested' |  | requested \| approved \| rejected \| received \| refunded |
| created_at | timestamptz | no | default defaultNow |  |  |

#### `payments`

Defined at `src/server/db/schema/commerce.ts:145` (`payments`). Used in: `app.ts`, `config.ts`, `lib/payments.ts`, `lib/razorpay.ts`, `modules/account.ts`, `modules/admin.ts`, `modules/circleMarket.ts`, `modules/circles.ts`, `modules/circleSpaces.ts`, `modules/commerce.ts` and 8 more.

Payment ledger. Provider-agnostic; the provider adapter sets provider + providerRef.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (restrict) |  |
| purpose | text | no |  |  | order \| booking \| subscription \| event \| vendor_milestone |
| purpose_id | uuid | no |  |  |  |
| amount_paise | integer | no |  |  |  |
| currency | text | no | default 'INR' |  |  |
| provider | text | no |  |  | dev_simulator \| razorpay \| stripe |
| provider_ref | text | yes |  |  |  |
| status | text | no |  |  | created \| requires_action \| succeeded \| failed \| cancelled \| refunded \| partially_refunded |
| refunded_paise | integer | no | default 0 |  |  |
| idempotency_key | text | no |  |  |  |
| failure_reason | text | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(idempotencyKey)`, `INDEX(purpose,purposeId)`

#### `payment_events`

Defined at `src/server/db/schema/commerce.ts:165` (`paymentEvents`). Used in: `lib/payments.ts`, `modules/commerce.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| payment_id | uuid | yes |  | payments.id (cascade) |  |
| provider | text | no |  |  |  |
| provider_event_id | text | no |  |  | Provider event id — unique to make webhook processing idempotent. |
| type | text | no |  |  |  |
| signature_valid | boolean | no |  |  |  |
| payload | jsonb | no |  |  |  |
| from_status | text | yes |  |  |  |
| to_status | text | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(provider,providerEventId)`

#### `refunds`

Defined at `src/server/db/schema/commerce.ts:179` (`refunds`). Used in: `lib/auth.ts`, `lib/payments.ts`, `lib/razorpay.ts`, `modules/account.ts`, `modules/admin.ts`, `modules/commerce.ts`, `modules/experts.ts`, `modules/insights.ts`, `services/eventTickets.ts`, `services/gifts.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| payment_id | uuid | no |  | payments.id (restrict) |  |
| amount_paise | integer | no |  |  |  |
| reason | text | no |  |  |  |
| status | text | no |  |  | requested \| approved \| processing \| succeeded \| rejected \| failed |
| requested_by | uuid | no |  |  |  |
| decided_by | uuid | yes |  |  |  |
| idempotency_key | text | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(idempotencyKey)`

#### `subscription_plans`

Defined at `src/server/db/schema/commerce.ts:193` (`subscriptionPlans`). Used in: `modules/commerce.ts`, `modules/memberships.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| key | text | no | PK |  |  |
| name | text | no |  |  |  |
| description | text | no |  |  |  |
| price_paise | integer | no |  |  |  |
| interval_months | integer | no |  |  |  |
| benefits | text[] | no |  |  |  |
| active | boolean | no | default true |  |  |
| seats | integer | no | default 1 |  | People covered by one subscription (2 for Duo). |
| eligibility | text | no | default 'anyone' |  | anyone \| student (needs an approved student verification) |
| seat_cap | integer | yes |  |  | Founding plans: limited number of subscribers; the price paid is locked for renewals. |
| founding | boolean | no | default false |  |  |

#### `subscriptions`

Defined at `src/server/db/schema/commerce.ts:210` (`subscriptions`). Used in: `modules/account.ts`, `modules/admin.ts`, `modules/commerce.ts`, `modules/memberships.ts`, `services/entitlements.ts`, `services/scheduler.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| plan_key | text | no |  | subscriptionPlans.key |  |
| status | text | no |  |  | pending_payment \| active \| past_due \| cancelled \| expired |
| current_period_start | timestamptz | yes |  |  |  |
| current_period_end | timestamptz | yes |  |  |  |
| cancel_at_period_end | boolean | no | default false |  |  |
| provider | text | no |  |  |  |
| locked_price_paise | integer | yes |  |  | Founding members keep this price on renewal. |
| created_at | timestamptz | no | default defaultNow |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(userId)`

#### `subscription_members`

Defined at `src/server/db/schema/commerce.ts:227` (`subscriptionMembers`). Used in: `modules/memberships.ts`, `services/entitlements.ts`.

Extra people on a multi-seat subscription (Duo). Benefits follow the owner's subscription status.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| subscription_id | uuid | no |  | subscriptions.id (cascade) |  |
| user_id | uuid | yes |  | users.id (cascade) | null until someone accepts the invite |
| invite_token_hash | text | yes |  |  |  |
| invite_expires_at | timestamptz | yes |  |  |  |
| joined_at | timestamptz | yes |  |  |  |
| ended_at | timestamptz | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(subscriptionId)`, `INDEX(userId)`, `UNIQUE(inviteTokenHash)`

#### `student_verifications`

Defined at `src/server/db/schema/commerce.ts:240` (`studentVerifications`). Used in: `modules/memberships.ts`.

Student plan eligibility: verified institution email plus staff review. Nothing is inferred.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| institution | text | no |  |  |  |
| email_domain | text | no |  |  |  |
| status | text | no | default 'pending' |  | pending \| approved \| rejected |
| note | text | no | default '' |  |  |
| reviewer_id | uuid | yes |  |  |  |
| decided_at | timestamptz | yes |  |  |  |
| expires_at | timestamptz | yes |  |  | Approvals last one academic year. |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(userId)`, `INDEX(status)`

#### `entitlements`

Defined at `src/server/db/schema/commerce.ts:256` (`entitlements`). Used in: `modules/ads.ts`, `modules/commerce.ts`, `modules/learning.ts`, `modules/memberships.ts`, `services/entitlements.ts`, `services/gifts.ts`, `services/progress.ts`.

Paid access rights. Granted only by verified payment workflows or admin action (audited).

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| kind | text | no |  |  | product \| course \| subscription \| event |
| ref_id | text | no |  |  |  |
| source_type | text | no |  |  |  |
| source_id | uuid | no |  |  |  |
| expires_at | timestamptz | yes |  |  |  |
| revoked_at | timestamptz | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(userId,kind,refId)`, `UNIQUE(sourceType,sourceId,refId)`

#### `gift_claims`

Defined at `src/server/db/schema/commerce.ts:274` (`giftClaims`). Used in: `modules/gifts.ts`, `services/gifts.ts`.

Gifted digital items. Created only after the purchase is confirmed (payment succeeded), one per gifted order item. The entitlement is granted to the recipient when they claim it with a verified account whose email matches; the purchaser never receives it. Only a hash of the claim token is stored. /

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| order_item_id | uuid | no |  | orderItems.id (cascade) |  |
| order_id | uuid | no |  | orders.id (cascade) |  |
| product_id | uuid | no |  | products.id (restrict) |  |
| purchaser_id | uuid | no |  | users.id (cascade) |  |
| recipient_email | text | no |  |  | Lower-cased intended recipient email. |
| recipient_user_id | uuid | yes |  | users.id (set null) |  |
| message | text | no | default '' |  |  |
| token_hash | text | no |  |  |  |
| status | text | no | default 'pending' |  | pending \| claimed \| expired \| refunded \| cancelled |
| entitlement_id | uuid | yes |  |  |  |
| expires_at | timestamptz | no |  |  |  |
| claimed_at | timestamptz | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(orderItemId)`, `UNIQUE(tokenHash)`, `INDEX(recipientEmail,status)`, `INDEX(purchaserId)`

#### `report_documents`

Defined at `src/server/db/schema/commerce.ts:299` (`reportDocuments`). Used in: `modules/commerce.ts`, `services/gifts.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| entitlement_id | uuid | no |  | entitlements.id (cascade) |  |
| template_key | text | no |  |  |  |
| engine_version | text | no |  |  |  |
| content | jsonb | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

#### `wedding_projects`

Defined at `src/server/db/schema/commerce.ts:311` (`weddingProjects`). Used in: `modules/account.ts`, `modules/weddings.ts`.

pending \| claimed \| expired \| refunded \| cancelled status: text('status').notNull().default('pending'), entitlementId: uuid('entitlement_id'), expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(), claimedAt: timestamp('claimed_at', { withTimezone: true }), createdAt: timestamp('creat

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| owner_id | uuid | no |  | users.id (cascade) |  |
| title | text | no |  |  |  |
| wedding_date | date | yes |  |  |  |
| city | text | no | default '' |  |  |
| latitude_e4 | integer | yes |  |  |  |
| longitude_e4 | integer | yes |  |  |  |
| timezone | text | no | default 'Asia/Kolkata' |  |  |
| budget_paise | integer | no | default 0 |  |  |
| status | text | no | default 'planning' |  | planning \| booked \| completed \| archived |
| couple_bond_id | uuid | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

#### `wedding_members`

Defined at `src/server/db/schema/commerce.ts:327` (`weddingMembers`). Used in: `modules/weddings.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| project_id | uuid | no |  | weddingProjects.id (cascade) |  |
| user_id | uuid | yes |  | users.id (cascade) |  |
| invite_email | text | yes |  |  |  |
| token_hash | text | yes |  |  |  |
| role | text | no |  |  | owner \| partner \| family \| planner |
| permissions | text[] | no |  |  | view_budget \| edit_budget \| manage_guests \| manage_tasks \| manage_vendors |
| status | text | no |  |  | invited \| active \| revoked |
| id | uuid | no | PK, default defaultRandom |  |  |

Indexes: `INDEX(projectId)`, `INDEX(userId)`

#### `wedding_tasks`

Defined at `src/server/db/schema/commerce.ts:341` (`weddingTasks`). Used in: `modules/weddings.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| project_id | uuid | no |  | weddingProjects.id (cascade) |  |
| title | text | no |  |  |  |
| due_date | date | yes |  |  |  |
| assignee_id | uuid | yes |  |  |  |
| status | text | no | default 'todo' |  | todo \| doing \| done |
| created_by | uuid | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

#### `wedding_budget_items`

Defined at `src/server/db/schema/commerce.ts:353` (`weddingBudgetItems`). Used in: `modules/weddings.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| project_id | uuid | no |  | weddingProjects.id (cascade) |  |
| category | text | no |  |  |  |
| label | text | no |  |  |  |
| estimated_paise | integer | no | default 0 |  |  |
| actual_paise | integer | no | default 0 |  |  |
| paid_paise | integer | no | default 0 |  |  |
| vendor_booking_id | uuid | yes |  | vendorBookings.id (set null) | Set when the line was created from a booked vendor; payments on that booking update it. |

Indexes: `UNIQUE(vendorBookingId)`

#### `wedding_events`

Defined at `src/server/db/schema/commerce.ts:365` (`weddingEvents`). Used in: `modules/weddings.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| project_id | uuid | no |  | weddingProjects.id (cascade) |  |
| title | text | no |  |  |  |
| starts_at | timestamptz | no |  |  |  |
| location | text | no | default '' |  |  |
| muhurat_note | text | yes |  |  |  |

#### `wedding_guests`

Defined at `src/server/db/schema/commerce.ts:374` (`weddingGuests`). Used in: `modules/weddings.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| project_id | uuid | no |  | weddingProjects.id (cascade) |  |
| name | text | no |  |  |  |
| email | text | yes |  |  |  |
| phone | text | yes |  |  |  |
| side | text | no | default 'both' |  |  |
| party_size | integer | no | default 1 |  |  |
| rsvp | text | no | default 'pending' |  | pending \| attending \| declined \| maybe |
| rsvp_token_hash | text | no |  |  |  |
| invited_at | timestamptz | yes |  |  |  |
| responded_at | timestamptz | yes |  |  |  |
| dietary | text | yes |  |  |  |

Indexes: `UNIQUE(rsvpTokenHash)`, `INDEX(projectId)`

#### `vendors`

Defined at `src/server/db/schema/commerce.ts:390` (`vendors`). Used in: `modules/account.ts`, `modules/admin.ts`, `modules/weddings.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| owner_id | uuid | no |  | users.id (restrict) |  |
| name | text | no |  |  |  |
| category | text | no |  |  | pandit \| venue \| photographer \| caterer \| decorator \| planner \| makeup \| mehendi \| music \| invitations \| other |
| city | text | no |  |  |  |
| description | text | no | default '' |  |  |
| price_from_paise | integer | yes |  |  |  |
| price_to_paise | integer | yes |  |  |  |
| languages | text[] | no | default sql`'{}'::text[]` |  |  |
| images | text[] | no | default sql`'{}'::text[]` |  |  |
| verification_status | text | no | default 'draft' |  | draft \| pending \| verified \| rejected \| suspended |
| is_sample | boolean | no | default false |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(category,city)`

#### `vendor_unavailability`

Defined at `src/server/db/schema/commerce.ts:408` (`vendorUnavailability`). Used in: `modules/weddings.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| vendor_id | uuid | no |  | vendors.id (cascade) |  |
| date | date | no |  |  |  |
| reason | text | no | default 'booked' |  |  |

Indexes: `UNIQUE(vendorId,date)`

#### `vendor_inquiries`

Defined at `src/server/db/schema/commerce.ts:415` (`vendorInquiries`). Used in: `modules/weddings.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| project_id | uuid | no |  | weddingProjects.id (cascade) |  |
| vendor_id | uuid | no |  | vendors.id (cascade) |  |
| created_by | uuid | no |  | users.id |  |
| event_date | date | yes |  |  |  |
| guest_count | integer | yes |  |  |  |
| message | text | no |  |  |  |
| status | text | no | default 'open' |  | open \| quoted \| declined \| booked \| closed |
| conversation_id | uuid | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(vendorId)`, `INDEX(projectId)`

#### `vendor_quotes`

Defined at `src/server/db/schema/commerce.ts:429` (`vendorQuotes`). Used in: `modules/weddings.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| inquiry_id | uuid | no |  | vendorInquiries.id (cascade) |  |
| amount_paise | integer | no |  |  |  |
| details | text | no |  |  |  |
| valid_until | date | yes |  |  |  |
| milestones | jsonb | no |  |  | Milestones: [{ label, percent }] summing to 100. |
| status | text | no | default 'sent' |  | sent \| accepted \| declined \| expired \| superseded |
| created_at | timestamptz | no | default defaultNow |  |  |

#### `vendor_bookings`

Defined at `src/server/db/schema/commerce.ts:442` (`vendorBookings`). Used in: `modules/admin.ts`, `modules/commerce.ts`, `modules/weddings.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| quote_id | uuid | no |  | vendorQuotes.id (restrict) |  |
| project_id | uuid | no |  | weddingProjects.id (cascade) |  |
| vendor_id | uuid | no |  | vendors.id (restrict) |  |
| status | text | no |  |  | pending_deposit \| confirmed \| completed \| cancelled \| disputed |
| total_paise | integer | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

#### `vendor_payment_milestones`

Defined at `src/server/db/schema/commerce.ts:453` (`vendorPaymentMilestones`). Used in: `modules/commerce.ts`, `modules/weddings.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| vendor_booking_id | uuid | no |  | vendorBookings.id (cascade) |  |
| label | text | no |  |  |  |
| amount_paise | integer | no |  |  |  |
| position | integer | no |  |  |  |
| status | text | no | default 'due' |  | due \| paid \| refunded |
| payment_id | uuid | yes |  |  |  |

### src/server/db/schema/creators.ts

#### `creator_profiles`

Defined at `src/server/db/schema/creators.ts:7` (`creatorProfiles`). Used in: `modules/account.ts`, `modules/creators.ts`.

Opt-in creator profile (one per member). Suspension by moderators hides the page and turns tips off.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| user_id | uuid | no | PK | users.id (cascade) |  |
| headline | text | no | default '' |  |  |
| about | text | no | default '' |  |  |
| categories | text[] | no | default sql`'{}'::text[]` |  |  |
| links | jsonb | no | default [] |  | [{ label, url }] — https only, validated server-side. |
| featured_post_ids | uuid[] | no | default sql`'{}'::uuid[]` |  |  |
| tips_enabled | boolean | no | default false |  |  |
| status | text | no | default 'active' |  | active \| paused (by the creator) \| suspended (by moderation) |
| created_at | timestamptz | no | default defaultNow |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(status)`

#### `creator_offerings`

Defined at `src/server/db/schema/creators.ts:23` (`creatorOfferings`). Used in: `modules/account.ts`, `modules/creators.ts`.

Storefront foundation: what a creator offers. Listed offerings collect interest until paid offerings exist.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| creator_id | uuid | no |  | users.id (cascade) |  |
| kind | text | no |  |  | membership \| digital \| session \| workshop \| newsletter |
| title | text | no |  |  |  |
| description | text | no | default '' |  |  |
| price_paise | integer | yes |  |  | Price in paise. Digital offerings with unlock content can be bought; others collect interest. |
| unlock_content | text | yes |  |  | Paid unlock (digital offerings): shown only to the creator and to buyers. |
| unlock_link | text | yes |  |  |  |
| status | text | no | default 'draft' |  | draft \| listed \| archived |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(creatorId)`

#### `creator_offering_interests`

Defined at `src/server/db/schema/creators.ts:40` (`creatorOfferingInterests`). Used in: `modules/account.ts`, `modules/creators.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| offering_id | uuid | no |  | creatorOfferings.id (cascade) |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(offeringId,userId)`

#### `creator_tips`

Defined at `src/server/db/schema/creators.ts:46` (`creatorTips`). Used in: `modules/account.ts`, `modules/commerce.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| creator_id | uuid | no |  | users.id (restrict) |  |
| from_user_id | uuid | no |  | users.id (restrict) |  |
| amount_paise | integer | no |  |  |  |
| message | text | no | default '' |  |  |
| anonymous | boolean | no | default false |  | Hide the tipper's name from the creator. |
| show_on_wall | boolean | no | default false |  | Show name + message on the creator's public supporters list. |
| status | text | no | default 'pending' |  | pending \| paid \| failed \| refunded |
| payment_id | uuid | yes |  | payments.id (set null) |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(creatorId,createdAt)`, `INDEX(fromUserId,createdAt)`

#### `creator_ledger`

Defined at `src/server/db/schema/creators.ts:66` (`creatorLedger`). Used in: `modules/account.ts`, `modules/circleSpaces.ts`, `modules/creators.ts`.

Append-only creator earnings ledger. Each paid tip adds one "held" line; a refund adds a negative reversal. There is no payout path: held lines stay held until payouts (KYC + payout provider) are built. /

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| creator_id | uuid | no |  | users.id (restrict) |  |
| kind | text | no |  |  | tip \| tip_refund |
| source_id | uuid | no |  |  |  |
| gross_paise | integer | no |  |  |  |
| fee_paise | integer | no |  |  |  |
| net_paise | integer | no |  |  |  |
| status | text | no | default 'held' |  | held (no payouts exist) |
| simulated | boolean | no | default false |  | From the development payment simulator — not real money, never counted as earnings. |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(kind,sourceId)`, `INDEX(creatorId)`

#### `creator_purchases`

Defined at `src/server/db/schema/creators.ts:83` (`creatorPurchases`). Used in: `modules/account.ts`, `modules/commerce.ts`.

A paid unlock of a creator's digital offering. Access is granted only when a verified payment succeeds.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| offering_id | uuid | no |  | creatorOfferings.id (restrict) |  |
| creator_id | uuid | no |  | users.id (restrict) |  |
| buyer_id | uuid | no |  | users.id (restrict) |  |
| amount_paise | integer | no |  |  |  |
| status | text | no | default 'pending' |  | pending \| paid \| failed \| refunded |
| payment_id | uuid | yes |  | payments.id (set null) |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(buyerId)`, `INDEX(offeringId)`

### src/server/db/schema/experts.ts

#### `expert_profiles`

Defined at `src/server/db/schema/experts.ts:8` (`expertProfiles`). Used in: `modules/account.ts`, `modules/admin.ts`, `modules/experts.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| user_id | uuid | no | PK | users.id (cascade) |  |
| display_name | text | no |  |  |  |
| headline | text | no |  |  |  |
| bio | text | no | default '' |  |  |
| specializations | text[] | no |  |  | vedic \| western \| tarot \| numerology \| vastu \| pandit \| kp \| palmistry |
| languages | text[] | no |  |  |  |
| years_experience | integer | no |  |  |  |
| timezone | text | no | default 'Asia/Kolkata' |  |  |
| verification_status | text | no | default 'draft' |  | draft \| pending \| verified \| rejected \| suspended |
| verified_at | timestamptz | yes |  |  |  |
| is_sample | boolean | no | default false |  | Marked true only for development seed data; such profiles are labelled in the UI. |
| accepts_bookings | boolean | no | default true |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |

#### `expert_credentials`

Defined at `src/server/db/schema/experts.ts:28` (`expertCredentials`). Used in: `modules/admin.ts`, `modules/experts.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| expert_id | uuid | no |  | users.id (cascade) |  |
| title | text | no |  |  |  |
| issuer | text | no |  |  |  |
| year | integer | yes |  |  |  |
| document_url | text | yes |  |  |  |
| status | text | no | default 'pending' |  | pending \| verified \| rejected |
| reviewed_by | uuid | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(expertId)`

#### `expert_services`

Defined at `src/server/db/schema/experts.ts:41` (`expertServices`). Used in: `modules/experts.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| expert_id | uuid | no |  | users.id (cascade) |  |
| mode | text | no |  |  | chat \| voice \| video \| report \| workshop \| group_session |
| title | text | no |  |  |  |
| description | text | no | default '' |  |  |
| duration_minutes | integer | no |  |  |  |
| price_paise | integer | no |  |  |  |
| capacity | integer | no | default 1 |  |  |
| active | boolean | no | default true |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(expertId)`

#### `availability_rules`

Defined at `src/server/db/schema/experts.ts:56` (`availabilityRules`). Used in: `modules/experts.ts`.

Weekly availability rules in the expert's local time zone.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| expert_id | uuid | no |  | users.id (cascade) |  |
| weekday | integer | no |  |  |  |
| start_time | text | no |  |  |  |
| end_time | text | no |  |  |  |

Indexes: `INDEX(expertId)`

#### `availability_exceptions`

Defined at `src/server/db/schema/experts.ts:64` (`availabilityExceptions`). Used in: `modules/experts.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| expert_id | uuid | no |  | users.id (cascade) |  |
| date | date | no |  |  |  |
| start_time | text | yes |  |  | Full day off when start/end null. |
| end_time | text | yes |  |  |  |
| reason | text | no | default '' |  |  |

#### `bookings`

Defined at `src/server/db/schema/experts.ts:74` (`bookings`). Used in: `lib/notify.ts`, `modules/account.ts`, `modules/admin.ts`, `modules/auth.ts`, `modules/commerce.ts`, `modules/experts.ts`, `modules/weddings.ts`, `services/scheduler.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| customer_id | uuid | no |  | users.id (restrict) |  |
| expert_id | uuid | no |  | users.id (restrict) |  |
| service_id | uuid | no |  | expertServices.id (restrict) |  |
| starts_at | timestamptz | no |  |  |  |
| ends_at | timestamptz | no |  |  |  |
| status | text | no |  |  | pending_payment \| confirmed \| in_progress \| completed \| cancelled \| refunded \| disputed \| expired |
| price_paise | integer | no |  |  |  |
| commission_paise | integer | no |  |  |  |
| expert_earnings_paise | integer | no |  |  |  |
| payment_id | uuid | yes |  |  |  |
| conversation_id | uuid | yes |  | conversations.id (set null) |  |
| customer_note | text | no | default '' |  |  |
| shared_chart | boolean | no | default false |  |  |
| cancelled_by | uuid | yes |  |  |  |
| cancel_reason | text | yes |  |  |  |
| completed_at | timestamptz | yes |  |  |  |
| follow_up_of | uuid | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(expertId,startsAt)`, `INDEX(customerId)`

#### `booking_status_history`

Defined at `src/server/db/schema/experts.ts:98` (`bookingStatusHistory`). Used in: `modules/experts.ts`, `services/scheduler.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| booking_id | uuid | no |  | bookings.id (cascade) |  |
| from_status | text | yes |  |  |  |
| to_status | text | no |  |  |  |
| actor_id | uuid | yes |  |  |  |
| note | text | no | default '' |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

#### `consultation_notes`

Defined at `src/server/db/schema/experts.ts:108` (`consultationNotes`). Used in: `modules/experts.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| booking_id | uuid | no |  | bookings.id (cascade) |  |
| expert_id | uuid | no |  | users.id (cascade) |  |
| body | text | no |  |  |  |
| shared_with_customer | boolean | no | default false |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

#### `reviews`

Defined at `src/server/db/schema/experts.ts:117` (`reviews`). Used in: `modules/admin.ts`, `modules/commerce.ts`, `modules/experts.ts`, `modules/learning.ts`, `modules/weddings.ts`, `services/ranking.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| subject_type | text | no |  |  | booking \| product \| course \| vendor |
| subject_id | uuid | no |  |  |  |
| source_id | uuid | no |  |  | The verified transaction that permits the review (booking, order item, enrollment, vendor booking). |
| author_id | uuid | no |  | users.id (cascade) |  |
| rating | integer | no |  |  |  |
| body | text | no | default '' |  |  |
| status | text | no | default 'published' |  | published \| hidden \| pending |
| response | text | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(sourceId,authorId)`, `INDEX(subjectType,subjectId)`

#### `disputes`

Defined at `src/server/db/schema/experts.ts:133` (`disputes`). Used in: `modules/admin.ts`, `modules/experts.ts`, `modules/weddings.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| subject_type | text | no |  |  | booking \| order \| vendor_booking |
| subject_id | uuid | no |  |  |  |
| raised_by | uuid | no |  | users.id (cascade) |  |
| reason | text | no |  |  |  |
| details | text | no | default '' |  |  |
| status | text | no | default 'open' |  | open \| investigating \| resolved_refund \| resolved_no_refund \| withdrawn |
| resolution | text | yes |  |  |  |
| resolved_by | uuid | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| resolved_at | timestamptz | yes |  |  |  |

#### `payouts`

Defined at `src/server/db/schema/experts.ts:149` (`payouts`). Used in: `modules/admin.ts`, `modules/circleSpaces.ts`, `modules/experts.ts`, `modules/insights.ts`, `modules/learning.ts`, `modules/play.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| payee_id | uuid | no |  | users.id (restrict) |  |
| payee_type | text | no |  |  | expert \| creator \| vendor \| seller |
| amount_paise | integer | no |  |  |  |
| status | text | no | default 'pending' |  | pending \| processing \| paid \| failed |
| period_start | date | no |  |  |  |
| period_end | date | no |  |  |  |
| items | jsonb | no | default [] |  |  |
| provider_ref | text | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| paid_at | timestamptz | yes |  |  |  |

#### `courses`

Defined at `src/server/db/schema/experts.ts:167` (`courses`). Used in: `modules/account.ts`, `modules/admin.ts`, `modules/commerce.ts`, `modules/experts.ts`, `modules/learning.ts`.

pending \| processing \| paid \| failed status: text('status').notNull().default('pending'), periodStart: date('period_start').notNull(), periodEnd: date('period_end').notNull(), items: jsonb('items').notNull().default([]), providerRef: text('provider_ref'), createdAt: timestamp('created_at', { withTim

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| creator_id | uuid | no |  | users.id (restrict) |  |
| slug | text | no |  |  |  |
| title | text | no |  |  |  |
| subtitle | text | no | default '' |  |  |
| description | text | no | default '' |  |  |
| level | text | no | default 'beginner' |  |  |
| topics | text[] | no | default sql`'{}'::text[]` |  |  |
| price_paise | integer | no | default 0 |  |  |
| status | text | no | default 'draft' |  | draft \| in_review \| published \| rejected \| archived |
| review_note | text | yes |  |  |  |
| pass_percent | integer | no | default 70 |  | Minimum quiz score (percent) required for the certificate. |
| certificate_enabled | boolean | no | default true |  |  |
| revenue_share_percent | integer | no | default 70 |  |  |
| is_sample | boolean | no | default false |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| published_at | timestamptz | yes |  |  |  |

Indexes: `UNIQUE(slug)`

#### `course_chapters`

Defined at `src/server/db/schema/experts.ts:189` (`courseChapters`). Used in: `modules/learning.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| course_id | uuid | no |  | courses.id (cascade) |  |
| title | text | no |  |  |  |
| position | integer | no |  |  |  |

#### `lessons`

Defined at `src/server/db/schema/experts.ts:196` (`lessons`). Used in: `lib/rewards.ts`, `modules/astro.ts`, `modules/journey.ts`, `modules/learning.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| course_id | uuid | no |  | courses.id (cascade) |  |
| chapter_id | uuid | no |  | courseChapters.id (cascade) |  |
| title | text | no |  |  |  |
| kind | text | no |  |  | text \| video \| audio |
| body | text | no | default '' |  |  |
| media_url | text | yes |  |  |  |
| duration_minutes | integer | no | default 5 |  |  |
| position | integer | no |  |  |  |
| is_preview | boolean | no | default false |  | Free preview lessons are visible without enrollment. |

Indexes: `INDEX(courseId)`

#### `quizzes`

Defined at `src/server/db/schema/experts.ts:211` (`quizzes`). Used in: `modules/ads.ts`, `modules/index.ts`, `modules/learning.ts`, `modules/quizzes.ts`, `modules/yearReview.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| lesson_id | uuid | no |  | lessons.id (cascade) |  |
| questions | jsonb | no |  |  | [{ question, options: string[], answer: number }] — answers never sent to clients. |

Indexes: `UNIQUE(lessonId)`

#### `enrollments`

Defined at `src/server/db/schema/experts.ts:218` (`enrollments`). Used in: `lib/rewards.ts`, `modules/account.ts`, `modules/admin.ts`, `modules/commerce.ts`, `modules/learning.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| course_id | uuid | no |  | courses.id (restrict) |  |
| source | text | no |  |  | free \| purchase \| subscription \| admin |
| order_id | uuid | yes |  |  |  |
| status | text | no | default 'active' |  | active \| completed \| revoked |
| completed_at | timestamptz | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(userId,courseId)`

#### `lesson_progress`

Defined at `src/server/db/schema/experts.ts:231` (`lessonProgress`). Used in: `lib/rewards.ts`, `modules/astro.ts`, `modules/journey.ts`, `modules/learning.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| user_id | uuid | no |  | users.id (cascade) |  |
| lesson_id | uuid | no |  | lessons.id (cascade) |  |
| completed_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(userId,lessonId)`

#### `quiz_attempts`

Defined at `src/server/db/schema/experts.ts:237` (`quizAttempts`). Used in: `lib/rewards.ts`, `modules/account.ts`, `modules/learning.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| quiz_id | uuid | no |  | quizzes.id (cascade) |  |
| answers | jsonb | no |  |  |  |
| score_percent | integer | no |  |  |  |
| passed | boolean | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(userId,quizId)`

#### `lesson_bookmarks`

Defined at `src/server/db/schema/experts.ts:247` (`lessonBookmarks`). Used in: `modules/learning.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| user_id | uuid | no |  | users.id (cascade) |  |
| lesson_id | uuid | no |  | lessons.id (cascade) |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(userId,lessonId)`

#### `lesson_notes`

Defined at `src/server/db/schema/experts.ts:253` (`lessonNotes`). Used in: `modules/learning.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| lesson_id | uuid | no |  | lessons.id (cascade) |  |
| body | text | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

#### `certificates`

Defined at `src/server/db/schema/experts.ts:261` (`certificates`). Used in: `modules/account.ts`, `modules/learning.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| serial | text | no |  |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| course_id | uuid | no |  | courses.id (restrict) |  |
| recipient_name | text | no |  |  |  |
| requirements | jsonb | no |  |  |  |
| issued_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(serial)`, `UNIQUE(userId,courseId)`

### src/server/db/schema/journal.ts

#### `journal_entries`

Defined at `src/server/db/schema/journal.ts:5` (`journalEntries`). Used in: `modules/account.ts`, `modules/journal.ts`, `modules/yearReview.ts`, `services/reencrypt.ts`.

Private journal entry. The text is encrypted with the app secret; only its author can read it.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| local_date | date | no |  |  | The member's local date the entry belongs to. |
| prompt_key | text | yes |  |  |  |
| body_enc | text | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(userId,localDate)`

### src/server/db/schema/market.ts

#### `circle_listings`

Defined at `src/server/db/schema/market.ts:7` (`circleListings`). Used in: `modules/account.ts`, `modules/circleMarket.ts`, `modules/social.ts`.

A member's listing inside one circle. No payments: the price is what the seller asks.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| circle_id | uuid | no |  | groups.id (cascade) |  |
| seller_id | uuid | no |  | users.id (cascade) |  |
| kind | text | no |  |  | sell \| swap \| free \| wanted |
| title | text | no |  |  |  |
| description | text | no | default '' |  |  |
| price_paise | integer | yes |  |  |  |
| condition | text | yes |  |  | new \| like_new \| good \| fair (not for "wanted") |
| image_urls | text[] | no | default sql`'{}'::text[]` |  |  |
| status | text | no | default 'active' |  | active \| reserved \| closed \| removed |
| removed_by | uuid | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(circleId,status,createdAt)`, `INDEX(sellerId)`

#### `listing_interests`

Defined at `src/server/db/schema/market.ts:26` (`listingInterests`). Used in: `modules/account.ts`, `modules/circleMarket.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| listing_id | uuid | no |  | circleListings.id (cascade) |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| note | text | no | default '' |  |  |
| status | text | no | default 'pending' |  | pending \| accepted \| declined |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(listingId,userId)`

#### `listing_messages`

Defined at `src/server/db/schema/market.ts:36` (`listingMessages`). Used in: `modules/account.ts`, `modules/circleMarket.ts`.

Private thread between the seller and the one accepted member, per listing.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| listing_id | uuid | no |  | circleListings.id (cascade) |  |
| buyer_id | uuid | no |  | users.id (cascade) |  |
| sender_id | uuid | no |  | users.id (cascade) |  |
| body | text | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(listingId,buyerId,createdAt)`

### src/server/db/schema/match.ts

#### `dating_profiles`

Defined at `src/server/db/schema/match.ts:8` (`datingProfiles`). Used in: `modules/account.ts`, `modules/admin.ts`, `modules/dating.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| user_id | uuid | no | PK | users.id (cascade) |  |
| active | boolean | no | default true |  |  |
| intent | text | no |  |  | casual \| dating \| long_term \| marriage \| unsure |
| gender | text | no |  |  |  |
| interested_in | text[] | no |  |  |  |
| bio | text | no | default '' |  |  |
| prompts | jsonb | no | default [] |  |  |
| photos | text[] | no | default sql`'{}'::text[]` |  |  |
| interests | text[] | no | default sql`'{}'::text[]` |  |  |
| city | text | no |  |  |  |
| approx_lat | doublePrecision | no |  |  | Coordinates rounded to ~0.05° (≈5 km) before storage; precise location is never stored. |
| approx_lon | doublePrecision | no |  |  |  |
| age_min | integer | no | default 21 |  |  |
| age_max | integer | no | default 40 |  |  |
| max_distance_km | integer | no | default 50 |  |  |
| preferred_intents | text[] | no | default sql`'{}'::text[]` |  |  |
| use_astrology | boolean | no | default true |  |  |
| show_sun_sign | boolean | no | default true |  |  |
| show_moon_sign | boolean | no | default false |  |  |
| incognito | boolean | no | default false |  | Incognito: only shown to people this user has liked. |
| verification | text | no | default 'unverified' |  | unverified \| pending \| verified \| rejected |
| safety_acknowledged_at | timestamptz | no |  |  |  |
| suspended_at | timestamptz | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |

#### `dating_actions`

Defined at `src/server/db/schema/match.ts:40` (`datingActions`). Used in: `modules/dating.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| actor_id | uuid | no |  | users.id (cascade) |  |
| target_id | uuid | no |  | users.id (cascade) |  |
| action | text | no |  |  | like \| pass |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(actorId,targetId)`, `INDEX(targetId,action)`

#### `dating_matches`

Defined at `src/server/db/schema/match.ts:48` (`datingMatches`). Used in: `modules/account.ts`, `modules/dating.ts`, `modules/social.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_a | uuid | no |  | users.id (cascade) | Ordered pair: userA < userB (lexicographic) for uniqueness. |
| user_b | uuid | no |  | users.id (cascade) |  |
| conversation_id | uuid | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| unmatched_at | timestamptz | yes |  |  |  |
| unmatched_by | uuid | yes |  |  |  |

Indexes: `UNIQUE(userA,userB)`

#### `verification_requests`

Defined at `src/server/db/schema/match.ts:59` (`verificationRequests`). Used in: `modules/admin.ts`, `modules/dating.ts`, `modules/experts.ts`, `modules/profile.ts`, `modules/weddings.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| kind | text | no |  |  | dating \| matchmaking \| expert \| vendor \| seller |
| evidence | jsonb | no | default [] |  | Submitted evidence (uploaded file paths); reviewed manually by staff. |
| note | text | no | default '' |  |  |
| status | text | no | default 'pending' |  | pending \| approved \| rejected |
| reviewer_id | uuid | yes |  |  |  |
| review_note | text | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| reviewed_at | timestamptz | yes |  |  |  |

Indexes: `INDEX(status,kind)`

#### `matchmaking_profiles`

Defined at `src/server/db/schema/match.ts:77` (`matchmakingProfiles`). Used in: `modules/account.ts`, `modules/admin.ts`, `modules/matchmaking.ts`.

pending \| approved \| rejected status: text('status').notNull().default('pending'), reviewerId: uuid('reviewer_id'), reviewNote: text('review_note'), createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(), reviewedAt: timestamp('reviewed_at', { withTimezone: true }), }, (t)

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| user_id | uuid | no | PK | users.id (cascade) |  |
| active | boolean | no | default true |  |  |
| gender | text | no |  |  |  |
| seeking | text[] | no |  |  |  |
| about | text | no | default '' |  |  |
| education | text | no | default '' |  |  |
| profession | text | no | default '' |  |  |
| city | text | no |  |  |  |
| approx_lat | doublePrecision | no |  |  |  |
| approx_lon | doublePrecision | no |  |  |  |
| willing_to_relocate | boolean | no | default false |  |  |
| values | text[] | no | default sql`'{}'::text[]` |  |  |
| interests | text[] | no | default sql`'{}'::text[]` |  |  |
| cultural | jsonb | no | default {} |  | Optional, self-described cultural details (language, community, religion). |
| cultural_preferences | jsonb | no | default {} |  | Optional cultural preferences; used only as filters the user chooses. |
| age_min | integer | no | default 23 |  |  |
| age_max | integer | no | default 40 |  |  |
| family_participation | boolean | no | default false |  |  |
| kundli_matching_important | boolean | no | default false |  |  |
| verification | text | no | default 'unverified' |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |

#### `mm_shortlist`

Defined at `src/server/db/schema/match.ts:104` (`mmShortlist`). Used in: `modules/matchmaking.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| user_id | uuid | no |  | users.id (cascade) |  |
| target_id | uuid | no |  | users.id (cascade) |  |
| note | text | no | default '' |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(userId,targetId)`

#### `mm_connections`

Defined at `src/server/db/schema/match.ts:111` (`mmConnections`). Used in: `modules/matchmaking.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| from_id | uuid | no |  | users.id (cascade) |  |
| to_id | uuid | no |  | users.id (cascade) |  |
| message | text | no | default '' |  |  |
| status | text | no | default 'pending' |  | pending \| accepted \| declined \| withdrawn |
| stage | text | no | default 'connected' |  | connected \| talking \| families_introduced \| engaged \| married \| closed |
| conversation_id | uuid | yes |  |  |  |
| compatibility_id | uuid | yes |  | compatibilityResults.id (set null) |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| responded_at | timestamptz | yes |  |  |  |

Indexes: `UNIQUE(fromId,toId)`

#### `mm_stage_history`

Defined at `src/server/db/schema/match.ts:126` (`mmStageHistory`). Used in: `modules/matchmaking.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| connection_id | uuid | no |  | mmConnections.id (cascade) |  |
| stage | text | no |  |  |  |
| changed_by | uuid | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

#### `family_members`

Defined at `src/server/db/schema/match.ts:139` (`familyMembers`). Used in: `modules/account.ts`, `modules/matchmaking.ts`.

Family Bridge. A principal invites a family member; permissions are an explicit allow-list: view_profile, view_shortlist, view_shared_reports, suggest_profiles. Messages and dating activity are never included. /

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| principal_id | uuid | no |  | users.id (cascade) |  |
| member_user_id | uuid | yes |  | users.id (cascade) |  |
| invite_email | text | no |  |  |  |
| token_hash | text | no |  |  |  |
| relation | text | no |  |  |  |
| permissions | text[] | no |  |  |  |
| status | text | no | default 'invited' |  | invited \| active \| revoked \| declined |
| created_at | timestamptz | no | default defaultNow |  |  |
| accepted_at | timestamptz | yes |  |  |  |
| revoked_at | timestamptz | yes |  |  |  |

Indexes: `UNIQUE(tokenHash)`, `INDEX(principalId)`, `INDEX(memberUserId)`

#### `family_suggestions`

Defined at `src/server/db/schema/match.ts:154` (`familySuggestions`). Used in: `modules/matchmaking.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| family_member_id | uuid | no |  | familyMembers.id (cascade) |  |
| principal_id | uuid | no |  | users.id (cascade) |  |
| target_id | uuid | no |  | users.id (cascade) |  |
| note | text | no | default '' |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

### src/server/db/schema/merch.ts

#### `merch_products`

Defined at `src/server/db/schema/merch.ts:5` (`merchProducts`). Used in: `modules/merch.ts`.

Nakshatra merch (physical goods sold cash on delivery). Separate from the legacy marketplace.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| slug | text | no |  |  |  |
| title | text | no |  |  |  |
| description | text | no | default '' |  |  |
| image_url | text | yes |  |  |  |
| active | boolean | no | default true |  |  |
| is_sample | boolean | no | default false |  | Development sample; labelled as such in the UI. |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(slug)`

#### `merch_variants`

Defined at `src/server/db/schema/merch.ts:17` (`merchVariants`). Used in: `modules/insights.ts`, `modules/merch.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| product_id | uuid | no |  | merchProducts.id (cascade) |  |
| sku | text | no |  |  |  |
| name | text | no |  |  |  |
| price_paise | integer | no |  |  |  |
| stock_on_hand | integer | no | default 0 |  | Physically in stock (decremented at dispatch). |
| reserved | integer | no | default 0 |  | Held for placed orders that have not been dispatched yet. Available = onHand − reserved. |
| active | boolean | no | default true |  |  |

Indexes: `UNIQUE(sku)`, `INDEX(productId)`

#### `merch_inventory_movements`

Defined at `src/server/db/schema/merch.ts:30` (`merchInventoryMovements`). Used in: `modules/merch.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| variant_id | uuid | no |  | merchVariants.id (cascade) |  |
| kind | text | no |  |  | reserve \| release \| deduct \| restock \| adjust |
| quantity | integer | no |  |  |  |
| order_id | uuid | yes |  |  |  |
| actor_id | uuid | yes |  |  |  |
| note | text | no | default '' |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(variantId)`

#### `cod_orders`

Defined at `src/server/db/schema/merch.ts:42` (`codOrders`). Used in: `modules/account.ts`, `modules/insights.ts`, `modules/merch.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| number | text | no |  |  |  |
| user_id | uuid | no |  | users.id (restrict) |  |
| status | text | no | default 'draft' |  |  |
| subtotal_paise | integer | no |  |  |  |
| shipping_paise | integer | no |  |  |  |
| total_paise | integer | no |  |  |  |
| address | jsonb | no |  |  | { name, phone, line1, line2, city, state, pincode } |
| idempotency_key | text | no |  |  |  |
| courier_name | text | yes |  |  |  |
| tracking_ref | text | yes |  |  | Entered by staff from the real courier; never generated. |
| cash_collected_at | timestamptz | yes |  |  |  |
| refunded_at | timestamptz | yes |  |  |  |
| refund_note | text | yes |  |  |  |
| return_reason | text | yes |  |  |  |
| cancel_reason | text | yes |  |  |  |
| delivered_at | timestamptz | yes |  |  |  |
| placed_at | timestamptz | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(number)`, `UNIQUE(userId,idempotencyKey)`, `INDEX(userId,createdAt)`, `INDEX(status)`

#### `cod_order_items`

Defined at `src/server/db/schema/merch.ts:67` (`codOrderItems`). Used in: `modules/merch.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| order_id | uuid | no |  | codOrders.id (cascade) |  |
| variant_id | uuid | no |  | merchVariants.id (restrict) |  |
| title | text | no |  |  |  |
| variant_name | text | no |  |  |  |
| unit_price_paise | integer | no |  |  |  |
| quantity | integer | no |  |  |  |

Indexes: `INDEX(orderId)`

#### `cod_order_events`

Defined at `src/server/db/schema/merch.ts:77` (`codOrderEvents`). Used in: `modules/merch.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| order_id | uuid | no |  | codOrders.id (cascade) |  |
| from_status | text | yes |  |  |  |
| to_status | text | no |  |  |  |
| actor_id | uuid | yes |  |  |  |
| actor_kind | text | no |  |  | customer \| staff \| system |
| note | text | no | default '' |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(orderId,createdAt)`

### src/server/db/schema/orgs.ts

#### `organisations`

Defined at `src/server/db/schema/orgs.ts:5` (`organisations`). Used in: `modules/account.ts`, `modules/orgs.ts`.

A company, college or community workspace. Created by Nakshatra staff (sales-led; no self-serve billing).

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| name | text | no |  |  |  |
| kind | text | no |  |  | company \| college \| community |
| email_domain | text | yes |  |  | Optional: invites can require a verified email on this domain. |
| seat_limit | integer | no | default 50 |  |  |
| status | text | no | default 'active' |  | active \| suspended |
| created_by | uuid | no |  | users.id (restrict) |  |
| created_at | timestamptz | no | default defaultNow |  |  |

#### `org_members`

Defined at `src/server/db/schema/orgs.ts:19` (`orgMembers`). Used in: `modules/account.ts`, `modules/circles.ts`, `modules/orgs.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| org_id | uuid | no |  | organisations.id (cascade) |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| role | text | no |  |  | owner \| admin \| member |
| include_in_aggregate | boolean | no | default false |  | Opt-in: counted (anonymously) in the team personality aggregate. Off by default. |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(orgId,userId)`, `INDEX(userId)`

#### `org_invites`

Defined at `src/server/db/schema/orgs.ts:29` (`orgInvites`). Used in: `modules/orgs.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| org_id | uuid | no |  | organisations.id (cascade) |  |
| token_hash | text | no |  |  |  |
| require_domain | boolean | no | default false |  |  |
| max_uses | integer | no | default 50 |  |  |
| uses | integer | no | default 0 |  |  |
| expires_at | timestamptz | no |  |  |  |
| revoked_at | timestamptz | yes |  |  |  |
| created_by | uuid | no |  | users.id (cascade) |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(tokenHash)`

### src/server/db/schema/partners.ts

#### `partners`

Defined at `src/server/db/schema/partners.ts:4` (`partners`). Used in: `app.ts`, `modules/bonds.ts`, `modules/index.ts`, `modules/insights.ts`, `modules/partners.ts`, `modules/weddings.ts`, `services/reencrypt.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| name | text | no |  |  |  |
| website | text | no |  |  |  |
| terms | text | no | default '' |  | Free-text commercial terms for staff, e.g. "8% of order value, 30-day window". |
| sub_id_param | text | no | default 'subid' |  | Query parameter the partner reads the click reference from. |
| postback_secret_enc | text | no |  |  | Postback signing secret, encrypted with the app secret. Shown once at creation. |
| status | text | no | default 'active' |  | active \| paused |
| created_by | uuid | no |  | users.id (restrict) |  |
| created_at | timestamptz | no | default defaultNow |  |  |

#### `partner_offers`

Defined at `src/server/db/schema/partners.ts:20` (`partnerOffers`). Used in: `modules/partners.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| partner_id | uuid | no |  | partners.id (restrict) |  |
| title | text | no |  |  |  |
| description | text | no | default '' |  |  |
| category | text | no |  |  |  |
| url | text | no |  |  |  |
| code | text | yes |  |  | Optional discount code, revealed after the member follows the link. |
| starts_at | timestamptz | no |  |  |  |
| ends_at | timestamptz | no |  |  |  |
| status | text | no | default 'draft' |  | draft \| live \| ended |
| created_by | uuid | no |  | users.id (restrict) |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(status,endsAt)`

#### `affiliate_clicks`

Defined at `src/server/db/schema/partners.ts:38` (`affiliateClicks`). Used in: `modules/account.ts`, `modules/partners.ts`.

A followed perk. `ref` is what the partner sees; the viewer key is an HMAC, never the member id.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| ref | text | no |  |  |  |
| offer_id | uuid | no |  | partnerOffers.id (cascade) |  |
| viewer_key | text | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(ref)`, `INDEX(offerId,createdAt)`

#### `affiliate_conversions`

Defined at `src/server/db/schema/partners.ts:46` (`affiliateConversions`). Used in: `modules/partners.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| partner_id | uuid | no |  | partners.id (restrict) |  |
| external_id | text | no |  |  |  |
| click_id | uuid | yes |  |  |  |
| offer_id | uuid | yes |  |  |  |
| order_paise | integer | no |  |  |  |
| commission_paise | integer | no |  |  |  |
| status | text | no | default 'pending' |  | pending \| approved \| reversed |
| reviewed_by | uuid | yes |  |  |  |
| payload | jsonb | no | default {} |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(partnerId,externalId)`

### src/server/db/schema/platform.ts

#### `xp_ledger`

Defined at `src/server/db/schema/platform.ts:6` (`xpLedger`). Used in: `lib/rewards.ts`, `modules/account.ts`, `modules/astro.ts`, `modules/journey.ts`, `services/progression.ts`, `services/referrals.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| amount | integer | no |  |  |  |
| rule | text | no |  |  | The rule key that awarded XP, e.g. complete_cosmic_id, lesson_complete |
| source_key | text | no |  |  | Idempotency: one award per (user, rule, sourceKey). |
| created_at | timestamptz | no | default defaultNow |  |  |
| meta | jsonb | no | default {} |  | Audit metadata (reason, actor for reversals). Never personal content. |
| reverses_id | uuid | yes |  |  | Set on a reversal entry (negative amount): the entry it cancels. Unique, so an entry is reversed at most once. |

Indexes: `UNIQUE(userId,rule,sourceKey)`, `INDEX(userId,createdAt)`, `UNIQUE(reversesId)`

#### `quest_claims`

Defined at `src/server/db/schema/platform.ts:22` (`questClaims`). Used in: `services/progression.ts`.

Claimed quest rewards: one claim per (user, quest, period). The XP itself is in xp_ledger (rule quest_reward).

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| user_id | uuid | no |  | users.id (cascade) |  |
| quest_key | text | no |  |  |  |
| period_key | text | no |  |  | e.g. 2026-11-05 (daily), 2026-W45 (weekly), once, s1-first-light (season) |
| xp | integer | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(userId,questKey,periodKey)`

#### `vibe_checkins`

Defined at `src/server/db/schema/platform.ts:32` (`vibeCheckins`). Used in: `modules/account.ts`, `modules/journal.ts`, `modules/studio.ts`, `modules/yearReview.ts`, `services/progression.ts`.

Daily vibe check-in: one mood word per member per local day.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| user_id | uuid | no |  | users.id (cascade) |  |
| local_date | date | no |  |  |  |
| mood | text | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(userId,localDate)`

#### `season_claims`

Defined at `src/server/db/schema/platform.ts:40` (`seasonClaims`). Used in: `services/progress.ts`, `services/progression.ts`.

Claimed season milestones (free track). Rewards are granted into user_collectibles.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| user_id | uuid | no |  | users.id (cascade) |  |
| season_key | text | no |  |  |  |
| milestone | integer | no |  |  |  |
| track | text | no | default 'free' |  | free \| premium (premium track stays disabled until payments are explicitly enabled) |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(userId,seasonKey,track,milestone)`

#### `user_achievements`

Defined at `src/server/db/schema/platform.ts:49` (`userAchievements`). Used in: `lib/rewards.ts`, `modules/account.ts`, `modules/astro.ts`, `modules/journey.ts`, `modules/profile.ts`, `modules/studio.ts`, `services/progress.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| user_id | uuid | no |  | users.id (cascade) |  |
| achievement_key | text | no |  |  |  |
| awarded_at | timestamptz | no | default defaultNow |  |  |
| seen_at | timestamptz | yes |  |  |  |

Indexes: `PK(userId,achievementKey)`

#### `challenge_progress`

Defined at `src/server/db/schema/platform.ts:56` (`challengeProgress`). Used in: `modules/journey.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| user_id | uuid | no |  | users.id (cascade) |  |
| challenge_key | text | no |  |  |  |
| period | text | no |  |  | Period identifier (e.g. 2025-W14, 2025-04, 2025-Q2-diwali) |
| progress | integer | no | default 0 |  |  |
| completed_at | timestamptz | yes |  |  |  |

Indexes: `PK(userId,challengeKey,period)`

#### `user_collectibles`

Defined at `src/server/db/schema/platform.ts:66` (`userCollectibles`). Used in: `services/progression.ts`.

Unlocked collectible cosmetics (frames, themes). Earned and purchased are kept distinct.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| user_id | uuid | no |  | users.id (cascade) |  |
| item_key | text | no |  |  |  |
| source | text | no |  |  | earned \| purchased \| subscription |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(userId,itemKey)`

#### `daily_checkins`

Defined at `src/server/db/schema/platform.ts:74` (`meaningfulActions`). Used in: `modules/journey.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| user_id | uuid | no |  | users.id (cascade) |  |
| local_date | date | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(userId,localDate)`

#### `notifications`

Defined at `src/server/db/schema/platform.ts:82` (`notifications`). Used in: `config.ts`, `lib/notify.ts`, `modules/account.ts`, `modules/insights.ts`, `services/scheduler.ts`.

earned \| purchased \| subscription source: text('source').notNull(), createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(), }, (t) => [primaryKey({ columns: [t.userId, t.itemKey] })]); export const meaningfulActions = pgTable('daily_checkins', { userId: uuid('user_id').not

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| category | text | no |  |  | bonds \| social \| messages \| bookings \| orders \| learning \| weddings \| security \| daily \| matchmaking \| dating \| system |
| title | text | no |  |  |  |
| body | text | no | default '' |  |  |
| link | text | yes |  |  |  |
| dedupe_key | text | yes |  |  |  |
| read_at | timestamptz | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(userId,createdAt)`, `UNIQUE(userId,dedupeKey)`

#### `notification_preferences`

Defined at `src/server/db/schema/platform.ts:95` (`notificationPreferences`). Used in: `lib/notify.ts`, `modules/account.ts`, `modules/auth.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| user_id | uuid | no |  | users.id (cascade) |  |
| category | text | no |  |  |  |
| in_app | boolean | no | default true |  |  |
| email | boolean | no | default false |  |  |
| push | boolean | no | default false |  |  |

Indexes: `PK(userId,category)`

#### `notification_settings`

Defined at `src/server/db/schema/platform.ts:103` (`notificationSettings`). Used in: `lib/notify.ts`, `modules/account.ts`, `modules/auth.ts`, `modules/profile.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| user_id | uuid | no | PK | users.id (cascade) |  |
| quiet_start | text | yes |  |  |  |
| quiet_end | text | yes |  |  |  |
| timezone | text | no | default 'Asia/Kolkata' |  |  |
| daily_cap | integer | no | default 10 |  |  |
| unsubscribed_all_email_at | timestamptz | yes |  |  |  |
| unsubscribe_token_hash | text | yes |  |  |  |

#### `notification_templates`

Defined at `src/server/db/schema/platform.ts:113` (`notificationTemplates`). Used in: `modules/admin.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| key | text | no | PK |  |  |
| category | text | no |  |  |  |
| title_template | text | no |  |  |  |
| body_template | text | no |  |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |
| updated_by | uuid | yes |  |  |  |

#### `scheduled_reminders`

Defined at `src/server/db/schema/platform.ts:122` (`scheduledReminders`). Used in: `modules/account.ts`, `modules/circleSpaces.ts`, `modules/experts.ts`, `modules/social.ts`, `modules/weddings.ts`, `services/scheduler.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| category | text | no |  |  |  |
| title | text | no |  |  |  |
| body | text | no | default '' |  |  |
| link | text | yes |  |  |  |
| due_at | timestamptz | no |  |  |  |
| sent_at | timestamptz | yes |  |  |  |
| cancelled_at | timestamptz | yes |  |  |  |
| source_key | text | no |  |  |  |

Indexes: `INDEX(dueAt)`, `UNIQUE(userId,sourceKey)`

#### `email_outbox`

Defined at `src/server/db/schema/platform.ts:136` (`emailOutbox`). Used in: `lib/notify.ts`, `modules/account.ts`, `modules/auth.ts`, `services/scheduler.ts`.

Development mail adapter outbox (also the audit log of sent mail in production).

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| to_email | text | no |  |  |  |
| subject | text | no |  |  |  |
| text_body | text | no |  |  |  |
| transport | text | no |  |  | dev_mailbox \| smtp |
| status | text | no |  |  | queued \| sending \| sent \| failed |
| error | text | yes |  |  |  |
| attempts | integer | no | default 0 |  |  |
| last_attempt_at | timestamptz | yes |  |  |  |
| sent_at | timestamptz | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(status,createdAt)`

#### `data_export_requests`

Defined at `src/server/db/schema/platform.ts:154` (`dataExportRequests`). Used in: `modules/account.ts`, `modules/admin.ts`, `services/scheduler.ts`.

queued \| sending \| sent \| failed status: text('status').notNull(), error: text('error'), attempts: integer('attempts').notNull().default(0), lastAttemptAt: timestamp('last_attempt_at', { withTimezone: true }), sentAt: timestamp('sent_at', { withTimezone: true }), createdAt: timestamp('created_at', {

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| status | text | no |  |  | pending \| ready \| expired \| failed |
| payload | jsonb | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| completed_at | timestamptz | yes |  |  |  |

#### `deletion_requests`

Defined at `src/server/db/schema/platform.ts:165` (`deletionRequests`). Used in: `modules/account.ts`, `modules/admin.ts`.

Kept after deletion (no FK) so the deletion itself is auditable.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  |  |  |
| status | text | no |  |  | requested \| completed \| cancelled |
| reason | text | yes |  |  |  |
| summary | jsonb | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| completed_at | timestamptz | yes |  |  |  |

#### `audit_logs`

Defined at `src/server/db/schema/platform.ts:178` (`auditLogs`). Used in: `lib/context.ts`, `modules/admin.ts`, `modules/auth.ts`, `modules/circleSpaces.ts`.

requested \| completed \| cancelled status: text('status').notNull(), reason: text('reason'), summary: jsonb('summary'), createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(), completedAt: timestamp('completed_at', { withTimezone: true }), }); /* ---------------- Operations

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| actor_id | uuid | yes |  |  |  |
| action | text | no |  |  |  |
| target_type | text | yes |  |  |  |
| target_id | text | yes |  |  |  |
| meta | jsonb | no | default {} |  |  |
| ip | text | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(createdAt)`, `INDEX(actorId)`

#### `analytics_events`

Defined at `src/server/db/schema/platform.ts:190` (`analyticsEvents`). Used in: `lib/context.ts`, `modules/account.ts`, `modules/insights.ts`, `modules/orgs.ts`, `services/activation.ts`.

Analytics events — never contains birth data, message bodies or other sensitive fields.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | yes |  |  |  |
| name | text | no |  |  |  |
| props | jsonb | no | default {} |  |  |
| meaningful | boolean | no | default false |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(name,createdAt)`, `INDEX(userId,createdAt)`

#### `feature_flags`

Defined at `src/server/db/schema/platform.ts:199` (`featureFlags`). Used in: `modules/admin.ts`, `modules/insights.ts`, `services/modules.ts`, `services/settings.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| key | text | no | PK |  |  |
| description | text | no |  |  |  |
| enabled | boolean | no | default false |  |  |
| rollout_percent | integer | no | default 100 |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |
| updated_by | uuid | yes |  |  |  |

#### `experiments`

Defined at `src/server/db/schema/platform.ts:208` (`experiments`). Used in: `modules/admin.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| key | text | no | PK |  |  |
| description | text | no |  |  |  |
| variants | text[] | no |  |  |  |
| active | boolean | no | default false |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

#### `experiment_assignments`

Defined at `src/server/db/schema/platform.ts:216` (`experimentAssignments`). Used in: **no server code**.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| experiment_key | text | no |  | experiments.key (cascade) |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| variant | text | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(experimentKey,userId)`

#### `platform_settings`

Defined at `src/server/db/schema/platform.ts:223` (`platformSettings`). Used in: `modules/admin.ts`, `services/moderation.ts`, `services/modules.ts`, `services/referrals.ts`, `services/settings.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| key | text | no | PK |  |  |
| value | jsonb | no |  |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |
| updated_by | uuid | yes |  |  |  |

#### `support_tickets`

Defined at `src/server/db/schema/platform.ts:230` (`supportTickets`). Used in: `modules/account.ts`, `modules/admin.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| subject | text | no |  |  |  |
| category | text | no |  |  | account \| billing \| booking \| order \| safety \| privacy \| technical \| other |
| status | text | no | default 'open' |  | open \| pending_user \| resolved \| closed |
| assigned_to | uuid | yes |  |  |  |
| related_type | text | yes |  |  |  |
| related_id | uuid | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(status)`

#### `ticket_messages`

Defined at `src/server/db/schema/platform.ts:245` (`ticketMessages`). Used in: `modules/account.ts`, `modules/admin.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| ticket_id | uuid | no |  | supportTickets.id (cascade) |  |
| author_id | uuid | no |  |  |  |
| is_staff | boolean | no | default false |  |  |
| body | text | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

#### `search_history`

Defined at `src/server/db/schema/platform.ts:254` (`searchHistory`). Used in: `modules/account.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| query | text | no |  |  |  |
| scope | text | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(userId,createdAt)`

#### `saved_searches`

Defined at `src/server/db/schema/platform.ts:262` (`savedSearches`). Used in: `modules/account.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| name | text | no |  |  |  |
| scope | text | no |  |  |  |
| query | jsonb | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

#### `uploads`

Defined at `src/server/db/schema/platform.ts:271` (`uploads`). Used in: `app.ts`, `lib/storage.ts`, `modules/account.ts`, `modules/admin.ts`, `modules/circleMarket.ts`, `modules/commerce.ts`, `modules/dating.ts`, `modules/experts.ts`, `modules/insights.ts`, `modules/learning.ts` and 4 more.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| owner_id | uuid | no |  | users.id (cascade) |  |
| purpose | text | no |  |  | avatar \| post \| dating_photo \| verification \| credential \| lesson_media \| product_image \| vendor_image \| message_attachment |
| path | text | no |  |  |  |
| mime | text | no |  |  |  |
| bytes | integer | no |  |  |  |
| is_private | boolean | no | default false |  | Private uploads are only served to authorised viewers via the API. |
| created_at | timestamptz | no | default defaultNow |  |  |

#### `stored_files`

Defined at `src/server/db/schema/platform.ts:290` (`storedFiles`). Used in: `lib/storage.ts`, `modules/account.ts`.

File bytes for STORAGE_DRIVER=database: hosts without a persistent disk keep uploads in PostgreSQL. `path` matches uploads.path ("public/<random>.<ext>" or "private/<random>.<ext>"). /

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| path | text | no | PK |  |  |
| mime | text | no |  |  |  |
| bytes | integer | no |  |  |  |
| is_private | boolean | no |  |  |  |
| data | bytea | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

#### `scheduler_leases`

Defined at `src/server/db/schema/platform.ts:303` (`schedulerLeases`). Used in: `services/scheduler.ts`.

Who is running the scheduled jobs right now. The in-process timer and POST /api/v1/internal/cron/tick both take this lease first, so passes never overlap across instances or with an external cron. An expired lease is free to take. /

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| name | text | no | PK |  |  |
| holder | text | no |  |  |  |
| expires_at | timestamptz | no |  |  |  |
| last_finished_at | timestamptz | yes |  |  |  |

#### `referrals`

Defined at `src/server/db/schema/platform.ts:310` (`referrals`). Used in: `modules/account.ts`, `modules/auth.ts`, `modules/circles.ts`, `modules/index.ts`, `modules/play.ts`, `modules/referrals.ts`, `modules/rituals.ts`, `modules/social.ts`, `modules/studio.ts`, `services/progression.ts` and 2 more.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| referrer_id | uuid | no |  | users.id (cascade) |  |
| referred_id | uuid | no |  | users.id (cascade) |  |
| channel | text | no |  |  | signup \| deep_link_profile \| bond_invite \| group_invite |
| status | text | no | default 'pending' |  | pending → approved (activated) \| rejected (abuse rule) \| reversed (later invalidated) |
| decided_at | timestamptz | yes |  |  |  |
| decision_reason | text | yes |  |  |  |
| reward_points | integer | no | default 0 |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(referredId)`, `INDEX(referrerId,status)`

### src/server/db/schema/play.ts

#### `assessment_results`

Defined at `src/server/db/schema/play.ts:8` (`assessmentResults`). Used in: `lib/rewards.ts`, `modules/account.ts`, `modules/auth.ts`, `modules/circles.ts`, `modules/commerce.ts`, `modules/insights.ts`, `modules/people.ts`, `modules/studio.ts`, `modules/yearReview.ts`, `services/progression.ts` and 1 more.

One row per completed personality assessment; the latest is the user's current result.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| version | text | no |  |  |  |
| answers | jsonb | no |  |  | { questionId: 1..5 } — the user's own answers, private. |
| scores | jsonb | no |  |  | { dimension: -1..1 } |
| archetype_key | text | no |  |  |  |
| secondary_key | text | yes |  |  |  |
| confidence | text | no |  |  | high \| medium \| low |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(userId,createdAt)`

#### `circle_invites`

Defined at `src/server/db/schema/play.ts:26` (`circleInvites`). Used in: `modules/account.ts`, `modules/circles.ts`.

Invite links for private circles. Only a hash of the token is stored.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| circle_id | uuid | no |  | groups.id (cascade) |  |
| created_by | uuid | no |  | users.id (cascade) |  |
| token_hash | text | no |  |  |  |
| expires_at | timestamptz | no |  |  |  |
| max_uses | integer | no |  |  |  |
| uses | integer | no | default 0 |  |  |
| revoked_at | timestamptz | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(tokenHash)`, `INDEX(circleId)`

#### `game_sessions`

Defined at `src/server/db/schema/play.ts:40` (`gameSessions`). Used in: `modules/circles.ts`, `modules/journal.ts`, `modules/orgs.ts`, `modules/play.ts`, `modules/studio.ts`, `modules/yearReview.ts`, `services/circles.ts`, `services/progression.ts`.

Invite links for private circles. Only a hash of the token is stored. export const circleInvites = pgTable('circle_invites', { id: uuid('id').primaryKey().defaultRandom(), circleId: uuid('circle_id').notNull().references(() => groups.id, { onDelete: 'cascade' }), createdBy: uuid('created_by').notNul

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| game_key | text | no |  |  |  |
| game_version | integer | no |  |  |  |
| circle_id | uuid | yes |  | groups.id (cascade) | Null for solo sessions. |
| host_id | uuid | no |  | users.id (cascade) |  |
| status | text | no | default 'lobby' |  | lobby \| active \| completed \| abandoned |
| round_index | integer | no | default -1 |  | Index into the generated round list; -1 while in the lobby. |
| state | jsonb | no | default {} |  | Generated rounds and engine state (prompts chosen, turn order, targets). |
| created_at | timestamptz | no | default defaultNow |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |
| completed_at | timestamptz | yes |  |  |  |

Indexes: `INDEX(circleId,createdAt)`, `INDEX(hostId)`

#### `game_participants`

Defined at `src/server/db/schema/play.ts:58` (`gameParticipants`). Used in: `modules/account.ts`, `modules/journal.ts`, `modules/play.ts`, `modules/social.ts`, `modules/yearReview.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| session_id | uuid | no |  | gameSessions.id (cascade) |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| score | integer | no | default 0 |  |  |
| allow_reuse | boolean | no | default false |  | Player agreed their submissions may be reused in later games in this circle (e.g. Memory Lane). |
| share_identity | boolean | no | default false |  | Player allows others to guess their shareable archetype (Archetype Showdown). |
| left_at | timestamptz | yes |  |  |  |
| joined_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(sessionId,userId)`, `INDEX(userId)`

#### `game_submissions`

Defined at `src/server/db/schema/play.ts:70` (`gameSubmissions`). Used in: `modules/account.ts`, `modules/play.ts`, `modules/social.ts`, `services/circles.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| session_id | uuid | no |  | gameSessions.id (cascade) |  |
| round_index | integer | no |  |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| payload | jsonb | no |  |  |  |
| withdrawn_at | timestamptz | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(sessionId,roundIndex,userId)`

#### `ritual_responses`

Defined at `src/server/db/schema/play.ts:83` (`ritualResponses`). Used in: `modules/account.ts`, `modules/circles.ts`, `modules/rituals.ts`, `services/circles.ts`, `services/progression.ts`, `services/referrals.ts`.

One response per user, ritual and period (and circle for circle rituals).

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| ritual_key | text | no |  |  |  |
| period_key | text | no |  |  | e.g. 2026-10-25 for daily, 2026-W43 for weekly |
| circle_key | text | no | default '' |  | '' for personal rituals so the unique index applies. |
| prompt_id | text | no |  |  |  |
| payload | jsonb | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(userId,ritualKey,periodKey,circleKey)`, `INDEX(ritualKey,periodKey,circleKey)`

#### `identity_shares`

Defined at `src/server/db/schema/play.ts:103` (`identityShares`). Used in: `modules/account.ts`, `modules/auth.ts`, `modules/studio.ts`, `services/progression.ts`, `services/shell.ts`.

Public share links for archetype cards. A share exposes only the archetype, its dimension scores and, if the owner chose so, their display name — never handle, email, pen name, answers or birth details. Anonymous previews can be shared too (userId null). Revocable; counts are aggregate only. /

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| slug | text | no |  |  | Unguessable public slug used in /s/:slug. |
| user_id | uuid | yes |  | users.id (cascade) |  |
| archetype_key | text | no |  |  |  |
| secondary_key | text | yes |  |  |  |
| scores | jsonb | no |  |  |  |
| card_style | text | no | default 'classic' |  |  |
| display_name | text | yes |  |  | Display name shown on the public page; null keeps the card anonymous. |
| referral_code | text | yes |  |  | Referral code of the sharer (signed-in shares only) for attribution. |
| views | integer | no | default 0 |  |  |
| signups | integer | no | default 0 |  |  |
| revoked_at | timestamptz | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(slug)`, `INDEX(userId)`

#### `member_quizzes`

Defined at `src/server/db/schema/play.ts:123` (`memberQuizzes`). Used in: `modules/account.ts`, `modules/quizzes.ts`, `modules/social.ts`.

Member-made quizzes (see src/shared/quiz.ts). Definition stored as JSON; answers never shown to takers.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| author_id | uuid | no |  | users.id (cascade) |  |
| kind | text | no |  |  | trivia \| outcome |
| title | text | no |  |  |  |
| description | text | no | default '' |  |  |
| definition | jsonb | no |  |  |  |
| visibility | text | no | default 'members' |  | members (any signed-in member with the link or in Play) \| circle |
| group_id | uuid | yes |  | groups.id (cascade) |  |
| status | text | no | default 'published' |  | published \| removed (by author or moderation) |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(authorId)`, `INDEX(groupId)`, `INDEX(createdAt)`

#### `member_quiz_attempts`

Defined at `src/server/db/schema/play.ts:139` (`memberQuizAttempts`). Used in: `modules/account.ts`, `modules/quizzes.ts`, `modules/yearReview.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| quiz_id | uuid | no |  | memberQuizzes.id (cascade) |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| answers | jsonb | no |  |  |  |
| score | integer | no |  |  |  |
| outcome | integer | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(quizId,userId)`

#### `tournaments`

Defined at `src/server/db/schema/play.ts:151` (`tournaments`). Used in: `modules/account.ts`, `modules/index.ts`, `modules/social.ts`, `modules/tournaments.ts`, `modules/yearReview.ts`.

Async trivia tournament. The questions (with answers) live only here and never reach a client before close.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| host_id | uuid | no |  | users.id (cascade) |  |
| title | text | no |  |  |  |
| definition | jsonb | no |  |  | A trivia QuizDefinition, validated by the shared quiz engine. |
| access | text | no |  |  | circle (any active member of group_id may join) \| invite (only invited members) |
| group_id | uuid | yes |  | groups.id (cascade) |  |
| seconds_per_question | integer | no | default 20 |  |  |
| max_entrants | integer | no | default 64 |  |  |
| opens_at | timestamptz | no |  |  |  |
| closes_at | timestamptz | no |  |  |  |
| cancelled_at | timestamptz | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(hostId)`, `INDEX(groupId)`, `INDEX(closesAt)`

#### `tournament_entries`

Defined at `src/server/db/schema/play.ts:168` (`tournamentEntries`). Used in: `modules/account.ts`, `modules/tournaments.ts`, `modules/yearReview.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| tournament_id | uuid | no |  | tournaments.id (cascade) |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| state | text | no |  |  | invited \| joined \| playing \| finished \| declined |
| invited_by | uuid | yes |  |  |  |
| started_at | timestamptz | yes |  |  | Server clock: set once when the entrant presses Start. |
| finished_at | timestamptz | yes |  |  |  |
| answers | jsonb | yes |  |  |  |
| score | integer | yes |  |  |  |
| duration_ms | integer | yes |  |  |  |
| flag | text | yes |  |  | null \| too_fast \| over_time — flagged entries are held out of the ranking until cleared. |
| flag_cleared_by | uuid | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(tournamentId,userId)`, `INDEX(userId)`

### src/server/db/schema/social.ts

#### `bonds`

Defined at `src/server/db/schema/social.ts:7` (`bonds`). Used in: `lib/notify.ts`, `lib/rewards.ts`, `modules/account.ts`, `modules/astro.ts`, `modules/bonds.ts`, `modules/index.ts`, `modules/journey.ts`, `modules/social.ts`, `modules/weddings.ts`, `services/identity.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| owner_id | uuid | no |  | users.id (cascade) |  |
| partner_user_id | uuid | yes |  | users.id (set null) | Partner on the platform (mutual bond); null for a private bond with a self-entered birth profile. |
| private_birth_profile_id | uuid | yes |  | birthProfiles.id (set null) |  |
| partner_label | text | no |  |  |  |
| kind | text | no |  |  | friend \| romantic \| dating \| partner \| spouse \| sibling \| parent_child \| family \| colleague \| business \| custom |
| custom_label | text | yes |  |  |  |
| status | text | no |  |  | private \| pending \| active \| revoked |
| guna_roles | text | no | default 'none' |  | Guna Milan role orientation chosen by the pair: none \| owner_groom \| owner_bride |
| visibility | text | no | default 'private' |  | graph visibility: private \| connections \| public |
| created_at | timestamptz | no | default defaultNow |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |
| deleted_at | timestamptz | yes |  |  |  |

Indexes: `INDEX(ownerId)`, `INDEX(partnerUserId)`

#### `bond_invitations`

Defined at `src/server/db/schema/social.ts:28` (`bondInvitations`). Used in: `modules/bonds.ts`, `services/scheduler.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| bond_id | uuid | no |  | bonds.id (cascade) |  |
| inviter_id | uuid | no |  | users.id (cascade) |  |
| invitee_user_id | uuid | yes |  | users.id (cascade) |  |
| token_hash | text | no |  |  |  |
| status | text | no | default 'pending' |  | pending \| accepted \| declined \| expired \| cancelled |
| requested_scope | text | no |  |  |  |
| message | text | no | default '' |  |  |
| expires_at | timestamptz | no |  |  |  |
| responded_at | timestamptz | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(tokenHash)`, `INDEX(inviteeUserId)`

#### `chart_share_grants`

Defined at `src/server/db/schema/social.ts:47` (`chartShareGrants`). Used in: `modules/account.ts`, `modules/bonds.ts`, `modules/experts.ts`, `modules/matchmaking.ts`, `modules/social.ts`, `services/identity.ts`.

Chart-sharing grants. Scope: big_three (Sun/Moon/Rising), chart (full placements without birth time/place), birth_details (exact date, time, place). Grants are directional and revocable. /

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| grantor_id | uuid | no |  | users.id (cascade) |  |
| grantee_id | uuid | no |  | users.id (cascade) |  |
| scope | text | no |  |  |  |
| context | text | no |  |  |  |
| context_id | uuid | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| revoked_at | timestamptz | yes |  |  |  |

Indexes: `INDEX(grantorId,granteeId)`

#### `compatibility_results`

Defined at `src/server/db/schema/social.ts:58` (`compatibilityResults`). Used in: `modules/bonds.ts`, `modules/matchmaking.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| bond_id | uuid | yes |  | bonds.id (cascade) |  |
| user_a | uuid | no |  | users.id (cascade) |  |
| user_b | uuid | yes |  | users.id (cascade) |  |
| method | text | no |  |  |  |
| engine_version | text | no |  |  |  |
| result | jsonb | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(bondId)`

#### `report_shares`

Defined at `src/server/db/schema/social.ts:69` (`reportShares`). Used in: `modules/bonds.ts`, `modules/matchmaking.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| compatibility_id | uuid | no |  | compatibilityResults.id (cascade) |  |
| owner_id | uuid | no |  | users.id (cascade) |  |
| share_type | text | no |  |  | user \| link |
| grantee_id | uuid | yes |  | users.id (cascade) |  |
| token_hash | text | yes |  |  |  |
| detail | text | no | default 'summary' |  | summary \| full |
| created_at | timestamptz | no | default defaultNow |  |  |
| revoked_at | timestamptz | yes |  |  |  |

Indexes: `INDEX(compatibilityId)`

#### `bond_notes`

Defined at `src/server/db/schema/social.ts:83` (`bondNotes`). Used in: `modules/account.ts`, `modules/bonds.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| bond_id | uuid | no |  | bonds.id (cascade) |  |
| author_id | uuid | no |  | users.id (cascade) |  |
| body | text | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(bondId,authorId)`

#### `bond_milestones`

Defined at `src/server/db/schema/social.ts:91` (`bondMilestones`). Used in: `modules/bonds.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| bond_id | uuid | no |  | bonds.id (cascade) |  |
| author_id | uuid | no |  | users.id (cascade) |  |
| title | text | no |  |  |  |
| event_date | date | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(bondId)`

#### `blocks`

Defined at `src/server/db/schema/social.ts:100` (`blocks`). Used in: `lib/storage.ts`, `modules/account.ts`, `modules/circleMarket.ts`, `modules/circles.ts`, `modules/collabs.ts`, `modules/creators.ts`, `modules/dating.ts`, `modules/insights.ts`, `modules/people.ts`, `modules/quizzes.ts` and 4 more.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| blocker_id | uuid | no |  | users.id (cascade) |  |
| blocked_id | uuid | no |  | users.id (cascade) |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(blockerId,blockedId)`, `INDEX(blockedId)`

#### `mutes`

Defined at `src/server/db/schema/social.ts:106` (`mutes`). Used in: `modules/insights.ts`, `modules/social.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| muter_id | uuid | no |  | users.id (cascade) |  |
| muted_id | uuid | no |  | users.id (cascade) |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(muterId,mutedId)`, `INDEX(mutedId)`

#### `pen_mutes`

Defined at `src/server/db/schema/social.ts:116` (`penMutes`). Used in: `modules/account.ts`, `modules/social.ts`.

Mutes made from a pen-name post. They hide only that author's pen-name posts and are listed by pen name. The real author id stays server-side: the muted list exposes an opaque HMAC handle, never the user id. /

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| muter_id | uuid | no |  | users.id (cascade) |  |
| author_id | uuid | no |  | users.id (cascade) |  |
| pen_name | text | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(muterId,authorId)`

#### `follows`

Defined at `src/server/db/schema/social.ts:125` (`follows`). Used in: `db/client.ts`, `modules/account.ts`, `modules/people.ts`, `modules/profile.ts`, `modules/social.ts`, `modules/studio.ts`, `modules/tournaments.ts`, `services/identity.ts`, `services/ranking.ts`.

Mutes made from a pen-name post. They hide only that author's pen-name posts and are listed by pen name. The real author id stays server-side: the muted list exposes an opaque HMAC handle, never the user id. / export const penMutes = pgTable('pen_mutes', { muterId: uuid('muter_id').notNull().referen

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| follower_id | uuid | no |  | users.id (cascade) |  |
| followee_id | uuid | no |  | users.id (cascade) |  |
| status | text | no |  |  | pending \| accepted |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(followerId,followeeId)`, `INDEX(followeeId)`

#### `groups`

Defined at `src/server/db/schema/social.ts:133` (`groups`). Used in: `lib/rewards.ts`, `modules/account.ts`, `modules/circles.ts`, `modules/circleSpaces.ts`, `modules/orgs.ts`, `modules/play.ts`, `modules/rituals.ts`, `modules/social.ts`, `modules/studio.ts`, `modules/yearReview.ts` and 4 more.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| slug | text | no |  |  |  |
| name | text | no |  |  |  |
| description | text | no | default '' |  |  |
| visibility | text | no | default 'public' |  | public \| private |
| kind | text | no | default 'community' |  | community \| creator_channel |
| theme | text | no | default 'dusk' |  | Circle visual theme key (circles only). |
| environment | text | no | default 'observatory' |  | Circle environment (src/shared/circleEnvironments.ts): observatory \| garden \| islands \| studio \| sanctuary. |
| invite_policy | text | no | default 'members' |  | Who may create invite links in a circle: admins \| members |
| owner_id | uuid | no |  | users.id (cascade) |  |
| tags | text[] | no | default sql`'{}'::text[]` |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| archived_at | timestamptz | yes |  |  |  |
| org_id | uuid | yes |  |  | Organisation workspace this circle belongs to (organisations.id); only that org's members can join. |

Indexes: `UNIQUE(slug)`

#### `group_members`

Defined at `src/server/db/schema/social.ts:156` (`groupMembers`). Used in: `lib/rewards.ts`, `modules/account.ts`, `modules/circles.ts`, `modules/circleSpaces.ts`, `modules/orgs.ts`, `modules/play.ts`, `modules/quizzes.ts`, `modules/rituals.ts`, `modules/social.ts`, `modules/studio.ts` and 6 more.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| group_id | uuid | no |  | groups.id (cascade) |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| role | text | no |  |  | owner \| moderator \| member |
| status | text | no |  |  | pending \| active \| banned |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(groupId,userId)`, `INDEX(userId)`

#### `posts`

Defined at `src/server/db/schema/social.ts:166` (`posts`). Used in: `lib/context.ts`, `lib/rewards.ts`, `modules/account.ts`, `modules/admin.ts`, `modules/circles.ts`, `modules/circleSpaces.ts`, `modules/collections.ts`, `modules/creators.ts`, `modules/journal.ts`, `modules/memberships.ts` and 9 more.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| author_id | uuid | no |  | users.id (cascade) |  |
| group_id | uuid | yes |  | groups.id (cascade) |  |
| kind | text | no |  |  | text \| image \| cosmic_card \| poll \| story \| achievement |
| body | text | no | default '' |  |  |
| image_url | text | yes |  |  |  |
| card | jsonb | yes |  |  |  |
| topics | text[] | no | default sql`'{}'::text[]` |  |  |
| visibility | text | no |  |  | public \| followers \| close_friends (the author's list) \| group |
| expires_at | timestamptz | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| deleted_at | timestamptz | yes |  |  |  |
| hidden_by_moderation | boolean | no | default false |  |  |
| pseudonymous | boolean | no | default false |  | Shown under the author's pseudonym; author id is never serialised to other members. |
| edited_at | timestamptz | yes |  |  |  |
| pen_name | text | yes |  |  | Pen name at the time of posting, so renaming a pen name never relabels or links older posts. |
| image_urls | text[] | no | default sql`'{}'::text[]` |  | Photo carousel (2–4 of the author's own uploads); imageUrl stays the first/only image for older clients. |
| audio_url | text | yes |  |  | Voice note (author's own upload, ≤ 60 s). |
| audio_seconds | integer | yes |  |  |  |
| channel_id | uuid | yes |  |  | Circle channel (circle_channels.id); null is the circle's General channel. |

Indexes: `INDEX(groupId,channelId,createdAt)`, `INDEX(authorId,createdAt)`, `INDEX(createdAt)`, `INDEX(groupId)`, `INDEX(groupId,createdAt)`

#### `poll_options`

Defined at `src/server/db/schema/social.ts:196` (`pollOptions`). Used in: `modules/social.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| post_id | uuid | no |  | posts.id (cascade) |  |
| label | text | no |  |  |  |
| position | integer | no |  |  |  |

Indexes: `INDEX(postId)`

#### `poll_votes`

Defined at `src/server/db/schema/social.ts:203` (`pollVotes`). Used in: `modules/social.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| post_id | uuid | no |  | posts.id (cascade) |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| option_id | uuid | no |  | pollOptions.id (cascade) |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(postId,userId)`

#### `reactions`

Defined at `src/server/db/schema/social.ts:210` (`reactions`). Used in: `modules/account.ts`, `modules/social.ts`, `modules/yearReview.ts`, `services/progression.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| post_id | uuid | no |  | posts.id (cascade) |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| kind | text | no |  |  | star \| moon \| sun \| heart |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(postId,userId)`

#### `comments`

Defined at `src/server/db/schema/social.ts:218` (`comments`). Used in: `lib/rewards.ts`, `modules/account.ts`, `modules/admin.ts`, `modules/circleSpaces.ts`, `modules/journey.ts`, `modules/social.ts`, `services/progression.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| post_id | uuid | no |  | posts.id (cascade) |  |
| author_id | uuid | no |  | users.id (cascade) |  |
| parent_id | uuid | yes |  |  |  |
| body | text | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| deleted_at | timestamptz | yes |  |  |  |
| hidden_by_moderation | boolean | no | default false |  |  |
| as_pseudonym | boolean | no | default false |  | The pen-name author replying in their own pen-name thread: shown under the pen name, never the real identity. |

Indexes: `INDEX(postId,createdAt)`, `INDEX(authorId)`

#### `saved_posts`

Defined at `src/server/db/schema/social.ts:231` (`savedPosts`). Used in: `modules/account.ts`, `modules/collections.ts`, `modules/social.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| user_id | uuid | no |  | users.id (cascade) |  |
| post_id | uuid | no |  | posts.id (cascade) |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(userId,postId)`

#### `feed_feedback`

Defined at `src/server/db/schema/social.ts:237` (`feedFeedback`). Used in: `modules/social.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| user_id | uuid | no |  | users.id (cascade) |  |
| post_id | uuid | no |  | posts.id (cascade) |  |
| signal | text | no |  |  | more_like_this \| less_like_this |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(userId,postId)`

#### `events`

Defined at `src/server/db/schema/social.ts:245` (`events`). Used in: `lib/context.ts`, `lib/payments.ts`, `modules/account.ts`, `modules/admin.ts`, `modules/astro.ts`, `modules/circleSpaces.ts`, `modules/commerce.ts`, `modules/discover.ts`, `modules/experts.ts`, `modules/insights.ts` and 9 more.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| host_id | uuid | no |  | users.id (cascade) |  |
| group_id | uuid | yes |  | groups.id (set null) |  |
| title | text | no |  |  |  |
| description | text | no | default '' |  |  |
| starts_at | timestamptz | no |  |  |  |
| ends_at | timestamptz | no |  |  |  |
| mode | text | no |  |  | online \| in_person |
| location | text | yes |  |  |  |
| live_url | text | yes |  |  | External live link; only shown to RSVP'd attendees. |
| capacity | integer | yes |  |  |  |
| kind | text | no | default 'community' |  | community \| workshop \| live_class \| challenge |
| price_paise | integer | no | default 0 |  |  |
| status | text | no | default 'scheduled' |  |  |
| series_id | uuid | yes |  |  | Recurring circle event series (event_series.id) this occurrence belongs to. |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(startsAt)`, `UNIQUE(seriesId,startsAt)`, `INDEX(groupId,startsAt)`

#### `event_rsvps`

Defined at `src/server/db/schema/social.ts:268` (`eventRsvps`). Used in: `lib/rewards.ts`, `modules/circleSpaces.ts`, `modules/journal.ts`, `modules/social.ts`, `modules/yearReview.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| event_id | uuid | no |  | events.id (cascade) |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| status | text | no |  |  | going \| interested \| attended \| cancelled |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `PK(eventId,userId)`

#### `conversations`

Defined at `src/server/db/schema/social.ts:278` (`conversations`). Used in: `modules/dating.ts`, `modules/messaging.ts`.

going \| interested \| attended \| cancelled status: text('status').notNull(), createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(), }, (t) => [primaryKey({ columns: [t.eventId, t.userId] })]); /* ---------------- Messaging ----------------

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| kind | text | no |  |  | direct \| dating_match \| matchmaking \| consultation \| vendor \| wedding |
| context_id | uuid | yes |  |  |  |
| created_by | uuid | no |  | users.id (cascade) |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| last_message_at | timestamptz | yes |  |  |  |
| closed_at | timestamptz | yes |  |  |  |

#### `conversation_members`

Defined at `src/server/db/schema/social.ts:289` (`conversationMembers`). Used in: `modules/account.ts`, `modules/messaging.ts`, `modules/social.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| conversation_id | uuid | no |  | conversations.id (cascade) |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| state | text | no |  |  | requested \| accepted \| declined \| left |
| last_read_at | timestamptz | yes |  |  |  |
| muted_notifications | boolean | no | default false |  |  |

Indexes: `PK(conversationId,userId)`, `INDEX(userId)`

#### `messages`

Defined at `src/server/db/schema/social.ts:298` (`messages`). Used in: `lib/notify.ts`, `modules/account.ts`, `modules/admin.ts`, `modules/circleMarket.ts`, `modules/dating.ts`, `modules/experts.ts`, `modules/insights.ts`, `modules/matchmaking.ts`, `modules/messaging.ts`, `modules/social.ts` and 1 more.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| conversation_id | uuid | no |  | conversations.id (cascade) |  |
| sender_id | uuid | yes |  | users.id (set null) |  |
| kind | text | no | default 'user' |  | user \| system |
| body | text | no |  |  |  |
| attachment_url | text | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| deleted_at | timestamptz | yes |  |  |  |

Indexes: `INDEX(conversationId,createdAt)`

#### `reports`

Defined at `src/server/db/schema/social.ts:312` (`reports`). Used in: `modules/admin.ts`, `modules/bonds.ts`, `modules/circleSpaces.ts`, `modules/commerce.ts`, `modules/insights.ts`, `modules/matchmaking.ts`, `modules/social.ts`, `services/gifts.ts`, `services/ranking.ts`, `services/reports.ts`.

user \| system kind: text('kind').notNull().default('user'), body: text('body').notNull(), attachmentUrl: text('attachment_url'), createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(), deletedAt: timestamp('deleted_at', { withTimezone: true }), }, (t) => [index('messages_c

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| reporter_id | uuid | no |  | users.id (cascade) |  |
| target_type | text | no |  |  | user \| post \| comment \| message \| dating_profile \| expert \| review \| product \| vendor \| group |
| target_id | uuid | no |  |  |  |
| target_user_id | uuid | yes |  |  |  |
| reason | text | no |  |  | spam \| harassment \| scam \| impersonation \| underage \| inappropriate \| hate \| self_harm \| other |
| details | text | no | default '' |  |  |
| queue | text | no | default 'general' |  | general \| dating_safety \| marketplace |
| status | text | no | default 'open' |  | open \| in_review \| actioned \| dismissed |
| priority | integer | no | default 2 |  |  |
| assigned_to | uuid | yes |  |  |  |
| resolution | text | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| resolved_at | timestamptz | yes |  |  |  |

Indexes: `INDEX(status,queue)`, `INDEX(targetUserId)`, `INDEX(targetType,targetId,status)`

#### `moderation_actions`

Defined at `src/server/db/schema/social.ts:333` (`moderationActions`). Used in: `modules/account.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| report_id | uuid | yes |  | reports.id (set null) |  |
| moderator_id | uuid | no |  | users.id |  |
| action | text | no |  |  | hide_content \| warn_user \| suspend_user \| unsuspend_user \| dismiss \| remove_from_dating \| restore_content |
| target_type | text | no |  |  |  |
| target_id | uuid | no |  |  |  |
| reason | text | no |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

#### `appeals`

Defined at `src/server/db/schema/social.ts:345` (`appeals`). Used in: `lib/auth.ts`, `modules/account.ts`, `modules/insights.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| moderation_action_id | uuid | yes |  | moderationActions.id (set null) |  |
| body | text | no |  |  |  |
| status | text | no | default 'open' |  | open \| upheld \| overturned |
| decided_by | uuid | yes |  |  |  |
| decision_note | text | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

#### `collab_drops`

Defined at `src/server/db/schema/social.ts:358` (`collabDrops`). Used in: `modules/collabs.ts`.

Collaborative Drops (src/shared/collab.ts): a Thought Drop drafted by an owner and up to three collaborators.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| owner_id | uuid | no |  | users.id (cascade) |  |
| opening | text | no |  |  |  |
| visibility | text | no | default 'public' |  | public \| followers |
| status | text | no | default 'draft' |  | draft \| published \| cancelled |
| post_id | uuid | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |
| updated_at | timestamptz | no | default defaultNow |  |  |

Indexes: `INDEX(ownerId,status)`

#### `collab_members`

Defined at `src/server/db/schema/social.ts:371` (`collabMembers`). Used in: `modules/collabs.ts`.

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| collab_id | uuid | no |  | collabDrops.id (cascade) |  |
| user_id | uuid | no |  | users.id (cascade) |  |
| status | text | no | default 'invited' |  | invited \| accepted \| declined \| removed |
| line | text | no | default '' |  |  |
| invited_at | timestamptz | no | default defaultNow |  |  |
| responded_at | timestamptz | yes |  |  |  |

Indexes: `PK(collabId,userId)`, `INDEX(userId,status)`

### src/server/db/schema/yearReview.ts

#### `year_cards`

Defined at `src/server/db/schema/yearReview.ts:8` (`yearCards`). Used in: `modules/account.ts`, `modules/yearReview.ts`, `services/shell.ts`.

A year-in-review card the member chose to share. It is a snapshot of only the facts they ticked (computed by the server, never sent by the client), plus their display name only if they asked. Revocable. /

| Column | Type | Null | Key / default | References | Note |
|---|---|---|---|---|---|
| id | uuid | no | PK, default defaultRandom |  |  |
| slug | text | no |  |  | Unguessable public slug used in /y/:slug. |
| user_id | uuid | no |  | users.id (cascade) |  |
| year | integer | no |  |  |  |
| facts | jsonb | no |  |  | [{ key, value }] — shareable facts only. |
| display_name | text | yes |  |  |  |
| views | integer | no | default 0 |  |  |
| revoked_at | timestamptz | yes |  |  |  |
| created_at | timestamptz | no | default defaultNow |  |  |

Indexes: `UNIQUE(slug)`, `INDEX(userId)`

## 5. Limits

- Parsed statically; computed columns, raw SQL migrations and `CHECK` bodies are not reproduced in full. The SQL in `drizzle/*.sql` is authoritative.
- Column notes are the doc comments written in the schema source.
