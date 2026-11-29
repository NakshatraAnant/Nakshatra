import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { makeApp, signup, type TestApp } from './harness';

let t: TestApp;
beforeAll(async () => { t = await makeApp(); });
afterAll(async () => { await t.close(); });

describe('Connections are mutual follows', () => {
  it('a one-way follower cannot see connection-only fields or skip message requests; a mutual follow can', async () => {
    const owner = await signup(t, 'Conn Owner');
    const fan = await signup(t, 'Conn Fan', { birth: false });
    const friend = await signup(t, 'Conn Friend', { birth: false });
    await owner.c.patch('/api/v1/profile', { visibility: 'public' });
    await friend.c.patch('/api/v1/profile', { visibility: 'public' });
    await fan.c.post(`/api/v1/follows/${owner.userId}`);
    await friend.c.post(`/api/v1/follows/${owner.userId}`);
    await owner.c.post(`/api/v1/follows/${friend.userId}`);

    // moonSign, rising and nakshatra default to 'connections'.
    const asFan = (await fan.c.get(`/api/v1/u/${owner.handle}`)).profile;
    expect(asFan.viewer).toBe('public');
    expect(asFan.followState).toBe('accepted');
    expect(asFan.identity.sunSign).not.toBeNull();
    expect(asFan.identity).toMatchObject({ moonSign: null, rising: null, nakshatra: null });

    const asFriend = (await friend.c.get(`/api/v1/u/${owner.handle}`)).profile;
    expect(asFriend.viewer).toBe('connection');
    expect(asFriend.identity.moonSign).not.toBeNull();
    expect(asFriend.identity.rising).not.toBeNull();
    expect(asFriend.identity.nakshatra).not.toBeNull();

    // Following someone does not make your message skip their requests; a mutual follow does.
    expect((await fan.c.post('/api/v1/conversations', { userId: owner.userId, message: 'hi from a fan' })).request).toBe(true);
    expect((await friend.c.post('/api/v1/conversations', { userId: owner.userId, message: 'hi from a friend' })).request).toBe(false);

    // Once the owner follows back, the fan becomes a connection.
    await fan.c.patch('/api/v1/profile', { visibility: 'public' });
    await owner.c.post(`/api/v1/follows/${fan.userId}`);
    expect((await fan.c.get(`/api/v1/u/${owner.handle}`)).profile.identity.moonSign).not.toBeNull();
  });

  it('a private profile still opens to approved followers, without connection-only fields', async () => {
    const owner = await signup(t, 'Conn Private');
    const fan = await signup(t, 'Conn Approved', { birth: false });
    await owner.c.patch('/api/v1/profile', { visibility: 'private' });
    await fan.c.post(`/api/v1/follows/${owner.userId}`);
    expect((await fan.c.get(`/api/v1/u/${owner.handle}`)).profile.limited).toBe(true); // request still pending
    const { requests } = await owner.c.get('/api/v1/follows/requests');
    const req = requests.find((r: { userId?: string; followerId?: string }) => (r.userId ?? r.followerId) === fan.userId);
    expect(req).toBeTruthy();
    await owner.c.post(`/api/v1/follows/requests/${fan.userId}`, { accept: true });
    const p = (await fan.c.get(`/api/v1/u/${owner.handle}`)).profile;
    expect(p.limited).toBe(false);
    expect(p.identity).toMatchObject({ moonSign: null, rising: null, nakshatra: null });
    expect((await fan.c.req('GET', `/api/v1/identity/u/${owner.handle}`)).status).toBe(200);
  });
});
