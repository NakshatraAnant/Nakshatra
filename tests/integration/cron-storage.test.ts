import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import { createHash } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { eq, sql } from 'drizzle-orm';
import * as s from '../../src/server/db/schema';
import { loadConfig } from '../../src/server/config';
import { IMAGE_TYPES, S3Storage, createStorage, signS3Request } from '../../src/server/lib/storage';
import { acquireSchedulerLease } from '../../src/server/services/scheduler';
import { makeApp, type TestApp } from './harness';

const CRON = 'c'.repeat(40);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const EMPTY_SHA = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

describe('cron tick endpoint', () => {
  let t: TestApp;
  let off: TestApp;
  beforeAll(async () => { [t, off] = await Promise.all([makeApp({ CRON_SECRET: CRON }), makeApp()]); });
  afterAll(async () => { await Promise.all([t.close(), off.close()]); });
  const tick = (app: TestApp, secret?: string) => app.app.inject({ method: 'POST', url: '/api/v1/internal/cron/tick', headers: secret ? { 'x-cron-secret': secret } : {} });

  it('does not exist without CRON_SECRET and refuses a missing or wrong secret', async () => {
    expect((await tick(off, CRON)).statusCode).toBe(404);
    expect((await tick(t)).statusCode).toBe(401);
    expect((await tick(t, 'x'.repeat(40))).statusCode).toBe(401);
    expect((await tick(t, `${CRON}x`)).statusCode).toBe(401);
    expect(() => loadConfig({ NODE_ENV: 'development', CRON_SECRET: 'short' })).toThrow(/CRON_SECRET/);
  });

  it('runs the due jobs with the secret alone (no browser session or CSRF token) and is safe to call twice', async () => {
    const first = await tick(t, CRON);
    expect(first.statusCode).toBe(200);
    expect(first.json()).toMatchObject({ ran: true, results: { reminders: 0, retention: expect.any(Number) } });
    expect((await tick(t, CRON)).json().ran).toBe(true);
    // The lease is handed back after each pass.
    const [lease] = await t.ctx.db.select().from(s.schedulerLeases).where(eq(s.schedulerLeases.name, 'scheduled-jobs'));
    expect(lease.lastFinishedAt).not.toBeNull();
    expect(lease.expiresAt.getTime()).toBeLessThanOrEqual(Date.now() + 1000);
  });

  it('never overlaps another pass: a held lease means { ran: false } until it expires', async () => {
    // Eight servers claim at the same moment and none lets go, so the answer cannot depend on how fast a pass is.
    const claims = await Promise.all(Array.from({ length: 8 }, (_, i) => acquireSchedulerLease(t.ctx.db, `instance-${i}`)));
    expect(claims.filter(Boolean)).toHaveLength(1);
    expect((await Promise.all([tick(t, CRON), tick(t, CRON)])).map((r) => r.json().ran)).toEqual([false, false]);
    expect(await acquireSchedulerLease(t.ctx.db, 'a-third-instance')).toBe(false);
    expect((await tick(t, CRON)).json()).toMatchObject({ ran: false });
    // A holder that crashed frees the lease once it expires.
    await t.ctx.db.update(s.schedulerLeases).set({ expiresAt: sql`now() - interval '1 second'` }).where(eq(s.schedulerLeases.name, 'scheduled-jobs'));
    expect((await tick(t, CRON)).json().ran).toBe(true);
  });
});

describe('S3-compatible storage', () => {
  it('signs requests exactly like the AWS Signature V4 reference example', () => {
    const headers = signS3Request({
      method: 'GET', url: new URL('https://examplebucket.s3.amazonaws.com/test.txt'), headers: { Range: 'bytes=0-9' }, payloadHash: EMPTY_SHA,
      accessKeyId: 'AKIAIOSFODNN7EXAMPLE', secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY', region: 'us-east-1', now: new Date('2013-05-24T00:00:00Z'),
    });
    expect(headers.authorization).toBe('AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, SignedHeaders=host;range;x-amz-content-sha256;x-amz-date, Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41');
    expect(headers).not.toHaveProperty('host');
  });

  describe('against a local S3 stand-in', () => {
    const objects = new Map<string, { body: Buffer; type: string }>();
    const seen: string[] = [];
    let server: Server;
    let endpoint: string;
    let t: TestApp;

    beforeAll(async () => {
      server = createServer((req, res) => {
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', () => {
          const body = Buffer.concat(chunks);
          const key = decodeURIComponent(req.url!.split('?')[0]);
          seen.push(`${req.method} ${key}`);
          // A real store checks the signature; this one checks it is there and that the signed body hash is honest.
          const auth = String(req.headers.authorization ?? '');
          if (!auth.startsWith('AWS4-HMAC-SHA256 Credential=TESTKEY/') || req.headers['x-amz-content-sha256'] !== createHash('sha256').update(body).digest('hex')) {
            res.writeHead(403).end('<Error><Code>SignatureDoesNotMatch</Code></Error>');
            return;
          }
          if (req.method === 'PUT') { objects.set(key, { body, type: String(req.headers['content-type']) }); res.writeHead(200).end(); return; }
          const o = objects.get(key);
          if (req.method === 'DELETE') { objects.delete(key); res.writeHead(204).end(); return; }
          if (!o) { res.writeHead(404).end('<Error><Code>NoSuchKey</Code></Error>'); return; }
          res.writeHead(200, { 'content-type': o.type }).end(o.body);
        });
      });
      await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
      endpoint = `http://127.0.0.1:${(server.address() as AddressInfo).port}/storage/v1/s3`;
      t = await makeApp({ STORAGE_DRIVER: 's3', S3_ENDPOINT: endpoint, S3_REGION: 'ap-southeast-1', S3_BUCKET: 'uploads', S3_ACCESS_KEY_ID: 'TESTKEY', S3_SECRET_ACCESS_KEY: 'test-secret', S3_PREFIX: 'nakshatra' });
    });
    afterAll(async () => { await t.close(); await new Promise((done) => server.close(done)); });

    it('stores, reads and deletes objects in the bucket, and serves only public files through the app', async () => {
      const storage = createStorage(t.ctx);
      expect(storage).toBeInstanceOf(S3Storage);
      const pub = await storage.save(PNG, { allowed: IMAGE_TYPES, isPrivate: false, maxBytes: 1048576 });
      const priv = await storage.save(PNG, { allowed: IMAGE_TYPES, isPrivate: true, maxBytes: 1048576 });
      expect(pub.path).toMatch(/^public\/[A-Za-z0-9_-]+\.png$/);
      expect(objects.get(`/storage/v1/s3/uploads/nakshatra/${pub.path}`)?.type).toBe('image/png');
      expect((await storage.read(priv.path)).equals(PNG)).toBe(true);

      const name = pub.path.slice('public/'.length);
      const served = await t.app.inject({ method: 'GET', url: `/uploads/public/${name}` });
      expect(served.statusCode).toBe(200);
      expect(served.headers['content-type']).toBe('image/png');
      expect(served.rawPayload.equals(PNG)).toBe(true);
      expect((await t.app.inject({ method: 'GET', url: `/uploads/public/${priv.path.slice('private/'.length)}` })).statusCode).toBe(404);
      expect((await t.app.inject({ method: 'GET', url: '/uploads/public/..%2Fprivate%2Fx.png' })).statusCode).toBe(404);

      await expect(storage.read('private/missing.png')).rejects.toMatchObject({ status: 404 });
      await expect(storage.read('../etc/passwd')).rejects.toMatchObject({ status: 400 });
      await (storage as S3Storage).remove(priv.path);
      await expect(storage.read(priv.path)).rejects.toMatchObject({ status: 404 });
      await (storage as S3Storage).remove(priv.path); // already gone: not an error
      expect(seen.every((r) => r.includes('/storage/v1/s3/uploads/nakshatra/'))).toBe(true);
    });

    it('reports a store that refuses the request instead of pretending the upload worked', async () => {
      const bad = new S3Storage({ endpoint, region: 'auto', bucket: 'uploads', accessKeyId: 'WRONG', secretAccessKey: 'x' });
      await expect(bad.save(PNG, { allowed: IMAGE_TYPES, isPrivate: false, maxBytes: 1048576 })).rejects.toMatchObject({ status: 503 });
      const down = new S3Storage({ endpoint: 'http://127.0.0.1:9/', region: 'auto', bucket: 'uploads', accessKeyId: 'TESTKEY', secretAccessKey: 'x' });
      await expect(down.read('public/x.png')).rejects.toMatchObject({ status: 503 });
    });

    it('requires the bucket settings when STORAGE_DRIVER=s3', () => {
      expect(() => loadConfig({ NODE_ENV: 'development', STORAGE_DRIVER: 's3', S3_ENDPOINT: endpoint })).toThrow(/S3_BUCKET/);
    });
  });
});
