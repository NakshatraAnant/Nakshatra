import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { and, eq, isNull } from 'drizzle-orm';
import * as s from '../../src/server/db/schema';
import { GAME_BY_KEY } from '../../src/shared/play/engine';
import { evaluateReferral } from '../../src/server/services/referrals';
import { makeApp, signup, type TestApp } from './harness';

/**
 * Simultaneous requests. On real PostgreSQL (TEST_DATABASE_URL) these truly overlap on separate connections; on the
 * embedded database they are queued, so only the PostgreSQL run proves the locks.
 */
type Member = Awaited<ReturnType<typeof signup>>;

describe('simultaneous requests', () => {
  let t: TestApp;
  beforeAll(async () => { t = await makeApp(); });
  afterAll(async () => { await t.close(); });
  const people = async (n: number, name: string, referralCode?: string) => { const out: Member[] = []; for (let i = 0; i < n; i++) out.push(await signup(t, `${name} ${i}`, { birth: false, referralCode })); return out; };
  async function circleOf(owner: Member, members: Member[]) {
    const id = (await owner.c.post('/api/v1/circles', { name: 'Race circle' })).circle.id as string;
    if (members.length) await t.ctx.db.insert(s.groupMembers).values(members.map((m) => ({ groupId: id, userId: m.userId, role: 'member' as const, status: 'active' as const })));
    return id;
  }
  const seats = async (id: string) => (await t.ctx.db.select().from(s.gameParticipants).where(and(eq(s.gameParticipants.sessionId, id), isNull(s.gameParticipants.leftAt)))).length;

  it('joins: a game never takes more players than it has seats', async () => {
    const def = Object.values(GAME_BY_KEY).filter((g) => g.minPlayers > 1).sort((a, b) => a.maxPlayers - b.maxPlayers)[0];
    const crowd = await people(def.maxPlayers + 4, 'Seat');
    const circle = await circleOf(crowd[0], crowd.slice(1));
    const id = (await crowd[0].c.post('/api/v1/play/sessions', { gameKey: def.key, circleId: circle })).session.id;
    const res = await Promise.all(crowd.slice(1).map((m) => m.c.req('POST', `/api/v1/play/sessions/${id}/join`, {})));
    expect(res.filter((r) => r.status === 200)).toHaveLength(def.maxPlayers - 1);
    expect(res.filter((r) => r.status === 400)).toHaveLength(4);
    expect(await seats(id)).toBe(def.maxPlayers);
  });

  it('events: a gathering never has more people than places', async () => {
    const crowd = await people(7, 'Place');
    const circle = await circleOf(crowd[0], crowd.slice(1));
    const [e] = await t.ctx.db.insert(s.events).values({ hostId: crowd[0].userId, groupId: circle, title: 'Small table', description: '', startsAt: new Date(Date.now() + 86400000), endsAt: new Date(Date.now() + 90000000), mode: 'online', capacity: 3 }).returning();
    const res = await Promise.all(crowd.map((m) => m.c.req('POST', `/api/v1/events/${e.id}/rsvp`, { status: 'going' })));
    expect(res.filter((r) => r.status === 200)).toHaveLength(3);
    expect(res.filter((r) => r.status === 409)).toHaveLength(4);
  });

  it('start and join together: everyone told they joined is in the game’s list of players', async () => {
    const crowd = await people(6, 'Start');
    const circle = await circleOf(crowd[0], crowd.slice(1));
    for (let round = 0; round < 4; round++) {
      const id = (await crowd[0].c.post('/api/v1/play/sessions', { gameKey: 'this_or_that', circleId: circle })).session.id;
      await crowd[1].c.post(`/api/v1/play/sessions/${id}/join`);
      const [start, ...joins] = await Promise.all([crowd[0].c.req('POST', `/api/v1/play/sessions/${id}/start`, {}), ...crowd.slice(2).map((m) => m.c.req('POST', `/api/v1/play/sessions/${id}/join`, {}))]);
      expect(start.status).toBe(200);
      const [row] = await t.ctx.db.select().from(s.gameSessions).where(eq(s.gameSessions.id, id));
      const listed = (row.state as { players: { userId: string }[] }).players.map((p) => p.userId).sort();
      const joined = [crowd[0], crowd[1], ...crowd.slice(2).filter((_, i) => joins[i].status === 200)].map((m) => m.userId).sort();
      expect(listed).toEqual(joined);
      await t.ctx.db.update(s.gameSessions).set({ status: 'abandoned' }).where(eq(s.gameSessions.id, id));
    }
  });

  it('opening games together never passes five live games; a double start starts once', async () => {
    const crowd = await people(8, 'Open');
    const circle = await circleOf(crowd[0], crowd.slice(1));
    const res = await Promise.all(crowd.map((m) => m.c.req('POST', '/api/v1/play/sessions', { gameKey: 'this_or_that', circleId: circle })));
    const ok = res.filter((r) => r.status === 200);
    expect(ok).toHaveLength(5);
    const id = ok[0].body.session.id;
    const host = crowd[res.indexOf(ok[0])];
    await crowd.find((m) => m !== host)!.c.post(`/api/v1/play/sessions/${id}/join`);
    const starts = await Promise.all([1, 2, 3].map(() => host.c.req('POST', `/api/v1/play/sessions/${id}/start`, {})));
    expect(starts.map((r) => r.status).sort()).toEqual([200, 400, 400]);
  });

  it('moves: the last answers arriving together close the round once and pay points once; two rematches meet in one lobby', async () => {
    const crowd = await people(4, 'Move');
    const circle = await circleOf(crowd[0], crowd.slice(1));
    const id = (await crowd[0].c.post('/api/v1/play/sessions', { gameKey: 'this_or_that', circleId: circle })).session.id;
    await Promise.all(crowd.slice(1).map((m) => m.c.post(`/api/v1/play/sessions/${id}/join`)));
    await crowd[0].c.post(`/api/v1/play/sessions/${id}/start`);
    const total = (await crowd[0].c.get(`/api/v1/play/sessions/${id}`)).session.totalRounds;
    for (let i = 0; i < total; i++) {
      const v = await crowd[0].c.get(`/api/v1/play/sessions/${id}`);
      expect(v.session.roundIndex).toBe(i);
      const optionId = v.round.options[0].id;
      const res = await Promise.all(crowd.map((m) => m.c.req('POST', `/api/v1/play/sessions/${id}/submit`, { payload: { optionId } })));
      expect(res.map((r) => r.status)).toEqual([200, 200, 200, 200]);
    }
    const end = await crowd[0].c.get(`/api/v1/play/sessions/${id}`);
    expect(end.session.status).toBe('completed');
    expect(end.history).toHaveLength(total);
    for (const m of crowd) expect((await t.ctx.db.select().from(s.xpLedger).where(and(eq(s.xpLedger.userId, m.userId), eq(s.xpLedger.rule, 'game_completed'))))).toHaveLength(1);
    const again = await Promise.all([crowd[1], crowd[2]].map((m) => m.c.post(`/api/v1/play/sessions/${id}/rematch`)));
    expect(new Set(again.map((r) => r.session.id)).size).toBe(1);
    expect(await seats(again[0].session.id)).toBe(2);
  });

  it('invites: uses never pass the limit, and one person tapping twice joins once', async () => {
    const [owner, ...friends] = await people(7, 'Invite');
    const circle = await circleOf(owner, []);
    const { token, invite } = await owner.c.post(`/api/v1/circles/${circle}/invites`);
    await t.ctx.db.update(s.circleInvites).set({ maxUses: 3 }).where(eq(s.circleInvites.id, invite.id));
    const twice = await Promise.all([1, 2, 3].map(() => friends[0].c.req('POST', `/api/v1/circle-invites/${token}/accept`, {})));
    expect(twice.every((r) => r.status === 200)).toBe(true);
    expect(twice.filter((r) => r.body.joined)).toHaveLength(1);
    const res = await Promise.all(friends.slice(1).map((m) => m.c.req('POST', `/api/v1/circle-invites/${token}/accept`, {})));
    expect(res.filter((r) => r.status === 200)).toHaveLength(2);
    expect(res.filter((r) => r.status === 410)).toHaveLength(3);
    expect((await t.ctx.db.select().from(s.circleInvites).where(eq(s.circleInvites.id, invite.id)))[0].uses).toBe(3);
  });

  it('referrals: friends becoming active together never pass the monthly cap', async () => {
    const [referrer] = await people(1, 'Referrer');
    const [{ code }] = await t.ctx.db.select({ code: s.users.referralCode }).from(s.users).where(eq(s.users.id, referrer.userId));
    await t.ctx.db.insert(s.platformSettings).values({ key: 'referral_monthly_cap', value: 2 as never }).onConflictDoUpdate({ target: s.platformSettings.key, set: { value: 2 as never } });
    const friends = await people(6, 'Referred', code);
    for (const f of friends) {
      await t.ctx.db.insert(s.assessmentResults).values({ userId: f.userId, version: 'personality-v2', answers: {}, scores: {}, archetypeKey: 'steady_signal', confidence: 'medium' });
      await t.ctx.db.insert(s.ritualResponses).values({ userId: f.userId, ritualKey: 'daily_thought', periodKey: 'race', circleKey: '', promptId: 'p', payload: {} });
    }
    // Twice each, as when two of a friend's actions finish at the same moment.
    const out = await Promise.all([...friends, ...friends].map((f) => evaluateReferral(t.ctx, t.ctx.db, f.userId)));
    expect(out).not.toContain('none');
    const rows = await t.ctx.db.select().from(s.referrals).where(eq(s.referrals.referrerId, referrer.userId));
    expect(rows.filter((r) => r.status === 'approved')).toHaveLength(2);
    expect(await t.ctx.db.select().from(s.xpLedger).where(and(eq(s.xpLedger.userId, referrer.userId), eq(s.xpLedger.rule, 'referral_activated')))).toHaveLength(2);
  });

  it('claims: a quest or season reward claimed several times at once is paid once', async () => {
    const [m] = await people(1, 'Claim');
    await m.c.post('/api/v1/vibe', { mood: (await import('../../src/shared/progression')).VIBES[0] });
    const p = await m.c.get('/api/v1/progress');
    const before = await t.ctx.db.select().from(s.xpLedger).where(eq(s.xpLedger.userId, m.userId));
    const ready = (p.quests as { key: string; done?: boolean; claimable?: boolean }[]).find((q) => q.claimable);
    expect(ready).toBeTruthy();
    const res = await Promise.all([1, 2, 3, 4].map(() => m.c.req('POST', `/api/v1/quests/${ready!.key}/claim`, {})));
    expect(res.some((r) => r.status === 200)).toBe(true);
    const after = await t.ctx.db.select().from(s.xpLedger).where(eq(s.xpLedger.userId, m.userId));
    expect(after.length - before.length).toBe(1);
  });
});
