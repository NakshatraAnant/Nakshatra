import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DUR, EASE, cubicBezier, ease, segment } from './motionTokens';

const css = readFileSync('src/web/styles/app.css', 'utf8');
const token = (name: string) => css.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1].trim();

describe('motion tokens', () => {
  it('match the CSS custom properties exactly', () => {
    const map: Record<keyof typeof DUR, string> = { instant: 'dur-instant', fast: 'dur-fast', page: 'dur-page', base: 'dur-base', slow: 'dur-slow', celebrate: 'dur-celebrate', reveal: 'dur-reveal', ambient: 'dur-ambient' };
    for (const [k, name] of Object.entries(map)) expect(token(name), name).toBe(`${DUR[k as keyof typeof DUR]}ms`);
    for (const k of ['standard', 'orbit', 'settle', 'exit'] as const) expect(token(`ease-${k}`), k).toBe(`cubic-bezier(${EASE[k].join(', ')})`);
  });

  it('declare each token once, so there is one source of truth in the stylesheet', () => {
    for (const name of ['dur-instant', 'dur-fast', 'dur-page', 'dur-base', 'dur-slow', 'dur-reveal', 'ease-standard', 'ease-exit', 'ease-emph']) {
      expect(css.match(new RegExp(`--${name}:`, 'g'))?.length, name).toBe(1);
    }
  });

  it('order the layers from quickest feedback to slowest ambience', () => {
    const order = [DUR.instant, DUR.fast, DUR.page, DUR.base, DUR.slow, DUR.celebrate, DUR.reveal, DUR.ambient];
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});

describe('cubicBezier', () => {
  it('is the identity for a linear curve and pinned at both ends', () => {
    const lin = cubicBezier([0, 0, 1, 1]);
    for (const t of [0, 0.1, 0.37, 0.5, 0.9, 1]) expect(lin(t)).toBeCloseTo(t, 4);
    for (const f of Object.values(ease)) { expect(f(0)).toBe(0); expect(f(1)).toBe(1); }
  });

  it('agrees with a brute-force evaluation of the same Bézier curve', () => {
    // Independent check: sample the parametric curve finely and read y at the sample whose x is nearest t.
    const brute = ([x1, y1, x2, y2]: readonly number[], t: number) => {
      const b = (p1: number, p2: number, u: number) => 3 * (1 - u) * (1 - u) * u * p1 + 3 * (1 - u) * u * u * p2 + u * u * u;
      let best = 0, err = Infinity;
      for (let i = 0; i <= 200_000; i++) { const u = i / 200_000, e = Math.abs(b(x1, x2, u) - t); if (e < err) { err = e; best = b(y1, y2, u); } }
      return best;
    };
    for (const pts of [[0.25, 0.1, 0.25, 1], ...Object.values(EASE)] as const) {
      const f = cubicBezier(pts as readonly [number, number, number, number]);
      for (const t of [0.1, 0.25, 0.5, 0.75, 0.9]) expect(f(t)).toBeCloseTo(brute(pts, t), 3);
    }
  });

  it('never runs backwards for the house curves', () => {
    for (const f of Object.values(ease)) {
      let last = 0;
      for (let i = 1; i <= 100; i++) { const v = f(i / 100); expect(v).toBeGreaterThanOrEqual(last - 1e-6); last = v; }
    }
  });

  it('segments clamp before their start and after their end', () => {
    expect(segment(-50, 0, 100)).toBe(0);
    expect(segment(500, 100, 200)).toBe(1);
    expect(segment(Infinity, 0, 100)).toBe(1);
  });
});
