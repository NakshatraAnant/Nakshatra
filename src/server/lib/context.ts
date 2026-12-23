import type { FastifyBaseLogger } from 'fastify';
import type { AppConfig } from '../config';
import type { DB, Executor } from '../db/client';
import { and, desc, eq } from 'drizzle-orm';
import { analyticsEvents, auditLogs, consentRecords, sessions } from '../db/schema';

export interface Ctx {
  db: DB;
  config: AppConfig;
  log: FastifyBaseLogger;
}

const SENSITIVE_KEYS = /pass|token|secret|birth|dob|time|lat|lon|place|body|message|email|phone|address|card/i;

/** Strips sensitive keys so analytics never stores birth data, message bodies or contact details. */
export function sanitizeProps(props: Record<string, unknown>): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(props)) {
    if (SENSITIVE_KEYS.test(k)) continue;
    if (typeof v === 'string') out[k] = v.slice(0, 80);
    else if (typeof v === 'number' || typeof v === 'boolean') out[k] = v;
  }
  return out;
}

/**
 * Documented event taxonomy. `meaningful` events count toward Weekly Meaningful
 * Cosmic Users (WMCU); passive opens are not tracked as meaningful.
 */
export const EVENT_TAXONOMY: Record<string, { meaningful: boolean; description: string }> = {
  signup_started: { meaningful: false, description: 'Signup form submitted (before verification).' },
  signup_completed: { meaningful: false, description: 'Account created.' },
  cosmic_id_completed: { meaningful: true, description: 'Birth profile saved and Cosmic ID generated.' },
  chart_calculated: { meaningful: true, description: 'A chart was calculated.' },
  chart_explored: { meaningful: true, description: 'User opened a chart detail panel.' },
  briefing_viewed: { meaningful: false, description: 'Daily briefing loaded.' },
  insight_saved: { meaningful: true, description: 'Interpretation saved to history.' },
  reflection_written: { meaningful: true, description: 'Reflection or intention saved.' },
  ritual_completed: { meaningful: true, description: 'Daily ritual marked complete.' },
  profile_shared: { meaningful: true, description: 'Share link/card generated.' },
  profile_viewed: { meaningful: false, description: 'A member opened another member’s profile (whose is not recorded).' },
  bond_created: { meaningful: true, description: 'Bond created.' },
  bond_invitation_sent: { meaningful: true, description: 'Bond invitation sent.' },
  invitation_accepted: { meaningful: true, description: 'Bond invitation accepted.' },
  compatibility_viewed: { meaningful: true, description: 'Compatibility report opened.' },
  post_created: { meaningful: true, description: 'Post published.' },
  comment_created: { meaningful: true, description: 'Comment published.' },
  message_sent: { meaningful: true, description: 'Message sent (no content recorded).' },
  lesson_completed: { meaningful: true, description: 'Lesson completed.' },
  quiz_passed: { meaningful: true, description: 'Quiz passed.' },
  course_enrolled: { meaningful: true, description: 'Course enrollment.' },
  challenge_completed: { meaningful: true, description: 'Challenge completed.' },
  achievement_unlocked: { meaningful: false, description: 'Achievement awarded.' },
  dating_profile_created: { meaningful: true, description: 'Dating profile created.' },
  dating_match_created: { meaningful: true, description: 'Mutual dating match.' },
  mm_connect_requested: { meaningful: true, description: 'Matchmaking connect request.' },
  subscription_started: { meaningful: true, description: 'Subscription activated.' },
  subscription_renewed: { meaningful: false, description: 'Subscription renewed.' },
  booking_created: { meaningful: true, description: 'Expert booking created.' },
  consultation_completed: { meaningful: true, description: 'Consultation completed.' },
  checkout_started: { meaningful: false, description: 'Checkout initiated.' },
  product_ordered: { meaningful: true, description: 'Order paid.' },
  wedding_project_created: { meaningful: true, description: 'Wedding project created.' },
  wedding_inquiry_created: { meaningful: true, description: 'Vendor inquiry created.' },
  landing_viewed: { meaningful: false, description: 'Public landing page viewed (anonymous, no identifiers).' },
  intro_viewed: { meaningful: false, description: 'First-visit introduction started (anonymous unless signed in).' },
  intro_skipped: { meaningful: false, description: 'Introduction skipped before its end.' },
  intro_completed: { meaningful: false, description: 'Introduction watched to its end.' },
  reveal_completed: { meaningful: false, description: 'Identity reveal watched or skipped to its final chapter.' },
  identity_studio_opened: { meaningful: false, description: 'Identity Studio opened.' },
  cosmic_id_previewed: { meaningful: false, description: 'Account-free Cosmic ID calculated (anonymous; only whether a birth time was given).' },
  cosmic_id_card_downloaded: { meaningful: false, description: 'Share card downloaded from the account-free preview (anonymous).' },
  cosmic_id_preview_signup_clicked: { meaningful: false, description: 'Save-my-Cosmic-ID clicked on the preview (anonymous).' },
  cosmic_id_shared: { meaningful: true, description: 'Signed-in user downloaded or shared a Cosmic ID card.' },
  personality_preview_completed: { meaningful: false, description: 'Account-free personality preview scored (anonymous; nothing stored).' },
  assessment_completed: { meaningful: true, description: 'Personality assessment completed and saved.' },
  first_meaningful_action: { meaningful: true, description: 'First qualifying social action by a member (Thought Drop, ritual answer, game round or circle join).' },
  circle_created: { meaningful: true, description: 'Circle created.' },
  circle_invite_created: { meaningful: false, description: 'Circle invite link created.' },
  circle_invite_accepted: { meaningful: true, description: 'Circle invite accepted (new member joined).' },
  circle_activated: { meaningful: true, description: 'Circle reached three contributing members.' },
  game_started: { meaningful: true, description: 'Game session started.' },
  game_round_played: { meaningful: true, description: 'Player submitted in a game round (no content recorded).' },
  game_completed: { meaningful: true, description: 'Game session completed.' },
  ritual_responded: { meaningful: true, description: 'Social ritual answered (no answer content recorded).' },
  referral_approved: { meaningful: false, description: 'Referral approved after activation.' },
  offer_viewed: { meaningful: false, description: 'Paid offer page viewed.' },
  block_applied: { meaningful: false, description: 'User blocked or muted someone.' },
  report_submitted: { meaningful: false, description: 'Content or profile reported.' },
  account_deleted: { meaningful: false, description: 'Account deleted.' },
  client_error: { meaningful: false, description: 'Client-side error report.' },
  gift_claimed: { meaningful: true, description: 'Recipient claimed a gifted item.' },
  identity_share_created: { meaningful: true, description: 'Archetype card share link created (signed in or anonymous preview).' },
  identity_share_viewed: { meaningful: false, description: 'Public archetype share page viewed (anonymous; no viewer identifiers).' },
  identity_share_signup: { meaningful: false, description: 'Account created from an archetype share link.' },
  preview_signup_clicked: { meaningful: false, description: 'Save-my-archetype clicked on the account-free preview (anonymous).' },
  email_verified: { meaningful: false, description: 'Email address verified.' },
  vibe_checked_in: { meaningful: true, description: 'Daily vibe check-in recorded (mood bucket only).' },
  quest_claimed: { meaningful: false, description: 'Quest reward claimed.' },
  season_reward_claimed: { meaningful: false, description: 'Season milestone reward claimed.' },
  game_rematch: { meaningful: true, description: 'A finished game was replayed with the same players.' },
  assessment_started: { meaningful: false, description: 'First assessment answer given (anonymous unless signed in).' },
  result_viewed: { meaningful: false, description: 'Archetype result shown (anonymous unless signed in).' },
  share_card_created: { meaningful: true, description: 'Archetype card image downloaded or shared (anonymous unless signed in).' },
  connection_made: { meaningful: true, description: 'Member followed (or asked to follow) someone.' },
  discovery_opt_in: { meaningful: false, description: 'Member turned Discover → People listing on or off.' },
  cod_order_placed: { meaningful: true, description: 'Cash-on-delivery merch order placed (unpaid until delivered).' },
  cod_order_delivered: { meaningful: false, description: 'COD order delivered and cash collected by the courier.' },
  quiz_created: { meaningful: true, description: 'Member published a quiz.' },
  quiz_taken: { meaningful: true, description: 'Member took someone else’s quiz (answers not recorded in analytics).' },
  creator_profile_created: { meaningful: true, description: 'Member set up a creator page.' },
  creator_tip_paid: { meaningful: true, description: 'A tip to a creator was paid (amount not recorded in analytics).' },
  circle_tier_purchased: { meaningful: true, description: 'A circle tier pass was paid (amount not recorded in analytics).' },
  creator_unlock_purchased: { meaningful: true, description: 'A creator unlock was paid (amount not recorded in analytics).' },
  event_ticket_purchased: { meaningful: true, description: 'A paid circle event ticket was paid (amount not recorded in analytics).' },
  avatar_built: { meaningful: true, description: 'Member saved an avatar from the avatar creator (parts not recorded).' },
  year_review_viewed: { meaningful: true, description: 'Member opened their year in review (year only).' },
  year_card_created: { meaningful: true, description: 'Member shared a year card (number of facts and whether named; never the values).' },
  year_card_viewed: { meaningful: false, description: 'Someone opened a shared year card (anonymous).' },
  journal_written: { meaningful: true, description: 'Member wrote a journal entry (no content, prompt or length recorded).' },
  listing_created: { meaningful: true, description: 'Member listed something in a circle market (kind only).' },
  org_joined: { meaningful: true, description: 'Member joined an organisation workspace.' },
  perk_followed: { meaningful: true, description: 'Member followed a partner perk (category only).' },
  ad_hidden: { meaningful: false, description: 'Member hid a sponsored card (reason only).' },
  collection_created: { meaningful: true, description: 'Member made a collection of saved posts.' },
  circle_event_created: { meaningful: true, description: 'Circle admin scheduled an event (one-off or repeating).' },
  tournament_created: { meaningful: true, description: 'Member hosted a trivia tournament.' },
  tournament_joined: { meaningful: true, description: 'Member joined a tournament.' },
  tournament_finished: { meaningful: true, description: 'Member finished a tournament round (score not recorded in analytics).' },
  return_visit: { meaningful: false, description: 'Member came back on a later day than their previous visit.' },
};

/** Events a browser may report itself (POST /api/v1/discover/events). Everything else is recorded by the server. */
export const CLIENT_EVENTS = ['landing_viewed', 'cosmic_id_card_downloaded', 'cosmic_id_preview_signup_clicked', 'assessment_started', 'result_viewed', 'share_card_created', 'preview_signup_clicked', 'offer_viewed', 'intro_viewed', 'intro_skipped', 'intro_completed', 'reveal_completed', 'identity_studio_opened'] as const;

/**
 * Usage counting is a choice. A "no" is always respected, and anyone who uses the Android app is asked first:
 * the app says counting is off until they turn it on.
 */
async function mayCount(db: Executor, userId: string): Promise<boolean> {
  const [answer] = await db.select({ granted: consentRecords.granted }).from(consentRecords).where(and(eq(consentRecords.userId, userId), eq(consentRecords.purpose, 'analytics'))).orderBy(desc(consentRecords.createdAt)).limit(1);
  if (answer) return answer.granted;
  const [phone] = await db.select({ id: sessions.id }).from(sessions).where(and(eq(sessions.userId, userId), eq(sessions.client, 'app'))).limit(1);
  return !phone;
}

export async function track(db: Executor, userId: string | null, name: keyof typeof EVENT_TAXONOMY, props: Record<string, unknown> = {}) {
  if (userId && !(await mayCount(db, userId))) return;
  const def = EVENT_TAXONOMY[name];
  await db.insert(analyticsEvents).values({ userId, name, props: sanitizeProps(props), meaningful: def?.meaningful ?? false });
}

export async function audit(db: Executor, entry: { actorId: string | null; action: string; targetType?: string; targetId?: string; meta?: Record<string, unknown>; ip?: string }) {
  await db.insert(auditLogs).values({
    actorId: entry.actorId,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId,
    meta: sanitizeAuditMeta(entry.meta ?? {}),
    ip: entry.ip,
  });
}

function sanitizeAuditMeta(meta: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) out[k] = /pass|token|secret/i.test(k) ? '[redacted]' : v;
  return out;
}
