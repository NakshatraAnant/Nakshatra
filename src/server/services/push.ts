import { createSign } from 'node:crypto';
import { and, eq, gt, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import { DateTime, IANAZone } from 'luxon';
import * as s from '../db/schema';
import type { Executor } from '../db/client';
import type { Ctx } from '../lib/context';

/**
 * Push messages for the phone app.
 *
 * A lock screen can be read by anyone nearby, so its words come only from the fixed sentences below. They never hold a
 * member's name, a pen name, a circle's name, birth details, or anything someone wrote. The app shows the details
 * after it is unlocked and opened.
 */
export const PUSH_KINDS = ['game_turn', 'game_open', 'game_start', 'reply', 'mention', 'circle', 'event', 'security', 'ritual'] as const;
export type PushKind = (typeof PUSH_KINDS)[number];

/** The notification categories that can also reach a phone. Everything is off until a phone registers. */
export const PUSH_CATEGORIES = ['games', 'circles', 'social', 'security'] as const;

const TEXT: Record<'en' | 'hi', Record<PushKind | 'several' | 'games', { title: string; body: string }>> = {
  en: {
    game_turn: { title: 'It’s your turn', body: 'Your friends’ game has reached you.' },
    game_open: { title: 'A game is open in your circle', body: 'Join if you feel like playing.' },
    game_start: { title: 'Your game has started', body: 'Tap to play your first round.' },
    reply: { title: 'New reply', body: 'Someone replied in a conversation you’re part of.' },
    mention: { title: 'You were mentioned', body: 'Tap to see where.' },
    circle: { title: 'News from your circle', body: 'Tap to see what’s new.' },
    event: { title: 'An event is coming up', body: 'Tap for the time and place.' },
    security: { title: 'Security alert', body: 'Something changed on your account. Tap to check it was you.' },
    ritual: { title: 'Today’s prompt is ready', body: 'Answer it if you feel like it.' },
    games: { title: 'Your games have moved on', body: 'More than one game is ready for you.' },
    several: { title: 'New in Nakshatra', body: 'A few things are waiting whenever you’re ready.' },
  },
  hi: {
    game_turn: { title: 'आपकी बारी है', body: 'दोस्तों का खेल अब आप तक पहुँचा है।' },
    game_open: { title: 'आपके सर्कल में एक खेल खुला है', body: 'मन हो तो शामिल हो जाइए।' },
    game_start: { title: 'आपका खेल शुरू हो गया है', body: 'पहला राउंड खेलने के लिए टैप करें।' },
    reply: { title: 'नया जवाब', body: 'आपकी एक बातचीत में किसी ने जवाब दिया है।' },
    mention: { title: 'आपका ज़िक्र हुआ है', body: 'देखने के लिए टैप करें।' },
    circle: { title: 'आपके सर्कल से खबर', body: 'नया क्या है, देखने के लिए टैप करें।' },
    event: { title: 'एक कार्यक्रम आने वाला है', body: 'समय और जगह के लिए टैप करें।' },
    security: { title: 'सुरक्षा सूचना', body: 'आपके खाते में कुछ बदला है। देख लें कि यह आपने ही किया है।' },
    ritual: { title: 'आज का सवाल तैयार है', body: 'मन हो तो जवाब दीजिए।' },
    games: { title: 'आपके खेल आगे बढ़े हैं', body: 'एक से ज़्यादा खेल आपका इंतज़ार कर रहे हैं।' },
    several: { title: 'नक्षत्र में नया', body: 'कुछ नई बातें हैं, जब मन हो देख लें।' },
  },
};

export const QUIET_START = '22:00';
export const QUIET_END = '08:00';
/** Messages wait this long so that events close together become one. */
const GATHER_MS = 30_000;
const MAX_ATTEMPTS = 4;
/** News nobody could act on any more is dropped rather than delivered late. */
const STALE_MS = 24 * 3600_000;

const minutes = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

/** When quiet hours end if `now` is inside them, otherwise null. */
export function quietUntil(now: Date, zone: string, start = QUIET_START, end = QUIET_END): Date | null {
  const local = DateTime.fromJSDate(now).setZone(IANAZone.isValidZone(zone) ? zone : 'Asia/Kolkata');
  const [at, from, to] = [local.hour * 60 + local.minute, minutes(start), minutes(end)];
  if (from === to || !(from < to ? at >= from && at < to : at >= from || at < to)) return null;
  const stop = local.set({ hour: Math.floor(to / 60), minute: to % 60, second: 0, millisecond: 0 });
  return (stop <= local ? stop.plus({ days: 1 }) : stop).toJSDate();
}

/** Queues a push message if this member has a phone registered and wants this kind. Never throws into the caller's work. */
export async function queuePush(ctx: Ctx, db: Executor, m: { userId: string; category: string; kind: PushKind; link?: string }): Promise<void> {
  if (ctx.config.PUSH_PROVIDER === 'none') return;
  const [device] = await db.select({ id: s.pushDevices.id }).from(s.pushDevices).where(eq(s.pushDevices.userId, m.userId)).limit(1);
  if (!device) return;
  const urgent = m.kind === 'security';
  if (!urgent && m.kind !== 'ritual') {
    const [pref] = await db.select({ push: s.notificationPreferences.push }).from(s.notificationPreferences).where(and(eq(s.notificationPreferences.userId, m.userId), eq(s.notificationPreferences.category, m.category)));
    if (!pref?.push) return;
  }
  await db.insert(s.pushOutbox).values({ userId: m.userId, kind: m.kind, title: TEXT.en[m.kind].title, body: TEXT.en[m.kind].body, link: m.link ?? null, urgent, dueAt: new Date(Date.now() + (urgent ? 0 : GATHER_MS)) });
  // Send soon after the current request commits; the scheduler picks up anything this misses.
  setTimeout(() => { void deliverPush(ctx).catch((e) => ctx.log.error({ err: (e as Error).message }, 'push delivery run failed')); }, urgent ? 100 : GATHER_MS + 200).unref();
}

export interface PushMessage { token: string; title: string; body: string; link: string | null; kind: string }
/** gone = the phone uninstalled the app or its address changed: forget it. */
export type PushResult = 'sent' | 'gone' | 'retry';
export type PushTransport = (m: PushMessage) => Promise<PushResult>;
let injected: PushTransport | null = null;
/** Tests can inject a transport; production uses Firebase. */
export function setPushTransport(t: PushTransport | null) { injected = t; }

export interface FcmAccount { project_id: string; client_email: string; private_key: string; token_uri?: string }
/** Firebase Cloud Messaging, HTTP v1: a signed service-account assertion is exchanged for a one-hour access token. */
export function fcmTransport(account: FcmAccount, fetchImpl: typeof fetch = fetch): PushTransport {
  const tokenUri = account.token_uri ?? 'https://oauth2.googleapis.com/token';
  let access: { value: string; until: number } | null = null;
  const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url');
  const authorise = async () => {
    if (access && access.until > Date.now() + 60_000) return access.value;
    const iat = Math.floor(Date.now() / 1000);
    const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: account.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: tokenUri, iat, exp: iat + 3600 })}`;
    const assertion = `${unsigned}.${createSign('RSA-SHA256').update(unsigned).sign(account.private_key).toString('base64url')}`;
    const res = await fetchImpl(tokenUri, { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }), signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`push sign-in refused (${res.status})`);
    const t = await res.json() as { access_token: string; expires_in: number };
    access = { value: t.access_token, until: Date.now() + t.expires_in * 1000 };
    return access.value;
  };
  return async (m) => {
    const res = await fetchImpl(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
      method: 'POST', headers: { authorization: `Bearer ${await authorise()}`, 'content-type': 'application/json' }, signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({ message: {
        token: m.token, notification: { title: m.title, body: m.body }, data: { link: m.link ?? '/notifications', kind: m.kind },
        // One visible message per kind: a newer one replaces the older one instead of stacking up.
        android: { priority: 'high', collapse_key: m.kind, notification: { channel_id: m.kind === 'security' ? 'security' : 'default', tag: m.kind, visibility: 'PRIVATE' } },
      } }),
    });
    if (res.ok) return 'sent';
    const err = await res.json().catch(() => null) as { error?: { status?: string; details?: { errorCode?: string }[] } } | null;
    const code = err?.error?.details?.find((d) => d.errorCode)?.errorCode;
    if (res.status === 404 || code === 'UNREGISTERED' || code === 'SENDER_ID_MISMATCH') return 'gone';
    if (res.status === 401) access = null;
    return 'retry';
  };
}

let fcm: PushTransport | null = null;
function transportFor(ctx: Ctx): PushTransport {
  if (injected) return injected;
  return fcm ??= fcmTransport(JSON.parse(ctx.config.FCM_SERVICE_ACCOUNT!) as FcmAccount);
}

/** Sends what is due, one combined message per person. Safe to run at the same time on several instances. */
export async function deliverPush(ctx: Ctx, now = new Date()): Promise<number> {
  if (ctx.config.PUSH_PROVIDER === 'none') return 0;
  const claimed = await ctx.db.update(s.pushOutbox).set({ status: 'sending', claimedAt: now, attempts: sql`${s.pushOutbox.attempts} + 1` })
    .where(sql`${s.pushOutbox.id} in (select id from push_outbox where due_at <= ${now.toISOString()}::timestamptz and (status = 'queued' or (status = 'sending' and claimed_at < ${now.toISOString()}::timestamptz - interval '10 minutes')) order by due_at limit 500 for update skip locked)`).returning();
  if (!claimed.length) return 0;
  const byUser = new Map<string, (typeof claimed)[number][]>();
  for (const row of claimed) byUser.set(row.userId, [...(byUser.get(row.userId) ?? []), row]);
  let sent = 0;
  for (const [userId, rows] of byUser) {
    const mark = (list: typeof rows, set: Partial<typeof s.pushOutbox.$inferInsert>) => (list.length ? ctx.db.update(s.pushOutbox).set(set).where(inArray(s.pushOutbox.id, list.map((r) => r.id))) : undefined);
    try {
      const [settings] = await ctx.db.select().from(s.notificationSettings).where(eq(s.notificationSettings.userId, userId));
      // A phone belongs to a live session: signing out, from anywhere, ends delivery at once.
      const devices = (await ctx.db.select({ d: s.pushDevices }).from(s.pushDevices).innerJoin(s.sessions, eq(s.sessions.id, s.pushDevices.sessionId)).innerJoin(s.users, eq(s.users.id, s.pushDevices.userId))
        .where(and(eq(s.pushDevices.userId, userId), isNull(s.sessions.revokedAt), gt(s.sessions.expiresAt, now), eq(s.users.status, 'active')))).map((r) => r.d);
      if (!devices.length) { await mark(rows, { status: 'dropped' }); continue; }

      const quiet = (settings?.pushQuiet ?? true) ? quietUntil(now, settings?.timezone ?? 'Asia/Kolkata', settings?.quietStart ?? QUIET_START, settings?.quietEnd ?? QUIET_END) : null;
      const groups: (typeof rows)[] = rows.filter((r) => r.urgent).map((r) => [r]);
      let calm = rows.filter((r) => !r.urgent);
      if (quiet) {
        // The daily reminder comes at the minute the member chose, even inside quiet hours.
        await mark(calm.filter((r) => r.kind !== 'ritual'), { status: 'queued', dueAt: quiet, claimedAt: null, attempts: 0 });
        calm = calm.filter((r) => r.kind === 'ritual');
      }
      const stale = await finishedNews(ctx, calm, now);
      await mark(stale, { status: 'dropped' });
      calm = calm.filter((r) => !stale.includes(r));
      if (calm.length) groups.push(calm);

      for (const group of groups) {
        const links = new Set(group.map((r) => r.link));
        const kinds = new Set(group.map((r) => r.kind));
        const one = links.size === 1 && kinds.size === 1;
        const kind = one ? group[0].kind as PushKind : [...kinds].every((k) => k.startsWith('game')) ? 'games' : 'several';
        const link = links.size === 1 ? group[0].link : kind === 'games' ? '/play' : '/notifications';
        const outcomes = [];
        for (const d of devices) {
          const outcome = await transportFor(ctx)({ token: d.token, ...TEXT[d.locale === 'hi' ? 'hi' : 'en'][kind], link, kind }).catch((e): PushResult => { ctx.log.warn({ err: (e as Error).message }, 'push message not sent'); return 'retry'; });
          if (outcome === 'gone') await ctx.db.delete(s.pushDevices).where(eq(s.pushDevices.id, d.id));
          outcomes.push(outcome);
        }
        if (outcomes.includes('sent')) { sent++; await mark(group, { status: 'sent', sentAt: now }); }
        else if (!outcomes.includes('retry')) await mark(group, { status: 'dropped' });
        else {
          const tries = Math.max(...group.map((r) => r.attempts));
          await mark(group, tries >= MAX_ATTEMPTS ? { status: 'failed' } : { status: 'queued', claimedAt: null, dueAt: new Date(now.getTime() + 60_000 * 2 ** tries) });
        }
      }
    } catch (err) {
      ctx.log.error({ err: (err as Error).message }, 'push delivery failed for one member');
    }
  }
  return sent;
}

/** Messages about things that are over: a finished game, a turn already taken, or anything a day old. */
async function finishedNews(ctx: Ctx, rows: (typeof s.pushOutbox.$inferSelect)[], now: Date) {
  const gameOf = (link: string | null) => /^\/play\/([0-9a-f-]{36})$/.exec(link ?? '')?.[1];
  const ids = [...new Set(rows.map((r) => gameOf(r.link)).filter((x): x is string => Boolean(x)))];
  const games = new Map((ids.length ? await ctx.db.select({ id: s.gameSessions.id, status: s.gameSessions.status, round: s.gameSessions.roundIndex }).from(s.gameSessions).where(inArray(s.gameSessions.id, ids)) : []).map((g) => [g.id, g]));
  const out = [];
  for (const r of rows) {
    const id = gameOf(r.link);
    const g = id ? games.get(id) : undefined;
    let over = now.getTime() - r.createdAt.getTime() > STALE_MS || Boolean(id && (!g || !['lobby', 'active'].includes(g.status)));
    if (!over && r.kind === 'game_open' && g?.status !== 'lobby') over = true;
    if (!over && r.kind === 'game_turn' && g) over = (await ctx.db.select({ id: s.gameSubmissions.id }).from(s.gameSubmissions).where(and(eq(s.gameSubmissions.sessionId, g.id), eq(s.gameSubmissions.userId, r.userId), eq(s.gameSubmissions.roundIndex, g.round)))).length > 0;
    if (over) out.push(r);
  }
  return out;
}

/** The one daily reminder a member can ask for. Sent once a day, at their minute, and not if they already answered. */
export async function queueRitualReminders(ctx: Ctx, now = new Date()): Promise<number> {
  if (ctx.config.PUSH_PROVIDER === 'none') return 0;
  const rows = await ctx.db.select().from(s.notificationSettings).where(isNotNull(s.notificationSettings.ritualReminderAt));
  let n = 0;
  for (const r of rows) {
    const local = DateTime.fromJSDate(now).setZone(IANAZone.isValidZone(r.timezone) ? r.timezone : 'Asia/Kolkata');
    const today = local.toISODate()!;
    const late = local.hour * 60 + local.minute - minutes(r.ritualReminderAt!);
    // Within the hour: a server that was down in the morning does not remind people at night.
    if (r.ritualReminderSentOn === today || late < 0 || late > 60) continue;
    const claimed = await ctx.db.update(s.notificationSettings).set({ ritualReminderSentOn: today }).where(and(eq(s.notificationSettings.userId, r.userId), sql`${s.notificationSettings.ritualReminderSentOn} is distinct from ${today}`)).returning({ u: s.notificationSettings.userId });
    if (!claimed.length) continue;
    const [answered] = await ctx.db.select({ id: s.ritualResponses.id }).from(s.ritualResponses).where(and(eq(s.ritualResponses.userId, r.userId), eq(s.ritualResponses.ritualKey, 'daily_thought'), eq(s.ritualResponses.periodKey, today))).limit(1);
    if (answered) continue;
    await queuePush(ctx, ctx.db, { userId: r.userId, category: 'daily', kind: 'ritual', link: '/today' });
    n++;
  }
  return n;
}

/** Phones that have not opened the app for 90 days, and those whose session has ended. */
export async function cleanPushDevices(ctx: Ctx, now = new Date()): Promise<number> {
  return (await ctx.db.delete(s.pushDevices).where(sql`${s.pushDevices.lastSeenAt} < ${new Date(now.getTime() - 90 * 86400_000).toISOString()}::timestamptz or exists (select 1 from sessions x where x.id = ${s.pushDevices.sessionId} and (x.revoked_at is not null or x.expires_at < now()))`).returning({ id: s.pushDevices.id })).length;
}
