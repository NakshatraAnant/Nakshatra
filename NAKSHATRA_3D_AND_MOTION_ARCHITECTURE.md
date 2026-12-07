# Nakshatra 3D and motion architecture

_2026-12-04. Covers what exists in code. Nothing here describes planned work unless it says so._

## 1. Stack and budget

| Item | Value |
|---|---|
| Engine | three.js 0.180 with @react-three/fiber 9 and @react-three/drei 10. No new dependency was added in this pass |
| Loading | three.js (706 kB, 182 kB gzipped) and r3f (277 kB, 86 kB gzipped) are lazy chunks loaded only by pages with a scene. The landing emblem's own code is 6 kB (2.8 kB gzipped) |
| Guarded canvas | `src/web/three/core.tsx` → `Scene3D`. It handles WebGL detection, an error boundary with a 2D fallback, context-loss fallback, pausing when off screen or in a hidden tab, adaptive pixel ratio, and stepping quality down when frames drop |
| Budget (`BUDGET`) | Stars: 6000 / 3500 / 1500 by tier; pixel ratio up to 1.75 (2 on Ultra); target 50 fps |

## 2. Adaptive rendering profiles

`src/web/three/quality.ts`. The person chooses a level in Theme studio → 3D graphics, saved per device.

| Level | Tier | Pixel ratio | Frames | Particles | Steps down |
|---|---|---|---|---|---|
| Automatic | From the device | ≤ 1.75 | continuous | 1× | yes |
| Eco ("efficient") | low | 1 | on demand only | 0.4× | no |
| Balanced | medium | ≤ 1.5 | continuous | 0.7× | yes |
| High | high | ≤ 1.75 | continuous | 1× | yes |
| Ultra | high | ≤ 2 | continuous | 1.4× | no |

The directive's three profiles map onto these: high = High/Ultra, balanced = Balanced, efficient = Eco.

Reduced motion behaves like Eco: one still frame and no idle GPU work.

The landing emblem adds one more decision on top (`emblemMode` in `lib/brand.ts`, unit-tested). It stays a flat SVG, and no 3D code loads, when any of these is true:
- no WebGL
- reduced motion
- data saver
- Eco
- on Automatic, a device with 4 cores or fewer, or 3 GB of memory or less
- on Automatic, a screen narrower than 1024 px. On a phone the emblem is 112 px, and parsing three.js on a phone CPU is what delayed taps in measurement. Choosing Balanced, High or Ultra opts in on any screen.

## 3. Scenes in the product

| Scene | File | Where |
|---|---|---|
| **Brand emblem (new)** | `three/emblem.tsx` | Landing hero |
| First-visit film | `three/intro.tsx` | Landing, once, skippable |
| Identity reveal and dimension explorer | `three/identity.tsx` | `/identity`, archetype result |
| 24 archetype worlds (data-driven) | `three/archetypeWorlds.ts` | Identity, profiles |
| Star map, chart wheel, bonds, journey | `three/starmap.tsx`, `scenes.tsx` | Astrology pages |
| Circle and people worlds | `components/StarWorlds.tsx`, `Worlds.tsx` | Circles, discovery |
| Game hub and arena | `three/hub.tsx`, `arena.tsx` | `/play` |
| Achievement gallery, showcase | `three/gallery.tsx`, `showcase.tsx` | Progress, profile |
| Year film | `three/yearFilm.tsx` | `/year` |
| Avatar figure | `three/avatarFigure.tsx` | `/avatar` |

**Social constellation and privacy.** The people constellation (`z7-star-worlds` e2e) shows only members who opted in. Its 2D list shows exactly the same people. Private relationships are never drawn.

## 4. The brand emblem

The mark built in 3D from the same numbers as the SVG (`lib/brand.ts`):

| Part | Construction |
|---|---|
| Orbit | `TubeGeometry` along a custom `Curve` that follows the real 326° arc (screen clockwise turned into scene anticlockwise). Sphere caps make the round ends. Tube radius = stroke ÷ 2 |
| Star | The real four-pointed outline as a `THREE.Shape` with quadratic curves, extruded 0.34 with a 4-segment bevel, so key light runs along its edges |
| Ember | An emissive sphere with an additive glow sprite. The glow texture is drawn on a canvas in code, so no image file is used. It carries its own point light, which visibly warms the orbit's ends and the star's nearer points |
| Material | `MeshPhysicalMaterial` in the theme's text colour (kora on neel, ink on paper), with clearcoat for the glaze. Reflections come from three's built-in `RoomEnvironment` through PMREM, so there is no HDR download; this is skipped on the low tier |
| Lights | Ambient (`--light-fill`), key (`--light-key`) and rim (`--light-rim`), read from CSS so they follow the theme |
| Dust | One `Points` draw call: 420 / 260 / 110 points by tier, times the density setting |
| Camera | fov 40, distance `56·0.1 / tan 20°`. The 112-unit drawing box fills the canvas exactly, so the first frame lines up with the SVG underneath |

**Shader compile:** `gl.compileAsync` runs before the first visible frame (parallel where the driver supports `KHR_parallel_shader_compile`). Until it finishes, the group stays hidden and the flat mark stays on screen. The reflection environment is built in an idle callback after that.

**Timeline** (all from `motionTokens.ts`):
1. The SVG draws in (`--dur-reveal`, settle ease).
2. The ember lights in CSS (`--dur-celebrate`).
3. Once that is done and the browser is idle, the 3D scene loads.
4. Its first frame matches the flat mark. The SVG fades out and the mark turns to its rest pose (−0.22, 0.38 rad) over `DUR.reveal`.
5. The ember lights in 3D, and the dust fades in.

**Idle (ambient layer):**
- a float of ±0.08 over `DUR.ambient`
- a slow sway
- the ember breathing ±8%
- a tilt toward the pointer (±0.12 / ±0.18 rad, eased)

The pointer listener is passive and not added at all when the scene is still.

**Coordination:** while the first-visit film is on screen, the emblem waits (`hold`), so two WebGL scenes never run at once.

**Failure:** if the scene errors or loses its context, the flat mark comes back (`FlatAgain`).

**Disposal:** geometries, materials, textures, the environment map and the PMREM generator are disposed on unmount.

## 5. Motion system

The six layers are listed in `NAKSHATRA_DESIGN_SYSTEM.md` §6.

**Where each kind of motion lives:**
- **DOM motion:** CSS classes in `app.css`, such as `.motion-page`, `.m-enter`, `.m-reveal`, `.motion-celebrate` and `.brand-mark[data-animate]`.
- **Scene motion:** the render loop, using `segment(elapsed, from, dur, ease.settle)` from `motionTokens.ts`. `cubicBezier()` evaluates the same curves the browser uses; it is tested against an independent brute-force evaluation.

**Unification in this pass:**
- One `:root` block declares every duration and easing.
- The duplicate easing declarations were removed. `--ease-emph` is now an alias of `--ease-settle`, its identical value.
- The hard-coded 220 ms, 900 ms, 120 ms and 4.8 s values in motion classes now use tokens. The rendered timing is unchanged.

**Route transitions:** `PageTransition` re-keys on `pathname` and runs `.motion-page` (fade and a 6 px rise over 220 ms).

**Scroll-triggered entrance:** the landing constellation plays when 25% of it is in view (`data-inview`), not on load.

**Reduced motion:** the media query and `data-motion="reduced"` both collapse all CSS animation. Scenes switch to on-demand frames. The emblem is never loaded.

## 6. Performance measures in this pass

Measured with `e2e/vitals.spec.ts`. Results are in `NAKSHATRA_VISUAL_QA_REPORT.md`.

- **Landing:** the page code now downloads while the session check runs, not after it.
- **Public pages:** `main` is at least a screen tall, so the footer can't paint mid-screen and then jump down.
- **3D:** loads only after the reveal and idle time, on capable wide-screen devices, and never under reduced motion, data saver or Eco. Shaders compile asynchronously; the environment map is built when the browser is idle.

## 7. Not done (needs assets or devices)

- Rigged avatars, WebGPU, and a GLB/KTX2 pipeline: no model assets exist.
- Measurements on real phones: emulation only.
- An animated or video export of the mark for social use. The animated reveal exists in the product (CSS); no rendered video file was made.
