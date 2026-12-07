# Nakshatra visual QA report

_2026-12-04, branch `product-evolution`. Windows 11, 8 logical CPUs, 7.7 GB RAM, Microsoft Edge (Playwright) and the Claude in-app browser. Every number comes from a command run on this date. **Machine load:** during the final measurements the machine had as little as 0.4 GB of free memory, with another project's processes running. Throttled phone figures varied by up to 0.9 s between identical runs; read them as indicative._

## 1. Visual checks on rendered pages

These were done by hand on the dev server, looking at screenshots.

| Page and size | Checked | Result |
|---|---|---|
| Landing, 1280 × 800 | Hero, SVG draw-in, hand-over to 3D, rest pose, ember glow, pointer tilt | The 3D emblem renders as glazed porcelain with bevel light on the star, and the ember's point light visibly warms the orbit ends. No console errors |
| Landing, 375 × 812 | Mark above the headline, no horizontal overflow | `scrollWidth` 375 / 375. The mark draws in; the action stays above the fold |
| Landing, constellation | Scroll-triggered entrance | `data-inview` flips when scrolled into view, then the lines and stars play |
| Landing mid-reveal | Star scale origin | **Bug found and fixed:** the star opened around the wrong point (`transform-origin: center` on `view-box` is the box corner); now `0 0` |
| `/personality`, 375 px | Layout shift | **Bug found and fixed:** the footer painted mid-screen then jumped (0.219 shift, traced to the `FOOTER` node) |

Before this pass, phone and desktop screenshots showed:
- a hero with no brand presence
- on phones, empty space below the action

## 2. Automated checks

| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | Pass |
| Lint | `npm run lint` | Pass, 0 findings |
| Secret scan | `npm run audit:secrets` | Pass, 636 files |
| Build | `npm run build` | Pass. New `emblem` chunk is 6.0 kB (2.8 kB gzipped); three and r3f chunk sizes are unchanged |
| Unit and integration | `npx vitest run --maxWorkers=3` | **514/514 pass** (78 files) |
| New unit tests | `brand.test.ts`, `motionTokens.test.ts`, `haptics.test.ts` | 23 tests: mark geometry matches the three published SVGs; rendering profiles; tokens match CSS and are declared once; `cubicBezier` matches a brute-force evaluation; haptics off by default and only after user action |
| E2E, new | `e2e/z14-brand-emblem.spec.ts` | **4/4:** flat-to-3D hand-over and constellation in view; reduced motion loads no 3D chunk and has no animation; no WebGL keeps the flat mark with no errors; mark colours in dark and light schemes |
| E2E, affected | `z12-cinematic-intro`, `widths`, `mobile` (final build) | **4/4 pass** |
| E2E, earlier in the pass | `a11y` (light and dark), `resilience` (5), `smoke` (4) | **11/11 pass** on the build before the last two changes; rerun results in §4 |

One new-test defect was fixed during the pass. The theme test assumed the dark scheme, but the app follows the device scheme and writes theme variables inline. The test now uses Playwright's `colorScheme` option, which is how a real device chooses. No product change was needed.

## 3. Core Web Vitals

**Harness:** `e2e/vitals.spec.ts`, run with `E2E_PERF=1 npx playwright test vitals`.
- It measures the production build.
- Each page is run 3 times, each in a fresh context, and the median is reported.
- Phone: 390 × 844 with 4× CPU throttling. Desktop: 1440 × 900.
- INP is approximated by the longest event duration over one click and one key press, about 3 s after the network goes idle.

### Before (single run, previous build)

| Page | Phone LCP | Phone CLS | Desktop LCP | Desktop CLS |
|---|---|---|---|---|
| `/` | **2704 ms** ✗ | 0.001 | 700 ms | 0.004 |
| `/personality` | 924 ms | **0.203** ✗ | 532 ms | 0.037 |
| `/discover` | 724 ms | 0 | 388 ms | 0.038 |
| `/signin` | 324 ms | 0 | 72 ms | 0.090 |

### After (median of 3)

| Page | Phone LCP (missing) | Phone CLS | Phone INP (worst) | Desktop LCP | Desktop CLS | Desktop INP (worst) |
|---|---|---|---|---|---|---|
| `/` | 2204 ms (2 of 3 runs reported none) | 0 | 160 ms (576) | 768 ms | 0.004 | **400 ms (624)** ✗ |
| `/personality` | 2792 ms | 0 | 104 ms (128) | 880 ms | 0 | 64 ms |
| `/discover` | 2704 ms | 0.001 | 48 ms | 740 ms | 0 | 56 ms |
| `/signin` | 2112 ms | 0.043 | 64 ms (104) | 760 ms | 0.02 | 16 ms (64) |

### What this shows

**CLS: met everywhere.**
- `/personality` went from 0.203 to 0.
- `/signin` desktop went from 0.09 to 0.02.
- Cause and fix: a public `main` at least one screen tall.

**Desktop LCP: met** (≤ 0.9 s).

**Desktop INP on the landing page: not met.**
- When a click lands during the one-time 3D setup (about 3.5–5 s after load), it waits behind long tasks of 170–680 ms: parsing three.js, setting up the scene, and the first render.
- Interactions outside that window are 16–64 ms.
- Already in place: 3D waits for the reveal and an idle moment; shaders compile with `compileAsync`; the reflection environment is built when idle.
- In this headless browser that wasn't enough.
- **Owner decision:** keep the 3D emblem on desktop with this one-time cost, or make it opt-in (Theme studio → High) like phones.

**Phone landing.**
- 3D is no longer loaded on phones on Automatic, because an earlier run measured INP of up to 432 ms from parsing three.js.
- LCP had a median of 2.2 s where reported. Under 4× throttling with very low free memory, Chrome produced no LCP entry in 2 of 3 runs, so this figure is not conclusive.

**Phone LCP on `/personality` and `/discover`: inconclusive.**
- Before: 0.9 s and 0.7 s, in a single run in the same page.
- After: 2.0–2.9 s, in fresh contexts on a heavily loaded machine.
- Neither page's code changed in this pass, apart from the taller public `main` (layout only).
- The difference lines up with the harness change (each run is now a cold load) and with memory pressure, not with a code change. These should be re-measured on an unloaded machine or a real phone before drawing conclusions.

## 4. Final rerun after the last changes

Two changes came after the earlier smoke, accessibility and resilience run:
- the landing renders before the session check returns
- phones stay flat

Rerun on the final build, `npx playwright test smoke a11y resilience a-new-user --retries=0`: **12/12 passed** (7.5 min):
- every public, member and admin route renders
- axe (light and dark): no serious or critical violations
- the no-WebGL fallback, reduced motion, WebGL context loss, and route churn without leaks
- keyboard focus
- Journey A (sign-up → sign out and in)

## 5. Not verified

- Real phones and real GPUs (emulation and headless Edge only).
- Screen readers (VoiceOver, TalkBack, NVDA). Only axe and keyboard checks ran.
- A single uninterrupted run of the full 59-test Playwright suite. Specs were run in the groups above.
- Haptics on a physical Android device. The logic is unit-tested; vibration itself can't be observed here.
