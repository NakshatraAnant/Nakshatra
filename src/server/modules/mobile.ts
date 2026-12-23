import type { FastifyInstance } from 'fastify';
import { and, desc, eq, gt, inArray, isNull, ne, or, sql } from 'drizzle-orm';
import { IANAZone } from 'luxon';
import { z } from 'zod';
import * as s from '../db/schema';
import type { Ctx } from '../lib/context';
import { requireAuth } from '../lib/auth';
import { badRequest, notFound, parse } from '../lib/http';
import { helplines } from '../config';
import { PUSH_CATEGORIES } from '../services/push';
import { enabledModules } from '../services/modules';
import { POLICY_VERSION } from './auth';

/**
 * What the Android app may show in version 1. A module appears in the app only when it is on this list AND switched on
 * for the member; everything else the platform has stays on the web.
 */
export const APP_MODULES = ['circles', 'journal', 'people', 'play', 'astrology'] as const;

export const ANDROID_PACKAGE = 'in.nakshatra.app';

/** Re-read a little before the last answer, so a change that was being saved at that moment is never missed. */
const OVERLAP_MS = 5000;

export async function mobileRoutes(app: FastifyInstance, ctx: Ctx) {
  const c = ctx.config;

  /** Read before anything else, signed in or not: is this version still supported, and which parts are switched on. */
  app.get('/api/v1/mobile/config', async (req) => {
    const modules = await enabledModules(ctx.db, req.auth?.userId ?? null);
    return {
      app: { minimumVersion: c.APP_MIN_VERSION, latestVersion: c.APP_LATEST_VERSION, package: ANDROID_PACKAGE },
      modules: Object.fromEntries(APP_MODULES.map((k) => [k, modules[k] ?? false])),
      support: { email: c.SUPPORT_EMAIL ?? null, safetyEmail: c.SAFETY_EMAIL ?? c.SUPPORT_EMAIL ?? null, grievanceOfficer: c.GRIEVANCE_OFFICER ?? null, helplines: helplines(c.SUPPORT_HELPLINES) ?? [] },
      links: Object.fromEntries((['terms', 'privacy', 'guidelines', 'child-safety', 'delete-account'] as const).map((p) => [p, `${c.APP_ORIGIN}/${p}`])),
      policyVersion: POLICY_VERSION,
      push: { available: c.PUSH_PROVIDER !== 'none' },
      emailVerification: true,
    };
  });

  /** Registers this phone for push messages. The member has just agreed to Android's own permission question. */
  app.post('/api/v1/push/devices', { config: { rateLimit: { max: 30, timeWindow: '1 hour' } } }, async (req) => {
    const a = requireAuth(req);
    const body = parse(z.object({ token: z.string().min(20).max(4096), platform: z.enum(['android', 'ios']), locale: z.enum(['en', 'hi']).default('en'), timezone: z.string().max(60).refine((v) => IANAZone.isValidZone(v), 'Unknown time zone').optional() }), req.body);
    if (a.client !== 'app') throw badRequest('Only the app can register a phone.');
    if (c.PUSH_PROVIDER === 'none') return { registered: false };
    await ctx.db.transaction(async (tx) => {
      // One row per session, and a phone that changes hands moves to the member who is signed in on it now.
      await tx.delete(s.pushDevices).where(and(eq(s.pushDevices.sessionId, a.sessionId), ne(s.pushDevices.token, body.token)));
      const row = { userId: a.userId, sessionId: a.sessionId, token: body.token, platform: body.platform, locale: body.locale, lastSeenAt: new Date() };
      await tx.insert(s.pushDevices).values(row).onConflictDoUpdate({ target: s.pushDevices.token, set: row });
      const [settings] = await tx.insert(s.notificationSettings).values({ userId: a.userId, pushConfiguredAt: new Date(), ...(body.timezone ? { timezone: body.timezone } : {}) })
        .onConflictDoUpdate({ target: s.notificationSettings.userId, set: { pushConfiguredAt: new Date(), ...(body.timezone ? { timezone: body.timezone } : {}) }, setWhere: isNull(s.notificationSettings.pushConfiguredAt) }).returning();
      // First phone only: saying yes turns the kinds on; later choices are never overwritten.
      if (settings) for (const category of PUSH_CATEGORIES) await tx.insert(s.notificationPreferences).values({ userId: a.userId, category, push: true }).onConflictDoUpdate({ target: [s.notificationPreferences.userId, s.notificationPreferences.category], set: { push: true } });
    });
    return { registered: true };
  });

  app.delete('/api/v1/push/devices', async (req) => {
    const a = requireAuth(req);
    await ctx.db.delete(s.pushDevices).where(eq(s.pushDevices.sessionId, a.sessionId));
    return { ok: true };
  });

  /** Lets Android open Nakshatra links in the app without asking. Exists only once the signing certificate is known. */
  app.get('/.well-known/assetlinks.json', async (_req, reply) => {
    const prints = (c.ANDROID_CERT_SHA256 ?? '').split(',').map((x) => x.trim().toUpperCase()).filter(Boolean);
    if (!prints.length) throw notFound('File');
    return reply.header('cache-control', 'public, max-age=3600').send([{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: ANDROID_PACKAGE, sha256_cert_fingerprints: prints } }]);
  });

  /**
   * "What changed since…": one light request the app repeats while it is open. It names what is new; the app then
   * loads only that. Times come from the database clock, so a phone with a wrong clock still works.
   */
  app.get('/api/v1/changes', { config: { rateLimit: { max: 240, timeWindow: '1 minute' } } }, async (req) => {
    const a = requireAuth(req);
    const { since } = parse(z.object({ since: z.iso.datetime().optional() }), req.query);
    const [{ now }] = (await ctx.db.execute(sql`select now() as now`) as unknown as { rows: { now: string | Date }[] }).rows;
    const [{ n: unread }] = await ctx.db.select({ n: sql<number>`count(*)::int` }).from(s.notifications).where(and(eq(s.notifications.userId, a.userId), isNull(s.notifications.readAt)));
    const cursor = new Date(now).toISOString();
    if (!since) return { cursor, full: true, unreadCount: unread, notifications: false, circles: [], games: [] };

    const from = new Date(new Date(since).getTime() - OVERLAP_MS);
    const mine = (await ctx.db.select({ id: s.groups.id }).from(s.groupMembers).innerJoin(s.groups, eq(s.groups.id, s.groupMembers.groupId))
      .where(and(eq(s.groupMembers.userId, a.userId), eq(s.groupMembers.status, 'active'), eq(s.groups.kind, 'circle'), isNull(s.groups.archivedAt)))).map((r) => r.id);
    const [note] = await ctx.db.select({ id: s.notifications.id }).from(s.notifications).where(and(eq(s.notifications.userId, a.userId), gt(s.notifications.createdAt, from))).orderBy(desc(s.notifications.createdAt)).limit(1);
    // Only games of circles this member is in now, and their own solo games.
    const games = await ctx.db.select({ id: s.gameSessions.id, circleId: s.gameSessions.circleId, status: s.gameSessions.status, roundIndex: s.gameSessions.roundIndex }).from(s.gameSessions)
      .where(and(gt(s.gameSessions.updatedAt, from), or(mine.length ? inArray(s.gameSessions.circleId, mine) : undefined, and(isNull(s.gameSessions.circleId), eq(s.gameSessions.hostId, a.userId))))).orderBy(desc(s.gameSessions.updatedAt)).limit(50);
    const circles = new Set(games.map((g) => g.circleId).filter((x): x is string => Boolean(x)));
    if (mine.length) {
      // Says only that something is new, never what or by whom: a pen-name post looks like any other.
      for (const r of await ctx.db.selectDistinct({ id: s.posts.groupId }).from(s.posts).where(and(inArray(s.posts.groupId, mine), gt(s.posts.createdAt, from), isNull(s.posts.channelId)))) circles.add(r.id!);
      for (const r of await ctx.db.selectDistinct({ id: s.ritualResponses.circleKey }).from(s.ritualResponses).where(and(inArray(s.ritualResponses.circleKey, mine), gt(s.ritualResponses.createdAt, from)))) circles.add(r.id);
      for (const r of await ctx.db.selectDistinct({ id: s.groupMembers.groupId }).from(s.groupMembers).where(and(inArray(s.groupMembers.groupId, mine), gt(s.groupMembers.createdAt, from)))) circles.add(r.id);
    }
    return { cursor, full: false, unreadCount: unread, notifications: Boolean(note), circles: [...circles], games };
  });
}
