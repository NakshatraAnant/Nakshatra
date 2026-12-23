import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import * as s from '../../src/server/db/schema';
import { totp } from '../../src/server/lib/crypto';
import { Client, makeApp, signup, type TestApp } from './harness';

/** A phone: no cookies, a bearer token once signed in, and never a CSRF token after that. */
export class Phone {
  token: string | null = null;
  constructor(private t: TestApp) {}
  async req(method: string, url: string, body?: unknown, headers: Record<string, string> = {}) {
    const res = await this.t.app.inject({
      method: method as never, url,
      headers: { ...(this.token ? { authorization: `Bearer ${this.token}` } : { cookie: 'nk_csrf=phone-csrf-value', 'x-csrf-token': 'phone-csrf-value' }), ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...headers },
      payload: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.statusCode, headers: res.headers, raw: res.body, body: (() => { try { return JSON.parse(res.body); } catch { return res.body; } })() };
  }
  async login(email: string, password: string, extra: Record<string, unknown> = {}) {
    const r = await this.req('POST', '/api/v1/auth/login', { email, password, client: 'app', deviceName: 'Pixel 9a', ...extra });
    if (r.body.session) this.token = r.body.session.token;
    return r;
  }
}

describe('app sign-in with a bearer token', () => {
  let t: TestApp;
  beforeAll(async () => { t = await makeApp(); });
  afterAll(async () => { await t.close(); });

  it('returns a token instead of a cookie, and the token works for reads and writes without a CSRF token', async () => {
    const u = await signup(t, 'Phone Asha', { birth: false });
    const p = new Phone(t);
    const r = await p.login(u.email, u.password);
    expect(r.status).toBe(200);
    expect(p.token).toMatch(/^nka_/);
    expect(String(r.headers['set-cookie'] ?? '')).not.toContain('nk_session');
    const [row] = await t.ctx.db.select().from(s.sessions).where(eq(s.sessions.client, 'app'));
    expect(JSON.stringify(row)).not.toContain(p.token!); // stored only as a hash
    expect((await p.req('GET', '/api/v1/auth/me')).body.user.id).toBe(u.userId);
    expect((await p.req('POST', '/api/v1/posts', { kind: 'thought', body: 'From my phone', visibility: 'followers' })).status).toBe(200);
  });

  it('sign-up from the app also returns a token', async () => {
    const p = new Phone(t);
    const r = await p.req('POST', '/api/v1/auth/signup', { email: `app${Date.now()}@example.test`, password: 'correct-horse-battery', displayName: 'New Phone', confirmAdult: true, acceptTerms: true, client: 'app' });
    expect(r.status).toBe(201);
    expect(r.body.session.token).toMatch(/^nka_/);
    expect(String(r.headers['set-cookie'] ?? '')).not.toContain('nk_session');
  });

  it('every mix of cookie, bearer token and CSRF token', async () => {
    const u = await signup(t, 'Mix Mira', { birth: false });
    const p = new Phone(t);
    await p.login(u.email, u.password);
    const session = u.c.cookies.get('nk_session')!;
    const csrf = u.c.cookies.get('nk_csrf')!;
    const write = (headers: Record<string, string>) => t.app.inject({ method: 'POST', url: '/api/v1/notifications/read', headers: { 'content-type': 'application/json', ...headers }, payload: '{"all":true}' }).then((r) => [r.statusCode, r.json().error?.code ?? 'ok']);
    const bearer = `Bearer ${p.token}`;
    // Nothing, or only a CSRF pair: not signed in.
    expect(await write({})).toEqual([403, 'csrf_failed']);
    expect(await write({ cookie: `nk_csrf=${csrf}`, 'x-csrf-token': csrf })).toEqual([401, 'unauthorized']);
    // Cookie: needs the CSRF token.
    expect(await write({ cookie: `nk_session=${session}` })).toEqual([403, 'csrf_failed']);
    expect(await write({ cookie: `nk_session=${session}; nk_csrf=${csrf}`, 'x-csrf-token': 'wrong' })).toEqual([403, 'csrf_failed']);
    expect(await write({ cookie: `nk_session=${session}; nk_csrf=${csrf}`, 'x-csrf-token': csrf })).toEqual([200, 'ok']);
    // Bearer: no CSRF token needed, and a CSRF cookie alone does not matter.
    expect(await write({ authorization: bearer })).toEqual([200, 'ok']);
    expect(await write({ authorization: bearer, cookie: `nk_csrf=${csrf}` })).toEqual([200, 'ok']);
    // Both identities: refused, with or without a valid CSRF token.
    expect(await write({ authorization: bearer, cookie: `nk_session=${session}` })).toEqual([400, 'mixed_credentials']);
    expect(await write({ authorization: bearer, cookie: `nk_session=${session}; nk_csrf=${csrf}`, 'x-csrf-token': csrf })).toEqual([400, 'mixed_credentials']);
    // A made-up bearer token next to a real cookie must not switch the CSRF check off.
    expect((await write({ authorization: 'Bearer nka_fake', cookie: `nk_session=${session}` }))[0]).toBe(400);
    expect(await write({ authorization: 'Bearer nka_fake' })).toEqual([401, 'invalid_token']);
    // Neither kind of secret works in the other's place.
    expect(await write({ authorization: `Bearer ${session}` })).toEqual([401, 'invalid_token']);
    expect(await write({ cookie: `nk_session=${p.token}; nk_csrf=${csrf}`, 'x-csrf-token': csrf })).toEqual([401, 'unauthorized']);
    // Other schemes are not bearer tokens, so the normal rules apply.
    expect(await write({ authorization: 'Basic abc' })).toEqual([403, 'csrf_failed']);
  });

  it('rotation: the old token survives a lost reply, then ends once the new one is used', async () => {
    const u = await signup(t, 'Rotate Ravi', { birth: false });
    const p = new Phone(t);
    await p.login(u.email, u.password);
    const old = p.token!;
    const lost = await p.req('POST', '/api/v1/auth/token/rotate', {}); // reply "lost": the phone still has the old token
    expect((await p.req('GET', '/api/v1/auth/me')).status).toBe(200);
    const second = await p.req('POST', '/api/v1/auth/token/rotate', {});
    expect(second.status).toBe(200);
    // The token from the lost reply was replaced and is dead.
    p.token = lost.body.session.token;
    expect((await p.req('GET', '/api/v1/auth/me')).status).toBe(401);
    p.token = second.body.session.token;
    expect((await p.req('GET', '/api/v1/auth/me')).status).toBe(200);
    const [row] = await t.ctx.db.select().from(s.sessions).where(eq(s.sessions.userId, u.userId)).then((rows) => rows.filter((r) => r.client === 'app'));
    expect(row.previousExpiresAt!.getTime()).toBeLessThan(Date.now() + 61_000);
    await t.ctx.db.update(s.sessions).set({ previousExpiresAt: new Date(Date.now() - 1) }).where(eq(s.sessions.id, row.id));
    p.token = old;
    expect((await p.req('GET', '/api/v1/auth/me')).status).toBe(401);
    // Browsers have nothing to rotate.
    expect((await u.c.req('POST', '/api/v1/auth/token/rotate', {})).status).toBe(400);
  });

  it('lists the phone, signs it out from the web, and signs out everywhere', async () => {
    const u = await signup(t, 'Sessions Sana', { birth: false });
    const [a, b] = [new Phone(t), new Phone(t)];
    await a.login(u.email, u.password);
    await b.login(u.email, u.password, { deviceName: 'Redmi 12' });
    const list = (await u.c.get('/api/v1/auth/sessions')).sessions as { id: string; client: string; deviceName: string | null; current: boolean }[];
    expect(list.map((x) => x.deviceName).filter(Boolean).sort()).toEqual(['Pixel 9a', 'Redmi 12']);
    await u.c.del(`/api/v1/auth/sessions/${list.find((x) => x.deviceName === 'Redmi 12')!.id}`);
    expect((await b.req('GET', '/api/v1/auth/me')).status).toBe(401);
    expect((await a.req('POST', '/api/v1/auth/logout-all', { keepCurrent: true })).body.ended).toBe(1);
    expect((await a.req('GET', '/api/v1/auth/me')).status).toBe(200);
    expect((await u.c.get('/api/v1/auth/me')).user).toBeNull();
    expect((await a.req('POST', '/api/v1/auth/logout-all', {})).status).toBe(200);
    expect((await a.req('GET', '/api/v1/auth/me')).status).toBe(401);
  });

  it('signing out here ends only this phone; a password change ends the others', async () => {
    const u = await signup(t, 'Logout Lila', { birth: false });
    const [a, b] = [new Phone(t), new Phone(t)];
    await a.login(u.email, u.password);
    await b.login(u.email, u.password);
    await a.req('POST', '/api/v1/auth/logout', {});
    expect((await a.req('GET', '/api/v1/auth/me')).status).toBe(401);
    expect((await b.req('GET', '/api/v1/auth/me')).status).toBe(200);
    await u.c.post('/api/v1/auth/change-password', { currentPassword: u.password, newPassword: 'another-long-password' });
    expect((await b.req('GET', '/api/v1/auth/me')).status).toBe(401);
  });

  it('two-step verification and recovery codes work from the app; no token is given before the second step', async () => {
    const u = await signup(t, 'Mfa Meera', { birth: false });
    const { secret } = await u.c.post('/api/v1/auth/mfa/setup');
    const { recoveryCodes } = await u.c.post('/api/v1/auth/mfa/enable', { code: totp(secret) });
    const p = new Phone(t);
    const first = await p.login(u.email, u.password);
    expect(first.body).toEqual({ mfaRequired: true });
    expect(p.token).toBeNull();
    expect((await p.login(u.email, u.password, { totp: '000000' })).status).toBe(401);
    expect((await p.login(u.email, u.password, { totp: totp(secret) })).body.session.token).toMatch(/^nka_/);
    const q = new Phone(t);
    expect((await q.login(u.email, u.password, { recoveryCode: recoveryCodes[0] })).status).toBe(200);
    expect((await q.req('GET', '/api/v1/auth/me')).body.user.mfaEnabled).toBe(true);
    const again = new Phone(t);
    expect((await again.login(u.email, u.password, { recoveryCode: recoveryCodes[0] })).status).toBe(401);
  });

  it('a suspended member and a disabled module are refused with a bearer token too', async () => {
    const u = await signup(t, 'Paused Pia', { birth: false });
    const p = new Phone(t);
    await p.login(u.email, u.password);
    await t.ctx.db.update(s.featureFlags).set({ enabled: false }).where(eq(s.featureFlags.key, 'journal'));
    expect((await p.req('GET', '/api/v1/journal')).body.error.code).toBe('module_disabled');
    await t.ctx.db.update(s.featureFlags).set({ enabled: true }).where(eq(s.featureFlags.key, 'journal'));
    await t.ctx.db.update(s.users).set({ status: 'suspended' }).where(eq(s.users.id, u.userId));
    expect((await p.req('GET', '/api/v1/circles')).body.error.code).toBe('account_suspended');
  });
});

describe('safe retries', () => {
  let t: TestApp;
  beforeAll(async () => { t = await makeApp(); });
  afterAll(async () => { await t.close(); });
  const KEY = { 'idempotency-key': 'retry-key-0123456789' };

  it('the same key returns the first answer and writes once, even when sent at the same moment', async () => {
    const u = await signup(t, 'Retry Rhea', { birth: false });
    const body = { kind: 'thought', body: 'Sent twice by a bad network', visibility: 'followers' };
    const send = () => u.c.req('POST', '/api/v1/posts', body, { headers: KEY });
    const together = await Promise.all([send(), send(), send()]);
    expect(together.filter((r) => r.status === 200).length).toBeGreaterThan(0);
    expect(together.every((r) => r.status === 200 || r.status === 409)).toBe(true);
    const later = await send();
    expect(later.status).toBe(200);
    expect(later.body.post.id).toBe(together.find((r) => r.status === 200)!.body.post.id);
    expect(await t.ctx.db.select().from(s.posts).where(eq(s.posts.authorId, u.userId))).toHaveLength(1);
    // Kept encrypted: the stored answer does not contain the post.
    expect(JSON.stringify(await t.ctx.db.select().from(s.requestKeys))).not.toContain('bad network');
  });

  it('a different request with the same key is refused, another member may use the same key, and errors are not remembered', async () => {
    const [a, b] = [await signup(t, 'Key A', { birth: false }), await signup(t, 'Key B', { birth: false })];
    const post = (u: typeof a, body: string) => u.c.req('POST', '/api/v1/posts', { kind: 'thought', body, visibility: 'followers' }, { headers: KEY });
    expect((await post(a, 'one')).status).toBe(200);
    expect((await post(a, 'two')).status).toBe(422);
    expect((await post(b, 'one')).status).toBe(200);
    expect(await t.ctx.db.select().from(s.posts).where(eq(s.posts.authorId, b.userId))).toHaveLength(1);
    const bad = { headers: { 'idempotency-key': 'failed-key-0123456789' } };
    expect((await a.c.req('POST', '/api/v1/circles', { name: 'x' }, bad)).status).toBe(400);
    expect((await a.c.req('POST', '/api/v1/circles', { name: 'Proper name' }, bad)).status).toBe(200);
    expect((await a.c.req('POST', '/api/v1/circles', { name: 'Name' }, { headers: { 'idempotency-key': 'short' } })).status).toBe(400);
  });
});

describe('mobile configuration and changes', () => {
  let t: TestApp;
  beforeAll(async () => { t = await makeApp({ ANDROID_CERT_SHA256: Array(32).fill('AB').join(':'), SUPPORT_EMAIL: 'help@example.test' }); });
  afterAll(async () => { await t.close(); });

  it('is public, names only version 1 modules, and says nothing about payments', async () => {
    const c = new Client(t.app);
    const cfg = await c.get('/api/v1/mobile/config');
    expect(Object.keys(cfg.modules).sort()).toEqual(['astrology', 'circles', 'journal', 'people', 'play']);
    expect(cfg.support.email).toBe('help@example.test');
    expect(JSON.stringify(cfg)).not.toMatch(/pay|price|shop|dating/i);
    const links = await c.get('/.well-known/assetlinks.json');
    expect(links[0].target.package_name).toBe('in.nakshatra.app');
  });

  it('names what changed since the cursor, only for circles the member is in', async () => {
    const [a, b, outsider] = [await signup(t, 'Change A', { birth: false }), await signup(t, 'Change B', { birth: false }), await signup(t, 'Outsider', { birth: false })];
    const circle = (await a.c.post('/api/v1/circles', { name: 'Change circle' })).circle.id;
    const { code } = await a.c.post(`/api/v1/circles/${circle}/invites`);
    await b.c.post(`/api/v1/circle-invites/${code}/accept`);
    // Move everything so far out of the overlap window.
    const old = new Date(Date.now() - 60_000);
    await t.ctx.db.update(s.groupMembers).set({ createdAt: old });
    await t.ctx.db.update(s.notifications).set({ createdAt: old });
    const { cursor } = await b.c.get('/api/v1/changes');
    expect(await b.c.get(`/api/v1/changes?since=${cursor}`)).toMatchObject({ notifications: false, circles: [], games: [] });
    const game = (await a.c.post('/api/v1/play/sessions', { gameKey: 'this_or_that', circleId: circle })).session.id;
    const seen = await b.c.get(`/api/v1/changes?since=${cursor}`);
    expect(seen).toMatchObject({ notifications: true, circles: [circle], games: [{ id: game, status: 'lobby' }] });
    expect(await outsider.c.get(`/api/v1/changes?since=${cursor}`)).toMatchObject({ circles: [], games: [] });
  });

  it('pages through a list without missing or repeating rows that share a timestamp', async () => {
    const m = await signup(t, 'Pager', { birth: false });
    const same = new Date();
    const rows = await t.ctx.db.insert(s.notifications).values(Array.from({ length: 7 }, (_, i) => ({ userId: m.userId, category: 'system', title: `n${i}`, createdAt: same }))).returning({ id: s.notifications.id });
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const page: { notifications: { id: string }[]; nextCursor: string | null } = await m.c.get(`/api/v1/notifications?limit=3${cursor ? `&cursor=${cursor}` : ''}`);
      seen.push(...page.notifications.map((n) => n.id));
      cursor = page.nextCursor;
    } while (cursor);
    expect(new Set(seen).size).toBe(seen.length);
    expect(rows.every((r) => seen.includes(r.id))).toBe(true);
    // Someone else's row as a cursor only ever pages through your own list.
    const other = await signup(t, 'Other pager', { birth: false });
    const peek = await other.c.get(`/api/v1/notifications?cursor=${rows[0].id}`);
    expect(peek.notifications.every((n: { userId: string }) => n.userId === other.userId)).toBe(true);
    for (const path of ['play/sessions', 'journal', `users/${m.userId}/posts`]) expect(await m.c.get(`/api/v1/${path}?cursor=${rows[0].id}`)).toMatchObject({ nextCursor: null });
  });

  it('counts what an app member uses only after they say yes, and stops when they say no', async () => {
    const m = await signup(t, 'Uncounted', { birth: false });
    const phone = new Phone(t);
    await phone.login(m.email, m.password);
    const counted = async () => (await t.ctx.db.select().from(s.analyticsEvents).where(eq(s.analyticsEvents.userId, m.userId))).length;
    const before = await counted();
    const post = (n: number) => phone.req('POST', '/api/v1/posts', { kind: 'thought', body: `counted ${n}`, visibility: 'public' });
    expect((await post(1)).status).toBe(200);
    expect(await counted()).toBe(before);
    await phone.req('POST', '/api/v1/consents', { purpose: 'analytics', granted: true });
    await post(2);
    const after = await counted();
    expect(after).toBeGreaterThan(before);
    await phone.req('POST', '/api/v1/consents', { purpose: 'analytics', granted: false });
    await post(3);
    expect(await counted()).toBe(after);
  });

  it('keeps the feed still while someone scrolls', async () => {
    const m = await signup(t, 'Scroller', { birth: false });
    const post = (n: number) => m.c.post('/api/v1/posts', { kind: 'thought', body: `scroll ${n}`, visibility: 'followers' });
    for (let i = 0; i < 4; i++) await post(i);
    const first = await m.c.get('/api/v1/feed?mode=chronological&limit=2');
    await post(99);
    const second = await m.c.get(`/api/v1/feed?mode=chronological&limit=2&offset=2&asOf=${encodeURIComponent(first.asOf)}`);
    const ids = [...first.posts, ...second.posts].map((p: { id: string }) => p.id);
    expect(new Set(ids).size).toBe(4);
  });

  it('invite codes: readable, any case or spacing, stored only as a hash, and never written to the logs', async () => {
    const { logUrl } = await import('../../src/server/app');
    const [a, b] = [await signup(t, 'Code A', { birth: false }), await signup(t, 'Code B', { birth: false })];
    const circle = (await a.c.post('/api/v1/circles', { name: 'Code circle' })).circle.id;
    const { code } = await a.c.post(`/api/v1/circles/${circle}/invites`);
    expect(code).toMatch(/^[2-9A-HJKMNP-Z]{5}-[2-9A-HJKMNP-Z]{5}$/);
    const typed = encodeURIComponent(code.toLowerCase().replace('-', ' '));
    expect((await b.c.get(`/api/v1/circle-invites/${typed}`)).circle.name).toBe('Code circle');
    expect((await b.c.post(`/api/v1/circle-invites/${typed}/accept`)).joined).toBe(true);
    expect((await b.c.req('GET', '/api/v1/circle-invites/22222-22222')).status).toBe(404);
    expect(JSON.stringify(await t.ctx.db.select().from(s.circleInvites))).not.toContain(code);
    expect(logUrl(`/api/v1/circle-invites/${code}/accept`)).not.toContain(code);
    expect(logUrl(`/api/v1/circle-invites/${typed}`)).not.toContain(typed);
  });
});
