/**
 * Motion tokens for code that animates outside CSS (the 3D render loop, scripted reveals). The same values are
 * CSS custom properties in src/web/styles/app.css; motionTokens.test.ts fails if the two drift apart.
 *
 * Six layers, each with one job:
 *  1 micro      feedback to a press, hover or focus             instant / fast, standard ease
 *  2 component  a control changing state, a panel opening        base, orbit ease
 *  3 page       arriving on a new route                          page, standard ease
 *  4 identity   reveals of the mark, an archetype, a result      slow / reveal, settle ease
 *  5 ambient    idle life in scenes: float, breathe, twinkle     ambient, sine (no token ease)
 *  6 celebrate  a reward or milestone, after the action          celebrate, emphasised ease
 * Under reduced motion every layer collapses to "appear in place".
 */
export const DUR = {
  instant: 120,
  fast: 140,
  page: 220,
  base: 240,
  slow: 480,
  celebrate: 900,
  reveal: 1400,
  ambient: 4800,
} as const;

/** Cubic-bezier control points, identical to the CSS easing tokens. */
export const EASE = {
  standard: [0.2, 0.7, 0.2, 1],
  orbit: [0.22, 1, 0.36, 1],
  settle: [0.16, 1, 0.3, 1],
  exit: [0.4, 0, 1, 1],
} as const satisfies Record<string, readonly [number, number, number, number]>;

export type EaseName = keyof typeof EASE;

/**
 * Evaluates a CSS cubic-bezier at progress t (0..1), the same curve the browser uses. Newton's method with a
 * bisection fallback, accurate to about 1e-5, cheap enough to call every frame.
 */
export function cubicBezier([x1, y1, x2, y2]: readonly [number, number, number, number]): (t: number) => number {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (u: number) => ((ax * u + bx) * u + cx) * u;
  const sy = (u: number) => ((ay * u + by) * u + cy) * u;
  const dx = (u: number) => (3 * ax * u + 2 * bx) * u + cx;
  return (t: number) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let u = t;
    for (let i = 0; i < 8; i++) {
      const err = sx(u) - t;
      if (Math.abs(err) < 1e-6) return sy(u);
      const d = dx(u);
      if (Math.abs(d) < 1e-6) break;
      u -= err / d;
    }
    let lo = 0, hi = 1;
    u = t;
    for (let i = 0; i < 30; i++) {
      const x = sx(u);
      if (Math.abs(x - t) < 1e-6) break;
      if (x < t) lo = u; else hi = u;
      u = (lo + hi) / 2;
    }
    return sy(u);
  };
}

export const ease: Record<EaseName, (t: number) => number> = {
  standard: cubicBezier(EASE.standard),
  orbit: cubicBezier(EASE.orbit),
  settle: cubicBezier(EASE.settle),
  exit: cubicBezier(EASE.exit),
};

/** Progress (0..1) of a segment that starts at `from` ms and lasts `dur` ms, eased. */
export function segment(elapsedMs: number, from: number, dur: number, curve: (t: number) => number = ease.settle): number {
  return curve(Math.min(1, Math.max(0, (elapsedMs - from) / dur)));
}
