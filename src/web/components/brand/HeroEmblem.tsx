import { Suspense, lazy, useEffect, useState } from 'react';
import { BrandMark } from './BrandMark';
import { getGraphicsLevel } from '../../three/quality';
import { prefersReducedMotion } from '../../lib/session';
import { DUR } from '../../lib/motionTokens';
import { emblemMode } from '../../lib/brand';

const EmblemScene3D = lazy(() => import('../../three/emblem').then((m) => ({ default: m.EmblemScene3D })));

function hasWebgl(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

function currentMode(): '3d' | 'flat' {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return emblemMode({
    webgl: hasWebgl(),
    reducedMotion: prefersReducedMotion() || window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    graphics: getGraphicsLevel(),
    saveData: Boolean(nav.connection?.saveData),
    cores: nav.hardwareConcurrency ?? 4,
    memoryGb: nav.deviceMemory ?? 4,
    wide: window.matchMedia('(min-width: 1024px)').matches,
  });
}

/**
 * The landing emblem. The SVG mark paints immediately (no layout shift, nothing to wait for) and draws itself in.
 * On a capable device the 3D scene is fetched once that reveal has finished and the browser is idle; its first
 * frame matches the flat mark exactly, so the hand-over is invisible, and the mark then turns to show its depth.
 *
 * hold: wait (e.g. while the first-visit film is on screen, so two scenes never run at once).
 */
export function HeroEmblem({ className, hold = false }: { className?: string; hold?: boolean }) {
  const [load3d, setLoad3d] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (hold || load3d || currentMode() !== '3d') return;
    let idle = 0;
    const start = () => {
      const ric = (window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
      if (ric) idle = ric(() => setLoad3d(true), { timeout: 1500 });
      else setLoad3d(true);
    };
    const t = window.setTimeout(start, DUR.reveal + DUR.celebrate);
    return () => { window.clearTimeout(t); (window as Window & { cancelIdleCallback?: (n: number) => void }).cancelIdleCallback?.(idle); };
  }, [hold]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={['relative aspect-square', className].filter(Boolean).join(' ')} data-emblem={ready ? '3d' : 'flat'}>
      <BrandMark size="100%" animate title={ready ? undefined : 'Nakshatra'} className={['absolute inset-0 transition-opacity', ready ? 'opacity-0' : 'opacity-100'].join(' ')} />
      {load3d && (
        <Suspense fallback={null}>
          <EmblemScene3D className="absolute inset-0 h-full w-full" onReady={() => setReady(true)} fallback={<FlatAgain onShow={() => setReady(false)} />} />
        </Suspense>
      )}
    </div>
  );
}

/** If the scene fails (lost context, error), bring the flat mark back. */
function FlatAgain({ onShow }: { onShow: () => void }) {
  useEffect(() => { onShow(); }, [onShow]);
  return null;
}
