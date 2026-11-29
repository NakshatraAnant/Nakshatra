# Neel & Kora (November 2026)

An evolution of Ink & Ember. The logo, archetype sigils, game art and ember accent are unchanged.

## Why
Ink & Ember had drifted into common defaults: near-black with one orange accent, a fashion serif, monospace all-caps labels over every heading, and identical shadowed cards. Neel & Kora takes its palette from Indian indigo block-printing and its type from Indian foundries, so the product looks like where it comes from.

## Colour
| Role | Dark | Light |
|---|---|---|
| Canvas | `#0f1230` neel night | `#eceef6` indigo wash |
| Surfaces | `#151939`, `#1c2048`, `#252a5a` | `#f8f9fd`, `#e2e5f1`, `#d5d9ea` |
| Text | `#efe8da` kora, `#cfc8d8`, `#a29ebd` | `#161a43`, `#343964`, `#4c517e` |
| Action | ember `#f38c48` | `#9a4410` |

Every text and accent colour clears 4.5:1 on every surface in both schemes (`src/shared/appearance.test.ts`).

## Type
- **Tiro Devanagari Hindi** for display (22px and up). Latin and Devanagari share one design, so Hindi headings match English ones.
- **Mukta** for interface and body, by Ek Type. 16px body at 1.55 line height.
- JetBrains Mono only for codes such as recovery codes. Context labels are sentence case, never mono capitals.

## Rules
- One ember action per screen. Other actions use the outlined secondary button.
- Buttons are pills, echoing the ring of the mark; containers keep their corner radius.
- Depth comes from surface steps and hairlines. Shadows are for overlays only.
- One entrance moment per page. On the landing page that is the constellation: the 24 sigils joined by their shortest connecting lines, drawn once. Reduced motion shows it finished.

## Where
- Tokens: `src/web/styles/app.css`
- Components: `src/web/components/ui/primitives.tsx`, `src/web/components/layout/AppShell.tsx`
- Landing: `src/web/pages/landing.tsx`
- Home: `src/web/pages/home.tsx`
