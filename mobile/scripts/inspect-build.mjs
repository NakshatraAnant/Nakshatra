// Opens a finished APK or Play bundle and refuses it when something is in it that must not be.
// node scripts/inspect-build.mjs <file.apk|file.aab> <development|production>
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [file, env] = process.argv.slice(2);
const dir = mkdtempSync(join(tmpdir(), 'nk-build-'));
execFileSync('unzip', ['-q', '-o', file, '-d', dir]);
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk(dir);
const problems = [];
const say = (s) => console.info(s);

say(`${(statSync(file).size / 1048576).toFixed(1)} MB`);

// Phones with 16 KB memory pages: every 64-bit library must be aligned to at least that.
let libs = 0;
for (const so of files.filter((f) => /(arm64-v8a|x86_64)[\\/].*\.so$/.test(f))) {
  const b = readFileSync(so);
  const offset = Number(b.readBigUInt64LE(32)), size = b.readUInt16LE(54), count = b.readUInt16LE(56);
  for (let i = 0; i < count; i++) {
    const at = offset + i * size;
    if (b.readUInt32LE(at) === 1 && b.readBigUInt64LE(at + 48) < 16384n) problems.push(`not ready for 16 KB pages: ${so.slice(dir.length + 1)}`);
  }
  libs++;
}
if (!libs) problems.push('no 64-bit libraries found');
say(`${libs} 64-bit libraries checked for 16 KB pages`);

// The app's own code and settings.
const own = files.filter((f) => /index\.android\.bundle$|app\.config$|\.json$/.test(f));
if (!own.some((f) => f.endsWith('index.android.bundle'))) problems.push('the app code is missing');
const forbidden = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key'], [/\bAKIA[0-9A-Z]{16}\b/, 'an AWS key'], [/\brzp_(live|test)_\w+/, 'a Razorpay key'], [/\bsk_(live|test)_\w+/, 'a secret key'],
  [/postgres(ql)?:\/\/[^\s"']*:[^\s"']*@/, 'a database address'], [/"type":\s*"service_account"/, 'a service account'], [/\bgh[pousr]_[A-Za-z0-9]{30,}/, 'a GitHub token'],
];
for (const f of own) {
  const text = readFileSync(f, 'latin1');
  for (const [pattern, name] of forbidden) if (pattern.test(text)) problems.push(`${name} in ${f.slice(dir.length + 1)}`);
  if (env === 'production' && f.endsWith('app.config') && /10\.0\.2\.2|localhost|"env":"(development|staging)"/.test(text)) problems.push('development settings in a production build');
}

if (file.endsWith('.apk')) {
  const tools = join(process.env.ANDROID_HOME, 'build-tools');
  const aapt = join(tools, readdirSync(tools).filter((v) => /^\d/.test(v)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1), 'aapt2');
  const badging = execFileSync(aapt, ['dump', 'badging', file], { encoding: 'utf8', maxBuffer: 1 << 26 });
  const target = Number(/targetSdkVersion:'(\d+)'/.exec(badging)?.[1]);
  say(`package ${/package: name='([^']+)'/.exec(badging)?.[1]}, target API ${target}, minimum API ${/(?:minSdkVersion|sdkVersion):'(\d+)'/.exec(badging)?.[1]}`);
  if (!(target >= 36)) problems.push(`target API ${target}: Google Play needs 36`);
  const asked = [...badging.matchAll(/uses-permission(?:-sdk-23)?: name='([^']+)'/g)].map((m) => m[1]).sort();
  say(`permissions:\n  ${asked.join('\n  ')}`);
  const expected = /^(android\.permission\.(INTERNET|ACCESS_NETWORK_STATE|ACCESS_WIFI_STATE|WAKE_LOCK|VIBRATE|RECEIVE_BOOT_COMPLETED|POST_NOTIFICATIONS|RECORD_AUDIO|USE_BIOMETRIC|USE_FINGERPRINT)|com\.google\.android\.c2dm\.permission\.RECEIVE|com\.google\.android\.finsky\.permission\.BIND_GET_INSTALL_REFERRER_SERVICE|in\.nakshatra\.app.*DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION)$/;
  // Launcher makers' badge permissions come with the notifications library and give no access to anything.
  const badge = /(badge|launcher|BADGE|LAUNCHER)/;
  for (const p of asked) if (!expected.test(p) && !badge.test(p)) problems.push(`unexpected permission ${p}`);
}

if (problems.length) { for (const p of problems) console.error(`::error::${p}`); process.exit(1); }
say('nothing in it that should not be');
