import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { AUDIO_TYPES, detectType, IMAGE_TYPES, LocalStorage, S3Storage, signS3Request, type FileStorage } from '../../src/server/lib/storage';

const PLACE = '+28.6139+077.2090';
const seg = (marker: number, body: Buffer) => { const h = Buffer.alloc(4); h.writeUInt16BE(0xff00 | marker, 0); h.writeUInt16BE(body.length + 2, 2); return Buffer.concat([h, body]); };
const box = (type: string, ...body: Buffer[]) => { const b = Buffer.concat(body); const h = Buffer.alloc(8); h.writeUInt32BE(b.length + 8, 0); h.write(type, 4, 'latin1'); return Buffer.concat([h, b]); };
const text = (v: string) => Buffer.from(v, 'latin1');
const END = Buffer.from([0xff, 0xd9]);
const scan = Buffer.concat([seg(0xda, Buffer.from([1, 2])), text('pixels'), Buffer.from([0xff, 0x00, 0xff, 0xd3]), text('more')]);
const jpeg = (...tail: Buffer[]) => Buffer.concat([Buffer.from([0xff, 0xd8]), seg(0xe0, text('JFIF\0')), seg(0xe2, text('ICC_PROFILE\0colours')), seg(0xe5, text(`vendor ${PLACE}`)), seg(0xe2, text('MPF\0index')), scan, ...tail]);
const mp4 = (handler: string) => {
  const hdlr = box('hdlr', Buffer.alloc(8), text(handler), Buffer.alloc(12));
  const trak = box('trak', box('mdia', hdlr), box('udta', text(PLACE)));
  return Buffer.concat([box('ftyp', text('mp42'), Buffer.alloc(4), text('isom')), box('moov', trak, box('udta', box('\xa9xyz', text(PLACE)))), box('mdat', text('sound'))]);
};
const save = (st: FileStorage, buf: Buffer, allowed: string[], isPrivate = false) => st.save(buf, { allowed, isPrivate, maxBytes: 1048576 });

describe('uploads never keep the place they were made', () => {
  const local = new LocalStorage('.data/test-media');

  it('drops vendor blocks, blocks between scans and everything a phone appends after a JPEG', async () => {
    const photo = jpeg(seg(0xe1, text(`Exif\0\0${PLACE}`)), scan, END, mp4('vide'), text(PLACE));
    const stored = await local.read((await save(local, photo, IMAGE_TYPES)).path);
    expect(stored.includes(PLACE)).toBe(false);
    expect(stored.includes('MPF')).toBe(false);
    expect(stored.includes('ICC_PROFILE')).toBe(true);
    expect(stored.subarray(-2).equals(END)).toBe(true);
    expect(stored.toString('latin1').split('pixels')).toHaveLength(3); // both scans are intact
  });

  it('refuses a photo it cannot read rather than storing it with its metadata', async () => {
    const cut = jpeg(text(PLACE)); // no end marker
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), text(PLACE)]);
    const webp = Buffer.concat([text('RIFF'), Buffer.alloc(4), text('WEBPEXIF'), Buffer.from([0xff, 0xff, 0, 0]), text(PLACE)]);
    for (const bad of [cut, png, webp]) await expect(save(local, bad, IMAGE_TYPES)).rejects.toMatchObject({ status: 400 });
  });

  it('accepts a voice note recorded by Android, without its location, and still refuses video', async () => {
    const saved = await save(local, mp4('soun'), AUDIO_TYPES);
    expect(saved.mime).toBe('audio/mp4');
    const stored = await local.read(saved.path);
    expect(stored.includes(PLACE)).toBe(false);
    expect(stored.length).toBe(mp4('soun').length); // blanked in place, so offsets hold
    expect(() => detectType(mp4('vide'), AUDIO_TYPES)).toThrow(/Unsupported/);
  });
});

/**
 * A real S3-compatible server checks signatures itself, which the stand-in in cron-storage.test.ts does not. CI starts
 * one; locally set S3_TEST_ENDPOINT, S3_TEST_KEY and S3_TEST_SECRET.
 */
const { S3_TEST_ENDPOINT: endpoint, S3_TEST_KEY: accessKeyId = '', S3_TEST_SECRET: secretAccessKey = '' } = process.env;
describe.skipIf(!endpoint)('against a real S3-compatible server', () => {
  const o = { endpoint: endpoint!, region: 'us-east-1', bucket: `nk-${randomUUID()}`, accessKeyId, secretAccessKey, prefix: 'nakshatra' };
  it('stores, reads, serves publicly by name and deletes, with signatures the server verifies', async () => {
    const url = new URL(`${o.endpoint}/${o.bucket}`);
    const headers = signS3Request({ method: 'PUT', url, payloadHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', ...o });
    expect((await fetch(url, { method: 'PUT', headers })).status).toBe(200);
    const store = new S3Storage(o);
    const photo = jpeg(END, text(PLACE));
    const pub = await save(store, photo, IMAGE_TYPES);
    const priv = await save(store, photo, IMAGE_TYPES, true);
    expect((await store.read(priv.path)).includes(PLACE)).toBe(false);
    expect((await store.readPublic(pub.path.slice('public/'.length)))?.mime).toBe('image/jpeg');
    expect(await store.readPublic(priv.path.slice('private/'.length))).toBeNull();
    expect((await fetch(`${o.endpoint}/${o.bucket}/nakshatra/${pub.path}`)).status).toBe(403); // the bucket is private
    await store.remove(priv.path);
    await expect(store.read(priv.path)).rejects.toMatchObject({ status: 404 });
    await expect(save(new S3Storage({ ...o, secretAccessKey: 'wrong' }), photo, IMAGE_TYPES)).rejects.toMatchObject({ status: 503 });
  });
});
