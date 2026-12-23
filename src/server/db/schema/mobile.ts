import { pgTable, uuid, text, timestamp, boolean, index, integer, primaryKey, uniqueIndex } from 'drizzle-orm/pg-core';
import { sessions, users } from './auth';

/**
 * A phone that agreed to receive push messages. It belongs to the session that registered it, and delivery joins on a
 * live session, so signing out (here, everywhere, or from another device) stops messages at once.
 */
export const pushDevices = pgTable('push_devices', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  sessionId: uuid('session_id').notNull().references(() => sessions.id, { onDelete: 'cascade' }),
  /** Provider token; a delivery address, never logged or returned by any API. */
  token: text('token').notNull(),
  platform: text('platform').notNull(),
  /** Language of the app on this phone: en | hi */
  locale: text('locale').notNull().default('en'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex('push_devices_token_uq').on(t.token), index('push_devices_user_idx').on(t.userId), index('push_devices_session_idx').on(t.sessionId)]);

/**
 * Push messages waiting to go out. The text is written for a lock screen: no journal text, no pen names, no birth
 * details and no words from anyone's posts. Several waiting messages are sent as one.
 */
export const pushOutbox = pgTable('push_outbox', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  /** game_turn | game_open | game_start | reply | mention | circle | event | security | ritual */
  kind: text('kind').notNull(),
  title: text('title').notNull(),
  body: text('body').notNull().default(''),
  link: text('link'),
  /** Security alerts ignore quiet hours and are never folded into a combined message. */
  urgent: boolean('urgent').notNull().default(false),
  /** queued | sending | sent | failed | dropped */
  status: text('status').notNull().default('queued'),
  attempts: integer('attempts').notNull().default(0),
  dueAt: timestamp('due_at', { withTimezone: true }).notNull(),
  claimedAt: timestamp('claimed_at', { withTimezone: true }),
  sentAt: timestamp('sent_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index('push_outbox_due_idx').on(t.status, t.dueAt), index('push_outbox_user_idx').on(t.userId)]);

/**
 * Answers to writes that carried an Idempotency-Key, so a phone that retries after a lost connection gets the first
 * answer instead of a second post. Bodies are encrypted (an answer can hold an invite link) and kept for a day.
 */
export const requestKeys = pgTable('request_keys', {
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  key: text('key').notNull(),
  /** Hash of method, address and body: the same key with a different request is refused. */
  fingerprint: text('fingerprint').notNull(),
  /** Null while the first request is still running. */
  status: integer('status'),
  bodyEnc: text('body_enc'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.userId, t.key] }), index('request_keys_created_idx').on(t.createdAt)]);
