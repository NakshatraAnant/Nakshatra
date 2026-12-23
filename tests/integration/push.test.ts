import { generateKeyPairSync } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import * as s from '../../src/server/db/schema';
import { loadConfig } from '../../src/server/config';
import { deliverPush, fcmTransport, queueRitualReminders, quietUntil, setPushTransport, type PushMessage, type PushResult } from '../../src/server/services/push';
import { runRetention } from '../../src/server/services/scheduler';
import { makeApp, signup, type TestApp } from './harness';

const ACCOUNT = JSON.stringify({ project_id: 'p', client_email: 'x@p.iam.gserviceaccount.com', private_key: 'k' });
/** The next time it is this hour (UTC) or, when that is nearly a day off, two hours later: always less than a day away. */
const next = (hour: number): Date => {
  const d = new Date(); d.setUTCHours(hour, 0, 0, 0);
  if (d.getTime() < Date.now() + 120_000) d.setUTCDate(d.getUTCDate() + 1);
  return d.getTime() > Date.now() + 22 * 3600_000 ? next(hour + 2) : d;
};
const NOON = next(6); // 11:30 or 13:30 in India, outside quiet hours
const NIGHT = next(18); // 23:30 or 01:30 in India, inside them
const DAY = new Date('2030-03-05T06:00:00Z');

let t: TestApp;
let sent: PushMessage[] = [];
let answer: PushResult = 'sent';
beforeAll(async () => {
  t = await makeApp({ PUSH_PROVIDER: 'fcm', FCM_SERVICE_ACCOUNT: ACCOUNT });
  setPushTransport(async (m) => { sent.push(m); return answer; });
});
afterAll(async () => { setPushTransport(null); await t.close(); });
beforeEach(async () => { sent = []; answer = 'sent'; await t.ctx.db.delete(s.pushOutbox); });

let phones = 0;
/** A member whose phone app is signed in and registered. */
async function withPhone(name: string, locale: 'en' | 'hi' = 'en') {
  const m = await signup(t, name, { birth: false });
  const call = (method: 'POST' | 'DELETE' | 'GET', url: string, body?: unknown, auth?: string) => t.app.inject({
    method, url, payload: body as object, headers: { cookie: 'nk_csrf=x', 'x-csrf-token': 'x', ...(auth ? { cookie: '', authorization: `Bearer ${auth}` } : {}) } });
  const login = await call('POST', '/api/v1/auth/login', { email: m.email, password: m.password, client: 'app', deviceName: 'Test phone' });
  const bearer = login.json().session.token as string;
  const token = `fcm-token-${phones++}-${'x'.repeat(30)}`;
  const reg = await call('POST', '/api/v1/push/devices', { token, platform: 'android', locale, timezone: 'Asia/Kolkata' }, bearer);
  expect(reg.json()).toEqual({ registered: true });
  await t.ctx.db.delete(s.pushOutbox).where(eq(s.pushOutbox.userId, m.userId));
  return { ...m, token, bearer, call };
}
type Member = Awaited<ReturnType<typeof withPhone>>;
async function circleOf(a: Member, ...others: Member[]) {
  const id = (await a.c.post('/api/v1/circles', { name: 'Secret Circle Name' })).circle.id as string;
  for (const o of others) await o.c.post(`/api/v1/circle-invites/${(await a.c.post(`/api/v1/circles/${id}/invites`)).code}/accept`);
  await t.ctx.db.delete(s.pushOutbox);
  return id;
}
const queue = (userId: string) => t.ctx.db.select().from(s.pushOutbox).where(eq(s.pushOutbox.userId, userId));

describe('push notifications', () => {
  it('says nothing about people, circles, pen names or what was written', async () => {
    const [a, b] = [await withPhone('Asha Realname'), await withPhone('Bela Realname', 'hi')];
    const circle = await circleOf(a, b);
    await a.c.patch('/api/v1/identity/me', { pseudonym: 'Velvet Otter' });
    const post = (await a.c.post('/api/v1/posts', { kind: 'confession', body: 'my private words', visibility: 'group', groupId: circle, pseudonymous: true })).post.id;
    const first = (await b.c.post(`/api/v1/posts/${post}/comments`, { body: 'reader words' })).comment.id;
    await a.c.post(`/api/v1/posts/${post}/comments`, { body: 'answer words', parentId: first });
    await a.c.post('/api/v1/play/sessions', { gameKey: 'this_or_that', circleId: circle });
    await deliverPush(t.ctx, NOON);
    expect(sent.map((m) => m.token).sort()).toEqual([a.token, b.token].sort());
    const all = JSON.stringify([sent, (await t.ctx.db.select().from(s.pushOutbox)).map(({ userId: _recipient, ...rest }) => rest)]);
    for (const secret of ['Realname', 'Velvet', 'Otter', 'Secret Circle', 'words', a.userId, a.handle]) expect(all).not.toContain(secret);
    // Two different things for Bela became one message, in Hindi.
    expect(sent.find((m) => m.token === b.token)).toMatchObject({ title: 'नक्षत्र में नया', link: '/notifications' });
    // In the app, the pen-name author's reply is announced by pen name only.
    const inApp = (await b.c.get('/api/v1/notifications')).notifications;
    expect(inApp[0]).toBeDefined();
    const reply = inApp.find((n: { title: string }) => n.title.includes('replied to you'));
    expect(reply.title).toBe('Velvet Otter replied to you');
    expect(JSON.stringify(reply)).not.toContain('Realname');
    expect(JSON.stringify(reply)).not.toContain(a.userId);
  });

  it('waits for the morning, except for security alerts', async () => {
    const [a, b] = [await withPhone('Night A'), await withPhone('Night B')];
    await a.c.post('/api/v1/play/sessions', { gameKey: 'this_or_that', circleId: await circleOf(a, b) });
    await b.call('POST', '/api/v1/auth/change-password', { currentPassword: b.password, newPassword: 'another-horse-battery' }, b.bearer);
    await deliverPush(t.ctx, NIGHT);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ token: b.token, kind: 'security' });
    const [held] = (await queue(b.userId)).filter((r) => r.kind === 'game_open');
    expect(held.status).toBe('queued');
    expect(held.dueAt.toISOString().slice(11)).toBe('02:30:00.000Z'); // 08:00 in India
    expect(held.dueAt.getTime() - NIGHT.getTime()).toBeLessThan(10 * 3600_000);
  });

  it('knows where quiet hours end in any time zone', () => {
    expect(quietUntil(DAY, 'Asia/Kolkata')).toBeNull();
    expect(quietUntil(new Date('2030-03-05T22:00:00Z'), 'Asia/Kolkata')?.toISOString()).toBe('2030-03-06T02:30:00.000Z');
    expect(quietUntil(DAY, 'America/New_York')?.toISOString()).toBe('2030-03-05T13:00:00.000Z');
    expect(quietUntil(DAY, 'Not/AZone')).toBeNull();
    expect(quietUntil(DAY, 'Asia/Kolkata', '11:00', '12:00')?.toISOString()).toBe('2030-03-05T06:30:00.000Z');
  });

  it('drops news that is over, and never sends the same message twice when two servers deliver together', async () => {
    const [a, b] = [await withPhone('Over A'), await withPhone('Over B')];
    const circle = await circleOf(a, b);
    const one = (await a.c.post('/api/v1/play/sessions', { gameKey: 'this_or_that', circleId: circle })).session.id;
    await t.ctx.db.update(s.gameSessions).set({ status: 'abandoned' }).where(eq(s.gameSessions.id, one));
    await deliverPush(t.ctx, NOON);
    expect(sent).toHaveLength(0);
    expect((await queue(b.userId))[0].status).toBe('dropped');
    const two = (await a.c.post('/api/v1/play/sessions', { gameKey: 'this_or_that', circleId: circle })).session.id;
    await Promise.all([deliverPush(t.ctx, NOON), deliverPush(t.ctx, NOON), deliverPush(t.ctx, NOON)]);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ token: b.token, link: `/play/${two}`, kind: 'game_open' });
  });

  it('forgets a phone that is gone, retries one that is not, and stops at sign-out', async () => {
    const [a, b] = [await withPhone('Gone A'), await withPhone('Gone B')];
    const circle = await circleOf(a, b);
    const open = async () => (await a.c.post('/api/v1/play/sessions', { gameKey: 'this_or_that', circleId: circle })).session.id;
    await open();
    answer = 'retry';
    await deliverPush(t.ctx, NOON);
    const [again] = await queue(b.userId);
    expect(again).toMatchObject({ status: 'queued', attempts: 1 });
    expect(again.dueAt.getTime()).toBeGreaterThan(NOON.getTime());
    answer = 'gone';
    await deliverPush(t.ctx, new Date(NOON.getTime() + 600_000));
    expect(await t.ctx.db.select().from(s.pushDevices).where(eq(s.pushDevices.userId, b.userId))).toHaveLength(0);
    // With no phone left, nothing is queued at all.
    await t.ctx.db.delete(s.pushOutbox);
    await open();
    expect(await queue(b.userId)).toHaveLength(0);

    answer = 'sent'; sent = [];
    const c = await withPhone('Gone C');
    await c.c.post(`/api/v1/circle-invites/${(await a.c.post(`/api/v1/circles/${circle}/invites`)).code}/accept`);
    await open();
    expect((await queue(c.userId)).length).toBeGreaterThan(0);
    await c.call('POST', '/api/v1/auth/logout', {}, c.bearer);
    await deliverPush(t.ctx, NOON);
    expect(sent.filter((m) => m.token === c.token)).toHaveLength(0);
    await runRetention(t.ctx);
    expect(await t.ctx.db.select().from(s.pushDevices).where(eq(s.pushDevices.userId, c.userId))).toHaveLength(0);
  });

  it('respects choices, keeps them when a second phone registers, and never answers with a token', async () => {
    const [a, b] = [await withPhone('Choice A'), await withPhone('Choice B')];
    const circle = await circleOf(a, b);
    await b.c.put('/api/v1/notification-preferences', { preferences: [{ category: 'games', inApp: true, email: false, push: false }] });
    await b.call('POST', '/api/v1/push/devices', { token: `${b.token}-new`, platform: 'android' }, b.bearer);
    await a.c.post('/api/v1/play/sessions', { gameKey: 'this_or_that', circleId: circle });
    expect(await queue(b.userId)).toHaveLength(0);
    const prefs = await b.c.get('/api/v1/notification-preferences');
    expect(prefs).toMatchObject({ pushAvailable: true, settings: { pushQuiet: true, ritualReminderAt: null } });
    expect(prefs.preferences.find((p: { category: string }) => p.category === 'circles').push).toBe(true);
    const exported = JSON.stringify(await b.c.post('/api/v1/privacy/export'));
    expect(exported).toContain('phonesWithNotifications');
    expect(exported).not.toContain('fcm-token');
    // A browser session cannot register a phone.
    expect((await b.c.req('POST', '/api/v1/push/devices', { token: 'z'.repeat(40), platform: 'android' })).status).toBe(400);
  });

  it('sends nothing between people who blocked each other', async () => {
    const [a, b] = [await withPhone('Block A'), await withPhone('Block B')];
    const circle = await circleOf(a, b);
    await b.c.post(`/api/v1/blocks/${a.userId}`);
    await a.c.post('/api/v1/play/sessions', { gameKey: 'this_or_that', circleId: circle });
    expect(await queue(b.userId)).toHaveLength(0);
    expect(JSON.stringify(await b.c.get('/api/v1/notifications'))).not.toContain('Block A');
  });

  it('reminds once a day, only when asked, and not after the prompt was answered', async () => {
    const [a, b] = [await withPhone('Ritual A'), await withPhone('Ritual B')];
    expect(await queueRitualReminders(t.ctx, DAY)).toBe(0);
    for (const m of [a, b]) await m.c.put('/api/v1/notification-preferences', { settings: { ritualReminderAt: '11:15' } });
    await t.ctx.db.insert(s.ritualResponses).values({ userId: b.userId, ritualKey: 'daily_thought', periodKey: '2030-03-05', promptId: 'x', payload: { text: 'done' } });
    expect(await queueRitualReminders(t.ctx, DAY)).toBe(1);
    expect(await queueRitualReminders(t.ctx, DAY)).toBe(0);
    expect(await queue(a.userId)).toMatchObject([{ kind: 'ritual', link: '/today' }]);
    expect(await queueRitualReminders(t.ctx, new Date('2030-03-06T18:00:00Z'))).toBe(0); // hours late: skipped
  });

  it('signs in to Firebase and reads its answers', async () => {
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } });
    const calls: { url: string; body: string; auth?: string }[] = [];
    let reply = () => new Response('{}', { status: 200 });
    const fake = (async (url: string, init: RequestInit) => {
      calls.push({ url: String(url), body: String(init.body), auth: (init.headers as Record<string, string> | undefined)?.authorization });
      return String(url).includes('oauth2') ? Response.json({ access_token: 'at', expires_in: 3600 }) : reply();
    }) as unknown as typeof fetch;
    const send = fcmTransport({ project_id: 'demo', client_email: 'svc@demo.test', private_key: privateKey }, fake);
    const m = { token: 'tok', title: 'T', body: 'B', link: '/play', kind: 'games' };
    expect(await send(m)).toBe('sent');
    expect(await send(m)).toBe('sent');
    expect(calls.filter((c) => c.url.includes('oauth2'))).toHaveLength(1); // the access token is reused
    expect(calls[1]).toMatchObject({ url: 'https://fcm.googleapis.com/v1/projects/demo/messages:send', auth: 'Bearer at' });
    expect(JSON.parse(calls[1].body).message).toMatchObject({ token: 'tok', data: { link: '/play' }, android: { notification: { visibility: 'PRIVATE' } } });
    reply = () => Response.json({ error: { status: 'NOT_FOUND', details: [{ errorCode: 'UNREGISTERED' }] } }, { status: 404 });
    expect(await send(m)).toBe('gone');
    reply = () => Response.json({ error: { status: 'UNAVAILABLE' } }, { status: 503 });
    expect(await send(m)).toBe('retry');
  });

  it('refuses to start with a missing Firebase key, without printing what was set', () => {
    expect(() => loadConfig({ NODE_ENV: 'development', PUSH_PROVIDER: 'fcm' })).toThrow(/FCM_SERVICE_ACCOUNT/);
    try { loadConfig({ NODE_ENV: 'development', PUSH_PROVIDER: 'fcm', FCM_SERVICE_ACCOUNT: 'super-secret' }); } catch (e) { expect(String(e)).not.toContain('super-secret'); }
  });
});
