import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { createHash, createHmac } from 'node:crypto';
import { join, resolve, normalize, sep } from 'node:path';
import { eq } from 'drizzle-orm';
import { randomToken } from './crypto';
import { AppError, badRequest, notFound } from './http';
import type { Ctx } from './context';
import type { DB } from '../db/client';
import { storedFiles } from '../db/schema';

/**
 * Local file storage for uploads. Files are validated by magic bytes (not by the
 * client-supplied type), renamed to random names, and stored outside the web root.
 * Public files are served via /uploads/public; private files only via authorised API routes.
 */
const SIGNATURES: { mime: string; ext: string; test: (b: Buffer) => boolean }[] = [
  { mime: 'image/png', ext: 'png', test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: 'image/jpeg', ext: 'jpg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: 'image/webp', ext: 'webp', test: (b) => b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP' },
  { mime: 'application/pdf', ext: 'pdf', test: (b) => b.subarray(0, 5).toString('ascii') === '%PDF-' },
  // Audio-only MP4 must be checked before the generic MP4 signature. Safari brands it M4A; Android records it as a plain MP4.
  { mime: 'audio/mp4', ext: 'm4a', test: (b) => b.subarray(4, 8).toString('ascii') === 'ftyp' && (['M4A ', 'M4B '].includes(b.subarray(8, 12).toString('ascii')) || isAudioOnlyMp4(b)) },
  { mime: 'video/mp4', ext: 'mp4', test: (b) => b.subarray(4, 8).toString('ascii') === 'ftyp' },
  // WebM/Matroska (Chrome/Firefox MediaRecorder) and Ogg (Firefox). Accepted only where audio is allowed.
  { mime: 'audio/webm', ext: 'webm', test: (b) => b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) },
  { mime: 'audio/ogg', ext: 'ogg', test: (b) => b.subarray(0, 4).toString('ascii') === 'OggS' },
  { mime: 'audio/mpeg', ext: 'mp3', test: (b) => b.subarray(0, 3).toString('ascii') === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) },
];

export function detectType(buf: Buffer, allowed: string[]): { mime: string; ext: string } {
  const sig = SIGNATURES.find((s) => s.test(buf));
  if (!sig || !allowed.includes(sig.mime)) throw badRequest(`Unsupported file type. Allowed: ${allowed.join(', ')}`);
  return sig;
}

type SaveOpts = { allowed: string[]; isPrivate: boolean; maxBytes: number };
type Saved = { path: string; mime: string; bytes: number };

export interface FileStorage {
  save(buf: Buffer, opts: SaveOpts): Promise<Saved>;
  read(relPath: string): Promise<Buffer>;
}

/**
 * Phones write the GPS position, device and time into photos. Those blocks are dropped before storing: JPEG
 * APP1/APP13/comments (only the orientation is kept, or the photo would turn sideways), PNG text/eXIf chunks and
 * WebP EXIF/XMP chunks. Pixels are untouched. This returns a file that does not parse as it came; uploads go through
 * cleanUpload below, which refuses such a file instead of storing location data it could not find.
 */
export function stripImageMetadata(buf: Buffer, mime: string): Buffer {
  try { return cleaned(buf, mime); } catch { return buf; }
}

const malformed = () => new Error('malformed media file');

function cleaned(buf: Buffer, mime: string): Buffer {
  if (mime === 'image/jpeg') return stripJpeg(buf);
  if (mime === 'image/png') return stripPng(buf);
  if (mime === 'image/webp') return stripWebp(buf);
  if (mime === 'audio/mp4' || mime === 'video/mp4') return stripMp4(buf);
  return buf;
}

function cleanUpload(buf: Buffer, mime: string): Buffer {
  try { return cleaned(buf, mime); } catch { throw badRequest('This file could not be read. It may be damaged. Try another one.'); }
}

/** The boxes directly inside buf[from, to) of an MP4 file. */
function mp4Boxes(buf: Buffer, from: number, to: number): { type: string; at: number; body: number; end: number }[] {
  const out = [];
  for (let at = from; at < to;) {
    if (at + 8 > to) throw malformed();
    let size = buf.readUInt32BE(at);
    let body = at + 8;
    if (size === 1) { if (at + 16 > to) throw malformed(); size = Number(buf.readBigUInt64BE(at + 8)); body = at + 16; }
    else if (size === 0) size = to - at;
    if (size < body - at || at + size > to) throw malformed();
    out.push({ type: buf.subarray(at + 4, at + 8).toString('latin1'), at, body, end: at + size });
    at += size;
  }
  return out;
}

/**
 * Phones may write the place of recording into the user-data boxes. They are blanked in place (as a "free" box), so
 * the offsets into the media data stay right.
 */
function stripMp4(buf: Buffer): Buffer {
  const out = Buffer.from(buf);
  const blank = (from: number, to: number) => {
    for (const b of mp4Boxes(out, from, to)) {
      if (b.type === 'udta' || b.type === 'meta' || b.type === 'uuid') { out.write('free', b.at + 4, 'latin1'); out.fill(0, b.body, b.end); }
      else if (b.type === 'moov' || b.type === 'trak') blank(b.body, b.end);
    }
  };
  blank(0, out.length);
  return out;
}

/** True for an MP4 whose tracks are all sound: what Android and iPhone voice recorders produce. */
function isAudioOnlyMp4(buf: Buffer): boolean {
  try {
    const moov = mp4Boxes(buf, 0, buf.length).find((b) => b.type === 'moov');
    if (!moov) return false;
    const kinds = mp4Boxes(buf, moov.body, moov.end).filter((b) => b.type === 'trak').map((trak) => {
      const mdia = mp4Boxes(buf, trak.body, trak.end).find((b) => b.type === 'mdia');
      const hdlr = mdia && mp4Boxes(buf, mdia.body, mdia.end).find((b) => b.type === 'hdlr');
      return hdlr ? buf.subarray(hdlr.body + 8, hdlr.body + 12).toString('latin1') : '';
    });
    return kinds.length > 0 && kinds.every((k) => k === 'soun');
  } catch { return false; }
}

function exifOrientation(app1: Buffer): number {
  if (app1.subarray(4, 10).toString('latin1') !== 'Exif\0\0') return 1;
  const t = app1.subarray(10);
  const le = t.subarray(0, 2).toString('latin1') === 'II';
  const u16 = (o: number) => (le ? t.readUInt16LE(o) : t.readUInt16BE(o));
  const ifd = le ? t.readUInt32LE(4) : t.readUInt32BE(4);
  for (let i = 0, n = u16(ifd); i < n; i++) {
    const at = ifd + 2 + i * 12;
    if (u16(at) === 0x0112) { const v = u16(at + 8); return v >= 1 && v <= 8 ? v : 1; }
  }
  return 1;
}

function stripJpeg(buf: Buffer): Buffer {
  const out: Buffer[] = [buf.subarray(0, 2)];
  let orientation = 1;
  let pos = 2;
  const kept: Buffer[] = [];
  while (pos + 4 <= buf.length && buf[pos] === 0xff && buf[pos + 1] !== 0xda) {
    const marker = buf[pos + 1];
    const len = buf.readUInt16BE(pos + 2);
    if (len < 2 || pos + 2 + len > buf.length) throw malformed();
    const seg = buf.subarray(pos, pos + 2 + len);
    if (marker === 0xe1) { try { const o = exifOrientation(seg); if (o !== 1) orientation = o; } catch { /* unreadable EXIF is simply dropped */ } }
    else if (keepJpegSegment(marker, seg)) kept.push(seg);
    pos += 2 + len;
  }
  if (buf[pos] !== 0xff || buf[pos + 1] !== 0xda) throw malformed();
  if (orientation !== 1) {
    const b = Buffer.alloc(36);
    b.writeUInt16BE(0xffe1, 0); b.writeUInt16BE(34, 2); b.write('Exif\0\0MM\0*', 4, 'latin1');
    b.writeUInt32BE(8, 14); b.writeUInt16BE(1, 18);
    b.writeUInt16BE(0x0112, 20); b.writeUInt16BE(3, 22); b.writeUInt32BE(1, 24); b.writeUInt16BE(orientation, 28);
    out.push(b);
  }
  return Buffer.concat([...out, ...kept, ...jpegScans(buf, pos)]);
}

/** Of the application blocks and comments, only JFIF, the colour profile and Adobe's colour transform affect the picture. */
function keepJpegSegment(marker: number, seg: Buffer): boolean {
  if (marker === 0xfe) return false;
  if (marker < 0xe0 || marker > 0xef) return true;
  return marker === 0xe0 || marker === 0xee || (marker === 0xe2 && seg.subarray(4, 15).toString('latin1') === 'ICC_PROFILE');
}

/**
 * The picture data up to the end marker. Phones append more after it ("motion photo" clips, depth maps, copies with
 * their own metadata), which must not be stored.
 */
function jpegScans(buf: Buffer, from: number): Buffer[] {
  const out: Buffer[] = [];
  let start = from;
  for (let pos = from; pos + 1 < buf.length;) {
    if (buf[pos] !== 0xff) { pos++; continue; }
    const marker = buf[pos + 1];
    if (marker === 0xff) { pos++; continue; }
    if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd7)) { pos += 2; continue; }
    if (marker === 0xd9) return [...out, buf.subarray(start, pos + 2)];
    if (pos + 4 > buf.length) throw malformed();
    const end = pos + 2 + buf.readUInt16BE(pos + 2);
    if (end > buf.length) throw malformed();
    if (!keepJpegSegment(marker, buf.subarray(pos, end))) { out.push(buf.subarray(start, pos)); start = end; }
    pos = end;
  }
  throw malformed(); // no end marker: cut off
}

function stripPng(buf: Buffer): Buffer {
  const out: Buffer[] = [buf.subarray(0, 8)];
  for (let pos = 8; pos + 12 <= buf.length;) {
    const end = pos + 12 + buf.readUInt32BE(pos);
    if (end > buf.length) throw malformed();
    const type = buf.subarray(pos + 4, pos + 8).toString('latin1');
    if (!['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME'].includes(type)) out.push(buf.subarray(pos, end));
    if (type === 'IEND') return Buffer.concat(out);
    pos = end;
  }
  throw malformed(); // no end marker: not a well-formed PNG
}

function stripWebp(buf: Buffer): Buffer {
  const out: Buffer[] = [];
  for (let pos = 12; pos + 8 <= buf.length;) {
    const size = buf.readUInt32LE(pos + 4);
    const end = Math.min(pos + 8 + size + (size % 2), buf.length);
    if (pos + 8 + size > buf.length) throw malformed();
    const type = buf.subarray(pos, pos + 4).toString('latin1');
    if (['VP8 ', 'VP8L', 'VP8X', 'ALPH', 'ANIM', 'ANMF', 'ICCP'].includes(type)) {
      const chunk = Buffer.from(buf.subarray(pos, end));
      if (type === 'VP8X') chunk[8] &= ~0x0c; // the "has EXIF" and "has XMP" flags
      out.push(chunk);
    }
    pos = end;
  }
  if (!out.length) throw malformed();
  const body = Buffer.concat(out);
  const head = Buffer.from(buf.subarray(0, 12));
  head.writeUInt32LE(body.length + 4, 4);
  return Buffer.concat([head, body]);
}

/** Shared validation: non-empty, within size, type detected from content, random name. */
function prepare(buf: Buffer, opts: SaveOpts) {
  if (buf.length === 0) throw badRequest('Empty file');
  if (buf.length > opts.maxBytes) throw badRequest(`File too large (max ${Math.round(opts.maxBytes / 1048576)} MB)`);
  const { mime, ext } = detectType(buf, opts.allowed);
  const dir = opts.isPrivate ? 'private' : 'public';
  return { data: cleanUpload(buf, mime), mime, dir, name: `${randomToken(16)}.${ext}` };
}

export class LocalStorage implements FileStorage {
  constructor(private root: string) {}

  async save(buf: Buffer, opts: SaveOpts): Promise<Saved> {
    const { data, mime, dir, name } = prepare(buf, opts);
    await mkdir(join(resolve(this.root), dir), { recursive: true });
    await writeFile(join(resolve(this.root), dir, name), data);
    return { path: `${dir}/${name}`, mime, bytes: data.length };
  }

  async read(relPath: string): Promise<Buffer> {
    const full = resolve(this.root, normalize(relPath));
    if (!full.startsWith(resolve(this.root) + sep)) throw badRequest('Invalid path');
    return readFile(full).catch((err: NodeJS.ErrnoException) => { throw err.code === 'ENOENT' ? notFound('File') : err; });
  }

  get publicDir(): string {
    return join(resolve(this.root), 'public');
  }
}

/**
 * Stores file bytes in PostgreSQL, for hosts whose disk is wiped on restart. Same validation and
 * naming as LocalStorage; a lower per-file cap keeps the database inside small free-tier quotas.
 */
export class DatabaseStorage implements FileStorage {
  constructor(private db: DB, private maxFileBytes: number) {}

  async save(buf: Buffer, opts: SaveOpts): Promise<Saved> {
    const { data, mime, dir, name } = prepare(buf, { ...opts, maxBytes: Math.min(opts.maxBytes, this.maxFileBytes) });
    const path = `${dir}/${name}`;
    await this.db.insert(storedFiles).values({ path, mime, bytes: data.length, isPrivate: opts.isPrivate, data });
    return { path, mime, bytes: data.length };
  }

  async read(relPath: string): Promise<Buffer> {
    const [f] = await this.db.select({ data: storedFiles.data }).from(storedFiles).where(eq(storedFiles.path, relPath));
    if (!f) throw notFound('File');
    return Buffer.from(f.data);
  }

  /** Public files only, for the /uploads/public route. */
  async readPublic(name: string): Promise<{ data: Buffer; mime: string } | null> {
    if (!/^[A-Za-z0-9_-]+\.[a-z0-9]+$/.test(name)) return null;
    const [f] = await this.db.select({ data: storedFiles.data, mime: storedFiles.mime, isPrivate: storedFiles.isPrivate }).from(storedFiles).where(eq(storedFiles.path, `public/${name}`));
    return f && !f.isPrivate ? { data: Buffer.from(f.data), mime: f.mime } : null;
  }
}

/* ---------- S3-compatible object storage (Supabase Storage, Cloudflare R2, AWS S3) ---------- */

export interface S3Options { endpoint: string; region: string; bucket: string; accessKeyId: string; secretAccessKey: string; prefix?: string }

const sha256Hex = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');
const hmacRaw = (key: string | Buffer, data: string) => createHmac('sha256', key).update(data).digest();
const rfc3986 = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/**
 * AWS Signature Version 4 for one S3 request. Returns the headers to send (everything except host, which fetch sets
 * from the URL). The payload hash is signed, so the store rejects a body changed in transit.
 */
export function signS3Request(o: { method: string; url: URL; headers?: Record<string, string>; payloadHash: string; accessKeyId: string; secretAccessKey: string; region: string; now?: Date }): Record<string, string> {
  const amzDate = (o.now ?? new Date()).toISOString().replace(/[:-]|\.\d{3}/g, '');
  const day = amzDate.slice(0, 8);
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(o.headers ?? {})) headers[k.toLowerCase()] = v;
  Object.assign(headers, { host: o.url.host, 'x-amz-content-sha256': o.payloadHash, 'x-amz-date': amzDate });
  const names = Object.keys(headers).sort();
  const canonicalHeaders = names.map((n) => `${n}:${headers[n].trim().replace(/\s+/g, ' ')}\n`).join('');
  const signedHeaders = names.join(';');
  const path = o.url.pathname.split('/').map((seg) => rfc3986(decodeURIComponent(seg))).join('/');
  const query = [...o.url.searchParams].map(([k, v]) => [rfc3986(k), rfc3986(v)]).sort(([a, x], [b, y]) => (a < b ? -1 : a > b ? 1 : x < y ? -1 : x > y ? 1 : 0)).map(([k, v]) => `${k}=${v}`).join('&');
  const canonicalRequest = [o.method, path, query, canonicalHeaders, signedHeaders, o.payloadHash].join('\n');
  const scope = `${day}/${o.region}/s3/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n');
  const key = hmacRaw(hmacRaw(hmacRaw(hmacRaw(`AWS4${o.secretAccessKey}`, day), o.region), 's3'), 'aws4_request');
  const signature = createHmac('sha256', key).update(stringToSign).digest('hex');
  const { host: _host, ...send } = headers;
  return { ...send, authorization: `AWS4-HMAC-SHA256 Credential=${o.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}` };
}

const STORED_PATH = /^(public|private)\/[A-Za-z0-9_-]+\.[a-z0-9]+$/;

/**
 * Uploads in a private S3-compatible bucket (path-style requests). Same validation and naming as LocalStorage; public
 * files are served through /uploads/public by the app, so the bucket itself never needs public access.
 */
export class S3Storage implements FileStorage {
  constructor(private o: S3Options, private fetchImpl: typeof fetch = fetch) {}

  private async send(method: 'GET' | 'PUT' | 'DELETE', relPath: string, body?: Buffer, headers: Record<string, string> = {}): Promise<Response> {
    const prefix = this.o.prefix ? this.o.prefix.replace(/\/?$/, '/') : '';
    const url = new URL(`${this.o.endpoint.replace(/\/+$/, '')}/${this.o.bucket}/${prefix}${relPath}`);
    const signed = signS3Request({ method, url, headers, payloadHash: sha256Hex(body ?? ''), accessKeyId: this.o.accessKeyId, secretAccessKey: this.o.secretAccessKey, region: this.o.region });
    try {
      return await this.fetchImpl(url, { method, headers: signed, body: body ? new Uint8Array(body) : undefined, signal: AbortSignal.timeout(20_000) });
    } catch {
      throw new AppError(503, 'storage_unavailable', 'File storage is not reachable right now. Try again shortly.');
    }
  }

  private failed(res: Response): never {
    throw new AppError(503, 'storage_unavailable', `File storage refused the request (${res.status}). Try again shortly.`);
  }

  async save(buf: Buffer, opts: SaveOpts): Promise<Saved> {
    const { data, mime, dir, name } = prepare(buf, opts);
    const path = `${dir}/${name}`;
    const res = await this.send('PUT', path, data, { 'content-type': mime });
    if (!res.ok) this.failed(res);
    return { path, mime, bytes: data.length };
  }

  async read(relPath: string): Promise<Buffer> {
    if (!STORED_PATH.test(relPath)) throw badRequest('Invalid path');
    const res = await this.send('GET', relPath);
    if (res.status === 404) throw notFound('File');
    if (!res.ok) this.failed(res);
    return Buffer.from(await res.arrayBuffer());
  }

  /** Public files only, for the /uploads/public route. */
  async readPublic(name: string): Promise<{ data: Buffer; mime: string } | null> {
    if (!STORED_PATH.test(`public/${name}`)) return null;
    const res = await this.send('GET', `public/${name}`);
    if (res.status === 404) return null;
    if (!res.ok) this.failed(res);
    const data = Buffer.from(await res.arrayBuffer());
    // The type stored at upload was detected from the bytes; detect again rather than trusting the store.
    const sig = SIGNATURES.find((s) => s.test(data));
    return { data, mime: sig?.mime ?? 'application/octet-stream' };
  }

  /** Deletes an object; a missing one is not an error. */
  async remove(relPath: string): Promise<void> {
    if (!STORED_PATH.test(relPath)) return;
    const res = await this.send('DELETE', relPath);
    if (!res.ok && res.status !== 404) this.failed(res);
  }
}

export function s3OptionsOf(c: Ctx['config']): S3Options {
  return { endpoint: c.S3_ENDPOINT!, region: c.S3_REGION, bucket: c.S3_BUCKET!, accessKeyId: c.S3_ACCESS_KEY_ID!, secretAccessKey: c.S3_SECRET_ACCESS_KEY!, prefix: c.S3_PREFIX };
}

export function createStorage(ctx: Ctx): FileStorage {
  if (ctx.config.STORAGE_DRIVER === 's3') return new S3Storage(s3OptionsOf(ctx.config));
  return ctx.config.STORAGE_DRIVER === 'database'
    ? new DatabaseStorage(ctx.db, ctx.config.DATABASE_FILE_MAX_MB * 1048576)
    : new LocalStorage(ctx.config.UPLOAD_DIR);
}

export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const DOC_TYPES = [...IMAGE_TYPES, 'application/pdf'];
export const MEDIA_TYPES = ['audio/mpeg', 'video/mp4'];
export const AUDIO_TYPES = ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg'];
/** Voice notes: up to 60 seconds; at typical voice bitrates that is well under this cap. */
export const VOICE_MAX_BYTES = 1.5 * 1048576;
