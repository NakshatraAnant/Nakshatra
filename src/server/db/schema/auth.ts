import { pgTable, uuid, text, timestamp, boolean, jsonb, index, uniqueIndex, integer, date, doublePrecision, primaryKey } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull(),
  passwordHash: text('password_hash').notNull(),
  emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
  /** active | suspended | deleted */
  status: text('status').notNull().default('active'),
  suspendedReason: text('suspended_reason'),
  mfaSecret: text('mfa_secret'),
  mfaEnabled: boolean('mfa_enabled').notNull().default(false),
  ageConfirmedAt: timestamp('age_confirmed_at', { withTimezone: true }),
  referralCode: text('referral_code').notNull(),
  referredBy: uuid('referred_by'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
}, (t) => [
  uniqueIndex('users_email_uq').on(sql`lower(${t.email})`),
  uniqueIndex('users_referral_uq').on(t.referralCode),
]);

export const userRoles = pgTable('user_roles', {
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  /** admin | moderator | support | expert | creator | vendor | seller */
  role: text('role').notNull(),
  grantedBy: uuid('granted_by'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.userId, t.role] })]);

export const sessions = pgTable('sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  ip: text('ip'),
  userAgent: text('user_agent'),
  mfaPassed: boolean('mfa_passed').notNull().default(false),
  /** web (cookie) | app (bearer token). A token issued for one is never accepted as the other. */
  client: text('client').notNull().default('web'),
  /** Phone model as the app reports it, shown in the member's own list of sessions. */
  deviceName: text('device_name'),
  /** App tokens rotate. The old token keeps working until the new one is first used, so a lost reply never signs anyone out. */
  previousTokenHash: text('previous_token_hash'),
  previousExpiresAt: timestamp('previous_expires_at', { withTimezone: true }),
  rotatedAt: timestamp('rotated_at', { withTimezone: true }),
}, (t) => [uniqueIndex('sessions_token_uq').on(t.tokenHash), index('sessions_user_idx').on(t.userId), index('sessions_previous_token_idx').on(t.previousTokenHash)]);

export const authTokens = pgTable('auth_tokens', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  /** verify_email | reset_password */
  purpose: text('purpose').notNull(),
  tokenHash: text('token_hash').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex('auth_tokens_hash_uq').on(t.tokenHash)]);

export const profiles = pgTable('profiles', {
  userId: uuid('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  handle: text('handle').notNull(),
  displayName: text('display_name').notNull(),
  fullName: text('full_name'),
  bio: text('bio').notNull().default(''),
  statusText: text('status_text').notNull().default(''),
  avatarUrl: text('avatar_url'),
  /** Avatar creator parts (src/shared/avatar.ts); null until the member builds one. */
  avatarConfig: jsonb('avatar_config'),
  /** Cosmic ID theme key */
  theme: text('theme').notNull().default('midnight'),
  emblem: text('emblem').notNull().default('orbit'),
  background: text('background').notNull().default('nebula'),
  profileMusicUrl: text('profile_music_url'),
  interests: text('interests').array().notNull().default(sql`'{}'::text[]`),
  featuredBadges: text('featured_badges').array().notNull().default(sql`'{}'::text[]`),
  featuredInsights: text('featured_insights').array().notNull().default(sql`'{}'::text[]`),
  /** public | private */
  visibility: text('visibility').notNull().default('private'),
  /** Per-field visibility: { sunSign: 'public'|'connections'|'private', … } */
  fieldVisibility: jsonb('field_visibility').notNull().default({}),
  language: text('language').notNull().default('en'),
  colorScheme: text('color_scheme').notNull().default('system'),
  /** Theme studio: { accent, textSize, corners } from the safe presets in src/shared/appearance.ts. */
  appearance: jsonb('appearance').notNull().default({}),
  reducedMotion: boolean('reduced_motion').notNull().default(false),
  preferredSystem: text('preferred_system').notNull().default('vedic'),
  onboardingCompletedAt: timestamp('onboarding_completed_at', { withTimezone: true }),
  /** Optional public pen name used for pseudonymous Thought Drops (the account link stays server-side). */
  pseudonym: text('pseudonym'),
  /** Self-selected identity labels (shown separately from calculated results). */
  identityLabels: text('identity_labels').array().notNull().default(sql`'{}'::text[]`),
  /** Identity-card style key; premium styles require an entitlement (checked server-side). */
  cardStyle: text('card_style').notNull().default('classic'),
  /** Opt-in: listed in Discover → People. Off by default; never inferred. */
  discoverable: boolean('discoverable').notNull().default(false),
  /** What the member is open to (friends, game partners, …) — self-chosen, shown only while discoverable. */
  /** Shown on circle and following season leaderboards (on by default; a member can hide themself). */
  leaderboardVisible: boolean('leaderboard_visible').notNull().default(true),
  connectionIntents: text('connection_intents').array().notNull().default(sql`'{}'::text[]`),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex('profiles_handle_uq').on(sql`lower(${t.handle})`), uniqueIndex('profiles_pseudonym_uq').on(sql`lower(${t.pseudonym})`), index('profiles_discoverable_idx').on(t.discoverable)]);

export const profileHistory = pgTable('profile_history', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  changes: jsonb('changes').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('profile_history_user_idx').on(t.userId)]);

export const birthProfiles = pgTable('birth_profiles', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  label: text('label').notNull().default('Me'),
  isPrimary: boolean('is_primary').notNull().default(false),
  /** Self-entered data about a person not on the platform (private bond); never shown to anyone else. */
  isThirdParty: boolean('is_third_party').notNull().default(false),
  birthDate: date('birth_date').notNull(),
  birthTime: text('birth_time'),
  /** exact | within_15m | within_1h | unknown */
  timePrecision: text('time_precision').notNull(),
  /** Clock the birth time was read from: zone (IANA rules) | bombay | calcutta | lmt. See src/astro/time.ts. */
  timeStandard: text('time_standard').notNull().default('zone'),
  placeName: text('place_name').notNull(),
  countryCode: text('country_code'),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  timezone: text('timezone').notNull(),
  utcOffsetMinutes: integer('utc_offset_minutes').notNull(),
  birthUtc: timestamp('birth_utc', { withTimezone: true }).notNull(),
  /** geonames | manual */
  locationSource: text('location_source').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('birth_profiles_user_idx').on(t.userId)]);

export const consentRecords = pgTable('consent_records', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  /** terms | privacy | birth_data_processing | marketing_email | analytics | dating_terms | matchmaking_terms */
  purpose: text('purpose').notNull(),
  granted: boolean('granted').notNull(),
  policyVersion: text('policy_version').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('consent_user_purpose_idx').on(t.userId, t.purpose)]);

/** One-time MFA recovery codes. Only an HMAC of each code is stored; a used code is kept (used_at) for audit. */
export const mfaRecoveryCodes = pgTable('mfa_recovery_codes', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  codeHash: text('code_hash').notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex('mfa_recovery_codes_hash_uq').on(t.codeHash), index('mfa_recovery_codes_user_idx').on(t.userId)]);
