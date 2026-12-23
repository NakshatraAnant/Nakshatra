// Photographs every screen of the installed app on an Android system, and measures what a picture cannot show:
// touch targets, unnamed buttons, leftover English, and how long a cold start takes.
//   API_URL=… OUT=… node mobile/e2e/phone-look.mjs en-dark | hi-light | hi-dark-large …
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PASSWORD } from './people.mjs';
import { APP, OUT, adb, find, picture, play, screen, see, signIn, sleep, stopApp, tap } from './phone.mjs';
import { prepare, screens } from './world.mjs';

const look = process.argv[2] ?? 'en-dark';
const [language, scheme, size] = look.split('-');
const w = await prepare(OUT);
const { OUTSIDE, INSIDE } = screens(w);
const density = Number(/(\d+)\s*$/.exec(adb('shell', 'wm', 'density').trim())[1]) / 160;

adb('shell', 'cmd', 'uimode', 'night', scheme === 'dark' ? 'yes' : 'no');
adb('shell', 'settings', 'put', 'system', 'font_scale', size === 'large' ? '1.5' : '1.0');
const dress = () => adb('shell', 'cmd', 'locale', 'set-app-locales', APP, '--locales', language === 'hi' ? 'hi-IN' : 'en-IN');
const report = [];

function measure(name) {
  const nodes = screen();
  const small = [], unnamed = [];
  for (const [i, n] of nodes.entries()) {
    if (!n.clickable) continue;
    const [x1, y1, x2, y2] = n.bounds.match(/\d+/g).map(Number);
    const wide = (x2 - x1) / density, high = (y2 - y1) / density;
    // Something half off the bottom of the screen is not small, only cut by the edge.
    if (y2 < 2250 && y1 > 60 && wide > 1 && high > 1 && (wide < 47.5 || high < 47.5)) small.push(`${n.id || n.label || n.text} ${Math.round(wide)}x${Math.round(high)}`);
    if (!n.label && !n.text && !nodes[i + 1]?.text && !nodes[i + 1]?.label) unnamed.push(n.id || n.bounds);
  }
  const english = language === 'hi' ? nodes.flatMap((n) => [n.text, n.label]).filter((l) => /[a-z]{4}.*[a-z]{3}/i.test(l) && !/[ऀ-ॿ]/.test(l) && !/@example|nakshatra/i.test(l)) : [];
  const line = [small.length ? `SMALL: ${[...new Set(small)].slice(0, 6).join(', ')}` : '', unnamed.length ? `UNNAMED: ${unnamed.slice(0, 4).join(', ')}` : '', english.length ? `ENGLISH: ${[...new Set(english)].slice(0, 14).join(' / ')}` : '', nodes.length < 4 ? 'EMPTY' : ''].filter(Boolean).join(' | ');
  if (line) report.push(`${name}: ${line}`);
}
async function walk(list) {
  for (const [name, path] of list) {
    if (path.includes('undefined')) { report.push(`${name}: no data to show`); continue; }
    adb('shell', 'am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d', `'nakshatra-dev://${path}'`, APP);
    await sleep(2200);
    const first = picture(`${look}-${name}`);
    measure(name);
    adb('shell', 'input', 'swipe', '540', '1750', '540', '550', '350');
    await sleep(500);
    picture(`${look}-${name}-2`, first);
  }
}

adb('shell', 'pm', 'clear', APP); dress();
await play(`${look}-open`, '- launchApp', '- extendedWaitUntil:\n    visible:\n      id: "opening"\n    timeout: 60000', '- tapOn:\n    id: "opening-skip"');
await play(`${look}-signed-in`, signIn({ email: w.emails[0] }, PASSWORD));
dress(); await sleep(2500);
// The app is dark unless someone picks another look, and keeps that choice after signing out.
if (scheme === 'light') await play(`${look}-choice`, tap('profile'), tap('settings'), find('seg-light'));
await walk(INSIDE);
adb('shell', 'am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d', "'nakshatra-dev://settings'", APP);
await play(`${look}-signed-out`, find('sign-out'), tap('confirm-yes'), see('opening|start', 40000));
await walk(OUTSIDE);

const starts = [];
for (let i = 0; i < 6; i++) { stopApp(); await sleep(1500); starts.push(Number(/TotalTime: (\d+)/.exec(adb('shell', 'am', 'start', '-W', '-n', `${APP}/.MainActivity`))?.[1])); await sleep(3000); }
starts.sort((a, b) => a - b);
const memory = /TOTAL PSS:\s+(\d+)/.exec(adb('shell', 'dumpsys', 'meminfo', APP))?.[1];
report.unshift(`cold start, middle of six: ${starts[3]} ms (slowest ${starts[5]} ms); memory in use: ${Math.round(Number(memory) / 1024)} MB; Android API ${adb('shell', 'getprop', 'ro.build.version.sdk').trim()}`);
const crashed = adb('logcat', '-d', '-b', 'crash');
if (crashed.includes(APP)) report.unshift(`CRASH: ${crashed.slice(0, 900)}`);
writeFileSync(join(OUT, `report-${look}.txt`), report.join('\n'));
console.info(report.join('\n'));
console.info(`::notice title=Screens ${look}::${report.join('%0A').slice(0, 6000)}`);
if (crashed.includes(APP)) process.exit(1);
