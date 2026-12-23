import type { FastifyRequest } from 'fastify';
import { and, eq, gt, isNull, or } from 'drizzle-orm';
import type { DB } from '../db/client';
import { sessions, userRoles, users } from '../db/schema';
import { sha256 } from './crypto';
import { track } from './context';
import { AppError, forbidden, unauthorized } from './http';

export const SESSION_COOKIE = 'nk_session';
export const CSRF_COOKIE = 'nk_csrf';
export const SESSION_DAYS = 30;
/** App tokens carry a prefix so they are recognisable to secret scanners and never confused with a web session. */
export const APP_TOKEN_PREFIX = 'nka_';
/** The app asks for a new token once the current one is this old. */
export const APP_TOKEN_ROTATE_DAYS = 7;
/** After the new token is first used, requests already on their way with the old one still finish. */
const ROTATION_OVERLAP_MS = 60_000;

export type SessionClient = 'web' | 'app';

export type Role = 'admin' | 'moderator' | 'support' | 'expert' | 'creator' | 'vendor' | 'seller';

export interface AuthInfo {
  userId: string;
  sessionId: string;
  roles: Role[];
  status: string;
  email: string;
  emailVerified: boolean;
  mfaPending: boolean;
  client: SessionClient;
}

declare module 'fastify' {
  interface FastifyRequest {
    auth: AuthInfo | null;
  }
}

/** The bearer token of a request, or null when there is no bearer header. */
export function bearerToken(req: FastifyRequest): string | null {
  const m = /^Bearer +(\S+)$/i.exec(String(req.headers.authorization ?? '').trim());
  return m ? m[1] : null;
}

export async function resolveSession(db: DB, token: string | undefined, client: SessionClient = 'web'): Promise<AuthInfo | null> {
  if (!token) return null;
  const hash = sha256(token);
  const now = new Date();
  const rows = await db
    .select({ s: sessions, u: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(
      // A cookie value is never accepted as a bearer token, nor the other way round.
      eq(sessions.client, client), isNull(sessions.revokedAt), gt(sessions.expiresAt, now),
      client === 'app' ? or(eq(sessions.tokenHash, hash), and(eq(sessions.previousTokenHash, hash), gt(sessions.previousExpiresAt, now))) : eq(sessions.tokenHash, hash),
    ));
  const row = rows[0];
  if (!row || row.u.status === 'deleted') return null;
  // First use of a rotated token proves it arrived, so the old one ends (after requests in flight finish).
  if (row.s.previousTokenHash && row.s.tokenHash === hash && row.s.previousExpiresAt && row.s.previousExpiresAt.getTime() > now.getTime() + ROTATION_OVERLAP_MS) {
    await db.update(sessions).set({ previousExpiresAt: new Date(now.getTime() + ROTATION_OVERLAP_MS) }).where(and(eq(sessions.id, row.s.id), eq(sessions.tokenHash, hash)));
  }
  const roles = await db.select({ role: userRoles.role }).from(userRoles).where(eq(userRoles.userId, row.u.id));
  // Touch last-seen at most every 10 minutes.
  if (Date.now() - row.s.lastSeenAt.getTime() > 600000) {
    await db.update(sessions).set({ lastSeenAt: new Date() }).where(eq(sessions.id, row.s.id));
    // A request on a later (UTC) day than this session's previous activity is a return visit.
    if (row.s.lastSeenAt.toISOString().slice(0, 10) < new Date().toISOString().slice(0, 10)) await track(db, row.u.id, 'return_visit');
  }
  return {
    userId: row.u.id,
    sessionId: row.s.id,
    roles: roles.map((r) => r.role as Role),
    status: row.u.status,
    email: row.u.email,
    emailVerified: Boolean(row.u.emailVerifiedAt),
    mfaPending: row.u.mfaEnabled && !row.s.mfaPassed,
    client,
  };
}

/** Server-side authentication guard. Suspended accounts may only reach routes that opt in (appeals, export, logout). */
export function requireAuth(req: FastifyRequest, opts: { allowSuspended?: boolean; allowMfaPending?: boolean } = {}): AuthInfo {
  const a = req.auth;
  if (!a) throw unauthorized();
  if (a.mfaPending && !opts.allowMfaPending) throw new AppError(401, 'mfa_required', 'Enter your authenticator code to continue.');
  if (a.status === 'suspended' && !opts.allowSuspended) throw new AppError(403, 'account_suspended', 'Your account is suspended. You can submit an appeal from Settings.');
  return a;
}

export function hasRole(a: AuthInfo | null, ...roles: Role[]): boolean {
  return Boolean(a && a.roles.some((r) => roles.includes(r)));
}

export function requireRole(req: FastifyRequest, ...roles: Role[]): AuthInfo {
  const a = requireAuth(req);
  if (!hasRole(a, ...roles)) throw forbidden();
  return a;
}

/** Staff capability map: admin can do everything; others are least-privilege. */
export const STAFF_CAPABILITIES: Record<string, Role[]> = {
  'users.manage': ['admin'],
  'users.view': ['admin', 'support', 'moderator'],
  'moderation': ['admin', 'moderator'],
  'verification': ['admin', 'moderator'],
  'refunds': ['admin', 'support'],
  'commerce': ['admin'],
  'content': ['admin'],
  'analytics': ['admin'],
  'flags': ['admin'],
  'support': ['admin', 'support'],
  'privacy': ['admin', 'support'],
  'audit': ['admin'],
};

export function requireCapability(req: FastifyRequest, capability: keyof typeof STAFF_CAPABILITIES): AuthInfo {
  return requireRole(req, ...STAFF_CAPABILITIES[capability]);
}
