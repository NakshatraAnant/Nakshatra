import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HI } from '../src/i18n/hi';
import { HI_CONTENT } from '../src/i18n/hi-content';
import { HI_PATTERNS } from '../src/i18n/hi-patterns';
import { translate } from '../src/i18n/translate';
import { screenStrings } from './strings';

const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(f) ? [p] : []; });
const src = join(__dirname, '..', 'src');
const used = screenStrings(walk(src).filter((f) => !f.includes('i18n')).map((f) => readFileSync(f, 'utf8')));
const holes = (s: string) => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort();

describe('Hindi', () => {
  it('covers every sentence the screens use', () => expect(used.filter((s) => !(s in HI) && !(s in HI_CONTENT))).toEqual([]));
  it('keeps every name and number in place', () => { for (const [en, hi] of [...Object.entries(HI), ...Object.entries(HI_CONTENT)]) expect(holes(hi), en).toEqual(holes(en)); });
  it('has no sentence nothing uses', () => expect(Object.keys(HI).filter((k) => !used.includes(k))).toEqual([]));
  it('is written in Hindi', () => { for (const [en, hi] of [...Object.entries(HI), ...Object.entries(HI_CONTENT)]) expect(/[ऀ-ॿ]/.test(hi) || !/[a-z]{3}/i.test(en.replace(/\{\w+\}|Nakshatra|WhatsApp/g, '')), `${en} → ${hi}`).toBe(true); });
  it('translates sentences the server builds around names', () => { for (const [re, out] of HI_PATTERNS) { expect(re.source.startsWith('^') && re.source.endsWith('$')).toBe(true); expect(out).toMatch(/[ऀ-ॿ]/); } expect(translate('hi', 'no such words')).toBe('no such words'); });
});
