import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, keylen: number, opts: object) => Promise<Buffer>;

const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const KEYLEN = 64;

/** Password hash format: scrypt$N$r$p$saltB64$hashB64 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(password.normalize('NFKC'), salt, KEYLEN, SCRYPT);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const [, N, r, p, saltB64, hashB64] = parts;
  const expected = Buffer.from(hashB64, 'base64');
  const actual = await scrypt(password.normalize('NFKC'), Buffer.from(saltB64, 'base64'), expected.length, {
    N: Number(N), r: Number(r), p: Number(p), maxmem: SCRYPT.maxmem,
  });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** A dummy hash used to equalise timing when the account does not exist. */
export const DUMMY_HASH = 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$' + Buffer.alloc(64).toString('base64');

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function hmac(secret: string, value: string): string {
  return createHmac('sha256', secret).update(value).digest('hex');
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/* ---------- TOTP (RFC 6238, SHA-1, 30 s, 6 digits) ---------- */

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(s: string): Buffer {
  const clean = s.replace(/=+$/, '').toUpperCase();
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const c of clean) {
    const idx = B32.indexOf(c);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

export function totp(secret: string, at = Date.now(), step = 30): string {
  const counter = Math.floor(at / 1000 / step);
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const h = createHmac('sha1', base32Decode(secret)).update(msg).digest();
  const offset = h[h.length - 1] & 0xf;
  const code = ((h.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).toString().padStart(6, '0');
  return code;
}

/** Accepts the current code and ±1 step for clock drift. */
export function verifyTotp(secret: string, code: string, at = Date.now()): boolean {
  if (!/^\d{6}$/.test(code)) return false;
  return [-1, 0, 1].some((w) => safeEqual(totp(secret, at + w * 30000), code));
}

/* ---------- Field encryption (AES-256-GCM) for secrets at rest, e.g. TOTP seeds ---------- */

/**
 * Keys for encrypting fields at rest. `current` encrypts; every key in `keys` decrypts, so old keys can be kept
 * while rows are re-encrypted. `legacy` is the key derived from APP_SECRET, used for ciphertexts written before
 * FIELD_ENCRYPTION_KEYS existed (format `v1.iv.tag.data`, no key prefix) and, while no keys are configured, for new ones.
 */
export interface FieldKeyring { current: { id: string; key: Buffer } | null; keys: Map<string, Buffer>; legacy: Buffer }

const KEY_ID = /^[A-Za-z0-9_-]{1,32}$/;

function keyFrom(secret: string): Buffer {
  return createHash('sha256').update(`field-encryption:${secret}`).digest();
}

/** Parses FIELD_ENCRYPTION_KEYS ("v2:base64key,v1:base64key"; first entry encrypts). Throws on a malformed list. */
export function fieldKeyring(appSecret: string, spec?: string): FieldKeyring {
  const keys = new Map<string, Buffer>();
  let current: FieldKeyring['current'] = null;
  for (const entry of (spec ?? '').split(',').map((x) => x.trim()).filter(Boolean)) {
    const i = entry.indexOf(':');
    const id = entry.slice(0, i);
    const key = Buffer.from(entry.slice(i + 1), 'base64');
    if (i < 1 || !KEY_ID.test(id)) throw new Error('FIELD_ENCRYPTION_KEYS entries must look like "v2:<base64 key>"');
    if (key.length !== 32) throw new Error(`FIELD_ENCRYPTION_KEYS key "${id}" must be 32 bytes, base64-encoded`);
    if (keys.has(id)) throw new Error(`FIELD_ENCRYPTION_KEYS lists key "${id}" twice`);
    keys.set(id, key);
    current ??= { id, key };
  }
  return { current, keys, legacy: keyFrom(appSecret) };
}

const asKeyring = (k: FieldKeyring | string): FieldKeyring => (typeof k === 'string' ? fieldKeyring(k) : k);

function seal(key: Buffer, plaintext: string, aad?: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  if (aad) cipher.setAAD(Buffer.from(aad));
  const enc = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  return `${iv.toString('base64url')}.${cipher.getAuthTag().toString('base64url')}.${enc.toString('base64url')}`;
}

function open(key: Buffer, sealed: string, aad?: string): string {
  const [iv, tag, data] = sealed.split('.');
  if (!iv || !tag || data === undefined) throw new Error('Malformed ciphertext');
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'));
  if (aad) decipher.setAAD(Buffer.from(aad));
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]).toString('utf8');
}

/** The key id a ciphertext was written with, or null for the legacy APP_SECRET format. */
export function fieldKeyId(payload: string): string | null {
  const colon = payload.indexOf(':');
  const dot = payload.indexOf('.');
  return colon > 0 && (dot === -1 || colon < dot) ? payload.slice(0, colon) : null;
}

/** Encrypts with the current key as `<keyId>:iv.tag.data`; legacy `v1.` format while no keys are configured. */
export function encryptField(keys: FieldKeyring | string, plaintext: string): string {
  const k = asKeyring(keys);
  if (!k.current) return `v1.${seal(k.legacy, plaintext)}`;
  return `${k.current.id}:${seal(k.current.key, plaintext, k.current.id)}`;
}

export function decryptField(keys: FieldKeyring | string, payload: string): string {
  const k = asKeyring(keys);
  const id = fieldKeyId(payload);
  if (id !== null) {
    const key = k.keys.get(id);
    if (!key) throw new Error(`No field-encryption key "${id}" is configured (FIELD_ENCRYPTION_KEYS)`);
    return open(key, payload.slice(id.length + 1), id);
  }
  if (!payload.startsWith('v1.')) throw new Error('Unknown ciphertext version');
  return open(k.legacy, payload.slice(3));
}

/** True when a ciphertext is not under the current key (so re-encryption would change it). */
export function needsReencryption(keys: FieldKeyring, payload: string): boolean {
  return keys.current !== null && fieldKeyId(payload) !== keys.current.id;
}
