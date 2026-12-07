import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

/**
 * Core Web Vitals on the public pages (run with E2E_PERF=1 npx playwright test vitals). Not part of the normal
 * suite: numbers describe the machine it runs on. Measured on the production build that Playwright serves.
 *
 *  LCP  largest-contentful-paint entry, read once the page has been idle for 3 s
 *  CLS  sum of layout-shift entries without recent input (session-window simplification: whole visit)
 *  INP  longest event-timing duration (from pointerdown to next paint) over real clicks on the page
 *
 * Each page is measured RUNS times (default 3), each in a fresh browser context; the report gives the median and
 * how many runs produced no LCP entry (Chrome sometimes reports none under heavy throttling).
 * The phone run applies 4x CPU throttling through the DevTools protocol, the usual "mid-range phone" setting.
 * Targets (directive): LCP ≤ 2500 ms, INP ≤ 200 ms, CLS ≤ 0.1.
 */
const PAGES = process.env.VITALS_PAGES ? process.env.VITALS_PAGES.split(',') : ['/', '/personality', '/discover', '/signin'];

async function observe(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __v: { lcp: number; cls: number; inp: number; el: string; long: number[][] } };
    w.__v = { lcp: 0, cls: 0, inp: 0, el: '', long: [] as number[][] };
    new PerformanceObserver((l) => { for (const e of l.getEntries()) w.__v.long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries() as (PerformanceEntry & { interactionId?: number; processingStart: number })[]) if (e.interactionId) w.__v.long.push([Math.round(e.startTime), -Math.round(e.duration)]); }).observe({ type: 'event', buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
    new PerformanceObserver((l) => { for (const e of l.getEntries() as (PerformanceEntry & { element?: Element })[]) { w.__v.lcp = e.startTime; w.__v.el = e.element ? e.element.tagName + ':' + (e.element.textContent ?? '').slice(0, 30) : ''; } }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!e.hadRecentInput) w.__v.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries() as (PerformanceEntry & { interactionId?: number })[]) if (e.interactionId) w.__v.inp = Math.max(w.__v.inp, e.duration); }).observe({ type: 'event', buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
  });
}

async function measure(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);
  // Two ordinary interactions: a click on the page body and a keyboard focus move.
  await page.mouse.click(10, 300);
  await page.keyboard.press('Tab');
  await page.waitForTimeout(600);
  const v = await page.evaluate(() => (window as unknown as { __v: { lcp: number; cls: number; inp: number; el: string; long: number[][] } }).__v);
  const canvases = await page.locator('canvas').count();
  const fonts = await page.evaluate(() => performance.getEntriesByType('resource').filter((e) => /fonts.g/.test(e.name)).map((e) => Math.round((e as PerformanceResourceTiming).responseEnd)));
  const nav = await page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming; const fcp = performance.getEntriesByName('first-contentful-paint')[0]; return { ttfb: Math.round(n.responseStart), dcl: Math.round(n.domContentLoadedEventEnd), fcpMs: fcp ? Math.round(fcp.startTime) : null, visibility: document.visibilityState }; });
  return { path, lcpEl: v.el, fontsDoneMs: fonts.length ? Math.max(...fonts) : null, ...nav, lcpMs: Math.round(v.lcp), longTasks: v.long.filter((x) => Math.abs(x[1]) >= 50).map((x) => x.join('+')).join(' '), cls: Math.round(v.cls * 1000) / 1000, inpMs: Math.round(v.inp), canvases };
}

const RUNS = Number(process.env.VITALS_RUNS ?? 3);
const median = (xs: number[]) => { const v = [...xs].sort((p, q) => p - q); return v.length ? v[Math.floor(v.length / 2)] : null; };

test('Core Web Vitals: phone (4x CPU) and desktop', async ({ browser }) => {
  test.setTimeout(900_000);
  const out: Record<string, unknown[]> = {};
  for (const [name, opts, throttle] of [
    ['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2.6 }, 4],
    ['desktop', { viewport: { width: 1440, height: 900 } }, 1],
  ] as const) {
    const rows = [];
    for (const p of PAGES) {
      // A fresh context for every run: nothing cached in memory, no earlier navigation in the same page.
      const runs = [];
      for (let i = 0; i < RUNS; i++) {
        const ctx = await browser.newContext({ ...opts });
        // First-visit film off: it is a separate, skippable moment and would otherwise be the LCP of a first visit.
        await ctx.addInitScript(() => { try { localStorage.setItem('nk_intro_seen', '1'); } catch { /* none */ } });
        const page = await ctx.newPage();
        if (throttle > 1) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: throttle });
        await observe(page);
        runs.push(await measure(page, p));
        await ctx.close();
      }
      const lcps = runs.map((r) => r.lcpMs).filter((x) => x > 0);
      rows.push({
        path: p,
        lcpMs: median(lcps), lcpMissing: RUNS - lcps.length, lcpEl: runs.find((r) => r.lcpEl)?.lcpEl ?? '',
        cls: median(runs.map((r) => r.cls)), inpMs: median(runs.map((r) => r.inpMs)), inpWorstMs: Math.max(...runs.map((r) => r.inpMs)),
        fcpMs: median(runs.map((r) => r.fcpMs ?? 0).filter(Boolean)), canvases: Math.max(...runs.map((r) => r.canvases)),
        runs: runs.map(({ lcpMs, cls, inpMs, longTasks }) => ({ lcpMs, cls, inpMs, longTasks })),
      });
    }
    out[name] = rows;
  }
  mkdirSync('test-results', { recursive: true });
  writeFileSync('test-results/vitals.json', JSON.stringify({ measuredAt: new Date().toISOString(), runsPerPage: RUNS, ...out }, null, 2));
  console.info(JSON.stringify(out, null, 2));
  expect(Object.keys(out)).toHaveLength(2);
});
