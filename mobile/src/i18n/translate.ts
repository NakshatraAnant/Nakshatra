import { HI } from './hi';
import { HI_ASTRO } from './hi-astro';
import { HI_CONTENT } from './hi-content';
import { HI_PATTERNS } from './hi-patterns';
import { HI_SERVER } from './hi-server';

const known = (text: string): string | undefined => HI[text] ?? HI_CONTENT[text] ?? HI_SERVER[text] ?? HI_ASTRO[text];

export type Params = Record<string, string | number>;

/** Pure lookup, free of React and the phone, so tests can run it. */
export function translate(lang: 'en' | 'hi', text: string, params?: Params): string {
  let out = text;
  if (lang === 'hi') out = known(text) ?? fromPattern(text) ?? text;
  if (params) for (const [k, v] of Object.entries(params)) out = out.split(`{${k}}`).join(String(v));
  return out;
}

/** Sentences the server builds around a name or a number, such as "Asha joined Night Owls". */
function fromPattern(text: string, depth = 0): string | null {
  for (const [pattern, template] of HI_PATTERNS) {
    const m = pattern.exec(text);
    if (m) return template.replace(/\$(\d)/g, (_, i: string) => { const part = m[Number(i)] ?? ''; return known(part) ?? (depth ? null : fromPattern(part, 1)) ?? part; });
  }
  return null;
}
