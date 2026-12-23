import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HI } from '../src/i18n/hi';
import { HI_CONTENT } from '../src/i18n/hi-content';
import { HI_PATTERNS } from '../src/i18n/hi-patterns';
import { translate } from '../src/i18n/translate';
import { HI_ASTRO } from '../src/i18n/hi-astro';
import { HI_SERVER } from '../src/i18n/hi-server';
import { astroStrings, contentStrings } from './content';
import { screenStrings } from './strings';

const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(f) ? [p] : []; });
const src = join(__dirname, '..', 'src');
const used = screenStrings(walk(src).filter((f) => !/i18n[\\/](hi|translate)/.test(f)).map((f) => readFileSync(f, 'utf8')));
const all = () => [...Object.entries(HI), ...Object.entries(HI_CONTENT), ...Object.entries(HI_SERVER), ...Object.entries(HI_ASTRO)];
const same = (s: string) => translate('hi', s) === s;
const holes = (s: string) => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort();

describe('Hindi', () => {
  it('covers every sentence the screens use', () => expect(used.filter((s) => !(s in HI) && !(s in HI_CONTENT))).toEqual([]));
  it('keeps every name and number in place', () => { for (const [en, hi] of all()) expect(holes(hi), en).toEqual(holes(en)); });
  it('has no sentence nothing uses', () => expect(Object.keys(HI).filter((k) => !used.includes(k))).toEqual([]));
  it('covers what the shared rules say: archetypes, statements, games, prompts and quests', () => expect(contentStrings().filter((s) => same(s) && !['allowReuse', 'shareIdentity'].includes(s))).toEqual([]));
  it('covers the optional astrology text', async () => expect((await astroStrings()).filter(same)).toEqual([]));
  it('only translates server messages the server still sends', () => { const code = walk(join(__dirname, '../../src/server')).concat(walk(join(__dirname, '../../src/shared/play'))).map((f) => readFileSync(f, 'utf8')).join('\n'); expect(Object.keys(HI_SERVER).filter((k) => !code.includes(k))).toEqual([]); });
  it('turns built sentences round without losing the name', () => {
    for (const [en, hi] of [['Your turn in Plot Twist', '“कहानी में ट्विस्ट” में आपकी बारी है'], ['Asha replied to you', 'Asha ने आपको जवाब दिया'], ['Asha joined Night Owls', 'Asha, Night Owls से जुड़े'], ['Asha is The Lore Keeper.', 'Asha हैं क़िस्सों का रखवाला'], ['3 of 6 picks matched', '6 में से 3 चुनाव मिले'], ['Shukla Ekadashi (Kartika)', 'शुक्ल एकादशी तिथि'], ['Mesha (Aries)', 'मेष राशि'], ['Signed in from the app on Pixel 6. If this wasn’t you, revoke the session in Settings → Security.', 'Pixel 6 पर ऐप से साइन इन हुआ। अगर यह आप नहीं थे, तो अपना पासवर्ड बदलें।'], ['Circle not found.', 'यह नहीं मिला। शायद हटा दिया गया है।']]) expect(translate('hi', en)).toBe(hi);
  });
  it('is written in Hindi', () => { for (const [en, hi] of all()) expect(/[ऀ-ॿ]/.test(hi) || !/[a-z]{3}/i.test(en.replace(/\{\w+\}|Nakshatra|WhatsApp/g, '')), `${en} → ${hi}`).toBe(true); });
  it('translates sentences the server builds around names', () => { for (const [re, out] of HI_PATTERNS) { expect(re.source.startsWith('^') && re.source.endsWith('$')).toBe(true); expect(out).toMatch(/[ऀ-ॿ]/); } expect(translate('hi', 'no such words')).toBe('no such words'); });
});
