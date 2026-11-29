import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, makeApp, signup, type TestApp } from './harness';

let t: TestApp;
beforeAll(async () => { t = await makeApp(); });
afterAll(async () => { await t.close(); });

const bombayBirth = (timeStandard?: string, date = '1950-03-10') => ({
  date, time: '10:00', timePrecision: 'exact', ...(timeStandard ? { timeStandard } : {}),
  place: { kind: 'manual', name: 'Bombay, India', latitude: 18.96, longitude: 72.82, timezone: 'Asia/Kolkata' },
  consentBirthData: true,
});

describe('birth time standard', () => {
  it('stores the clock a pre-1956 Indian time was read from and uses it for the chart', async () => {
    const me = await signup(t, 'Bombay Born', { birth: false });
    const saved = await me.c.put('/api/v1/birth-profile', bombayBirth('bombay'));
    expect(saved.utcOffsetMinutes).toBe(291);
    expect(saved.warnings.join(' ')).toMatch(/Bombay Time/);
    const { birthProfile } = await me.c.get('/api/v1/birth-profile');
    expect(birthProfile).toMatchObject({ timeStandard: 'bombay', utcOffsetMinutes: 291 });
    expect(new Date(birthProfile.birthUtc).toISOString()).toBe('1950-03-10T05:09:00.000Z');

    // Leaving it out keeps the zone's rules (IST), as before.
    await me.c.put('/api/v1/birth-profile', bombayBirth());
    expect((await me.c.get('/api/v1/birth-profile')).birthProfile).toMatchObject({ timeStandard: 'zone', utcOffsetMinutes: 330 });
  });

  it('refuses the old clocks for later births and unknown values, also in the account-free preview', async () => {
    const me = await signup(t, 'Modern Born', { birth: false });
    const late = await me.c.req('PUT', '/api/v1/birth-profile', bombayBirth('bombay', '1990-03-10'));
    expect(late.status).toBe(400);
    expect(JSON.stringify(late.body)).toMatch(/before 1956/);
    expect((await me.c.req('PUT', '/api/v1/birth-profile', bombayBirth('madras'))).status).toBe(400);

    const anon = new Client(t.app);
    expect((await anon.req('POST', '/api/v1/discover/cosmic-id', bombayBirth('calcutta'))).status).toBe(200);
    expect((await anon.req('POST', '/api/v1/discover/cosmic-id', bombayBirth('calcutta', '1970-01-01'))).status).toBe(400);
  });
});
