import { randomInt } from 'node:crypto';
import type { AppConfig } from '../config';
import { hmac } from '../lib/crypto';

/**
 * Short circle-invite codes ("K7WQP-3MXRD"). Letters and digits that look alike (0/O, 1/I/L) are left out, so a code
 * can be read aloud or typed from a message. Ten characters from 31 give about 8 × 10^14 possibilities, and lookups
 * are rate-limited, so codes cannot be found by guessing. Only a keyed hash is stored.
 */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const LENGTH = 10;

export function newInviteCode(): string {
  let c = '';
  for (let i = 0; i < LENGTH; i++) c += ALPHABET[randomInt(ALPHABET.length)];
  return `${c.slice(0, 5)}-${c.slice(5)}`;
}

/** The code in its stored form, or null when the text is not a code (it may be a full invite token instead). */
export function normaliseInviteCode(text: string): string | null {
  const c = text.toUpperCase().replace(/[\s-]/g, '');
  return c.length === LENGTH && [...c].every((x) => ALPHABET.includes(x)) ? c : null;
}

export function inviteCodeHash(config: AppConfig, code: string): string {
  return hmac(config.appSecret, `circle-invite:${normaliseInviteCode(code)}`);
}
