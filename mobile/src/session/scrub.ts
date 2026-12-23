/**
 * What may be saved on the phone between visits. Saved screens are encrypted, and even so they must never say which
 * pen name belongs to the person holding the phone: their own pen-name posts and replies, and the pen name itself,
 * are taken out before anything is written.
 */
const SAVED = new Set(['me', 'config', 'identity', 'circles', 'circle', 'circle-feed', 'feed', 'games', 'sessions', 'progress']);

/** Journal, prompt answers, notifications, search, settings and anything else not listed are never saved. */
export const mayBeSaved = (key: readonly unknown[]) => typeof key[0] === 'string' && SAVED.has(key[0]);

const isOwnPenName = (v: Record<string, unknown>) => {
  if (v.isMine !== true) return false;
  const author = v.author as Record<string, unknown> | undefined;
  return v.pseudonymous === true || Boolean(author && 'pseudonym' in author && author.pseudonym);
};

export function scrub(value: unknown): unknown {
  if (Array.isArray(value)) return value.filter((v) => !(v && typeof v === 'object' && isOwnPenName(v as Record<string, unknown>))).map(scrub);
  if (value && typeof value === 'object') {
    // A post's author keeps its pen name: it is someone else's, and says nothing about them.
    const own = 'pseudonym' in value && ('handle' in value || 'userId' in value);
    return Object.fromEntries(Object.entries(value).filter(([k]) => !(own && k === 'pseudonym')).map(([k, v]) => [k, scrub(v)]));
  }
  return value;
}
