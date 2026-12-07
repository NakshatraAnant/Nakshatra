import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Scene3D, cssVar, mulberry32, type Quality } from './core';
import { MARK, emberCentre } from '../lib/brand';
import { DUR, ease, segment } from '../lib/motionTokens';

/**
 * The mark in three dimensions, built from the same numbers as the SVG (lib/brand.ts), not from a picture of it:
 *  - the orbit is a tube swept along the real arc (326°), with rounded ends;
 *  - the star is the real four-pointed outline, extruded and bevelled so light runs along its edges;
 *  - the ember is a lit sphere with a point light of its own, so it warms the star's nearer points.
 *
 * One drawing unit is 0.1 scene units, and the camera is placed so the 112-unit drawing box fills the canvas
 * exactly: the first frame lines up with the flat <BrandMark> poster underneath, then the mark turns to show its
 * depth and the ember lights. Idle life (ambient layer): a slow float, a breathing ember, a little dust, and a tilt
 * towards the pointer. Reduced motion or the Eco setting: the finished pose, drawn once.
 */
const U = 0.1;
const FOV = 40;
const CAM_Z = (MARK.half * U) / Math.tan(((FOV / 2) * Math.PI) / 180);
/** Rest pose after the turn (radians). */
const REST = { x: -0.22, y: 0.38 };

/** Orbit as a 3D curve. Screen angles run clockwise with y down; scene angles run anticlockwise with y up. */
class OrbitCurve extends THREE.Curve<THREE.Vector3> {
  private a0 = ((MARK.orbit.gapCentre + MARK.orbit.gap / 2) * -Math.PI) / 180;
  private sweep = ((360 - MARK.orbit.gap) * Math.PI) / 180;
  constructor() { super(); }
  override getPoint(t: number, target = new THREE.Vector3()) {
    const a = this.a0 - t * this.sweep;
    return target.set(Math.cos(a) * MARK.orbit.r * U, Math.sin(a) * MARK.orbit.r * U, 0);
  }
}

function starShape(): THREE.Shape {
  const t = MARK.star.tip * U - 0.06; // the bevel adds back this much round the outline
  const w = MARK.star.waist * U;
  const s = new THREE.Shape();
  s.moveTo(0, t);
  s.quadraticCurveTo(w, w, t, 0);
  s.quadraticCurveTo(w, -w, 0, -t);
  s.quadraticCurveTo(-w, -w, -t, 0);
  s.quadraticCurveTo(-w, w, 0, t);
  return s;
}

function glowTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const SEGMENTS: Record<Quality, { tube: number; radial: number; dust: number; curve: number }> = {
  high: { tube: 220, radial: 24, dust: 420, curve: 28 },
  medium: { tube: 160, radial: 18, dust: 260, curve: 20 },
  low: { tube: 110, radial: 12, dust: 110, curve: 14 },
};

function Emblem({ quality, still, density, onReady }: { quality: Quality; still: boolean; density: number; onReady?: () => void }) {
  const invalidate = useThree((s) => s.invalidate);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  // A soft studio reflection (generated from three's built-in room, no image file) gives the clearcoat its glaze.
  // Skipped on the low tier, where direct light alone is enough.
  // Generated in an idle moment after the first frame, not during it: it is the heaviest single step of the setup,
  // and doing it later keeps the page responsive to a tap while the scene starts (measured as INP).
  useEffect(() => {
    if (quality === 'low') return;
    let env: THREE.Texture | null = null;
    let pm: THREE.PMREMGenerator | null = null;
    const build = () => {
      pm = new THREE.PMREMGenerator(gl);
      env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = env;
      invalidate();
    };
    const w = window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (n: number) => void };
    const id = w.requestIdleCallback ? w.requestIdleCallback(build, { timeout: 3000 }) : window.setTimeout(build, 800);
    return () => {
      if (w.cancelIdleCallback) w.cancelIdleCallback(id); else window.clearTimeout(id);
      scene.environment = null; (env as THREE.Texture | null)?.dispose(); (pm as THREE.PMREMGenerator | null)?.dispose();
    };
  }, [gl, scene, quality, invalidate]);
  const seg = SEGMENTS[quality];
  const colors = useMemo(() => ({
    body: cssVar('--text', MARK.color.kora),
    ember: cssVar('--brand-ember', MARK.color.ember),
    key: cssVar('--light-key', '#f3e4c0'),
    fill: cssVar('--light-fill', '#6c62c8'),
    rim: cssVar('--light-rim', '#6fa8dc'),
    light: document.documentElement.dataset.theme === 'light',
  }), []);

  const built = useMemo(() => {
    const curve = new OrbitCurve();
    const tube = new THREE.TubeGeometry(curve, seg.tube, (MARK.orbit.stroke / 2) * U, seg.radial, false);
    const star = new THREE.ExtrudeGeometry(starShape(), { depth: 0.34, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.06, bevelSegments: 4, curveSegments: seg.curve });
    star.center();
    const cap = new THREE.SphereGeometry((MARK.orbit.stroke / 2) * U, seg.radial, Math.max(8, seg.radial / 2));
    const emberGeo = new THREE.SphereGeometry(MARK.ember.r * U, 32, 16);
    // Dust: a loose, slightly tilted band outside the orbit.
    const n = Math.round(seg.dust * density);
    const rand = mulberry32(2711);
    const dust = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = 5.4 + rand() * 4.2, a = rand() * Math.PI * 2;
      dust.set([Math.cos(a) * r, Math.sin(a) * r * 0.9, (rand() - 0.5) * 2.4], i * 3);
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dust, 3));
    return { curve, tube, star, cap, emberGeo, dustGeo, glow: glowTexture() };
  }, [seg.tube, seg.radial, seg.curve, seg.dust, density]);
  useEffect(() => () => { built.tube.dispose(); built.star.dispose(); built.cap.dispose(); built.emberGeo.dispose(); built.dustGeo.dispose(); built.glow.dispose(); }, [built]);

  const body = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: colors.body, roughness: colors.light ? 0.42 : 0.3, metalness: colors.light ? 0.25 : 0.08, clearcoat: 0.8, clearcoatRoughness: 0.18, envMapIntensity: 0.28,
  }), [colors]);
  const emberMat = useMemo(() => new THREE.MeshStandardMaterial({ color: colors.ember, emissive: colors.ember, emissiveIntensity: 1.4, roughness: 0.4, envMapIntensity: 0.1 }), [colors]);
  const glowMat = useMemo(() => new THREE.SpriteMaterial({ map: built.glow, color: colors.ember, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 }), [built.glow, colors]);
  const dustMat = useMemo(() => new THREE.PointsMaterial({ color: colors.body, size: 0.05, transparent: true, opacity: 0, depthWrite: false, sizeAttenuation: true }), [colors]);
  useEffect(() => () => { body.dispose(); emberMat.dispose(); glowMat.dispose(); dustMat.dispose(); }, [body, emberMat, glowMat, dustMat]);

  const group = useRef<THREE.Group>(null);
  const glow = useRef<THREE.Sprite>(null);
  const light = useRef<THREE.PointLight>(null);
  const dust = useRef<THREE.Points>(null);
  const t0 = useRef<number | null>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const ready = useRef(false);
  const compiled = useRef(false);
  const camera = useThree((st) => st.camera);
  // Compile the shaders before the first visible frame, asynchronously where the GPU driver allows it
  // (KHR_parallel_shader_compile), so the hand-over does not freeze the page for a tap. Until then the group is hidden
  // and the flat mark underneath stays on screen.
  useEffect(() => {
    let live = true;
    const done = () => { if (live) { compiled.current = true; invalidate(); } };
    const g = group.current;
    if (g) g.visible = true;
    gl.compileAsync(scene, camera).then(done, done);
    if (g) g.visible = false;
    return () => { live = false; };
  }, [gl, scene, camera, invalidate]);
  const [ex, ey] = emberCentre();

  useEffect(() => {
    if (still) return;
    const move = (e: PointerEvent) => { pointer.current = { x: (e.clientX / window.innerWidth) * 2 - 1, y: (e.clientY / window.innerHeight) * 2 - 1 }; };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, [still]);

  // Still: draw the finished pose once.
  useEffect(() => { if (still) invalidate(); }, [still, invalidate]);

  useFrame(({ clock }) => {
    const g = group.current;
    if (!g || !compiled.current) return;
    g.visible = true;
    const now = clock.elapsedTime * 1000;
    t0.current ??= now;
    const ms = still ? Infinity : now - t0.current;
    // Identity layer: the turn from flat to the rest pose, then the ember lights.
    const turn = segment(ms, 0, DUR.reveal, ease.settle);
    const light01 = segment(ms, 300, DUR.celebrate, ease.standard);
    const dustIn = segment(ms, 500, DUR.reveal, ease.standard);
    // Ambient layer: float, slow sway, breathing ember, pointer tilt. Off when still.
    const amb = still ? 0 : Math.min(1, Math.max(0, (ms - DUR.reveal) / 1200));
    const phase = still ? 0 : (ms / DUR.ambient) * Math.PI * 2;
    const p = pointer.current;
    const tx = REST.x * turn + amb * (Math.sin(phase * 0.5) * 0.04 + p.y * 0.12);
    const ty = REST.y * turn + amb * (Math.sin(phase * 0.21) * 0.1 + p.x * 0.18);
    g.rotation.x += (tx - g.rotation.x) * (still ? 1 : 0.08);
    g.rotation.y += (ty - g.rotation.y) * (still ? 1 : 0.08);
    g.position.y = amb * Math.sin(phase) * 0.08;
    const breath = 1 + amb * Math.sin(phase) * 0.08;
    emberMat.emissiveIntensity = 0.5 + 0.7 * light01;
    if (glow.current) { const s = 3.2 * light01 * breath; glow.current.scale.set(s, s, 1); glowMat.opacity = 0.85 * light01; }
    if (light.current) light.current.intensity = 6 * light01 * breath;
    if (dust.current) { dust.current.rotation.z = -ms / 90000; dustMat.opacity = 0.55 * dustIn; }
    if (!ready.current) { ready.current = true; onReady?.(); }
  });

  return (
    <>
      <ambientLight color={colors.fill} intensity={0.35} />
      <directionalLight color={colors.key} intensity={2.0} position={[-4, 5, 7]} />
      <directionalLight color={colors.rim} intensity={1.6} position={[5, -2, -6]} />
      <group ref={group} visible={false}>
        <mesh geometry={built.tube} material={body} />
        <mesh geometry={built.cap} material={body} position={built.curve.getPoint(0)} />
        <mesh geometry={built.cap} material={body} position={built.curve.getPoint(1)} />
        <mesh geometry={built.star} material={body} />
        <group position={[ex * U, -ey * U, 0]}>
          <mesh geometry={built.emberGeo} material={emberMat} />
          <sprite ref={glow} material={glowMat} scale={[0.01, 0.01, 1]} />
          <pointLight ref={light} color={colors.ember} intensity={0} distance={9} decay={1.6} position={[0, 0, 0.9]} />
        </group>
        <points ref={dust} geometry={built.dustGeo} material={dustMat} />
      </group>
    </>
  );
}

export function EmblemScene3D({ fallback, onReady, className = 'h-full w-full' }: { fallback: React.ReactNode; onReady?: () => void; className?: string }) {
  return (
    <Scene3D label="Nakshatra emblem: an orbit, a star at its centre, and one ember on its path" fallback={fallback} className={className}
      camera={{ position: [0, 0, CAM_Z], fov: FOV }}>
      {({ quality, reducedMotion, density }) => <Emblem quality={quality} still={reducedMotion} density={density} onReady={onReady} />}
    </Scene3D>
  );
}

/** Exposed for tests: the camera distance that makes the drawing box fill the canvas. */
export const EMBLEM_CAMERA = { fov: FOV, z: CAM_Z, unit: U };
