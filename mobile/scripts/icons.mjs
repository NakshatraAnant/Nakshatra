// Draws every app icon from the brand mark. Run from the repository root: node mobile/scripts/icons.mjs (CHROMIUM may name a browser).
import { chromium } from 'playwright';

const ORBIT = 'M41.94,-13.31A44,44 0 1 1 13.31,-41.94';
const STAR = 'M0,-25Q3.25,-3.25 25,0Q3.25,3.25 0,25Q-3.25,3.25 -25,0Q-3.25,-3.25 0,-25Z';
const mark = (ink, ember) => `<path d="${ORBIT}" stroke="${ink}" stroke-width="6" stroke-linecap="round" fill="none"/><path d="${STAR}" fill="${ink}"/><circle cx="31.11" cy="-31.11" r="5.7" fill="${ember}"/>`;
// `half` is half the drawing's width in the mark's own units: larger means more empty space around it.
const files = [
  ['icon', 1024, 76, '#0f1230', '#efe8da', '#f38c48'],
  ['adaptive-foreground', 1024, 92, null, '#efe8da', '#f38c48'],
  ['adaptive-monochrome', 1024, 92, null, '#ffffff', '#ffffff'],
  ['splash', 512, 54, null, '#efe8da', '#f38c48'],
  ['notification', 96, 52, null, '#ffffff', '#ffffff'],
];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
const page = await browser.newPage();
for (const [name, size, half, ground, ink, ember] of files) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<body style="margin:0;background:${ground ?? 'transparent'}"><svg width="${size}" height="${size}" viewBox="${-half} ${-half} ${half * 2} ${half * 2}" style="display:block">${mark(ink, ember)}</svg>`);
  await page.screenshot({ path: `mobile/assets/${name}.png`, omitBackground: !ground });
}
await browser.close();
