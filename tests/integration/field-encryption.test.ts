import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import * as s from '../../src/server/db/schema';
import { loadConfig } from '../../src/server/config';
import { decryptField, encryptField, fieldKeyring, generateTotpSecret, totp } from '../../src/server/lib/crypto';
import { reencryptFields } from '../../src/server/services/reencrypt';
import { Client, makeApp, signup, type TestApp } from './harness';

const SECRET = 'a-test-app-secret-that-is-long-enough-0123';
const key = () => randomBytes(32).toString('base64');

describe('field-encryption keys', () => {
  it('encrypts with the first key, decrypts with any listed key, and keeps reading legacy APP_SECRET data', () => {
    const k1 = key(); const k2 = key();
    const legacy = encryptField(SECRET, 'written before keys existed');
    expect(legacy.startsWith('v1.')).toBe(true);

    const one = fieldKeyring(SECRET, `v1:${k1}`);
    const underV1 = encryptField(one, 'first key');
    expect(underV1.startsWith('v1:')).toBe(true);
    expect(decryptField(one, legacy)).toBe('written before keys existed');

    // Rotate: the new key goes first, the old one stays listed for decryption.
    const rotated = fieldKeyring(SECRET, `v2:${k2},v1:${k1}`);
    expect(encryptField(rotated, 'x').startsWith('v2:')).toBe(true);
    expect(decryptField(rotated, underV1)).toBe('first key');
    expect(decryptField(rotated, legacy)).toBe('written before keys existed');

    // Once the old key is removed, its ciphertexts no longer open; a different APP_SECRET cannot open legacy rows.
    expect(() => decryptField(fieldKeyring(SECRET, `v2:${k2}`), underV1)).toThrow(/No field-encryption key "v1"/);
    expect(() => decryptField(fieldKeyring('another-secret-entirely-0123456789abcdef'), legacy)).toThrow();
    // The key id is authenticated: relabelling a ciphertext with another key's id fails.
    expect(() => decryptField(fieldKeyring(SECRET, `v2:${k1}`), underV1.replace(/^v1:/, 'v2:'))).toThrow();
  });

  it('rejects malformed key lists and falls back to APP_SECRET for the session secret', () => {
    const base = { NODE_ENV: 'development', APP_SECRET: SECRET };
    expect(() => loadConfig({ ...base, FIELD_ENCRYPTION_KEYS: 'no-colon' })).toThrow(/FIELD_ENCRYPTION_KEYS/);
    expect(() => loadConfig({ ...base, FIELD_ENCRYPTION_KEYS: `v1:${randomBytes(16).toString('base64')}` })).toThrow(/32 bytes/);
    expect(() => loadConfig({ ...base, FIELD_ENCRYPTION_KEYS: `v1:${key()},v1:${key()}` })).toThrow(/twice/);
    expect(loadConfig(base).fieldKeys.current).toBeNull();
    expect(loadConfig(base).sessionSecret).toBe(SECRET);
    expect(loadConfig({ ...base, SESSION_SECRET: 's'.repeat(40) }).sessionSecret).toBe('s'.repeat(40));
    expect(loadConfig({ ...base, FIELD_ENCRYPTION_KEYS: `v3:${key()}, v2:${key()}` }).fieldKeys.current?.id).toBe('v3');
  });
});

describe('re-encryption with a rotated key', () => {
  const k2 = key();
  let t: TestApp;
  beforeAll(async () => { t = await makeApp({ FIELD_ENCRYPTION_KEYS: `v2:${k2}` }); });
  afterAll(async () => { await t.close(); });

  it('reads legacy journal entries and TOTP secrets, rewrites them under the current key, and is safe to rerun', async () => {
    const me = await signup(t, 'Rotation Writer', { birth: false });
    const legacyKeys = fieldKeyring(t.ctx.config.appSecret);
    // Rows written before FIELD_ENCRYPTION_KEYS existed.
    const [entry] = await t.ctx.db.insert(s.journalEntries).values({ userId: me.userId, localDate: '2026-01-02', bodyEnc: encryptField(legacyKeys, 'an old entry') }).returning();
    const seed = generateTotpSecret();
    await t.ctx.db.update(s.users).set({ mfaSecret: encryptField(legacyKeys, seed), mfaEnabled: true }).where(eq(s.users.id, me.userId));

    const before = await t.ctx.db.select().from(s.journalEntries).where(eq(s.journalEntries.id, entry.id));
    expect(decryptField(t.ctx.config.fieldKeys, before[0].bodyEnc)).toBe('an old entry');
    // A legacy TOTP secret still works for sign-in.
    const legacyLogin = await new Client(t.app).post('/api/v1/auth/login', { email: me.email, password: me.password, totp: totp(seed) });
    expect(legacyLogin.user.mfaEnabled).toBe(true);

    // New writes already use the current key.
    const { entry: newer } = await me.c.post('/api/v1/journal', { body: 'a new entry' }, 201);
    const [newRow] = await t.ctx.db.select().from(s.journalEntries).where(eq(s.journalEntries.id, newer.id));
    expect(newRow.bodyEnc.startsWith('v2:')).toBe(true);

    const dry = await reencryptFields(t.ctx.db, t.ctx.config.fieldKeys, { dryRun: true });
    expect(dry.find((r) => r.column === 'journal_entries.body_enc')).toMatchObject({ rewritten: 1, failed: 0 });
    expect((await t.ctx.db.select().from(s.journalEntries).where(eq(s.journalEntries.id, entry.id)))[0].bodyEnc.startsWith('v1.')).toBe(true);

    const run = await reencryptFields(t.ctx.db, t.ctx.config.fieldKeys, { batch: 1 });
    expect(run.find((r) => r.column === 'journal_entries.body_enc')).toMatchObject({ rewritten: 1, failed: 0 });
    expect(run.find((r) => r.column === 'users.mfa_secret')).toMatchObject({ rewritten: 1, failed: 0 });
    const [after] = await t.ctx.db.select().from(s.journalEntries).where(eq(s.journalEntries.id, entry.id));
    expect(after.bodyEnc.startsWith('v2:')).toBe(true);
    const [u] = await t.ctx.db.select().from(s.users).where(eq(s.users.id, me.userId));
    expect(u.mfaSecret!.startsWith('v2:')).toBe(true);

    // Without APP_SECRET's key the data still opens (only v2 is needed now), through the API and for sign-in.
    const onlyV2 = fieldKeyring('a-completely-different-app-secret-0123456789', `v2:${k2}`);
    expect(decryptField(onlyV2, after.bodyEnc)).toBe('an old entry');
    expect(decryptField(onlyV2, u.mfaSecret!)).toBe(seed);
    const bodies = (await me.c.get('/api/v1/journal')).entries.map((e: { body: string }) => e.body);
    expect(bodies).toContain('a new entry');
    expect((await new Client(t.app).post('/api/v1/auth/login', { email: me.email, password: me.password, totp: totp(seed) })).user.mfaEnabled).toBe(true);

    const again = await reencryptFields(t.ctx.db, t.ctx.config.fieldKeys);
    expect(again.every((r) => r.rewritten === 0 && r.failed === 0)).toBe(true);
  });

  it('counts rows it cannot decrypt instead of overwriting them', async () => {
    const me = await signup(t, 'Rotation Orphan', { birth: false });
    const lost = encryptField(fieldKeyring(SECRET, `v0:${key()}`), 'under a key nobody kept');
    await t.ctx.db.insert(s.journalEntries).values({ userId: me.userId, localDate: '2026-01-03', bodyEnc: lost });
    const run = await reencryptFields(t.ctx.db, t.ctx.config.fieldKeys);
    expect(run.find((r) => r.column === 'journal_entries.body_enc')!.failed).toBe(1);
    const rows = await t.ctx.db.select().from(s.journalEntries).where(eq(s.journalEntries.userId, me.userId));
    expect(rows[0].bodyEnc).toBe(lost);
  });
});
