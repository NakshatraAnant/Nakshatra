// Puts screenshots side by side: node mobile/e2e/sheet.mjs <out.png> <width> <file.png>…
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { chromium } from 'playwright';

const [out, width, ...files] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
const page = await browser.newPage({ viewport: { width: files.length * (Number(width) + 10), height: 400 } });
await page.setContent(`<body style="margin:0;background:#888;display:flex;gap:10px;align-items:flex-start;font:12px sans-serif">${files.map((f) => `<div style="width:${width}px"><div>${basename(f, '.png')}</div><img style="width:100%" src="data:image/png;base64,${readFileSync(f).toString('base64')}"></div>`).join('')}`);
await page.waitForTimeout(300);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
