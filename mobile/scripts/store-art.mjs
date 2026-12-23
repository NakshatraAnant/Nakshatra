// Draws the store icon and the two feature graphics. Run from the repository root: node mobile/scripts/store-art.mjs
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const ORBIT = 'M41.94,-13.31A44,44 0 1 1 13.31,-41.94';
const STAR = 'M0,-25Q3.25,-3.25 25,0Q3.25,3.25 0,25Q-3.25,3.25 -25,0Q-3.25,-3.25 0,-25Z';
const mark = `<path d="${ORBIT}" stroke="#efe8da" stroke-width="6" stroke-linecap="round" fill="none"/><path d="${STAR}" fill="#efe8da"/><circle cx="31.11" cy="-31.11" r="5.7" fill="#f38c48"/>`;
const font = readFileSync('mobile/node_modules/@expo-google-fonts/tiro-devanagari-hindi/400Regular/TiroDevanagariHindi_400Regular.ttf').toString('base64');
// Friends as points on shared orbits: the same places every time, so the picture never changes by accident.
const orbits = [150, 235, 325, 420].map((r) => `<circle cx="790" cy="250" r="${r}" fill="none" stroke="#efe8da" stroke-opacity=".13" stroke-width="1.5"/>`).join('');
const friends = [[150, 205, 9], [150, 25, 7], [235, 118, 8], [235, 318, 10], [235, 232, 6], [325, 168, 7], [325, 60, 9], [420, 196, 6], [420, 140, 8]].map(([r, deg, size], i) => `<circle cx="${790 + r * Math.cos((deg * Math.PI) / 180)}" cy="${250 + r * Math.sin((deg * Math.PI) / 180)}" r="${size}" fill="${i === 3 ? '#f38c48' : '#efe8da'}" fill-opacity="${i === 3 ? 1 : 0.75}"/>`).join('');
const WORDS = { 'en-IN': ['Find your circle.', 'Then play.'], 'hi-IN': ['अपना सर्कल बनाएँ।', 'फिर खेलें।'] };

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
const page = await browser.newPage();
await page.setViewportSize({ width: 512, height: 512 });
await page.setContent(`<body style="margin:0;background:#0f1230"><svg width="512" height="512" viewBox="-76 -76 152 152" style="display:block">${mark}</svg>`);
await page.screenshot({ path: 'store/icon-512.png' });
await page.setViewportSize({ width: 1024, height: 500 });
for (const [language, [first, second]] of Object.entries(WORDS)) {
  await page.setContent(`<style>@font-face{font-family:Tiro;src:url(data:font/ttf;base64,${font})}</style><body style="margin:0;background:#0f1230"><svg width="1024" height="500" viewBox="0 0 1024 500" style="display:block">${orbits}${friends}<g transform="translate(790 250) scale(1.75)">${mark}</g>
    <g font-family="Tiro" fill="#efe8da"><text x="72" y="238" font-size="58">${first}</text><text x="72" y="312" font-size="58">${second}</text></g></svg>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `store/${language}/feature-graphic.png` });
}
await browser.close();
