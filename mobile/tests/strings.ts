/** Every English sentence passed to t(...), plus the wording tables that screens translate by lookup. */
const unquote = (s: string) => s.replace(/\\'/g, "'").replace(/\\n/g, '\n');
export function screenStrings(sources: string[]): string[] {
  const out = new Set<string>();
  for (const text of sources) {
    // t('…'), tNow('…'), and both arms of t(x ? '…' : '…')
    for (const m of text.matchAll(/\bt(?:Now)?\(/g)) {
      let depth = 1, i = m.index + m[0].length, inside = '';
      while (i < text.length && depth) {
        const ch = text[i];
        if (ch === "'") { let j = i + 1; while (text[j] !== "'" || text[j - 1] === '\\') j++; if (depth === 1 && !/[=]==? ?$/.test(text.slice(0, i)) && !/\{[^}]*$/.test(inside)) out.add(unquote(text.slice(i + 1, j))); inside += 'S'; i = j + 1; continue; }
        if (ch === '(') depth++; else if (ch === ')') depth--;
        inside += ch; i++;
      }
    }
    // const SOMETHING_TEXT = 'Words' is shown through t(error.message).
    for (const m of text.matchAll(/const [A-Z_]+_TEXT = '((?:[^'\\]|\\.)+)'/g)) out.add(unquote(m[1]));
    // const TABLE: … = { key: 'Words' } with an upper-case name, marked as shown on screen by its values.
    for (const m of text.matchAll(/^(?:export )?const ([A-Z][A-Z_]+)\b[^=\n]*= ([{[](?:.*[\]}](?: as const)?;?$|[\s\S]*?^[\]}]))/gm)) if (!/^(RULES|SIZES|P|SAVED|ORBIT|STAR|ENV|ID|DISPLAY|TIMES|DAYS|HOURS|SIGNED_IN|OFFERED|ENVIRONMENTS)$/.test(m[1])) for (const v of m[2].matchAll(/'((?:[^'\\]|\\.)*)'/g)) if (/^[A-Z].*[a-z]/.test(v[1])) out.add(unquote(v[1]));
  }
  return [...out].filter((s) => /[a-z]/i.test(s));
}
