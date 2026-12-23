import { and, eq, gte, isNull, or, sql } from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';
import * as s from '../db/schema';
import type { Executor } from '../db/client';
import { AppError } from '../lib/http';
import { circleMembership } from './circles';
import { eventVisibleSql } from './events';

/** How soon a person should have looked at a report. Shown to staff and to members. */
export const URGENT_REASONS = ['child_safety', 'underage', 'self_harm', 'scam'] as const;
export const RESPONSE_HOURS = { urgent: 24, normal: 72 } as const;
export const reportDueAt = (r: { priority: number; createdAt: Date }) => new Date(r.createdAt.getTime() + (r.priority === 1 ? RESPONSE_HOURS.urgent : RESPONSE_HOURS.normal) * 3600_000);

export async function blockedIds(db: Executor, userId: string): Promise<Set<string>> {
  const rows = await db.select({ a: s.blocks.blockerId, b: s.blocks.blockedId }).from(s.blocks).where(or(eq(s.blocks.blockerId, userId), eq(s.blocks.blockedId, userId)));
  return new Set(rows.map((r) => (r.a === userId ? r.b : r.a)));
}

/** Who made the reported thing. Null = it does not exist, or this reporter cannot see it (the caller says "not found"). */
export async function contentOwner(db: Executor, reporterId: string, type: string, id: string): Promise<string | null> {
  if (type === 'event') return (await db.select({ u: s.events.hostId }).from(s.events).where(and(eq(s.events.id, id), eventVisibleSql(reporterId))))[0]?.u ?? null;
  if (type === 'group') {
    const [g] = await db.select().from(s.groups).where(eq(s.groups.id, id));
    // An invitation shows a circle before joining it, so someone holding a pending one may report it from there.
    return g ? g.ownerId : null;
  }
  if (type === 'ritual_answer') {
    const [r] = await db.select().from(s.ritualResponses).where(eq(s.ritualResponses.id, id));
    return r?.circleKey && (await circleMembership(db, r.circleKey, reporterId)) ? r.userId : null;
  }
  if (type === 'user') return (await db.select({ u: s.users.id }).from(s.users).where(eq(s.users.id, id)))[0]?.u ?? null;
  return null;
}

const quizText = (title: string, description: string, definition: unknown) => {
  const words: string[] = [];
  const walk = (v: unknown) => { if (typeof v === 'string') words.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  walk(definition);
  return [title, description, ...words].filter(Boolean).join(' · ').slice(0, 1500);
};

/** What the moderator needs to read, and the pen name when that is all anyone else was shown. */
export async function reportedContent(db: Executor, type: string, id: string): Promise<{ text: string | null; media: string[]; penName: string | null; context: string | null }> {
  const none = { text: null, media: [], penName: null, context: null };
  switch (type) {
    case 'post': {
      const [p] = await db.select().from(s.posts).where(eq(s.posts.id, id));
      if (!p) return none;
      const media = [p.imageUrl, ...(p.imageUrls ?? []), p.audioUrl].filter((x): x is string => Boolean(x));
      return { text: p.body || null, media: [...new Set(media)], penName: p.pseudonymous ? p.penName ?? 'Anonymous member' : null, context: p.kind };
    }
    case 'comment': {
      const [c] = await db.select({ c: s.comments, post: s.posts.body, pen: s.posts.penName }).from(s.comments).innerJoin(s.posts, eq(s.posts.id, s.comments.postId)).where(eq(s.comments.id, id));
      return c ? { text: c.c.body, media: [], penName: c.c.asPseudonym ? c.pen ?? 'Anonymous member' : null, context: `reply to: ${c.post.slice(0, 200)}` } : none;
    }
    case 'game_submission': {
      const [g] = await db.select({ payload: s.gameSubmissions.payload, game: s.gameSessions.gameKey }).from(s.gameSubmissions).innerJoin(s.gameSessions, eq(s.gameSessions.id, s.gameSubmissions.sessionId)).where(eq(s.gameSubmissions.id, id));
      return g ? { ...none, text: quizText('', '', g.payload), context: g.game } : none;
    }
    case 'ritual_answer': {
      const [r] = await db.select().from(s.ritualResponses).where(eq(s.ritualResponses.id, id));
      return r ? { ...none, text: quizText('', '', r.payload), context: r.ritualKey } : none;
    }
    case 'quiz': {
      const [q] = await db.select().from(s.memberQuizzes).where(eq(s.memberQuizzes.id, id));
      return q ? { ...none, text: quizText(q.title, q.description, q.definition), context: q.kind } : none;
    }
    case 'tournament': {
      const [t] = await db.select().from(s.tournaments).where(eq(s.tournaments.id, id));
      return t ? { ...none, text: quizText(t.title, '', t.definition) } : none;
    }
    case 'event': {
      const [e] = await db.select().from(s.events).where(eq(s.events.id, id));
      return e ? { ...none, text: [e.title, e.description, e.location].filter(Boolean).join(' · '), context: e.mode } : none;
    }
    case 'group': {
      const [g] = await db.select().from(s.groups).where(eq(s.groups.id, id));
      return g ? { ...none, text: [g.name, g.description].filter(Boolean).join(' · '), context: g.kind } : none;
    }
    case 'user': {
      const [p] = await db.select().from(s.profiles).where(eq(s.profiles.userId, id));
      return p ? { ...none, text: [p.displayName, p.bio, p.statusText].filter(Boolean).join(' · '), media: p.avatarUrl ? [p.avatarUrl] : [] } : none;
    }
    default: return none;
  }
}

function replaceText(value: unknown, text: string): unknown {
  if (typeof value === 'string') return value === text ? '[removed by moderators]' : value;
  if (Array.isArray(value)) return value.map((v) => replaceText(v, text));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, replaceText(v, text)]));
  return value;
}

/** Hides reported content from everyone. False = this type has no "hide". */
export async function hideContent(tx: Executor, type: string, id: string): Promise<boolean> {
  const now = new Date();
  switch (type) {
    case 'post': await tx.update(s.posts).set({ hiddenByModeration: true }).where(eq(s.posts.id, id)); return true;
    case 'comment': await tx.update(s.comments).set({ hiddenByModeration: true }).where(eq(s.comments.id, id)); return true;
    case 'game_submission': {
      const [sub] = await tx.update(s.gameSubmissions).set({ withdrawnAt: now }).where(eq(s.gameSubmissions.id, id)).returning();
      const text = (sub?.payload as { text?: unknown } | undefined)?.text;
      // The reveal and the summary keep copies of what players wrote.
      if (typeof text === 'string' && text) {
        const [g] = await tx.select().from(s.gameSessions).where(eq(s.gameSessions.id, sub.sessionId)).for('update');
        await tx.update(s.gameSessions).set({ state: replaceText(g.state, text), updatedAt: now }).where(eq(s.gameSessions.id, g.id));
      }
      return true;
    }
    case 'ritual_answer': await tx.update(s.ritualResponses).set({ payload: { removed: true } }).where(eq(s.ritualResponses.id, id)); return true;
    case 'quiz': await tx.update(s.memberQuizzes).set({ status: 'removed' }).where(eq(s.memberQuizzes.id, id)); return true;
    case 'tournament': await tx.update(s.tournaments).set({ cancelledAt: now }).where(and(eq(s.tournaments.id, id), isNull(s.tournaments.cancelledAt))); return true;
    case 'event': await tx.update(s.events).set({ status: 'cancelled' }).where(eq(s.events.id, id)); return true;
    case 'group': await tx.update(s.groups).set({ archivedAt: now }).where(and(eq(s.groups.id, id), isNull(s.groups.archivedAt))); return true;
    default: return false;
  }
}

/** Puts back what an accepted appeal was about. Game lines and answers in circle prompts stay removed: the copies are gone. */
export async function restoreContent(tx: Executor, type: string, id: string): Promise<void> {
  switch (type) {
    case 'post': await tx.update(s.posts).set({ hiddenByModeration: false }).where(eq(s.posts.id, id)); break;
    case 'comment': await tx.update(s.comments).set({ hiddenByModeration: false }).where(eq(s.comments.id, id)); break;
    case 'quiz': await tx.update(s.memberQuizzes).set({ status: 'published' }).where(eq(s.memberQuizzes.id, id)); break;
    case 'event': await tx.update(s.events).set({ status: 'scheduled' }).where(eq(s.events.id, id)); break;
    case 'group': await tx.update(s.groups).set({ archivedAt: null }).where(eq(s.groups.id, id)); break;
  }
}

/** Daily ceilings for accounts in their first three days, well above what a real newcomer does. They slow spam down. */
export const NEW_ACCOUNT_DAYS = 3;
export const NEW_ACCOUNT_LIMITS = { posts: 20, comments: 60, invites: 10, circles: 5, follows: 40 } as const;
export async function newAccountLimit(db: Executor, userId: string, what: keyof typeof NEW_ACCOUNT_LIMITS): Promise<void> {
  const [u] = await db.select({ createdAt: s.users.createdAt }).from(s.users).where(eq(s.users.id, userId));
  if (!u || u.createdAt.getTime() < Date.now() - NEW_ACCOUNT_DAYS * 86400_000) return;
  const day = new Date(Date.now() - 86400_000);
  const n = async (table: PgTable, mine: ReturnType<typeof eq>, created: ReturnType<typeof gte>) => (await db.select({ n: sql<number>`count(*)::int` }).from(table).where(and(mine, created)))[0].n;
  const count = {
    posts: () => n(s.posts, eq(s.posts.authorId, userId), gte(s.posts.createdAt, day)),
    comments: () => n(s.comments, eq(s.comments.authorId, userId), gte(s.comments.createdAt, day)),
    invites: () => n(s.circleInvites, eq(s.circleInvites.createdBy, userId), gte(s.circleInvites.createdAt, day)),
    circles: () => n(s.groups, eq(s.groups.ownerId, userId), gte(s.groups.createdAt, day)),
    follows: () => n(s.follows, eq(s.follows.followerId, userId), gte(s.follows.createdAt, day)),
  }[what];
  if ((await count()) >= NEW_ACCOUNT_LIMITS[what]) throw new AppError(429, 'new_account_limit', 'New accounts have a daily limit for this, to keep spam out. It resets within a day and goes away after three days.');
}
