/**
 * The Nakshatra mark as numbers, so every rendering of it (the SVG files in public/visual/brand, the inline
 * <BrandMark>, the loader and the 3D emblem) is drawn from one definition and can be tested against the files.
 *
 * The mark: an orbit that almost closes, a four-pointed star at its centre, and one ember sitting in the orbit's
 * opening. Read as "a universe within you": the star is the person, the orbit their world, the ember the one
 * thing that is theirs alone.
 *
 * Units are the files' own drawing units: the mark is centred on 0,0 inside a 112 × 112 box. Angles are degrees,
 * measured clockwise from +x as on screen (SVG y points down).
 */
export const MARK = {
  /** Half the drawing box: viewBox is -56 -56 112 112. */
  half: 56,
  orbit: { r: 44, stroke: 6, gapCentre: -45, gap: 34 },
  star: { tip: 25, waist: 3.25 },
  ember: { r: 5.7 },
  color: { kora: '#F2ECE1', ink: '#14161D', ember: '#f38c48', emberInk: '#b95115' },
} as const;

const rad = (d: number) => (d * Math.PI) / 180;
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Where the orbit starts and ends (just either side of the opening). */
export function orbitEnds(): { start: [number, number]; end: [number, number]; sweep: number } {
  const { r, gapCentre, gap } = MARK.orbit;
  const a0 = gapCentre + gap / 2;
  const a1 = gapCentre - gap / 2;
  return { start: [r2(r * Math.cos(rad(a0))), r2(r * Math.sin(rad(a0)))], end: [r2(r * Math.cos(rad(a1))), r2(r * Math.sin(rad(a1)))], sweep: 360 - gap };
}

/** SVG path for the orbit, drawn clockwise the long way round from one side of the opening to the other. */
export function orbitPath(): string {
  const { start, end } = orbitEnds();
  const { r } = MARK.orbit;
  return `M${start[0]},${start[1]}A${r},${r} 0 1 1 ${end[0]},${end[1]}`;
}

/** SVG path for the four-pointed star: straight-in quadratic curves give the slim waist. */
export function starPath(tip: number = MARK.star.tip, waist: number = MARK.star.waist): string {
  return `M0,-${tip}Q${waist},-${waist} ${tip},0Q${waist},${waist} 0,${tip}Q-${waist},${waist} -${tip},0Q-${waist},-${waist} 0,-${tip}Z`;
}

/** The ember sits on the orbit's circle, in the middle of the opening. */
export function emberCentre(): [number, number] {
  const { r, gapCentre } = MARK.orbit;
  return [r2(r * Math.cos(rad(gapCentre))), r2(r * Math.sin(rad(gapCentre)))];
}

/** Length of the orbit stroke, used for the draw-in reveal (stroke-dasharray). */
export function orbitLength(): number {
  return r2((2 * Math.PI * MARK.orbit.r * (360 - MARK.orbit.gap)) / 360);
}

/**
 * Which rendering the landing emblem gets (adaptive profiles):
 *  3d    WebGL, motion allowed, a capable device with a wide screen (or an explicit graphics level), and not Eco or
 *        data saver: the lit 3D emblem.
 *  flat  everything else: the SVG mark with its CSS draw-in (or still, under reduced motion). No 3D code loads.
 * Kept here, free of React and three.js, so it can be tested on its own.
 */
export function emblemMode(env: { webgl: boolean; reducedMotion: boolean; graphics: string; saveData: boolean; cores: number; memoryGb: number; wide: boolean }): '3d' | 'flat' {
  if (!env.webgl || env.reducedMotion || env.saveData) return 'flat';
  if (env.graphics === 'eco') return 'flat';
  // "Automatic" keeps low-end phones on the flat mark: 3D is the decoration here, the words are the page.
  if (env.graphics === 'auto' && (env.cores <= 4 || env.memoryGb <= 3)) return 'flat';
  // On a phone the emblem is 112 px: on Automatic it stays flat, because parsing three.js on a phone CPU is what
  // delayed taps in measurement (INP). Choosing Balanced, High or Ultra opts in anywhere.
  if (env.graphics === 'auto' && !env.wide) return 'flat';
  return '3d';
}

