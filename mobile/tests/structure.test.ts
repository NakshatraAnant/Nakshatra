import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const src = join(__dirname, '..', 'src');
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(f) ? [p] : []; });
const files = walk(src).map((p) => ({ name: relative(src, p).split(sep).join('/'), text: readFileSync(p, 'utf8') }));
const screens = files.filter((f) => f.name.startsWith('app/')).map((f) => f.name.slice(4).replace(/\.tsx?$/, ''));
/** Everything someone without an account may open. */
const PUBLIC = ['_layout', '+native-intent', '+not-found', 'index', 'assessment', 'result', 'verify', 'reset', 'start/index', 'start/signup', 'start/signin', 'start/forgot', 'join/index', 'join/[token]', 'shared/[slug]', 'gift/[token]'];

describe('structure', () => {
  it('reaches the shared rules through one file only', () => {
    expect(files.filter((f) => /(\.\.\/)+src\/|src\/shared|src\/server|src\/web/.test(f.text.replace(/^\s*(\/\*\*|\*|\/\/).*$/gm, ''))).map((f) => f.name)).toEqual(['shared.ts']);
  });
  it('shared rules pull in nothing from the server, a database or a browser', () => {
    const seen = new Set<string>();
    const visit = (file: string) => {
      if (seen.has(file)) return; seen.add(file);
      const text = readFileSync(file, 'utf8');
      for (const m of text.matchAll(/^(?:import|export)[^;]*?from '([^']+)'/gm)) {
        if (/^(?:import|export) type/.test(m[0])) continue;
        expect(m[1].startsWith('.'), `${file} imports ${m[1]}`).toBe(true);
        visit(`${join(file, '..', m[1].replace(/\.js$/, ''))}.ts`);
      }
      expect(text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')).not.toMatch(/\b(window|document|localStorage|process)\./);
    };
    for (const m of readFileSync(join(src, 'shared.ts'), 'utf8').matchAll(/from '(\.\.[^']+)'/g)) visit(`${join(src, m[1])}.ts`);
    expect(seen.size).toBeGreaterThan(5);
  });
  it('puts every screen that is not public behind sign-in', () => {
    const list = /SIGNED_IN = \[([\s\S]*?)\]/.exec(files.find((f) => f.name === 'app/_layout.tsx')!.text.replace(/\[(\w+)\]/g, '<$1>'))![1];
    const guarded = [...list.matchAll(/'([^']+)'/g)].map((m) => m[1].replace(/<(\w+)>/g, '[$1]'));
    const inTabs = screens.filter((s) => s.startsWith('(tabs)/'));
    expect(inTabs.length).toBe(6);
    const layout = files.find((f) => f.name === 'app/_layout.tsx')!.text;
    const others = screens.filter((s) => !PUBLIC.includes(s) && !s.startsWith('(tabs)/') && !guarded.includes(s));
    for (const s of others) expect(layout, `${s} is neither public nor behind sign-in`).toMatch(new RegExp(`name="${s.replace(/[[\]]/g, '\\$&')}"`));
    expect(guarded.filter((s) => !screens.includes(s))).toEqual([]);
    expect(guarded.filter((s) => PUBLIC.includes(s))).toEqual([]);
  });
  it('every link between screens leads to a screen', () => {
    const shape = new Set(screens.filter((s) => !s.startsWith('+') && !s.includes('_layout')).map((s) => `/${s.replace('(tabs)/', '').replace(/\/?index$/, '').replace(/\[\w+\]/g, '*')}`));
    const missing: string[] = [];
    for (const f of files) for (const m of f.text.matchAll(/(?:push|replace|dismissTo|navigate)\((?:[^()]*?\? ?)?[`']([^`']+)[`']/g)) {
      const path = m[1].replace(/\$\{qs\(.*$/, '').replace(/\$\{[^}]+\}/g, '*').replace(/[?#].*$/, '');
      if (path.startsWith('/') && !shape.has(path) && path !== '/') missing.push(`${f.name}: ${path}`);
    }
    expect(missing).toEqual([]);
  });
  // pricePaise is the server's field name; the app reads it only to leave ticketed events out.
  it('mentions no price, payment, shop or upsell', () => {
    const money = /₹|\bINR\b|\bprice|\bpremium|\bpurchase|\bpay(ment|ments|ing)?\b|\bbuy\b|\bshop\b|\bupgrade\b|\bsubscription|\bcheckout\b|razorpay/i;
    const strip = (t: string) => t.replace(/\bpricePaise\b/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    expect(files.filter((f) => money.test(strip(f.text))).map((f) => `${f.name}: ${money.exec(strip(f.text))![0]}`)).toEqual([]);
  });
  it('leaves no unfinished work or invented claims', () => {
    expect(files.filter((f) => /\b(TODO|FIXME|XXX|lorem|coming soon)\b/i.test(f.text)).map((f) => f.name)).toEqual([]);
    expect(files.filter((f) => /\bconsole\.(log|debug)\b/.test(f.text)).map((f) => f.name)).toEqual([]);
  });
});
