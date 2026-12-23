// A small, real world for pictures: four test people, a circle, posts, games, a quiz, a tournament. Development servers only.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Person, answersFor } from './people.mjs';

export const ids = Array.from({ length: 20 }, (_, i) => `q${i + 1}`);

export async function prepare(OUT) {
  const saved = join(OUT, 'world.json');
  if (existsSync(saved)) { const w = JSON.parse(readFileSync(saved, 'utf8')); const a = new Person('Asha', w.emails[0]); await a.signIn(); return { ...w, a }; }
  const n = Date.now().toString(36);
  const [a, b, c, d] = await Promise.all(['Asha', 'Kabir', 'Meera', 'Dev'].map((name, i) => new Person(name, `${name.toLowerCase()}.${n}@example.test`).signUp({ answers: answersFor(ids, i) })));
  const { circle } = await a.post('circles', { name: 'Hostel gang', description: 'Third floor, forever', theme: 'aurora' });
  const { code, url } = await a.post(`circles/${circle.id}/invites`);
  const token = url.split('/').pop();
  for (const p of [b, c]) await p.post(`circle-invites/${token}/accept`);
  for (const [x, y] of [[a, b], [b, a], [a, c], [c, a], [d, a]]) await x.post(`follows/${y.user.id}`);
  await b.patch('identity/me', { pseudonym: `Comet${n.slice(-5)}` });
  const { post } = await b.post('posts', { kind: 'thought', body: 'The best conversations happen on the walk back, not at the dinner.', visibility: 'public' });
  await c.post('posts', { kind: 'dilemma', body: 'Two old friends, one birthday each, same evening. Which one do I go to?', visibility: 'public', pollOptions: ['The older friend', 'The one who asked first'] });
  await b.post('posts', { kind: 'confession', body: 'I still have the group photo from first year as my wallpaper.', visibility: 'public', anonymous: true, pseudonymous: true });
  await b.post('posts', { kind: 'question', body: 'Who is in for Sunday morning cricket?', groupId: circle.id, visibility: 'group' }).catch((e) => console.info('circle post:', e.message));
  await a.post(`posts/${post.id}/comments`, { body: 'Especially the long way back.' });
  await a.post(`circles/${circle.id}/events`, { title: 'Chai at the old place', description: 'Six of us, corner table.', startsAt: new Date(Date.now() + 3 * 864e5).toISOString(), mode: 'in_person', location: 'College Road', repeat: 'none', timezone: 'Asia/Kolkata' });
  await a.post(`circles/${circle.id}/channels`, { name: 'Trips', kind: 'discussion' });
  const { quiz } = await b.post('play/quizzes', { visibility: 'members', definition: { kind: 'trivia', title: 'How well do you know the hostel?', description: 'Two quick ones.', outcomes: [], questions: [{ text: 'What broke every monsoon?', options: [{ text: 'The lift', correct: true }, { text: 'The geyser', correct: false }] }, { text: 'Who burnt the Maggi?', options: [{ text: 'Kabir', correct: true }, { text: 'Meera', correct: false }] }] } });
  const { tournament } = await b.post('play/tournaments', { title: 'Sunday trivia', access: 'circle', circleId: circle.id, inviteeIds: [], closesAt: new Date(Date.now() + 2 * 864e5).toISOString(), questions: [{ text: 'Which river is longest?', options: [{ text: 'Nile', correct: true }, { text: 'Ganga', correct: false }] }, { text: 'How many strings on a sitar, at least?', options: [{ text: 'Four', correct: false }, { text: 'Eighteen', correct: true }] }] });
  const lobby = await b.post('play/sessions', { gameKey: 'this_or_that', circleId: circle.id }).catch(async (e) => { console.info(e.message); return null; });
  const games = await a.get('play/games').catch(() => null);
  const key = games?.games?.[0]?.key;
  const running = key ? await a.post('play/sessions', { gameKey: key, circleId: circle.id }) : null;
  if (running) { for (const p of [b, c]) await p.post(`play/sessions/${running.session.id}/join`, {}); await a.post(`play/sessions/${running.session.id}/start`); }
  await a.post('journal', { body: 'Long day. Called home and it helped.' });
  await a.post('share/identity', { showName: false }).catch((e) => console.info('share:', e.message));
  await a.put('birth-profile', { date: '1998-04-12', time: '06:45', timePrecision: 'exact', place: { kind: 'manual', name: 'Nashik', latitude: 19.99, longitude: 73.78, timezone: 'Asia/Kolkata' }, consentBirthData: true });
  await b.put('birth-profile', { date: '1997-11-03', time: null, timePrecision: 'unknown', place: { kind: 'manual', name: 'Pune', latitude: 18.52, longitude: 73.85, timezone: 'Asia/Kolkata' }, consentBirthData: true });
  await a.patch('identity/me', { visibility: { persona: 'public', labels: 'public' } });
  const bme = await b.get('auth/me');
  await b.post('bonds', { kind: 'friend', invite: { handle: (await a.get('auth/me')).user.profile.handle, shareScope: 'big_three', requestScope: 'big_three', message: 'Shall we?' } });
  const inv = (await a.get('bonds')).invitations[0];
  if (inv) await a.post(`bonds/invitations/${inv.id}/respond`, { accept: true, shareScope: 'big_three' });
  const bond = (await a.get('bonds')).bonds[0]?.id;
  await a.put('people/settings', { discoverable: true, intents: ['friends'] }); await d.put('people/settings', { discoverable: true, intents: ['friends', 'game_partners'] });
  const share = (await a.get('share/mine')).shares[0]?.slug;
  await b.post(`circles/${circle.id}/invites`).catch(() => null);
  const w = { emails: [a, b, c, d].map((p) => p.email), circle: circle.id, invite: token, code, post: post.id, quiz: quiz.id, tournament: tournament.id, lobby: lobby?.session?.id, game: running?.session?.id, bond, share, kabir: b.user.id, handle: bme.user.profile.handle };
  writeFileSync(saved, JSON.stringify(w, null, 2));
  return { ...w, a };
}

/** Every screen, as [name, path in the app]. The first list needs no account. */
export function screens(w) {
  const OUTSIDE = [['start', '/start'], ['signup', '/start/signup'], ['signin', '/start/signin'], ['forgot', '/start/forgot'], ['assessment', '/assessment'], ['result', '/result', { answers: answersFor(ids, 0) }], ['join', '/join'], ['join-token', `/join/${w.invite}`], ['shared', `/shared/${w.share}`], ['gift', '/gift/not-a-real-gift-token'], ['reset', '/reset?token=abcdefghijklmnop'], ['verify-bad', '/verify?token=abcdefghijklmnop']];
  const INSIDE = [['home', '/home'], ['discover', '/discover'], ['create', '/create'], ['circles', '/circles'], ['play', '/play'], ['compose', '/compose?kind=thought'], ['compose-poll', '/compose?kind=poll'], ['post', `/post/${w.post}`], ['circle', `/circle/${w.circle}`], ['circle-talk', `/circle/${w.circle}?tab=talk`], ['circle-plans', `/circle/${w.circle}?tab=events`], ['circle-people', `/circle/${w.circle}?tab=people`], ['circle-new', '/circle/new'], ['circle-invite', `/circle/${w.circle}/invite`], ['circle-manage', `/circle/${w.circle}/manage`], ['event-new', `/circle/${w.circle}/new-event`], ['ground', `/circle/${w.circle}/ground/${w.kabir}`],
    ['game-new', `/game/new?circle=${w.circle}`], ['game-lobby', `/game/${w.lobby}`], ['game', `/game/${w.game}`], ['quizzes', '/quizzes'], ['quiz', `/quiz/${w.quiz}`], ['quiz-new', '/quiz/new'], ['tournaments', '/tournaments'], ['tournament', `/tournament/${w.tournament}`], ['tournament-new', '/tournament/new'], ['leaderboard', '/leaderboard'], ['progress', '/progress'], ['notifications', '/notifications'],
    ['identity', '/identity'], ['identity-share', '/identity/share'], ['timeline', '/identity/timeline'], ['people', '/people'], ['person', `/u/${w.handle}`], ['search', '/search'], ['saved', '/saved'], ['journal', '/journal'], ['first', '/start/first'],
    ['astro', '/astro'], ['birth', '/astro/birth'], ['chart', '/astro/chart'], ['moon', '/astro/calendar'], ['bonds', '/bonds'], ['bond', `/bond/${w.bond}`],
    ['settings', '/settings'], ['set-profile', '/settings/profile'], ['set-privacy', '/settings/privacy'], ['set-close', '/settings/close-friends'], ['set-blocked', '/settings/blocked'], ['set-notifications', '/settings/notifications'], ['set-password', '/settings/password'], ['set-security', '/settings/security'], ['set-reports', '/settings/reports'], ['set-appeals', '/settings/appeals'], ['set-support', '/settings/support'], ['set-delete', '/settings/delete'], ['missing', '/no-such-page']];
  return { OUTSIDE, INSIDE };
}
