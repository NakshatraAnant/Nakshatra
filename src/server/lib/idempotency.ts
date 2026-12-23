import type { FastifyInstance, FastifyRequest } from 'fastify';
import { and, eq, isNull, lt } from 'drizzle-orm';
import * as s from '../db/schema';
import type { Ctx } from './context';
import { decryptField, encryptField, sha256 } from './crypto';
import { AppError } from './http';

/**
 * Safe retries. A signed-in client may send "Idempotency-Key: <random>" with any JSON write. If the connection drops
 * and the app sends the same request again, it receives the first answer and nothing happens twice.
 *
 * Only successful answers are remembered: after an error the same key may be tried again. Sign-in routes are left out,
 * because their answers hold secrets that must exist only once.
 */
const KEY = /^[A-Za-z0-9_-]{16,64}$/;
/** A first request older than this without an answer is treated as lost (the server restarted while handling it). */
const STALE_MS = 60_000;
const MAX_BODY = 256 * 1024;

declare module 'fastify' {
  interface FastifyRequest { idempotencyKey?: string }
}

const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function keyOf(req: FastifyRequest): string | null {
  if (!UNSAFE.has(req.method) || !req.auth || !req.url.startsWith('/api/v1/') || req.url.startsWith('/api/v1/auth/')) return null;
  const h = req.headers['idempotency-key'];
  if (h === undefined) return null;
  if (typeof h !== 'string' || !KEY.test(h)) throw new AppError(400, 'bad_idempotency_key', 'The Idempotency-Key header must be 16 to 64 letters, digits, - or _.');
  // File uploads are streamed, so the body is not available to compare; a repeated upload only leaves an unused file.
  return String(req.headers['content-type'] ?? '').startsWith('multipart/') ? null : h;
}

export function registerIdempotency(app: FastifyInstance, ctx: Ctx) {
  const row = (userId: string, key: string) => and(eq(s.requestKeys.userId, userId), eq(s.requestKeys.key, key));

  app.addHook('preHandler', async (req, reply) => {
    const key = keyOf(req);
    if (!key) return;
    const userId = req.auth!.userId;
    const fingerprint = sha256(`${req.method} ${req.url}\n${JSON.stringify(req.body ?? null)}`);
    const claim = () => ctx.db.insert(s.requestKeys).values({ userId, key, fingerprint }).onConflictDoNothing().returning({ k: s.requestKeys.key });
    if (!(await claim()).length) {
      const [seen] = await ctx.db.select().from(s.requestKeys).where(row(userId, key));
      if (seen && seen.fingerprint !== fingerprint) throw new AppError(422, 'idempotency_key_reused', 'That Idempotency-Key was already used for a different request.');
      if (seen?.status && seen.bodyEnc) {
        return reply.code(seen.status).header('idempotent-replayed', 'true').header('content-type', 'application/json; charset=utf-8').send(decryptField(ctx.config.fieldKeys, seen.bodyEnc));
      }
      // Still running, or lost: only a lost one may be taken over, and only by one of the retries.
      await ctx.db.delete(s.requestKeys).where(and(row(userId, key), isNull(s.requestKeys.status), lt(s.requestKeys.createdAt, new Date(Date.now() - STALE_MS))));
      if (!(await claim()).length) throw new AppError(409, 'request_in_progress', 'This is still being saved. Try again in a moment.');
    }
    req.idempotencyKey = key;
  });

  app.addHook('onSend', async (req, reply, payload) => {
    const key = req.idempotencyKey;
    if (!key || !req.auth) return payload;
    const text = typeof payload === 'string' ? payload : null;
    // The member may have just deleted their account, in which case the key went with it.
    if (reply.statusCode < 300 && text !== null && text.length <= MAX_BODY) {
      await ctx.db.update(s.requestKeys).set({ status: reply.statusCode, bodyEnc: encryptField(ctx.config.fieldKeys, text) }).where(row(req.auth.userId, key));
    } else {
      await ctx.db.delete(s.requestKeys).where(row(req.auth.userId, key));
    }
    return payload;
  });
}
