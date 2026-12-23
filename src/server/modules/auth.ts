import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { and, eq, gt, inArray, isNull, ne, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import QRCode from 'qrcode';
import * as s from '../db/schema';
import type { Ctx } from '../lib/context';
import { audit, track } from '../lib/context';
import { normaliseAppearance } from '../../shared/appearance';
import {
  DUMMY_HASH, decryptField, encryptField, generateTotpSecret, hashPassword, randomToken, sha256, verifyPassword, verifyTotp,
} from '../lib/crypto';
import { AppError, badRequest, conflict, notFound, parse, unauthorized } from '../lib/http';
import { evaluateReferral } from '../services/referrals';
import { claimPendingGiftsForUser } from '../services/gifts';
import { clearRecoveryCodes, consumeRecoveryCode, issueRecoveryCodes, looksLikeRecoveryCode, recoveryCodesRemaining } from '../services/mfaRecovery';
import { APP_TOKEN_PREFIX, APP_TOKEN_ROTATE_DAYS, CSRF_COOKIE, SESSION_COOKIE, SESSION_DAYS, bearerToken, requireAuth } from '../lib/auth';
import { notify, sendEmail, NOTIFICATION_CATEGORIES } from '../lib/notify';

export const POLICY_VERSION = '2026-10-v1';

const Password = z.string().min(10, 'Use at least 10 characters.').max(200);
const Email = z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address.'));

/** `client: 'app'` answers with a bearer token instead of setting a cookie. */
const ClientFields = {
  client: z.enum(['web', 'app']).default('web'),
  deviceName: z.string().trim().max(60).regex(/^[^\p{C}]*$/u).optional(),
};
type ClientInfo = { client: 'web' | 'app'; deviceName?: string };

export const SignupBody = z.object({
  ...ClientFields,
  email: Email,
  password: Password,
  displayName: z.string().trim().min(1).max(60),
  confirmAdult: z.literal(true, { message: 'Nakshatra is available to adults (18+) only.' }),
  acceptTerms: z.literal(true, { message: 'Please accept the terms and privacy policy.' }),
  referralCode: z.string().trim().max(32).optional(),
  /** Archetype share link the visitor arrived from (aggregate attribution only). */
  shareSlug: z.string().trim().min(8).max(32).optional(),
});

const LoginBody = z.object({ ...ClientFields, email: Email, password: z.string().min(1).max(200), totp: z.string().max(10).optional(), recoveryCode: z.string().max(40).optional() });

function slugHandle(name: string): string {
  const base = name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 16) || 'star';
  return `${base}${Math.floor(1000 + Math.random() * 9000)}`;
}

async function recoveryCodeUsed(ctx: Ctx, userId: string, ip: string) {
  const remaining = await recoveryCodesRemaining(ctx.db, userId);
  await audit(ctx.db, { actorId: userId, action: 'auth.mfa_recovery_used', ip, meta: { remaining } });
  await notify(ctx, ctx.db, { userId, category: 'security', title: 'A recovery code was used to sign in', body: `${remaining} recovery code${remaining === 1 ? '' : 's'} left. If this wasn’t you, change your password and create new codes in Settings → Security.`, link: '/settings/security' });
}

/** Starts a session. Web sessions live in an HttpOnly cookie; app sessions return a bearer token (shown once, stored hashed). */
export async function createSession(ctx: Ctx, reply: FastifyReply, req: FastifyRequest, userId: string, mfaPassed: boolean, from: ClientInfo = { client: 'web' }): Promise<{ session?: AppSession }> {
  const token = (from.client === 'app' ? APP_TOKEN_PREFIX : '') + randomToken(32);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000);
  await ctx.db.insert(s.sessions).values({
    userId, tokenHash: sha256(token), expiresAt, ip: req.ip, userAgent: String(req.headers['user-agent'] ?? '').slice(0, 300), mfaPassed,
    client: from.client, deviceName: from.client === 'app' ? from.deviceName || 'Phone' : null,
  });
  if (from.client === 'app') return { session: appSession(token, expiresAt) };
  reply.setCookie(SESSION_COOKIE, token, {
    httpOnly: true, sameSite: 'lax', secure: ctx.config.isProd, path: '/', expires: expiresAt,
  });
  return {};
}

interface AppSession { token: string; expiresAt: string; rotateAfter: string }
const appSession = (token: string, expiresAt: Date): AppSession => ({ token, expiresAt: expiresAt.toISOString(), rotateAfter: new Date(Date.now() + APP_TOKEN_ROTATE_DAYS * 86400000).toISOString() });

export async function issueEmailToken(ctx: Ctx, userId: string, purpose: 'verify_email' | 'reset_password', hours: number) {
  const token = randomToken(24);
  await ctx.db.insert(s.authTokens).values({ userId, purpose, tokenHash: sha256(token), expiresAt: new Date(Date.now() + hours * 3600000) });
  return token;
}

export async function meFor(ctx: Ctx, userId: string) {
  const [u] = await ctx.db.select().from(s.users).where(eq(s.users.id, userId));
  const [p] = await ctx.db.select().from(s.profiles).where(eq(s.profiles.userId, userId));
  const roles = await ctx.db.select({ role: s.userRoles.role }).from(s.userRoles).where(eq(s.userRoles.userId, userId));
  const [bp] = await ctx.db.select({ id: s.birthProfiles.id }).from(s.birthProfiles).where(and(eq(s.birthProfiles.userId, userId), eq(s.birthProfiles.isPrimary, true)));
  const [assessment] = await ctx.db.select({ id: s.assessmentResults.id }).from(s.assessmentResults).where(eq(s.assessmentResults.userId, userId)).limit(1);
  return {
    id: u.id,
    email: u.email,
    emailVerified: Boolean(u.emailVerifiedAt),
    status: u.status,
    mfaEnabled: u.mfaEnabled,
    roles: roles.map((r) => r.role),
    referralCode: u.referralCode,
    hasBirthProfile: Boolean(bp),
    hasAssessment: Boolean(assessment),
    onboardingComplete: Boolean(p?.onboardingCompletedAt),
    profile: p ? {
      handle: p.handle, displayName: p.displayName, fullName: p.fullName, avatarUrl: p.avatarUrl, theme: p.theme, emblem: p.emblem,
      background: p.background, language: p.language, colorScheme: p.colorScheme, appearance: normaliseAppearance(p.appearance), reducedMotion: p.reducedMotion,
      preferredSystem: p.preferredSystem, visibility: p.visibility,
    } : null,
  };
}

export async function authRoutes(app: FastifyInstance, ctx: Ctx) {
  const strict = { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } };

  app.get('/api/v1/auth/csrf', async (req, reply) => {
    // The CSRF cookie is set by the global hook; returning it lets SPA clients prime it.
    return reply.send({ ok: true });
  });

  app.post('/api/v1/auth/signup', strict, async (req, reply) => {
    const body = parse(SignupBody, req.body);
    const existing = await ctx.db.select({ id: s.users.id }).from(s.users).where(sql`lower(${s.users.email}) = ${body.email}`);
    if (existing.length) throw conflict('An account with this email already exists. Try signing in instead.');
    const passwordHash = await hashPassword(body.password);
    const userId = await ctx.db.transaction(async (tx) => {
      let referrer: string | null = null;
      if (body.referralCode) {
        const [r] = await tx.select({ id: s.users.id }).from(s.users).where(eq(s.users.referralCode, body.referralCode.toUpperCase()));
        referrer = r?.id ?? null;
      }
      const [u] = await tx.insert(s.users).values({
        email: body.email, passwordHash, ageConfirmedAt: new Date(), referralCode: `NK${randomToken(5).toUpperCase().replace(/[^A-Z0-9]/g, 'X')}`, referredBy: referrer,
      }).returning();
      let handle = slugHandle(body.displayName);
      for (let i = 0; i < 5; i++) {
        const clash = await tx.select({ id: s.profiles.userId }).from(s.profiles).where(sql`lower(${s.profiles.handle}) = ${handle}`);
        if (!clash.length) break;
        handle = slugHandle(body.displayName);
      }
      await tx.insert(s.profiles).values({ userId: u.id, handle, displayName: body.displayName });
      await tx.insert(s.consentRecords).values([
        { userId: u.id, purpose: 'terms', granted: true, policyVersion: POLICY_VERSION },
        { userId: u.id, purpose: 'privacy', granted: true, policyVersion: POLICY_VERSION },
      ]);
      await tx.insert(s.notificationSettings).values({ userId: u.id, unsubscribeTokenHash: sha256(randomToken(16)) });
      await tx.insert(s.notificationPreferences).values(NOTIFICATION_CATEGORIES.map((category) => ({
        userId: u.id, category, inApp: true, email: ['security', 'orders', 'bookings'].includes(category),
      })));
      if (referrer) await tx.insert(s.referrals).values({ referrerId: referrer, referredId: u.id, channel: 'signup' });
      await track(tx, body.client === 'app' ? null : u.id, 'signup_completed', { referred: Boolean(referrer) });
      await audit(tx, { actorId: u.id, action: 'auth.signup', targetType: 'user', targetId: u.id, ip: req.ip });
      return u.id;
    });
    if (body.shareSlug) {
      const hit = await ctx.db.update(s.identityShares).set({ signups: sql`${s.identityShares.signups} + 1` }).where(and(eq(s.identityShares.slug, body.shareSlug), isNull(s.identityShares.revokedAt))).returning({ id: s.identityShares.id });
      if (hit.length) await track(ctx.db, body.client === 'app' ? null : userId, 'identity_share_signup', {});
    }
    const token = await issueEmailToken(ctx, userId, 'verify_email', 48);
    await sendEmail(ctx, ctx.db, body.email, 'Verify your Nakshatra email', `Welcome to Nakshatra.\n\nVerify your email: ${ctx.config.APP_ORIGIN}/verify-email?token=${token}\n\nThis link expires in 48 hours.`);
    const started = await createSession(ctx, reply, req, userId, true, body);
    return reply.code(201).send({ user: await meFor(ctx, userId), ...started });
  });

  app.post('/api/v1/auth/login', strict, async (req, reply) => {
    const body = parse(LoginBody, req.body);
    const [u] = await ctx.db.select().from(s.users).where(and(sql`lower(${s.users.email}) = ${body.email}`, ne(s.users.status, 'deleted')));
    // Per-account throttle on top of the per-IP limit: slows distributed password guessing against one account.
    if (u) {
      const [{ n }] = await ctx.db.select({ n: sql<number>`count(*)::int` }).from(s.auditLogs)
        .where(and(eq(s.auditLogs.actorId, u.id), inArray(s.auditLogs.action, ['auth.login_failed', 'auth.mfa_failed']), gt(s.auditLogs.createdAt, new Date(Date.now() - 15 * 60000))));
      if (n >= 8) throw new AppError(429, 'too_many_attempts', 'Too many unsuccessful sign-in attempts. Try again in 15 minutes or reset your password.');
    }
    const ok = await verifyPassword(body.password, u?.passwordHash ?? DUMMY_HASH);
    if (!u || !ok) {
      await audit(ctx.db, { actorId: u?.id ?? null, action: 'auth.login_failed', ip: req.ip });
      throw new AppError(401, 'invalid_credentials', 'Email or password is incorrect.');
    }
    let mfaPassed = !u.mfaEnabled;
    if (u.mfaEnabled) {
      if (!body.totp && !body.recoveryCode) return reply.code(200).send({ mfaRequired: true });
      const totpOk = !!body.totp && verifyTotp(decryptField(ctx.config.fieldKeys, u.mfaSecret!), body.totp);
      const recoveryOk = !totpOk && !!body.recoveryCode && await consumeRecoveryCode(ctx, ctx.db, u.id, body.recoveryCode);
      if (!totpOk && !recoveryOk) {
        await audit(ctx.db, { actorId: u.id, action: 'auth.mfa_failed', ip: req.ip, meta: { method: body.recoveryCode ? 'recovery_code' : 'totp' } });
        throw new AppError(401, 'invalid_mfa', body.recoveryCode ? 'That recovery code is not valid or has already been used.' : 'That authenticator code is not valid.');
      }
      if (recoveryOk) await recoveryCodeUsed(ctx, u.id, req.ip);
      mfaPassed = true;
    }
    const started = await createSession(ctx, reply, req, u.id, mfaPassed, body);
    await audit(ctx.db, { actorId: u.id, action: 'auth.login', ip: req.ip });
    if (u.createdAt.toISOString().slice(0, 10) < new Date().toISOString().slice(0, 10)) await track(ctx.db, u.id, 'return_visit');
    await notify(ctx, ctx.db, { userId: u.id, category: 'security', title: 'New sign-in to your account', body: `Signed in from ${body.client === 'app' ? `the app on ${body.deviceName || 'a phone'}` : String(req.headers['user-agent'] ?? 'a browser').slice(0, 60)}. If this wasn’t you, revoke the session in Settings → Security.`, link: '/settings/security' });
    return reply.send({ user: await meFor(ctx, u.id), ...started });
  });

  /**
   * Swaps the app's token for a new one and extends the session. The old token keeps working until the new one is
   * first used, so a reply lost on a bad connection never signs anyone out; after that it stops within a minute.
   */
  app.post('/api/v1/auth/token/rotate', strict, async (req) => {
    const a = requireAuth(req, { allowSuspended: true });
    const current = bearerToken(req);
    if (a.client !== 'app' || !current) throw badRequest('Only the app uses tokens.');
    const token = APP_TOKEN_PREFIX + randomToken(32);
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000);
    const hash = sha256(current);
    // Conditional on the token that was presented, so of two simultaneous rotations only a still-valid token wins.
    const res = await ctx.db.update(s.sessions).set({ tokenHash: sha256(token), previousTokenHash: hash, previousExpiresAt: sql`case when ${s.sessions.tokenHash} = ${hash} then ${s.sessions.expiresAt} else ${s.sessions.previousExpiresAt} end`, rotatedAt: new Date(), expiresAt })
      .where(and(eq(s.sessions.id, a.sessionId), isNull(s.sessions.revokedAt), or(eq(s.sessions.tokenHash, hash), and(eq(s.sessions.previousTokenHash, hash), gt(s.sessions.previousExpiresAt, new Date()))))).returning({ id: s.sessions.id });
    if (!res.length) throw new AppError(401, 'invalid_token', 'You have been signed out. Sign in again to continue.');
    return { session: appSession(token, expiresAt) };
  });

  /** Signs out every device, or every device except this one. */
  app.post('/api/v1/auth/logout-all', strict, async (req, reply) => {
    const a = requireAuth(req, { allowSuspended: true });
    const { keepCurrent } = parse(z.object({ keepCurrent: z.boolean().default(false) }), req.body ?? {});
    const ended = await ctx.db.update(s.sessions).set({ revokedAt: new Date() })
      .where(and(eq(s.sessions.userId, a.userId), isNull(s.sessions.revokedAt), keepCurrent ? ne(s.sessions.id, a.sessionId) : undefined)).returning({ id: s.sessions.id });
    await audit(ctx.db, { actorId: a.userId, action: 'auth.logout_all', ip: req.ip, meta: { ended: ended.length, keptCurrent: keepCurrent } });
    if (!keepCurrent && a.client === 'web') reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return reply.send({ ok: true, ended: ended.length });
  });

  app.post('/api/v1/auth/logout', async (req, reply) => {
    if (req.auth) await ctx.db.update(s.sessions).set({ revokedAt: new Date() }).where(eq(s.sessions.id, req.auth.sessionId));
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return reply.send({ ok: true });
  });

  app.get('/api/v1/auth/me', async (req, reply) => {
    if (!req.auth) return reply.send({ user: null });
    if (req.auth.mfaPending) return reply.send({ user: null, mfaRequired: true });
    return reply.send({ user: await meFor(ctx, req.auth.userId) });
  });

  app.post('/api/v1/auth/verify-email', async (req, reply) => {
    const { token } = parse(z.object({ token: z.string().min(10) }), req.body);
    const [t] = await ctx.db.select().from(s.authTokens).where(and(eq(s.authTokens.tokenHash, sha256(token)), eq(s.authTokens.purpose, 'verify_email'), isNull(s.authTokens.usedAt)));
    if (!t || t.expiresAt < new Date()) throw badRequest('This verification link is invalid or has expired.');
    await ctx.db.transaction(async (tx) => {
      await tx.update(s.authTokens).set({ usedAt: new Date() }).where(eq(s.authTokens.id, t.id));
      await tx.update(s.users).set({ emailVerifiedAt: new Date() }).where(eq(s.users.id, t.userId));
      await track(tx, t.userId, 'email_verified', {});
    });
    await evaluateReferral(ctx, ctx.db, t.userId);
    // Gifts sent to this address become claimable (and are claimed) once the email is verified.
    await claimPendingGiftsForUser(ctx, t.userId);
    return reply.send({ ok: true });
  });

  app.post('/api/v1/auth/resend-verification', strict, async (req, reply) => {
    const a = requireAuth(req);
    if (a.emailVerified) return reply.send({ ok: true });
    const token = await issueEmailToken(ctx, a.userId, 'verify_email', 48);
    await sendEmail(ctx, ctx.db, a.email, 'Verify your Nakshatra email', `Verify your email: ${ctx.config.APP_ORIGIN}/verify-email?token=${token}`);
    return reply.send({ ok: true });
  });

  app.post('/api/v1/auth/forgot-password', strict, async (req, reply) => {
    const { email } = parse(z.object({ email: Email }), req.body);
    const [u] = await ctx.db.select().from(s.users).where(and(sql`lower(${s.users.email}) = ${email}`, eq(s.users.status, 'active')));
    if (u) {
      const token = await issueEmailToken(ctx, u.id, 'reset_password', 1);
      await sendEmail(ctx, ctx.db, u.email, 'Reset your Nakshatra password', `Reset your password: ${ctx.config.APP_ORIGIN}/reset-password?token=${token}\n\nThis link expires in 1 hour. If you didn’t ask for this, you can ignore this email.`);
    }
    // Same response whether or not the account exists.
    return reply.send({ ok: true });
  });

  app.post('/api/v1/auth/reset-password', strict, async (req, reply) => {
    const { token, password } = parse(z.object({ token: z.string().min(10), password: Password }), req.body);
    const [t] = await ctx.db.select().from(s.authTokens).where(and(eq(s.authTokens.tokenHash, sha256(token)), eq(s.authTokens.purpose, 'reset_password'), isNull(s.authTokens.usedAt)));
    if (!t || t.expiresAt < new Date()) throw badRequest('This reset link is invalid or has expired.');
    const passwordHash = await hashPassword(password);
    await ctx.db.transaction(async (tx) => {
      // Claimed atomically (one use, even if submitted twice), and every other outstanding reset link stops working.
      const used = await tx.update(s.authTokens).set({ usedAt: new Date() }).where(and(eq(s.authTokens.id, t.id), isNull(s.authTokens.usedAt))).returning({ id: s.authTokens.id });
      if (!used.length) throw badRequest('This reset link is invalid or has expired.');
      await tx.update(s.authTokens).set({ usedAt: new Date() }).where(and(eq(s.authTokens.userId, t.userId), eq(s.authTokens.purpose, 'reset_password'), isNull(s.authTokens.usedAt)));
      await tx.update(s.users).set({ passwordHash, updatedAt: new Date() }).where(eq(s.users.id, t.userId));
      await tx.update(s.sessions).set({ revokedAt: new Date() }).where(and(eq(s.sessions.userId, t.userId), isNull(s.sessions.revokedAt)));
      await audit(tx, { actorId: t.userId, action: 'auth.password_reset', ip: req.ip });
    });
    await notify(ctx, ctx.db, { userId: t.userId, category: 'security', title: 'Your password was changed', body: 'All sessions were signed out.' });
    return reply.send({ ok: true });
  });

  app.post('/api/v1/auth/change-password', strict, async (req, reply) => {
    const a = requireAuth(req);
    const { currentPassword, newPassword } = parse(z.object({ currentPassword: z.string(), newPassword: Password }), req.body);
    const [u] = await ctx.db.select().from(s.users).where(eq(s.users.id, a.userId));
    if (!(await verifyPassword(currentPassword, u.passwordHash))) throw badRequest('Current password is incorrect.');
    await ctx.db.update(s.users).set({ passwordHash: await hashPassword(newPassword), updatedAt: new Date() }).where(eq(s.users.id, a.userId));
    await ctx.db.update(s.sessions).set({ revokedAt: new Date() }).where(and(eq(s.sessions.userId, a.userId), ne(s.sessions.id, a.sessionId), isNull(s.sessions.revokedAt)));
    await ctx.db.update(s.authTokens).set({ usedAt: new Date() }).where(and(eq(s.authTokens.userId, a.userId), eq(s.authTokens.purpose, 'reset_password'), isNull(s.authTokens.usedAt)));
    await audit(ctx.db, { actorId: a.userId, action: 'auth.password_change', ip: req.ip });
    await notify(ctx, ctx.db, { userId: a.userId, category: 'security', title: 'Your password was changed', body: 'Other sessions were signed out.' });
    return reply.send({ ok: true });
  });

  app.get('/api/v1/auth/sessions', async (req) => {
    const a = requireAuth(req);
    const rows = await ctx.db.select().from(s.sessions).where(and(eq(s.sessions.userId, a.userId), isNull(s.sessions.revokedAt)));
    return {
      sessions: rows.filter((r) => r.expiresAt > new Date()).map((r) => ({
        id: r.id, createdAt: r.createdAt, lastSeenAt: r.lastSeenAt, userAgent: r.userAgent, client: r.client, deviceName: r.deviceName, current: r.id === a.sessionId,
      })),
    };
  });

  app.delete('/api/v1/auth/sessions/:id', async (req, reply) => {
    const a = requireAuth(req);
    const { id } = parse(z.object({ id: z.uuid() }), req.params);
    const res = await ctx.db.update(s.sessions).set({ revokedAt: new Date() }).where(and(eq(s.sessions.id, id), eq(s.sessions.userId, a.userId))).returning();
    if (!res.length) throw notFound('Session');
    await audit(ctx.db, { actorId: a.userId, action: 'auth.session_revoke', targetType: 'session', targetId: id, ip: req.ip });
    return reply.send({ ok: true });
  });

  app.post('/api/v1/auth/mfa/setup', strict, async (req) => {
    const a = requireAuth(req);
    // Re-enrolling would silently replace (and switch off) an active second factor; turning it off requires
    // the password and a current code via /mfa/disable.
    const [cur] = await ctx.db.select({ on: s.users.mfaEnabled }).from(s.users).where(eq(s.users.id, a.userId));
    if (cur?.on) throw conflict('Two-step verification is already on. Turn it off with your password and a current code first.');
    const secret = generateTotpSecret();
    await ctx.db.update(s.users).set({ mfaSecret: encryptField(ctx.config.fieldKeys, secret), mfaEnabled: false }).where(eq(s.users.id, a.userId));
    const uri = `otpauth://totp/Nakshatra:${encodeURIComponent(a.email)}?secret=${secret}&issuer=Nakshatra`;
    return { secret, otpauthUrl: uri, qrDataUrl: await QRCode.toDataURL(uri) };
  });

  app.post('/api/v1/auth/mfa/enable', strict, async (req, reply) => {
    const a = requireAuth(req);
    const { code } = parse(z.object({ code: z.string() }), req.body);
    const [u] = await ctx.db.select().from(s.users).where(eq(s.users.id, a.userId));
    if (!u.mfaSecret || !verifyTotp(decryptField(ctx.config.fieldKeys, u.mfaSecret), code)) throw badRequest('That code is not valid. Check the time on your device and try again.');
    await ctx.db.update(s.users).set({ mfaEnabled: true }).where(eq(s.users.id, a.userId));
    await ctx.db.update(s.sessions).set({ mfaPassed: true }).where(eq(s.sessions.id, a.sessionId));
    const recoveryCodes = await issueRecoveryCodes(ctx, ctx.db, a.userId);
    await audit(ctx.db, { actorId: a.userId, action: 'auth.mfa_enabled', ip: req.ip });
    await notify(ctx, ctx.db, { userId: a.userId, category: 'security', title: 'Two-step verification turned on', body: 'Keep your recovery codes somewhere safe — they are the only way back in if you lose your authenticator.' });
    return reply.send({ ok: true, recoveryCodes });
  });

  app.post('/api/v1/auth/mfa/disable', strict, async (req, reply) => {
    const a = requireAuth(req);
    const { password, code } = parse(z.object({ password: z.string().min(1).max(200), code: z.string().max(40) }), req.body);
    const [u] = await ctx.db.select().from(s.users).where(eq(s.users.id, a.userId));
    // Fresh re-authentication: the password AND a current authenticator code (or an unused recovery code, for a lost device).
    if (!(await verifyPassword(password, u.passwordHash))) {
      await audit(ctx.db, { actorId: a.userId, action: 'auth.mfa_disable_failed', ip: req.ip, meta: { reason: 'password' } });
      throw unauthorized('Password is incorrect.');
    }
    const disableTotpOk = !!u.mfaSecret && verifyTotp(decryptField(ctx.config.fieldKeys, u.mfaSecret), code);
    if (u.mfaEnabled && !disableTotpOk && !(looksLikeRecoveryCode(code) && await consumeRecoveryCode(ctx, ctx.db, a.userId, code))) {
      await audit(ctx.db, { actorId: a.userId, action: 'auth.mfa_disable_failed', ip: req.ip, meta: { reason: 'code' } });
      throw new AppError(401, 'invalid_mfa', 'That authenticator code is not valid.');
    }
    await ctx.db.update(s.users).set({ mfaEnabled: false, mfaSecret: null, updatedAt: new Date() }).where(eq(s.users.id, a.userId));
    await clearRecoveryCodes(ctx.db, a.userId);
    // A security change signs out every other session.
    await ctx.db.update(s.sessions).set({ revokedAt: new Date() }).where(and(eq(s.sessions.userId, a.userId), ne(s.sessions.id, a.sessionId), isNull(s.sessions.revokedAt)));
    await audit(ctx.db, { actorId: a.userId, action: 'auth.mfa_disabled', ip: req.ip });
    await notify(ctx, ctx.db, { userId: a.userId, category: 'security', title: 'Two-step verification turned off', body: 'Other sessions were signed out. If this wasn’t you, reset your password now.', link: '/settings/security' });
    return reply.send({ ok: true });
  });

  app.post('/api/v1/auth/mfa/verify', strict, async (req, reply) => {
    const a = requireAuth(req, { allowMfaPending: true });
    const { code } = parse(z.object({ code: z.string().max(40) }), req.body);
    const [u] = await ctx.db.select().from(s.users).where(eq(s.users.id, a.userId));
    const totpOk = !!u.mfaSecret && verifyTotp(decryptField(ctx.config.fieldKeys, u.mfaSecret), code);
    const recoveryOk = !totpOk && looksLikeRecoveryCode(code) && await consumeRecoveryCode(ctx, ctx.db, a.userId, code);
    if (!totpOk && !recoveryOk) {
      await audit(ctx.db, { actorId: a.userId, action: 'auth.mfa_failed', ip: req.ip });
      throw new AppError(401, 'invalid_mfa', 'That code is not valid.');
    }
    if (recoveryOk) await recoveryCodeUsed(ctx, a.userId, req.ip);
    await ctx.db.update(s.sessions).set({ mfaPassed: true }).where(eq(s.sessions.id, a.sessionId));
    return reply.send({ user: await meFor(ctx, a.userId) });
  });

  app.get('/api/v1/auth/mfa/recovery-codes', async (req, reply) => {
    const a = requireAuth(req);
    return reply.send({ remaining: await recoveryCodesRemaining(ctx.db, a.userId) });
  });

  /** New set of recovery codes. Needs the password and a current authenticator code; old codes stop working. */
  app.post('/api/v1/auth/mfa/recovery-codes', strict, async (req, reply) => {
    const a = requireAuth(req);
    const { password, code } = parse(z.object({ password: z.string().min(1).max(200), code: z.string().max(10) }), req.body);
    const [u] = await ctx.db.select().from(s.users).where(eq(s.users.id, a.userId));
    if (!u.mfaEnabled || !u.mfaSecret) throw conflict('Turn on two-step verification first.');
    if (!(await verifyPassword(password, u.passwordHash))) {
      await audit(ctx.db, { actorId: a.userId, action: 'auth.mfa_recovery_regen_failed', ip: req.ip, meta: { reason: 'password' } });
      throw unauthorized('Password is incorrect.');
    }
    if (!verifyTotp(decryptField(ctx.config.fieldKeys, u.mfaSecret), code)) {
      await audit(ctx.db, { actorId: a.userId, action: 'auth.mfa_recovery_regen_failed', ip: req.ip, meta: { reason: 'code' } });
      throw new AppError(401, 'invalid_mfa', 'That authenticator code is not valid.');
    }
    const recoveryCodes = await issueRecoveryCodes(ctx, ctx.db, a.userId);
    await audit(ctx.db, { actorId: a.userId, action: 'auth.mfa_recovery_regenerated', ip: req.ip });
    await notify(ctx, ctx.db, { userId: a.userId, category: 'security', title: 'New recovery codes created', body: 'Your previous recovery codes no longer work.', link: '/settings/security' });
    return reply.send({ recoveryCodes });
  });

  // Development mailbox (never registered in production).
  if (!ctx.config.isProd && ctx.config.MAIL_TRANSPORT === 'dev_mailbox') {
    app.get('/api/v1/dev/mailbox', async (req) => {
      // Contains sign-in links for every account: only ever answer requests from this machine.
      // A tunnel or reverse proxy on this machine also connects from 127.0.0.1, so anything that arrived through
      // one (it adds forwarding headers) is refused too: the mailbox must never be reachable from outside.
      const peer = req.socket.remoteAddress ?? '';
      const h = req.headers;
      const proxied = Boolean(h['x-forwarded-for'] || h['x-forwarded-host'] || h['x-real-ip'] || h.forwarded || h['cf-connecting-ip'] || h['cf-ray'] || h['true-client-ip']);
      if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(peer) || proxied) throw notFound('Mailbox');
      const q = parse(z.object({ to: z.string().optional() }), req.query);
      const rows = await ctx.db.select().from(s.emailOutbox).orderBy(sql`${s.emailOutbox.createdAt} desc`).limit(50);
      return { notice: 'Development mailbox: these emails were stored locally and not sent.', emails: q.to ? rows.filter((r) => r.toEmail === q.to!.toLowerCase()) : rows };
    });
  }
  void CSRF_COOKIE;
}
