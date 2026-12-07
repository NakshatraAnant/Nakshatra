import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MARK, emberCentre, emblemMode, orbitEnds, orbitLength, orbitPath, starPath } from './brand';

const asset = (name: string) => readFileSync(`public/visual/brand/${name}.svg`, 'utf8');
const attr = (svg: string, re: RegExp) => svg.match(re)?.[1];

describe('the mark in code matches the brand files', () => {
  // The SVG files are the published identity; the inline mark, loader and 3D emblem are drawn from lib/brand.ts.
  // If either changes alone, these fail.
  for (const file of ['nakshatra-symbol', 'nakshatra-symbol-ink', 'nakshatra-symbol-mono']) {
    it(`${file}: orbit, star and ember`, () => {
      const svg = asset(file);
      expect(attr(svg, /<path d="(M[\d.,-]+A[^"]+)"/)).toBe(orbitPath());
      expect(attr(svg, /stroke-width="([\d.]+)"/)).toBe(String(MARK.orbit.stroke));
      expect(attr(svg, /<path d="(M0,[^"]+Z)"/)).toBe(starPath());
      const [cx, cy] = emberCentre();
      expect(svg).toContain(`cx="${cx}" cy="${cy}" r="${MARK.ember.r}"`);
    });
  }

  it('keeps the colours of the published files', () => {
    expect(asset('nakshatra-symbol')).toContain(MARK.color.kora);
    expect(asset('nakshatra-symbol')).toContain(MARK.color.ember);
    expect(asset('nakshatra-symbol-ink')).toContain(MARK.color.ink);
    expect(asset('nakshatra-symbol-ink')).toContain(MARK.color.emberInk);
  });
});

describe('mark geometry', () => {
  it('puts the ember on the orbit circle, centred in the opening', () => {
    const [x, y] = emberCentre();
    expect(Math.hypot(x, y)).toBeCloseTo(MARK.orbit.r, 1);
    const { start, end } = orbitEnds();
    // Equidistant from both ends of the orbit.
    expect(Math.hypot(x - start[0], y - start[1])).toBeCloseTo(Math.hypot(x - end[0], y - end[1]), 1);
  });

  it('leaves the ember room in the opening (no overlap with the round stroke ends)', () => {
    const [x, y] = emberCentre();
    const { start } = orbitEnds();
    expect(Math.hypot(x - start[0], y - start[1])).toBeGreaterThan(MARK.ember.r + MARK.orbit.stroke / 2);
  });

  it('fits the whole mark, stroke included, inside the drawing box', () => {
    expect(MARK.orbit.r + MARK.orbit.stroke / 2).toBeLessThan(MARK.half);
    expect(MARK.orbit.r + MARK.ember.r).toBeLessThan(MARK.half);
  });

  it('gives the draw-in the orbit’s real length', () => {
    expect(orbitLength()).toBeCloseTo((2 * Math.PI * 44 * 326) / 360, 1);
  });
});

describe('landing emblem rendering profile', () => {
  const capable = { webgl: true, reducedMotion: false, graphics: 'auto', saveData: false, cores: 8, memoryGb: 8, wide: true };
  it('uses 3D only on a capable device with motion allowed', () => {
    expect(emblemMode(capable)).toBe('3d');
    expect(emblemMode({ ...capable, graphics: 'high' })).toBe('3d');
  });
  it('stays flat without WebGL, under reduced motion, with data saver, or on Eco', () => {
    expect(emblemMode({ ...capable, webgl: false })).toBe('flat');
    expect(emblemMode({ ...capable, reducedMotion: true })).toBe('flat');
    expect(emblemMode({ ...capable, saveData: true })).toBe('flat');
    expect(emblemMode({ ...capable, graphics: 'eco' })).toBe('flat');
  });
  it('keeps low-end devices flat on Automatic, but honours an explicit choice', () => {
    expect(emblemMode({ ...capable, cores: 4 })).toBe('flat');
    expect(emblemMode({ ...capable, memoryGb: 2 })).toBe('flat');
    expect(emblemMode({ ...capable, cores: 4, graphics: 'balanced' })).toBe('3d');
  });
  it('keeps phones flat on Automatic, unless a graphics level is chosen', () => {
    expect(emblemMode({ ...capable, wide: false })).toBe('flat');
    expect(emblemMode({ ...capable, wide: false, graphics: 'high' })).toBe('3d');
  });
});
