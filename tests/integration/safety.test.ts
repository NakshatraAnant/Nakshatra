import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import * as s from '../../src/server/db/schema';
import { mayNeedSupport } from '../../src/shared/support';
import { NEW_ACCOUNT_LIMITS } from '../../src/server/services/safety';
import { logError } from '../../src/server/app';
import { makeAdmin, makeApp, signup, type TestApp } from './harness';

let t: TestApp;
type Member = Awaited<ReturnType<typeof signup>>;
let staff: Member;
beforeAll(async () => {
  t = await makeApp({ SAFETY_EMAIL: 'safety@example.test' });
  staff = await signup(t, 'Staff', { birth: false });
  await makeAdmin(t, staff.userId);
});
afterAll(async () => { await t.close(); });
const member = (name: string) => signup(t, name, { birth: false });
async function circleOf(a: Member, ...others: Member[]) {
  const id = (await a.c.post('/api/v1/circles', { name: 'Safety circle' })).circle.id as string;
  for (const o of others) await o.c.post(`/api/v1/circle-invites/${(await a.c.post(`/api/v1/circles/${id}/invites`)).code}/accept`);
  return id;
}
const queued = async (id: string) => (await staff.c.get('/api/v1/admin/reports')).reports.find((r: { id: string }) => r.id === id);

describe('pen names cannot be worked out', () => {
  it('blocking a person does not make their pen-name posts vanish, which would show whose they are', async () => {
    const [writer, reader] = [await member('Writer Real'), await member('Reader Real')];
    const circle = await circleOf(writer, reader);
    await writer.c.patch('/api/v1/identity/me', { pseudonym: 'Paper Heron' });
    const pen = (await writer.c.post('/api/v1/posts', { kind: 'thought', body: 'heron pen thought', visibility: 'public', pseudonymous: true })).post.id;
    const penInCircle = (await writer.c.post('/api/v1/posts', { kind: 'thought', body: 'heron circle thought', visibility: 'group', groupId: circle, pseudonymous: true })).post.id;
    const named = (await writer.c.post('/api/v1/posts', { kind: 'thought', body: 'heron named thought', visibility: 'public' })).post.id;
    await writer.c.post(`/api/v1/posts/${pen}/comments`, { body: 'my own reply' });
    const look = async () => {
      const feed = (await reader.c.get('/api/v1/feed?mode=chronological&limit=50')).posts.map((p: { id: string }) => p.id);
      const inCircle = (await reader.c.get(`/api/v1/circles/${circle}/feed`)).posts.map((p: { id: string }) => p.id);
      const found = (await reader.c.get('/api/v1/search?q=heron&scope=thoughts')).results.thoughts.map((p: { id: string }) => p.id);
      const open = await reader.c.req('GET', `/api/v1/posts/${pen}`);
      return { pen: feed.includes(pen), penCircle: inCircle.includes(penInCircle), penFound: found.includes(pen), open: open.status, replies: open.body.comments?.length, named: feed.includes(named), namedFound: found.includes(named), namedOpen: (await reader.c.req('GET', `/api/v1/posts/${named}`)).status };
    };
    const penSide = { pen: true, penCircle: true, penFound: true, open: 200, replies: 1 };
    expect(await look()).toEqual({ ...penSide, named: true, namedFound: true, namedOpen: 200 });
    await reader.c.post(`/api/v1/blocks/${writer.userId}`);
    expect(await look()).toEqual({ ...penSide, named: false, namedFound: false, namedOpen: 404 });
    await reader.c.del(`/api/v1/blocks/${writer.userId}`);
    await writer.c.post(`/api/v1/blocks/${reader.userId}`);
    expect(await look()).toEqual({ ...penSide, named: false, namedFound: false, namedOpen: 404 });
  });

  it('no usage count, log line or stored file ties a pen name to its writer', async () => {
    const [writer, reader] = [await member('Trace Writer'), await member('Trace Reader')];
    await writer.c.patch('/api/v1/identity/me', { pseudonym: 'Quiet Otter' });
    const counts = async () => (await t.ctx.db.select().from(s.analyticsEvents).where(eq(s.analyticsEvents.userId, writer.userId))).length;
    const before = await counts();
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
    const payload = Buffer.concat([Buffer.from('--b0\r\ncontent-disposition: form-data; name="file"; filename="trace-writer-holiday.png"\r\ncontent-type: image/png\r\n\r\n'), png, Buffer.from('\r\n--b0--\r\n')]);
    const sent = await t.app.inject({ method: 'POST', url: '/api/v1/posts/image', payload, headers: { 'content-type': 'multipart/form-data; boundary=b0', cookie: writer.c.cookieHeader(), 'x-csrf-token': writer.c.cookies.get('nk_csrf') ?? '' } });
    expect(sent.statusCode, sent.body).toBe(200);
    const url = sent.json().url as string;
    const pen = (await writer.c.post('/api/v1/posts', { kind: 'thought', body: 'otter words', visibility: 'public', pseudonymous: true, imageUrl: url })).post.id;
    await writer.c.post(`/api/v1/posts/${pen}/comments`, { body: 'otter reply' });
    expect(await counts()).toBe(before);
    expect(url).not.toMatch(new RegExp(`${writer.userId}|trace|writer|holiday`, 'i'));
    const seen = JSON.stringify([await reader.c.get(`/api/v1/posts/${pen}`), await reader.c.get('/api/v1/notifications')]);
    expect(seen).toContain('Quiet Otter');
    for (const trace of [writer.userId, 'Trace Writer', writer.email]) expect(seen).not.toContain(trace);
    const failed = logError(Object.assign(new Error('Failed query: insert into posts\nparams: otter words,Quiet Otter'), { code: '23505' }));
    expect(JSON.stringify(failed)).not.toContain('tter');
  });

  it('liking a pen-name post never lifts the same person’s named posts', async () => {
    const [writer, reader] = [await member('Taste Writer'), await member('Taste Reader')];
    await writer.c.patch('/api/v1/identity/me', { pseudonym: 'Copper Finch' });
    const pen = (await writer.c.post('/api/v1/posts', { kind: 'thought', body: 'finch pen', visibility: 'public', pseudonymous: true })).post.id;
    const named = (await writer.c.post('/api/v1/posts', { kind: 'thought', body: 'finch named', visibility: 'public' })).post.id;
    await reader.c.post(`/api/v1/posts/${pen}/feedback`, { signal: 'more_like_this' });
    const post = (await reader.c.get('/api/v1/feed?limit=50')).posts.find((p: { id: string }) => p.id === named);
    expect(post.reasons).not.toContain('You asked for more like this');
  });

  it('staff see the pen name on a report, not the person, and can still act', async () => {
    const [writer, reader] = [await member('Hidden Person'), await member('Reporter')];
    await writer.c.patch('/api/v1/identity/me', { pseudonym: 'Amber Newt' });
    const pen = (await writer.c.post('/api/v1/posts', { kind: 'confession', body: 'newt words', visibility: 'public', pseudonymous: true })).post.id;
    const { report } = await reader.c.post('/api/v1/reports', { targetType: 'post', targetId: pen, reason: 'harassment' });
    const row = await queued(report.id);
    expect(row).toMatchObject({ penName: 'Amber Newt', preview: 'newt words', targetUser: null, context: 'confession' });
    expect(JSON.stringify(row)).not.toContain('Hidden Person');
    expect(JSON.stringify(row)).not.toContain(writer.userId);
    await staff.c.post(`/api/v1/admin/reports/${report.id}/action`, { action: 'warn_user', reason: 'please be kind' });
    expect((await writer.c.get('/api/v1/notifications')).notifications[0].title).toContain('warning');
  });
});

describe('everything people make can be reported, hidden and appealed', () => {
  it('covers profiles, posts, comments, circles, events, prompt answers, quizzes and game lines', async () => {
    const [a, b, outsider] = [await member('Maker'), await member('Friend'), await member('Outsider')];
    const circle = await circleOf(a, b);
    const post = (await a.c.post('/api/v1/posts', { kind: 'thought', body: 'in circle', visibility: 'group', groupId: circle })).post.id;
    const comment = (await a.c.post(`/api/v1/posts/${post}/comments`, { body: 'a comment' })).comment.id;
    for (const m of [a, b]) await m.c.post('/api/v1/social-rituals/circle_question/respond', { circleId: circle, text: `answer from ${m.handle}` });
    const ritual = async () => (await b.c.get('/api/v1/social-rituals')).circle[0].answers.find((x: { mine: boolean }) => !x.mine);
    const answerId = (await ritual()).id;
    const startsAt = new Date(Date.now() + 86400_000);
    const [event] = await t.ctx.db.insert(s.events).values({ hostId: a.userId, groupId: circle, title: 'Bad event', startsAt, endsAt: new Date(startsAt.getTime() + 3600_000), mode: 'online' }).returning();
    const [quiz] = await t.ctx.db.insert(s.memberQuizzes).values({ authorId: a.userId, kind: 'trivia', title: 'Bad quiz', definition: { questions: [{ q: 'rude question' }] }, visibility: 'members' }).returning();
    const [game] = await t.ctx.db.insert(s.gameSessions).values({ gameKey: 'who_said_it', gameVersion: 1, circleId: circle, hostId: a.userId, status: 'completed', state: { reveals: { 0: { lines: [{ text: 'rude line' }] } } } }).returning();
    await t.ctx.db.insert(s.gameParticipants).values([a, b].map((m) => ({ sessionId: game.id, userId: m.userId })));
    const [line] = await t.ctx.db.insert(s.gameSubmissions).values({ sessionId: game.id, roundIndex: 0, userId: a.userId, payload: { text: 'rude line' } }).returning();

    const targets: [string, string, boolean][] = [['user', a.userId, false], ['post', post, true], ['comment', comment, true], ['event', event.id, true], ['ritual_answer', answerId, true], ['quiz', quiz.id, true], ['game_submission', line.id, true], ['group', circle, true]];
    const reports: Record<string, string> = {};
    for (const [targetType, targetId] of targets) {
      reports[targetType] = (await b.c.post('/api/v1/reports', { targetType, targetId, reason: 'inappropriate' })).report.id;
      const row = await queued(reports[targetType]);
      expect(row.targetUserId, targetType).toBe(a.userId);
      expect(row.preview, targetType).toBeTruthy();
    }
    // Someone who cannot see it is told it does not exist.
    for (const [targetType, targetId] of targets) if (['post', 'comment', 'event', 'ritual_answer', 'game_submission'].includes(targetType)) {
      expect((await outsider.c.req('POST', '/api/v1/reports', { targetType, targetId, reason: 'spam' })).status, targetType).toBe(404);
    }
    for (const [targetType, , canHide] of targets) await staff.c.post(`/api/v1/admin/reports/${reports[targetType]}/action`, { action: canHide ? 'hide_content' : 'warn_user', reason: 'against the guidelines' });
    expect((await b.c.req('GET', `/api/v1/posts/${post}`)).status).toBe(404);
    expect(JSON.stringify((await t.ctx.db.select().from(s.gameSessions).where(eq(s.gameSessions.id, game.id)))[0].state)).not.toContain('rude line');
    expect((await t.ctx.db.select().from(s.groups).where(eq(s.groups.id, circle)))[0].archivedAt).not.toBeNull();
    expect((await t.ctx.db.select().from(s.memberQuizzes).where(eq(s.memberQuizzes.id, quiz.id)))[0].status).toBe('removed');

    // The maker sees each decision and can appeal once; another moderator decides, and the content returns.
    const { actions } = await a.c.get('/api/v1/appeals');
    expect(actions).toHaveLength(targets.length);
    const [hidPost] = await t.ctx.db.select().from(s.moderationActions).where(eq(s.moderationActions.targetId, post));
    const why = { moderationActionId: hidPost.id, body: 'I believe this was a misunderstanding.' };
    expect((await b.c.req('POST', '/api/v1/appeals', why)).status).toBe(404);
    const { appeal } = await a.c.post('/api/v1/appeals', why);
    expect((await a.c.req('POST', '/api/v1/appeals', why)).status).toBe(400);
    const second = await member('Second staff');
    await makeAdmin(t, second.userId);
    expect((await staff.c.req('POST', `/api/v1/admin/appeals/${appeal.id}/decide`, { decision: 'overturned', note: 'fine' })).status).toBe(400);
    await second.c.post(`/api/v1/admin/appeals/${appeal.id}/decide`, { decision: 'overturned', note: 'It was fine.' });
    expect((await t.ctx.db.select().from(s.posts).where(eq(s.posts.id, post)))[0].hiddenByModeration).toBe(false);
  });

  it('puts child-safety reports first and emails a person at once, without content or names', async () => {
    const [a, b] = [await member('Target Name'), await member('Reporter Name')];
    const { report } = await b.c.post('/api/v1/reports', { targetType: 'user', targetId: a.userId, reason: 'child_safety', details: 'private details' });
    const row = await queued(report.id);
    expect(row).toMatchObject({ priority: 1, overdue: false });
    expect(new Date(report.reviewBy).getTime() - Date.now()).toBeLessThanOrEqual(24 * 3600_000);
    const [mail] = await t.ctx.db.select().from(s.emailOutbox).where(eq(s.emailOutbox.toEmail, 'safety@example.test'));
    expect(mail.textBody).toContain(report.id);
    for (const secret of ['Target Name', 'Reporter Name', 'private details', a.userId]) expect(mail.textBody).not.toContain(secret);
  });

  it('a blocked member leaves the circle list and the shared prompt at once', async () => {
    const [owner, a, b] = [await member('Owner'), await member('Blocked One'), await member('Blocker')];
    const circle = await circleOf(owner, a, b);
    for (const m of [a, b]) await m.c.post('/api/v1/social-rituals/circle_question/respond', { circleId: circle, text: `hello ${m.handle}` });
    await b.c.post(`/api/v1/blocks/${a.userId}`);
    expect(JSON.stringify(await b.c.get(`/api/v1/circles/${circle}`))).not.toContain('Blocked One');
    expect(JSON.stringify(await b.c.get('/api/v1/social-rituals'))).not.toContain('Blocked One');
    for (const [viewer, handle] of [[b, a.handle], [a, b.handle]] as const) for (const path of ['u', 'identity/u']) expect((await viewer.c.req('GET', `/api/v1/${path}/${handle}`)).status).toBe(404);
    // Someone who runs the circle still sees whom they manage.
    await owner.c.post(`/api/v1/blocks/${a.userId}`);
    expect((await owner.c.get(`/api/v1/circles/${circle}`)).members.find((m: { userId: string }) => m.userId === a.userId).blocked).toBe(true);
  });

  it('a blocked member has no name in a shared game, for either of them', async () => {
    const [a, b, c] = [await member('Gameone Asha'), await member('Gametwo Vik'), await member('Gamethree Mei')];
    const circle = await circleOf(a, b, c);
    const id = (await a.c.post('/api/v1/play/sessions', { gameKey: 'this_or_that', circleId: circle })).session.id;
    for (const m of [b, c]) await m.c.post(`/api/v1/play/sessions/${id}/join`, {});
    await a.c.post(`/api/v1/play/sessions/${id}/start`);
    for (let r = 0; r < 12; r++) {
      const now = await a.c.get(`/api/v1/play/sessions/${id}`);
      if (now.session.status !== 'active') break;
      for (const m of [a, b, c]) await m.c.req('POST', `/api/v1/play/sessions/${id}/submit`, { payload: { optionId: now.round.options[0].id } });
    }
    const seen = async (m: Member) => JSON.stringify(await m.c.get(`/api/v1/play/sessions/${id}`));
    expect(await seen(a)).toContain('Gametwo Vik');
    await a.c.post(`/api/v1/blocks/${b.userId}`);
    expect(await seen(a)).not.toContain('Gametwo Vik');
    expect(await seen(b)).not.toContain('Gameone Asha');
    expect(await seen(c)).toContain('Gametwo Vik');
  });

  it('slows down brand-new accounts', async () => {
    const m = await member('Fresh');
    const circle = (await m.c.post('/api/v1/circles', { name: 'Fresh circle' })).circle.id;
    for (let i = 0; i < NEW_ACCOUNT_LIMITS.invites; i++) await m.c.post(`/api/v1/circles/${circle}/invites`);
    expect((await m.c.req('POST', `/api/v1/circles/${circle}/invites`, {})).status).toBe(429);
    await t.ctx.db.update(s.users).set({ createdAt: new Date(Date.now() - 4 * 86400_000) }).where(eq(s.users.id, m.userId));
    await m.c.post(`/api/v1/circles/${circle}/invites`);
  });
});

describe('the support note', () => {
  it('notices worrying words in English, Hindi and Hinglish, and leaves everyday talk alone', () => {
    for (const x of ['I want to die', 'thinking about SUICIDE…', 'i don’t want to live', 'मैं मरना चाहता हूँ', 'main marna chahta hoon', 'I keep hurting myself']) expect(mayNeedSupport(x), x).toBe(true);
    for (const x of ['this exam is killing me', 'to die for biryani', 'dead tired today', 'मुझे चाय चाहिए', '']) expect(mayNeedSupport(x), x).toBe(false);
  });
});
