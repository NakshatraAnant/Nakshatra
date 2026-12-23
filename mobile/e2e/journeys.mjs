// The seven journeys the release depends on, on a real Android system against a real server and PostgreSQL.
//   API_URL=http://127.0.0.1:4400 DATABASE_URL=… OUT=… node mobile/e2e/journeys.mjs [1 2 3 …]
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BASE, PASSWORD, Person, answersFor, mailToken } from './people.mjs';
import { LINKS, OUT, adb, find, fresh, notText, openLink, picture, play, reopen, screen, see, seeText, signIn, sleep, stopApp, tap, tapNotification, type, words } from './phone.mjs';

const ids = Array.from({ length: 20 }, (_, i) => `q${i + 1}`);
const stamp = Date.now().toString(36);
let n = 0;
const person = (name) => new Person(name, `${name.toLowerCase()}.${stamp}${n++}@example.test`);
const facts = [];
function check(ok, what) { if (!ok) throw new Error(`Not true: ${what}`); facts.push(what); }
async function until(what, test, ms = 30000) { for (const end = Date.now() + ms; Date.now() < end; await sleep(700)) { const v = await test(); if (v) { facts.push(what); return v; } } throw new Error(`Never happened: ${what}. On screen: ${words().slice(0, 500)}`); }
const at = (id) => screen().find((x) => x.id === id);

/** A friend on another phone: answers every round as soon as it opens. */
function player(p, id) {
  let on = true;
  const loop = (async () => { while (on) { try { const s = await p.get(`play/sessions/${id}`); if (s.session.status === 'completed') return; if (s.round && s.round.options?.length) await p.post(`play/sessions/${id}/submit`, { payload: { optionId: s.round.options[0].id } }); } catch { /* already answered, or between rounds */ } await sleep(1200); } })();
  return { stop: async () => { on = false; await loop; } };
}
async function friends(...names) {
  const all = [];
  for (const [i, name] of names.entries()) all.push(await person(name).signUp({ answers: answersFor(ids, i) }));
  const { circle } = await all[0].post('circles', { name: 'Hostel gang', description: '', theme: 'aurora' });
  const { url } = await all[0].post(`circles/${circle.id}/invites`);
  for (const p of all.slice(1)) await p.post(`circle-invites/${url.split('/').pop()}/accept`);
  return { all, circle };
}

const JOURNEYS = {
  1: ['Assessment, archetype, sign-up and email', async () => {
    const asha = person('Asha');
    const answers = Object.values(answersFor(ids, 0));
    await play('1a-opening', fresh, see('opening'), tap('opening-skip'), see('start'));
    const started = Date.now();
    await play('1b-assessment', tap('start-quiz'), answers.map((v, i) => [seeText(`${i + 1} of 20`), tap(`answer-${v}`)]).flat(), see('result'), see('archetype-name'));
    facts.push(`assessment to archetype took ${Math.round((Date.now() - started) / 1000)} s on the emulator, at a robot's pace`);
    const name = at('archetype-name')?.text;
    check(/^The /.test(name ?? ''), `an archetype was revealed (${name})`);
    await play('1c-signup', tap('result-keep'), type('signup-name', asha.name), type('signup-email', asha.email), type('signup-password', PASSWORD), find('signup-adult'), find('signup-terms'), tap('signup-submit'), see('verify', 40000));
    openLink(`${LINKS}/verify-email?token=${await mailToken(asha.email, 'verify-email')}`);
    await play('1d-verified', see('verified'), tap('verify-continue'), see('first'));
    await asha.signIn();
    check((await asha.get('auth/me')).user.emailVerified, 'the email link confirmed the address');
    check((await asha.get('identity/me')).persona?.name === name, 'the archetype seen before sign-up is the one saved to the account');
  }],
  2: ['Create a circle, invite, and a second account joins from the link', async () => {
    const [asha, kabir] = [await person('Asha').signUp(), await person('Kabir').signUp()];
    await play('2a-circle', signIn(asha, PASSWORD), tap('tab-users'), tap('new-circle'), type('circle-name', 'Sunday cricket'), tap('circle-create'), see('invite-code'));
    const code = at('invite-code')?.text;
    check(/^[2-9A-HJ-NP-Z]{5}-[2-9A-HJ-NP-Z]{5}$/.test(code ?? ''), 'the invite shows a short code that can be typed');
    const id = (await asha.get('circles')).circles[0].id;
    const { url } = await asha.post(`circles/${id}/invites`);
    await play('2b-signed-out', fresh, tap('opening-skip'), tap('start-code'), type('code-input', code.toLowerCase().replace('-', ' ')), tap('code-submit'), see('invite'), seeText('.*Sunday cricket.*'));
    facts.push('the typed code finds the circle before signing in');
    stopApp();
    openLink(url.startsWith('http') ? url : `${LINKS}${url}`);
    await play('2c-second-account', tap('invite-signin'), type('signin-email', kabir.email), type('signin-password', PASSWORD), tap('signin-submit'), tap('invite-accept'), see('circle-screen'));
    const { members } = await kabir.get(`circles/${id}`).then((r) => (r.members ? r : kabir.get(`circles/${id}/members`)));
    check(members.length === 2, 'the second account is now a member');
  }],
  3: ['Two accounts play a full game, and one drops out and returns', async () => {
    const { all: [asha, kabir], circle } = await friends('Asha', 'Kabir');
    await play('3a-open', signIn(asha, PASSWORD), tap('tab-users'), tap('circle'), find('circle-game'), find('game-this_or_that'), tap('game-open'), see('game-screen'));
    const game = (await asha.get(`play/sessions?circleId=${circle.id}`)).sessions[0].id;
    await kabir.post(`play/sessions/${game}/join`, {});
    const other = player(kabir, game);
    await play('3b-first-rounds', see('game-start'), seeText('Start with 2 players'), tap('game-start'), see('round'), tap('option', 0), seeText('Round 2 of 6.*'), tap('option', 0), seeText('Round 3 of 6.*'));
    adb('shell', 'cmd', 'connectivity', 'airplane-mode', 'enable'); stopApp(); await sleep(4000);
    check((await asha.get(`play/sessions/${game}`)).session.status === 'active', 'the game waits when a phone loses its connection and closes');
    adb('shell', 'cmd', 'connectivity', 'airplane-mode', 'disable'); await sleep(8000);
    await play('3c-return', reopen, see('home', 40000), tap('session'), see('round', 40000), ...[3, 4, 5, 6].flatMap((r) => [seeText(`Round ${r} of 6.*`), tap('option', 0)]), see('game-summary'));
    await other.stop();
    check((await kabir.get(`play/sessions/${game}`)).session.status === 'completed', 'the game finished for both players');
    await play('3d-rematch', tap('game-rematch'), see('game-start'));
  }],
  4: ['A pen-name post never leads back to its writer', async () => {
    const { all: [asha, kabir] } = await friends('Ashalata', 'Kabir');
    await kabir.post(`follows/${asha.user.id}`); await asha.post(`follows/${kabir.user.id}`);
    const pen = `Comet${stamp.slice(-4)}`;
    const text = 'I still keep the ticket from that first film.';
    await play('4a-pen-name', signIn(asha, PASSWORD), tap('profile'), tap('settings'), find('row-privacy'), type('pen-name', pen), find('pen-save'), seeText('.*Saved.*|.*saved.*'));
    adb('logcat', '-c');
    const before = new Set((await kabir.get('notifications')).notifications.map((x) => x.id));
    openLink('nakshatra-dev:///compose?kind=thought');
    await play('4b-post', see('compose'), type('compose-body', text), find('audience-public'), find('pen-switch'), seeText(`.*${pen}.*`));
    check((at('posting-as')?.label ?? '').includes(pen), 'before sending, the screen says the post appears under the pen name');
    await play('4c-sent', tap('compose-send'), see('home|discover|post-screen'));
    const handle = (await asha.get('auth/me')).user.profile.handle;
    const { posts } = await until('the post reaches the other account', async () => { const f = await kabir.get('feed?limit=30'); return f.posts.some((p) => p.body === text) ? f : null; });
    const mine = posts.find((p) => p.body === text);
    const answers = JSON.stringify([mine, await kabir.get(`posts/${mine.id}`), (await kabir.get('notifications')).notifications.filter((x) => !before.has(x.id))]);
    for (const secret of [asha.user.id, handle, asha.name, asha.email]) check(!answers.includes(secret), `the other account's answers never contain the writer's ${secret === asha.user.id ? 'id' : secret === handle ? 'handle' : secret === asha.name ? 'name' : 'email'}`);
    const log = adb('logcat', '-d');
    check(!log.includes(pen) && !log.includes(text) && !log.includes(asha.email), 'the phone log has no pen name, post text or email address');
    if (process.env.SERVER_LOG) { const s = readFileSync(process.env.SERVER_LOG, 'utf8'); check(!s.includes(pen) && !s.includes(text), 'the server log has no pen name or post text'); }
    await play('4d-other-phone', signIn(kabir, PASSWORD), tap('tab-compass'), seeText(`.*${text}.*`), seeText(`.*${pen}.*`));
    openLink(`nakshatra-dev:///post/${mine.id}`);
    await play('4e-post-screen', see('post-screen'), seeText(`.*${pen}.*`), notText('.*Ashalata.*'), see('report-post'));
  }],
  5: ['Report, block, moderator action and appeal', async () => {
    const [asha, troll, mod, second] = [await person('Asha').signUp(), await person('Vikram').signUp(), await person('Mod').signUp(), await person('Second').signUp()];
    execFileSync('psql', [process.env.DATABASE_URL, '-qc', `insert into user_roles (user_id, role) values ('${mod.user.id}', 'moderator'), ('${second.user.id}', 'moderator')`]);
    const { post } = await troll.post('posts', { kind: 'thought', body: 'Nobody here can take a joke, especially Asha.', visibility: 'public' });
    await play('5a-report', signIn(asha, PASSWORD));
    openLink(`nakshatra-dev:///post/${post.id}`);
    await play('5b-report', tap('report-post'), tap('reason-harassment'), tap('report-send'), see('report-sent'), tap('report-done'));
    openLink(`nakshatra-dev:///post/${post.id}`);
    await play('5c-block', tap('report-post'), find('block'));
    await until('the blocked person is gone from the feed at once', async () => !(await asha.get('feed?limit=30')).posts.some((p) => p.author.userId === troll.user.id));
    const { reports } = await mod.get('admin/reports');
    const mine = reports.find((r) => JSON.stringify(r).includes(post.id));
    check(mine, 'the report is in the staff queue with the post it is about');
    await mod.post(`admin/reports/${mine.id}/action`, { action: 'suspend_user', reason: 'Singling someone out after a warning.' });
    await play('5d-suspended', fresh, tap('opening-skip'), tap('start-signin'), type('signin-email', troll.email), type('signin-password', PASSWORD), tap('signin-submit'), see('paused', 40000), tap('appeal'), see('decision'), find('appeal'), type('appeal-text', 'It was a joke between old friends and I have said sorry to her.'), find('appeal-send'), seeText('.*Being looked at.*'));
    const appeal = (await mod.get('admin/appeals')).appeals.find((x) => x.userId === troll.user.id || JSON.stringify(x).includes('old friends'));
    check(appeal, 'the appeal reached the moderator');
    const verdict = { decision: 'overturned', note: 'Accepted. Please keep it kind.' };
    check((await mod.post(`admin/appeals/${appeal.id}/decide`, verdict).catch((e) => e.status)) === 400, 'the moderator who suspended someone cannot also judge the appeal');
    await second.post(`admin/appeals/${appeal.id}/decide`, verdict);
    await play('5e-back', '- launchApp:\n    stopApp: true', see('home', 40000));
    facts.push('after the appeal was accepted, the account opens normally again');
  }],
  6: ['A notification opens the right game', async () => {
    const { all: [asha, kabir], circle } = await friends('Asha', 'Kabir');
    await play('6a-signed-in', signIn(asha, PASSWORD));
    const { session } = await kabir.post('play/sessions', { gameKey: 'this_or_that', circleId: circle.id });
    const { notifications } = await until('the invitation is in the list on the server', async () => { const r = await asha.get('notifications'); return r.notifications.some((x) => x.link?.includes(session.id)) ? r : null; });
    const { link } = notifications.find((x) => x.link?.includes(session.id));
    stopApp();
    tapNotification(link);
    await play('6b-from-closed', see('game-screen', 40000), seeText('.*This or That.*'), see('game-join'));
    await kabir.post(`play/sessions/${session.id}/leave`).catch(() => null);
    await play('6c-list', tap('back'), see('home'));
  }],
  7: ['Export, then delete the account', async () => {
    const asha = await person('Asha').signUp({ answers: answersFor(ids, 1) });
    const { post } = await asha.post('posts', { kind: 'thought', body: 'Words that should disappear.', visibility: 'public' });
    const kabir = await person('Kabir').signUp();
    adb('logcat', '-c');
    await play('7a-export', signIn(asha, PASSWORD), tap('profile'), tap('settings'), find('row-data'), tap('export'));
    await until('the copy of the data is offered to the phone’s share sheet', () => /START u\d+ .*act=android\.intent\.action\.CHOOSER/.test(adb('logcat', '-d')), 30000);
    await sleep(2500); picture('7b-share-sheet');
    // With only one app able to take the file, Android skips the list and hands it over at once: then there is nothing to close.
    if (!screen().some((x) => x.id === 'delete-password')) adb('shell', 'input', 'keyevent', 'BACK');
    await play('7c-delete', type('delete-password', PASSWORD), find('delete-sure'), find('delete-account'), tap('confirm-yes'), see('start|opening', 40000));
    const again = await asha.signIn().then(() => 'signed in', (e) => e.status);
    check(again === 401, 'the deleted account can no longer sign in');
    const left = await kabir.get(`posts/${post.id}`).then((r) => JSON.stringify(r), (e) => String(e.status));
    check(!left.includes('should disappear') && !left.includes(asha.email), 'its words are gone for everyone else');
  }],
};

const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(JOURNEYS);
let failed = 0;
const note = (kind, title, text) => { console.info(`::${kind} title=${title}::${text.replace(/\r?\n/g, ' ').slice(0, 3500)}`); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `- ${kind === 'error' ? 'FAILED' : 'passed'}: ${title}. ${text}\n`); };
console.info(`Server ${BASE}, pictures in ${join(OUT)}`);
for (const k of wanted) {
  const [title, journey] = JOURNEYS[k];
  facts.length = 0;
  try { await journey(); note('notice', `Journey ${k} passed - ${title}`, facts.join('; ')); } catch (e) { failed++; note('error', `Journey ${k} failed - ${title}`, `${e.message} | true so far: ${facts.join('; ') || 'nothing'}`); }
}
process.exit(failed ? 1 : 0);
