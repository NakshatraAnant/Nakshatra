import type { FastifyInstance } from 'fastify';
import type { Ctx } from '../lib/context';
import { safeEqual, sha256 } from '../lib/crypto';
import { AppError } from '../lib/http';
import { runScheduledJobsExclusive } from '../services/scheduler';

/** Server-to-server routes. They take no browser session or CSRF token; each authenticates with its own secret. */
export async function internalRoutes(app: FastifyInstance, ctx: Ctx) {
  /**
   * External cron for hosts that sleep when idle (e.g. a free Render instance): wakes the app and runs the due
   * scheduled jobs. Authenticated by the x-cron-secret header. Safe to call twice: overlapping calls share one lease,
   * so a second call while a pass runs answers { ran: false }, and every job is idempotent.
   */
  app.post('/api/v1/internal/cron/tick', { config: { rateLimit: { max: 30, timeWindow: '10 minutes' } } }, async (req) => {
    const secret = ctx.config.CRON_SECRET;
    // Without a configured secret the endpoint does not exist.
    if (!secret) throw new AppError(404, 'not_found', 'Not found');
    const given = String(req.headers['x-cron-secret'] ?? '');
    // Hashing both sides gives equal lengths, so the comparison is constant-time whatever was sent.
    if (!given || !safeEqual(sha256(given), sha256(secret))) throw new AppError(401, 'unauthorized', 'Invalid cron secret.');
    const started = Date.now();
    const r = await runScheduledJobsExclusive(ctx, 'cron');
    return r.ran ? { ran: true, results: r.results, ms: Date.now() - started } : { ran: false, reason: 'Another pass is already running.' };
  });
}
