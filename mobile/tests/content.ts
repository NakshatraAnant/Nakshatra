/** Every English sentence the platform's own rules can show in the app, gathered from the rules themselves so nothing is forgotten when they grow. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as commonGround from '../../src/shared/commonGround';
import * as gamification from '../../src/shared/gamification';
import * as journal from '../../src/shared/journal';
import * as people from '../../src/shared/people';
import * as personality from '../../src/shared/personality';
import * as content from '../../src/shared/play/content';
import * as engine from '../../src/shared/play/engine';
import * as progression from '../../src/shared/progression';
import * as rituals from '../../src/shared/rituals';

const SKIP = new Set(['id', 'key', 'prefix', 'metric', 'glyph', 'icon', 'category', 'period', 'startsOn', 'endsOn', 'version', 'type', 'kind', 'dimension', 'motif', 'accent', 'family', 'premiumTrack', 'premium']);
const words = (s: string) => /[a-z]{2}/i.test(s) && !/^[a-z0-9_:./-]+$/.test(s) && !/^\d{4}-/.test(s) && !/^#|^__/.test(s);
function walk(v: unknown, out: Set<string>, seen = new Set<unknown>()) {
  if (typeof v === 'string') { if (words(v)) out.add(v); return; }
  if (!v || typeof v !== 'object' || seen.has(v)) return;
  seen.add(v);
  if (v instanceof Map) { for (const x of v.values()) walk(x, out, seen); return; }
  for (const [k, x] of Object.entries(v)) if (!SKIP.has(k)) walk(x, out, seen);
}
const src = (f: string) => readFileSync(join(__dirname, '../../src/shared', f), 'utf8');
export function contentStrings(): string[] {
  const out = new Set<string>();
  for (const m of [personality, engine, content, rituals, progression, gamification, journal, people, commonGround]) walk(m, out);
  // Words inside functions: round titles, reveal headlines, notes and starters.
  for (const f of ['play/engine.ts', 'commonGround.ts', 'personality.ts', 'rituals.ts', 'progression.ts']) {
    const text = src(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    for (const m of text.matchAll(/(?:title|headline|prompt|label|detail|note|text):\s*(?:[^'`\n,]*\? )?'((?:[^'\\]|\\.)+)'(?:\s*:\s*'((?:[^'\\]|\\.)+)')?/g)) for (const s of [m[1], m[2]]) if (s && words(s)) out.add(s.replace(/\\'/g, "'"));
    if (f === 'commonGround.ts') for (const m of text.matchAll(/'((?:[^'\\]|\\.)+)'/g)) if (/ /.test(m[1]) && words(m[1])) out.add(m[1].replace(/\\'/g, "'"));
  }
  // Notes the server adds to the identity, timeline and progress screens.
  for (const f of ['modules/studio.ts', 'services/progression.ts']) for (const m of readFileSync(join(__dirname, '../../src/server', f), 'utf8').matchAll(/note: (?:\w+ \? null : )?'((?:[^'\\]|\\.)+)'/g)) if (!/premium track/.test(m[1])) out.add(m[1].replace(/\\'/g, "'"));
  return [...out];
}

/** The optional astrology text the app shows, from the server's own content packs. */
export async function astroStrings(): Promise<string[]> {
  const [{ ARCHETYPES }, signs, daily, vedic, constants] = await Promise.all([
    import('../../src/content/archetypes'), import('../../src/content/signs'), import('../../src/content/daily'), import('../../src/content/vedic'),
    import('../../src/astro/constants')]);
  const rules = (await import('../../src/content/interpretations')).INTERPRETATION_RULES;
  const fest = readFileSync(join(__dirname, '../../src/astro/vedic/festivals.ts'), 'utf8');
  const bonds = /CONVERSATION_PROMPTS[\s\S]*?\n};/.exec(readFileSync(join(__dirname, '../../src/server/modules/bonds.ts'), 'utf8'))![0];
  return [...new Set([
    ...Object.values(constants.PLANETS).flatMap((p) => [p.name, p.vedic]), ...constants.SIGNS.flatMap((s) => [s.name, s.vedic]), ...constants.NAKSHATRAS.map((n) => n.name),
    ...constants.TITHI_NAMES, 'Purnima', 'Amavasya', ...Object.keys(daily.PHASE_NOTES),
    ...Object.values(ARCHETYPES).flatMap((a) => [a.name, a.essence, a.portrait]),
    ...signs.SIGN_CONTENT.flatMap((s) => [s.identity, s.emotion]), ...vedic.RASHI_TEXT, ...vedic.LAGNA_TEXT, ...vedic.SURYA_TEXT, ...signs.NAKSHATRA_CONTENT,
    ...daily.MOON_TRANSIT_FROM_NATAL.flatMap((m) => [m.title, m.body]), ...Object.values(daily.TITHI_NOTES), ...Object.values(daily.PHASE_NOTES), ...daily.REFLECTION_PROMPTS, ...Object.values(daily.DASHA_THEMES),
    ...Object.values(signs.PLANET_THEMES).map((p) => p.theme), ...signs.HOUSE_THEMES.map((h) => h.theme),
    ...rules.filter((r) => r.condition.type === 'yoga').flatMap((r) => [r.title.en, r.body.en]), ...rules.filter((r) => r.condition.type !== 'dosha').flatMap((r) => (r.caveat ? [r.caveat] : [])),
    ...[...fest.matchAll(/key: '\w+', name: '([^']+)'/g)].map((m) => m[1]), ...[...bonds.matchAll(/'([^']+[?])'/g)].map((m) => m[1]),
  ])];
}
