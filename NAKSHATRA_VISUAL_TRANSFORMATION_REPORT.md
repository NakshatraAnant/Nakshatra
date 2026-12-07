# Nakshatra visual transformation report

_2026-12-04, branch `product-evolution`. Facts in this report come from the code and from commands run on this date. Numbers are in `NAKSHATRA_VISUAL_QA_REPORT.md`._

## 1. Starting point (audit)

The frontend was already well developed. These were in place before this pass:
- The "Neel & Kora" visual system (2026-11-29)
- More than a dozen three.js scenes with 2D fallbacks, including 24 data-driven archetype worlds
- Adaptive graphics levels, a first-visit film, motion presets, interface sounds (off by default)
- axe and width checks in the e2e suite

The directive asked not to rebuild working systems, so this pass **evolved** them. The gaps found:

| Gap | Evidence |
|---|---|
| No brand moment | The mark appeared only as a 30 px header icon. The hero had no identity element on phones, and below the headline there was empty space |
| Landing slow on a phone | LCP 2.70 s on a 390 px phone with 4× CPU throttling (target ≤ 2.5 s). Cause: the session check and the page code loaded one after the other |
| Layout shift on public pages | CLS 0.203 on `/personality` (phone) and 0.09 on `/signin` (desktop). Cause: the footer painted mid-screen while page code loaded, then jumped down |
| Loader invisible on the light theme | The route loader was an ivory-only image |
| Logo cost two requests | One image per theme |
| Motion tokens duplicated | Two `:root` blocks; `--ease-emph` and `--ease-settle` identical; hard-coded durations in motion classes; scene code had no access to the tokens |
| Constellation animation wasted | It played on load while still below the fold |
| No haptics option | Only sound existed |
| Stale design document | `docs/DESIGN_SYSTEM.md` still described Cormorant, Figtree and gold |

## 2. What changed

### Brand identity (evolved, not replaced)
- **`src/web/lib/brand.ts`:** the existing mark as numbers (orbit, star, ember, colours). A test checks these against the published SVG files, so code and assets can't drift.
- **`<BrandMark>`** (inline, theme-aware, optional animated reveal) now draws every in-app logo. It replaced two `<img>` tags per logo.
- **`<BrandLoader>`:** the loading emblem, now theme-aware. It fixed the loader that couldn't be seen on the light theme.
- **3D emblem** (`src/web/three/emblem.tsx`), built from geometry:
  - a swept tube orbit
  - an extruded, bevelled star
  - an emissive ember whose point light warms the rest
  - a porcelain clearcoat lit from the CSS light tokens
- **Philosophy line:** "A universe within you." appears under the hero emblem on wide screens.
- Existing files (app icon, favicon, social images, wordmark, lockups) were kept; they already share the mark.

### Landing (cinematic, mobile-first)
- **Hero:**
  - On phones, the mark sits above the headline.
  - On wide screens, it sits beside the copy at up to 520 px.
  - It draws itself in (CSS), then on capable wide-screen devices hands over to the 3D emblem. Phones keep the drawn SVG mark on the Automatic setting, for responsiveness; choosing a graphics level opts in. The first frame matches, the SVG fades, and the mark turns to show its depth while the ember lights.
- **Story order:**
  1. Mark and promise
  2. The 24 archetypes as a constellation and by name. The constellation moved here from the hero and now animates when scrolled into view.
  3. Pillars
  4. Games
  5. Optional astrology
  6. Rules and privacy
  7. A final invitation
- All copy and actions are unchanged.

### Motion system
- **Six layers** (micro, component, page, identity, ambient, celebrate), with tokens in one `:root` block.
- **`src/web/lib/motionTokens.ts`** mirrors them for scene code. It includes a browser-accurate `cubicBezier`, and a test keeps CSS and TS identical.
- **Hard-coded values** in motion classes now use tokens; timing is unchanged.

### Performance
- The landing page code is fetched alongside the session check. On a device where nobody has signed in, the landing renders straight away instead of a blank screen; a member is still redirected once the check returns.
- Public pages reserve a screen of height, so the footer no longer jumps.
- The emblem's 3D code loads only after the reveal and when the browser is idle. It never loads with reduced motion, data saver, Eco or on low-end devices.
- New measurement harness: `e2e/vitals.spec.ts`, which reports LCP, CLS and INP on phone and desktop.

### Sound and haptics
- New **haptic ticks** (`src/web/lib/haptics.ts`): off by default, a switch in Theme studio shown only where vibration is supported, firing only straight after a user action, 8–18 ms pulses.
- Sound stays as it was (off by default).

### Documentation
- New: `NAKSHATRA_DESIGN_SYSTEM.md` and `NAKSHATRA_3D_AND_MOTION_ARCHITECTURE.md`. The old design document is marked superseded.

## 3. Navigation (evaluated, kept)

The directive suggested Discover / Thoughts / Identity / Circles / Play. The current six primary destinations are Home, Discover, Create, Circles, Play and Profile, the same on phone and desktop. I checked them against the journeys the e2e suite covers:

| Journey | Current path |
|---|---|
| New user: assessment → identity → first post | Landing → `/personality` → result → Home's composer, or the centre Create button |
| Daily return: read and react to Thought Drops | Home (feed) |
| Circle activity | Circles |
| Play | Play |
| Identity and privacy | Profile |

Replacing Home and Create with Thoughts and Identity would:
- remove the one-tap Create action, the product's main social act and the single ember on the phone tab bar
- duplicate Home's feed under a second name

So the information architecture was **kept**. Thought Drops remain at `/thoughts`, reachable from Home and the menu. Changing the primary navigation is a product decision, and it would need updates to the e2e journeys that use it.

## 4. Preserved

- No API, schema, auth or business-logic change.
- No change to scoring or personality logic; `src/shared/personality` was not touched.
- No new dependency (`RoomEnvironment` ships with three.js).
- No feature removed.
- No existing test weakened. Three new unit test files and one new e2e spec were added.

## 5. Not done in this pass

These were deliberately left alone, to keep risk down while the business-logic work above is still uncommitted:
- Visual redesign of Identity Studio, profiles, the Thought Network, circles, Play, rituals and commerce pages. They already use the shared system and their own 3D scenes; this pass did not restyle them.
- A rendered video or animated GIF of the mark for social use.
- Measurements on real phones, and screen-reader passes on real devices. Emulation only.
- Rigged avatars, WebGPU, a GLB pipeline: no model assets exist.

**Open performance item:** on desktop, a click during the one-time 3D setup (about 3.5–5 s after load) waits 400–620 ms, which is over the 200 ms INP target. Keeping the 3D emblem on desktop, or making it opt-in, is an owner decision (see the QA report, §3).

See `NAKSHATRA_VISUAL_QA_REPORT.md` for what was verified and how.
