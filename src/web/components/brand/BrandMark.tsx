import { MARK, emberCentre, orbitLength, orbitPath, starPath } from '../../lib/brand';

/**
 * The Nakshatra mark drawn inline from lib/brand.ts, so it follows the theme (kora on neel, ink on paper) without
 * a second file, and can animate.
 *
 *  tone  auto: text colour + ember (the default everywhere)   mono: one colour (currentColor), for stamps and masks
 *  animate  the identity reveal: the orbit draws round, the star opens, then the ember lights. Under reduced
 *           motion the finished mark is shown at once.
 */
export function BrandMark({ size = 32, tone = 'auto', animate = false, title, className }: {
  size?: number | string; tone?: 'auto' | 'mono'; animate?: boolean; title?: string; className?: string;
}) {
  const [ex, ey] = emberCentre();
  const ink = tone === 'mono' ? 'currentColor' : 'var(--text)';
  const ember = tone === 'mono' ? 'currentColor' : 'var(--brand-ember)';
  const len = orbitLength();
  return (
    <svg viewBox={`-${MARK.half} -${MARK.half} ${MARK.half * 2} ${MARK.half * 2}`} width={size} height={size} fill="none"
      className={['brand-mark shrink-0', className].filter(Boolean).join(' ')} data-animate={animate || undefined}
      {...(title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true })}>
      <path className="mark-orbit" d={orbitPath()} stroke={ink} strokeWidth={MARK.orbit.stroke} strokeLinecap="round" style={{ '--mark-len': len } as never} />
      <path className="mark-star" d={starPath()} fill={ink} />
      <circle className="mark-ember" cx={ex} cy={ey} r={MARK.ember.r} fill={ember} />
    </svg>
  );
}

/**
 * Loading: an arc of the orbit carries the ember round a still star (the loading emblem in public/visual/brand,
 * now theme-aware). Under reduced motion it stays still; the surrounding aria-busy region says it is loading.
 */
export function BrandLoader({ size = 56, className }: { size?: number; className?: string }) {
  const [ex, ey] = emberCentre();
  const { r } = MARK.orbit;
  // A quarter-and-a-bit of the orbit, starting at the ember, as in nakshatra-loading-emblem.svg.
  const end = [Math.round(r * Math.cos(Math.PI / 3) * 100) / 100, Math.round(r * Math.sin(Math.PI / 3) * 100) / 100];
  return (
    <svg viewBox={`-${MARK.half} -${MARK.half} ${MARK.half * 2} ${MARK.half * 2}`} width={size} height={size} fill="none" aria-hidden="true" className={['brand-loader shrink-0', className].filter(Boolean).join(' ')}>
      <circle r={r} stroke="var(--text)" strokeWidth={2} opacity={0.14} />
      <g className="loader-orbit">
        <path d={`M${ex},${ey}A${r},${r} 0 0 1 ${end[0]},${end[1]}`} stroke="var(--text)" strokeWidth={5} strokeLinecap="round" />
        <circle cx={ex} cy={ey} r={5.5} fill="var(--brand-ember)" />
      </g>
      <path d={starPath(22, 2.86)} fill="var(--text)" />
    </svg>
  );
}
