import { expect, test } from '@playwright/test';
import { watchErrors } from './helpers';

/**
 * The brand emblem on the landing page: the SVG mark paints and draws in, then on a capable device a real 3D scene
 * takes over (data-emblem="3d"); under reduced motion or without WebGL the flat mark stays and no 3D code loads.
 */
const seenIntro = () => { try { localStorage.setItem('nk_intro_seen', '1'); } catch { /* none */ } };

test('landing: the flat mark hands over to the 3D emblem, and the constellation plays once in view', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'no-preference' });
  await ctx.addInitScript(seenIntro);
  const page = await ctx.newPage();
  const w = watchErrors(page);
  await page.goto('/');
  const emblem = page.locator('[data-emblem]');
  // Before 3D: the mark is a labelled image, drawn inline (not an <img> request).
  await expect(emblem.getByRole('img', { name: 'Nakshatra' })).toBeVisible();
  await expect(emblem.locator('.mark-orbit')).toHaveCount(1);
  await expect(emblem).toHaveAttribute('data-emblem', '3d', { timeout: 20_000 });
  await expect(emblem.getByRole('group', { name: /Nakshatra emblem/ }).locator('canvas')).toHaveCount(1);
  // The words are the page: the headline and the action are there whatever the emblem does.
  await expect(page.getByRole('heading', { name: 'Discover your kind of person.' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Find your archetype' }).first()).toBeVisible();

  const sky = page.getByRole('img', { name: 'The 24 archetypes, drawn as one constellation' });
  await expect(sky.locator('xpath=ancestor::figure[1]')).toHaveAttribute('data-inview', 'false');
  await sky.scrollIntoViewIfNeeded();
  await expect(sky.locator('xpath=ancestor::figure[1]')).toHaveAttribute('data-inview', 'true');
  await page.locator('[data-emblem]').scrollIntoViewIfNeeded();
  await page.locator('[data-emblem]').screenshot({ path: 'test-results/shot-emblem-3d.png' });
  await w.assertClean();
  await ctx.close();
});

test('landing: reduced motion keeps the still, flat mark and loads no 3D', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  await ctx.addInitScript(seenIntro);
  const page = await ctx.newPage();
  const scripts: string[] = [];
  page.on('request', (r) => { if (r.resourceType() === 'script') scripts.push(r.url()); });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3500);
  const emblem = page.locator('[data-emblem]');
  await expect(emblem).toHaveAttribute('data-emblem', 'flat');
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(scripts.filter((u) => /\/(three|r3f|emblem)-/.test(u))).toEqual([]);
  const dur = await emblem.locator('.mark-orbit').evaluate((el) => getComputedStyle(el).animationDuration);
  expect(parseFloat(dur) || 0).toBeLessThanOrEqual(0.01);
  await ctx.close();
});

test('landing: without WebGL the flat mark stays, with no errors', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'no-preference' });
  await ctx.addInitScript(seenIntro);
  await ctx.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
      if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
      return (orig as (...a: unknown[]) => unknown).call(this, type, ...args);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  const page = await ctx.newPage();
  const w = watchErrors(page);
  await page.goto('/');
  await page.waitForTimeout(3500);
  await expect(page.locator('[data-emblem]')).toHaveAttribute('data-emblem', 'flat');
  await expect(page.locator('[data-emblem]').getByRole('img', { name: 'Nakshatra' })).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  await w.assertClean();
  await ctx.close();
});

test('the mark follows the theme: kora on neel, ink on paper', async ({ browser }) => {
  // The app follows the device's colour scheme when signed out, so each scheme gets its own context.
  for (const [scheme, stroke, ember] of [['dark', 'rgb(239, 232, 218)', 'rgb(243, 140, 72)'], ['light', 'rgb(22, 26, 67)', 'rgb(185, 81, 21)']] as const) {
    const ctx = await browser.newContext({ reducedMotion: 'reduce', colorScheme: scheme });
    await ctx.addInitScript(seenIntro);
    const page = await ctx.newPage();
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
    const mark = page.locator('header .brand-mark').first();
    expect(await mark.locator('.mark-orbit').evaluate((el) => getComputedStyle(el).stroke), scheme).toBe(stroke);
    expect(await mark.locator('.mark-ember').evaluate((el) => getComputedStyle(el).fill), scheme).toBe(ember);
    await ctx.close();
  }
});
