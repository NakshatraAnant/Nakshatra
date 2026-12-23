// Photographs every screen of the browser preview, in both languages and both looks, with real data made by test people.
//   API_URL=http://127.0.0.1:4600 APP_URL=http://localhost:8081 OUT=<folder> node mobile/e2e/look.mjs [en-dark hi-light …] [only=text]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { ids, prepare, screens } from './world.mjs';

const APP = process.env.APP_URL ?? 'http://localhost:8081';
const OUT = process.env.OUT ?? 'mobile/.expo/look';
const args = process.argv.slice(2);
const looks = args.filter((a) => a.includes('-')); if (!looks.length) looks.push('en-dark', 'hi-light');
const only = args.find((a) => a.startsWith('only='))?.slice(5);
mkdirSync(OUT, { recursive: true });
const w = await prepare(OUT);
const half = Object.fromEntries(ids.map((k, i) => [k, i % 2 ? 5 : 1]));
const { OUTSIDE, INSIDE } = screens(w);

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
const report = [];
await Promise.all(looks.map(async (look) => {
  const [language, scheme] = look.split('-');
  // A fresh tab every dozen screens keeps the development bundle from filling a small laptop's memory.
  const parts = [[false, OUTSIDE], [true, INSIDE]].flatMap(([inside, all]) => { const list = all.filter(([name]) => !only || new RegExp(only).test(name)); return Array.from({ length: Math.ceil(list.length / 12) }, (_, i) => [inside, list.slice(i * 12, i * 12 + 12)]); });
  for (const [inside, list] of parts) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'en-IN', timezoneId: 'Asia/Kolkata' });
    await ctx.addInitScript(([p, s]) => { if (!sessionStorage.getItem('nk.ready')) { localStorage.setItem('nk.prefs', p); if (s) sessionStorage.setItem('nk.session', s); sessionStorage.setItem('nk.ready', '1'); } }, [JSON.stringify({ language, scheme, server: APP, seenOpening: true, astrology: true, ...(inside ? {} : { answers: half }) }), inside ? JSON.stringify(w.a.session) : null]);
    const page = await ctx.newPage();
    let errors = [];
    page.on('pageerror', (e) => errors.push(`crash: ${e.message.slice(0, 200)}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/importantForAccessibility|accessibilityLiveRegion|does not recognize|non-boolean attribute|pointerEvents|useNativeDriver|Failed to load resource/.test(m.text())) errors.push(m.text().slice(0, 240)); });
    page.on('response', (r) => { if (r.status() >= 400 && r.url().includes('/api/')) errors.push(`${r.status()} ${r.request().method()} ${r.url().split('/api/v1/')[1]}`); });
    for (const [name, path, extra] of list) {
      if (path.includes('undefined')) { report.push(`${look} ${name}: no data to show`); continue; }
      errors = [];
      if (extra) await page.evaluate((x) => localStorage.setItem('nk.prefs', JSON.stringify({ ...JSON.parse(localStorage.getItem('nk.prefs') ?? '{}'), ...x })), extra).catch(() => null);
      await page.goto(APP + path, { waitUntil: 'load' });
      await page.waitForTimeout(400); await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => null); await page.waitForTimeout(500);
      // The screens scroll inside themselves: make the window as tall as the content, up to three phones.
      const tall = await page.evaluate(() => Math.max(844, ...[...document.querySelectorAll('div')].filter((d) => d.getClientRects().length && d.scrollHeight > d.clientHeight + 8 && getComputedStyle(d).overflowY !== 'hidden').map((d) => 844 + d.scrollHeight - d.clientHeight)));
      await page.setViewportSize({ width: 390, height: Math.min(2600, tall) }); await page.waitForTimeout(250);
      await page.screenshot({ path: join(OUT, `${look}-${name}.png`) });
      const text = await page.evaluate(() => document.body.innerText);
      const wide = await page.evaluate(() => [...document.querySelectorAll('div,span')].filter((d) => d.children.length === 0 && d.textContent && d.getBoundingClientRect().right > 392 && d.getClientRects().length && !d.closest('[style*="overflow-x"]')).slice(0, 2).map((d) => d.textContent.slice(0, 40)));
      const english = language === 'hi' ? text.split('\n').filter((l) => /[a-z]{4}.*[a-z]{3}/i.test(l) && !/[ऀ-ॿ]/.test(l)) : [];
      report.push(`${look} ${name}${errors.length ? ` | ${[...new Set(errors)].join(' ; ')}` : ''}${english.length ? ` | ENGLISH: ${english.slice(0, 40).join(' / ')}` : ''}${wide.length ? ` | WIDE: ${wide}` : ''}`);
      console.info(report.at(-1).slice(0, 900));
      await page.setViewportSize({ width: 390, height: 844 });
    }
    await ctx.close();
  }
}));
await browser.close();
writeFileSync(join(OUT, `report-${looks.join('+')}.txt`), report.join('\n'));
