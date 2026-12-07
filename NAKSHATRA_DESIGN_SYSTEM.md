# Nakshatra design system

_2026-12-04. Source of truth in code: `src/web/styles/app.css` (tokens), `src/web/lib/brand.ts` (the mark), `src/web/lib/motionTokens.ts` (motion for scene code), `src/web/components/ui/*` and `src/web/components/brand/*` (components). This document replaces `docs/DESIGN_SYSTEM.md`, which still describes an earlier direction._

## 1. Direction: cosmic luxury, quietly

**"A universe within you."** The product is about a person, not about space. The cosmos is a frame, not decoration.

The visual system, "Neel & Kora", was introduced on 2026-11-29 and is kept:
- A deep indigo night (neel).
- Unbleached-cotton ivory for text and the mark (kora).
- One warm ember for the single most important action on a screen.

Luxury comes from three things:
- **Restraint:** one entrance moment per page, one ember action.
- **Material:** porcelain-and-glaze in 3D, hairlines in 2D.
- **Real depth where it earns its cost:** the emblem, identity reveals, worlds.

It does not come from glow, gradients or particle noise.

Rules:
1. **One ember per screen.** `--accent` marks the primary action. Everything else is kora, surface steps and hairlines.
2. **Depth from surface steps and hairlines.** Shadows (`--shadow-lift`) are for overlays only.
3. **One entrance moment per page.** On the landing page, that moment is the mark. Content further down animates only once it scrolls into view.
4. **Words are the page.** Headline and action are live text that paints first. 3D always comes second and is optional.
5. **3D is honest.** Every 3D object is built from geometry and lit, never a picture presented as an object. Every scene has a 2D fallback that carries the same information.

## 2. Brand identity

### The mark
The mark has three parts:
- An orbit that almost closes (326°).
- A four-pointed star at its centre.
- One ember sitting in the orbit's opening.

It reads as: the person (star), their world (orbit), and the one thing that is theirs alone (ember).

The existing mark was **kept and formalised, not replaced**. Its geometry now lives in `lib/brand.ts`, and `src/web/lib/brand.test.ts` checks it against the published SVG files.

| Part | Value (drawing units, 112 × 112 box centred on 0,0) |
|---|---|
| Orbit | radius 44, stroke 6, round caps; opening 34° centred at −45° (top right) |
| Star | tips at 25, waist control points at 3.25 (quadratic curves) |
| Ember | radius 5.7, on the orbit circle at the centre of the opening |
| Clear space | ≥ ¼ of the mark's width on every side |
| Minimum size | 16 px (favicon); below 24 px use the mono version |

### Variants

| Variant | Where | Source |
|---|---|---|
| Primary symbol (kora + ember) | Dark surfaces | `public/visual/brand/nakshatra-symbol.svg` |
| Ink symbol (ink + deep ember) | Light surfaces, print | `nakshatra-symbol-ink.svg` |
| Mono | Stamps, masks, one-colour print | `nakshatra-symbol-mono.svg` (currentColor) |
| Inline, theme-aware | Every in-app logo | `<BrandMark>`: kora on neel, ink on paper, one element |
| Animated reveal | Landing hero, anywhere `animate` is set | `<BrandMark animate>`: the orbit draws round, the star opens, the ember lights; still under reduced motion |
| 3D emblem | Landing hero on capable devices | `src/web/three/emblem.tsx` (see `NAKSHATRA_3D_AND_MOTION_ARCHITECTURE.md`) |
| Loader | Route loading | `<BrandLoader>`: an arc of the orbit carries the ember round a still star; theme-aware |
| Wordmark and lockups | Headers, documents | `nakshatra-wordmark*.svg`, `nakshatra-logo-*.svg`; in the app the wordmark is live text in Tiro |
| App icon | Home screens | `nakshatra-app-icon.svg`, `png/nakshatra-app-icon-{180,192,512,1024}` |
| Favicon | Browser tabs | `nakshatra-favicon.svg`, `png/nakshatra-favicon-{16,32}` |
| Social | Link previews | `png/nakshatra-social-signature-1200x630.png`, `png/circle-invite-og-1200x630.png` |

Two problems were fixed in this pass:
- The in-app logo used to load two images (one per theme).
- The route loader was ivory-only, so it was invisible on the light theme.

Both are now one inline, theme-aware drawing.

## 3. Colour

| Token | Dark (neel) | Light (paper) | Use |
|---|---|---|---|
| `--bg` | `#0f1230` | `#eceef6` | Canvas |
| `--surface` / `-2` / `-3` | `#151939` / `#1c2048` / `#252a5a` | `#f8f9fd` / `#e2e5f1` / `#d5d9ea` | Surface steps |
| `--line` / `--line-strong` | kora at 9% / 20% | ink at 12% / 26% | Hairlines |
| `--text` / `-2` / `-3` | `#efe8da` / `#cfc8d8` / `#a29ebd` | `#161a43` / `#343964` / `#4c517e` | Text, the mark |
| `--accent` | `#f38c48` | `#9a4410` | The one action per screen |
| `--brand-ember` | `#f38c48` | `#b95115` | The mark's ember only |
| `--violet`, `--celestial` | `#afacff`, `#69c1fc` | `#5d4bb0`, `#225585` | Secondary meaning |
| `--success` / `--danger` / `--warning` | `#7ccd8e` / `#ed756e` / `#e4ac59` | `#22603f` / `#963b22` / `#6f4f19` | Status |
| `--light-key` / `-fill` / `-rim` | `#f3e4c0` / `#6c62c8` / `#6fa8dc` | same | 3D lights, read by scenes |

Contrast is 4.5:1 or better for text, tested in `src/shared/appearance.test.ts`. The 24 archetype palettes live in `docs/visual-system/archetypes.json` and the archetype artwork.

## 4. Typography

| Role | Face | Rules |
|---|---|---|
| Display (22 px and up) | Tiro Devanagari Hindi | `.font-display`: −0.015em tracking, 1.08 leading; headlines 40–84 px |
| Interface and body | Mukta 400–700 | 16–19 px body, 1.55 leading |
| Codes only | JetBrains Mono 500 | Invite codes, recovery codes |
| Labels | `.eyebrow`, Mukta 14/500 | Sentence case; names where you are, never decorates |

## 5. Space, shape, layers

- **Spacing:** Tailwind's 4 px scale. Page gutters are 16 px on phones and 32 px from `md`. Sections are 64 / 96 px.
- **Radius:** xs 6, sm 10, md 14, lg 22, xl 32. Buttons are pills.
- **Layers:** `--z-nav` 30, `--z-overlay` 50, `--z-dialog` 60, `--z-toast` 70.
- **Breakpoints:** phone layout below `md` (bottom tab bar and menu drawer); sidebar from `md`; `xs` = 380 px.
- **Touch targets:** at least 44 px (`min-h-11`).

## 6. Motion

Six layers, each with one job. The CSS custom properties are mirrored in `motionTokens.ts`, and `src/web/lib/motionTokens.test.ts` fails if the two drift apart or a token is declared twice.

| Layer | Tokens | Examples |
|---|---|---|
| 1 Micro | `--dur-instant` 120 ms, `--dur-fast` 140 ms, `--ease-standard` | Press scale, hover, card border |
| 2 Component | `--dur-base` 240 ms, `--ease-orbit` | Panels, tabs, `.m-enter` |
| 3 Page | `--dur-page` 220 ms | `.motion-page` on every route change |
| 4 Identity | `--dur-slow` 480 ms, `--dur-reveal` 1400 ms, `--ease-settle` (= `--ease-emph`) | Mark reveal, archetype reveal, sigils |
| 5 Ambient | `--dur-ambient` 4800 ms | Twinkle, emblem float and ember breath |
| 6 Celebrate | `--dur-celebrate` 900 ms | Burst ring, XP float, celebration card |

Rules:
- Distances stay at 12 px or less.
- Nothing blocks input.
- Exits use `--ease-exit`.
- Every animation runs only under `prefers-reduced-motion: no-preference` and without the in-app "Reduce motion" setting (`data-motion="reduced"`). Otherwise things appear in place.

## 7. Components and states

Every interactive component has these states:
- **Default and hover:** a border or surface step, never movement, for cards.
- **Focus-visible:** `--focus-ring`, a 2 px gap then a 2 px accent ring.
- **Active:** `.motion-press` scales to 0.97.
- **Disabled:** 55% opacity and a `not-allowed` cursor.
- **Loading:** a spinner replaces the icon, and the label stays.
- **Error:** `role="alert"` with a way out.

| File | Components |
|---|---|
| `ui/primitives.tsx` | `Button` (primary, secondary, ghost, danger; sm/md/lg; loading; icon), `ButtonLink`, `IconButton` (required label), `Spinner`, `Field` (label, hint, error wired by `aria-describedby`), `Input`, `Textarea`, `Select`, `Checkbox`, `Switch` (`role="switch"`), `Card`, `Badge`, `Avatar`, `Skeleton`, `SectionTitle`, `PageHeader`, `Kv` |
| `ui/overlays.tsx` | `Dialog` (native `<dialog>`: focus contained, Escape closes, focus returns to the opener), `ConfirmDialog`, `Drawer`, `Tooltip`, `ToastProvider` (polite live region), `Tabs` (roving keyboard), `Segmented` (radiogroup) |
| `ui/feedback.tsx` | `EmptyState`, `ErrorState`, `LoadingBlock` (aria-busy), `QueryState` (loading, error, empty and success), `Notice`, `IntegrationNotice`, `SampleBadge` |
| `ui/data.tsx` | `StatTile`, `Meter`, `ProgressRing`, `DataTable`, `Pagination`, `TimelineItem`, `Constellation`, `Money` |
| `brand/BrandMark.tsx` | `BrandMark` (auto or mono tone; `animate`; labelled or decorative), `BrandLoader` |
| `brand/HeroEmblem.tsx` | The landing emblem: flat mark first, 3D on capable devices |
| `motion.tsx` | `CelebrationProvider` (with a polite announcement), `ProgressBar`, `PageTransition` |

## 8. Sound and haptics

Both are **off by default**, saved per device, and switched on in Theme studio. Each plays only straight after something the person did (the `userActivation` check):
- **Sound** (`lib/sound.ts`): three synthesised ticks, never music, never on load.
- **Haptics** (`lib/haptics.ts`, new): ticks of 8–18 ms on browsers with the Vibration API, following the same moments. The switch is hidden where vibration isn't supported (iOS Safari).

## 9. Accessibility (WCAG 2.2 AA)

- **Text contrast:** 4.5:1 or better (tested).
- **Focus:** a visible ring everywhere.
- **Skip link:** "Skip to content".
- **Landmarks:** Primary nav, main, search.
- **Live regions:** for toasts and celebrations.
- **Labels:** every icon button has one.
- **Logo:** decorative where the wordmark sits beside it. The hero mark is labelled "Nakshatra", and the 3D emblem is a labelled group.
- **Scenes:** every 3D scene has a 2D equivalent.
- **Automated checks:** axe on light and dark themes, and a keyboard journey, in the e2e suite.
