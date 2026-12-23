// Drives the installed app on one connected Android phone or emulator: Maestro for touch, adb for links, restarts and pictures.
import { execFile, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
export const APP = 'in.nakshatra.app.dev';
export const OUT = process.env.OUT ?? 'mobile/.expo/journeys';
/** How the emulator reaches the server on this computer; also the address inside every emailed link. */
export const LINKS = process.env.LINK_ORIGIN ?? 'http://10.0.2.2:4400';
mkdirSync(OUT, { recursive: true });

export const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 64e6 });
export const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
export function picture(name, unless) {
  const png = execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64e6 });
  // A second picture of a page that does not scroll would show nothing new.
  if (!unless?.equals(png)) writeFileSync(join(OUT, `${name}.png`), png);
  return png;
}

/** Every text now on the screen, with the id it carries. Labels read out by TalkBack count too. */
export function screen() {
  for (let i = 0; i < 4; i++) {
    try {
      const xml = adb('exec-out', 'uiautomator', 'dump', '/dev/tty');
      const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, '&');
      return [...xml.matchAll(/<node [^>]*>/g)].map(([n]) => { const at = (k) => unescape(new RegExp(` ${k}="([^"]*)"`).exec(n)?.[1] ?? ''); return { id: at('resource-id'), text: at('text'), label: at('content-desc'), bounds: at('bounds'), clickable: at('clickable') === 'true' }; });
    } catch { /* the screen was moving; look again */ }
  }
  return [];
}
export const words = () => screen().flatMap((n) => [n.text, n.label]).filter(Boolean).join(' | ');

/** Opens a link the way Android hands it to an app that owns it. */
export const openLink = (url) => adb('shell', 'am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d', `'${url}'`, APP);
export const stopApp = () => adb('shell', 'am', 'force-stop', APP);
/**
 * What Android does when someone taps a notification that Firebase put up while the app was closed: it starts the app with
 * the message's data. (Delivery by Google itself needs the owner's Firebase project and is not covered here.)
 */
export const tapNotification = (link) => adb('shell', 'am', 'start', '-W', '-n', `${APP}/.MainActivity`, '--es', 'google.message_id', `test-${Date.now()}`, '--es', 'link', link, '--es', 'kind', 'game_turn');

/* ---- Maestro steps ---- */
const q = (s) => JSON.stringify(s);
export const see = (id, ms = 25000) => `- extendedWaitUntil:\n    visible:\n      id: ${q(id)}\n    timeout: ${ms}`;
export const seeText = (text, ms = 25000) => `- extendedWaitUntil:\n    visible: ${q(text)}\n    timeout: ${ms}`;
export const notText = (text) => `- assertNotVisible: ${q(text)}`;
export const tap = (id, index) => `${see(id)}\n- tapOn:\n    id: ${q(id)}${index === undefined ? '' : `\n    index: ${index}`}`;
/** For things further down the page. */
export const find = (id) => `- scrollUntilVisible:\n    element:\n      id: ${q(id)}\n    direction: DOWN\n    timeout: 40000\n    speed: 30\n    centerElement: true\n- tapOn:\n    id: ${q(id)}`;
export const type = (id, text) => `${find(id)}\n- inputText: ${q(text)}`;
export const fresh = `- launchApp:\n    clearState: true`;
export const reopen = `- launchApp:\n    stopApp: false`;

export async function play(name, ...steps) {
  const file = join(OUT, `${name}.yaml`);
  writeFileSync(file, `appId: ${APP}\n---\n${steps.flat().join('\n')}\n`);
  try { await run('maestro', ['test', '--no-ansi', file], { maxBuffer: 64e6, timeout: 420_000, env: { ...process.env, MAESTRO_CLI_NO_ANALYTICS: '1' } }); picture(name); } catch (e) {
    try { picture(`FAILED-${name}`); } catch { /* the phone is gone */ }
    const said = String(e.stdout ?? '').split('\n').filter((l) => /FAILED|Assertion|not found|Error|rror:/.test(l)).slice(0, 4).join(' ');
    throw new Error(`${name}: ${said || e.message.slice(0, 200)} — on screen: ${words().slice(0, 500)}`, { cause: e });
  }
}

export const signIn = (person, password) => [fresh, tap('opening-skip'), tap('start-signin'), type('signin-email', person.email), type('signin-password', password), tap('signin-submit'), see('home', 40000)];
