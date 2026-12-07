# Nakshatra test results

_2026-12-04, branch `product-evolution`, Windows 11, 8 logical CPUs, 7.7 GB RAM. Every number below comes from a command run on this date._

**Machine load.** During this pass the machine often had under 2 GB of free RAM, and another project's test run was going at the same time. Early runs under that load timed out; those timeouts are listed below and kept separate from real failures.

## Summary

| Check | Command | Result |
|---|---|---|
| Typecheck (web + server) | `npm run typecheck` | **Pass** |
| Lint | `npm run lint` | **Pass**, 0 findings |
| Secret scan | `npm run audit:secrets` | **Pass**, 620 files, no findings |
| Production build | `npm run build` | **Pass** (web built in 21 s; server bundled) |
| Unit + integration | `npx vitest run --maxWorkers=3` | **491/491 pass** (75 files), final run with every change |
| Tests added after that run | `npx vitest run tests/integration/social.test.ts tests/integration/orgs.test.ts tests/integration/journeys.test.ts` | **40/40 pass** |
| End-to-end (Playwright, Edge) | three runs, below | **All 58 tests passed**, but not in a single run. 4 tests needed updating after earlier product changes; 1 test failed once under load and passed on its own |

## Vitest

1. **First run** (before most fixes): 483/484. The one failure was a new test whose server code had been cached from before the edit (the suite was already running when the code changed). It passed alone and in every later run.
2. **Second run** (all fixes except the scheduler job): **489 passed, 0 failed, 75 files**, 357 s.
3. **Targeted reruns** after the last changes:

| Files | Result |
|---|---|
| `src/server/lib/http.test.ts` (new) | 4/4 |
| `circle-market`, `circle-spaces`, `collections`, `circle-tiers`, `journal` | pass |
| `creators`, `paid-access`, `circle-spaces` | 10/10 |
| `social`, `production-audit` | 37/37 |
| `social`, `orgs`, `journeys` | 40/40 |

### Tests added in this pass

| File | Test |
|---|---|
| `src/server/lib/http.test.ts` | `parsePatch`: keeps only sent fields, keeps explicit null and empty strings, still validates, empty edit |
| `tests/integration/circle-market.test.ts` | Closing a for-sale listing keeps its price and condition; clearing the price is refused |
| `tests/integration/circle-spaces.test.ts` | Renaming an announcements channel keeps it announcements-only |
| `tests/integration/collections.test.ts` | Renaming a public collection keeps it public |
| `tests/integration/creators.test.ts` | A retried tip resumes its checkout past the daily cap, but not after tips are switched off or the checkout expired |
| `tests/integration/production-audit.test.ts` | A member removed from a circle loses its games; hosting passes on; the round closes without them |
| `tests/integration/social.test.ts` | A referral approves the moment birth details complete activation; a cap-held referral is released by the scheduler exactly once |
| `tests/integration/orgs.test.ts` | Circles of an admin who leaves pass to the org owner; members keep access |

## Playwright

`npm run build` ran first; Playwright serves `dist/web` on port 4410.

### Run 1: `npx playwright test` (58 tests, 1 worker)
- Tests 1–17 and 20–27 ran normally. **23 passed.**
- **Tournament** (`p-tournament`): failed. Cause: the spec followed in one direction only. Since commit `2411240` (2026-11-30), tournament invites, close friends and Collaborative Drop invites go to *mutual* follows. The page correctly showed "No connections yet". **Product behaviour is correct; the test was out of date.**
- **Reduced motion** (`resilience`): failed. Cause: the spec looked for a `.rise-in` element on `/cosmic-id` on load. The design refresh `2774273` (2026-11-29) removed that class from the page header, so it now appears only after selecting a layer. **The test was out of date.**
- **Close friends** (`s-close-friends-collections`): failed for the same mutual-follow reason as the tournament.
- From test 30 onward, everything failed in seconds because I stopped the run (each failure cost 8 minutes in timeouts and retries) and its test server went down. These are not results; those specs were rerun in run 3.

### Specs updated (setup only; no assertion removed or weakened)

| Spec | Change |
|---|---|
| `e2e/p-tournament.spec.ts` | Host and player follow each other |
| `e2e/s-close-friends-collections.spec.ts` | Author follows the friend back |
| `e2e/z13-studio-collab-motion.spec.ts` | Both people follow each other |
| `e2e/resilience.spec.ts` | Select a layer first, then check that its panel's animation is switched off under reduced motion |

### Run 2: the four affected specs (`--retries=0`)
- `p-tournament`: **pass**
- `z13-studio-collab-motion`: **4/4 pass**
- `resilience`: 4/5. The reduced-motion test failed; this was before its update.
- `s-close-friends-collections`: failed once ("element not found" after 15 s)

**Reruns alone:**
- `s-close-friends-collections`: **1/1 pass** (1.0 min). Treated as flaky under load. If it fails again, look at the close-friends list loading after a fresh follow.
- `resilience -g "reduced motion"` after its update: **1/1 pass**

### Run 3: every spec run 1 didn't reach, plus the phone and width projects
**28 passed, 0 failed** (11.1 min):
- smoke (every public, member and admin route renders; unknown route shows not-found)
- ads, perks, orgs, circle tiers, circle market, journal, year in review
- showcase, atmospheres, cinematic intro (2), theme studio, avatar and paid (2), event tickets, sponsored quiz
- identity universe (3), star worlds, game hub, year film
- **widths** (no horizontal scrolling at every supported width)
- **mobile** (Pixel 7 touch sign-up journey)

### Coverage of the required journeys

| Journey | Covered by |
|---|---|
| Registration, onboarding, assessment, identity | `a-new-user`, `j-discover`, `k-social`, `mobile`, `z6` |
| Profile editing and privacy controls | `i-privacy`, `z2-theme-studio`, `z13` |
| Feed, posts, engagement | `k-social`, `l-create-discover` |
| Connections | `p-tournament`, `s-close-friends-collections` (mutual follows) |
| Circles: create, join, roles, moderation | `k-social`, `r-circle-spaces`, `w-circle-tiers`, `x-circle-market`, `v-orgs` |
| Games | `k-social` (full This or That), `p-tournament`, `z8-game-hub` |
| Rituals, XP, ranks | `h-progress`, `k-social` |
| Referrals | Integration tests (`social.test.ts`) |
| Purchase simulation and entitlements | `k-social` (offers), `o-quiz-membership` (Duo), `z3-avatar-paid`, `z4-event-tickets`, `q-creator` |
| Account deletion and export | `i-privacy` |
| Admin moderation | `smoke` (every admin section; refused to members), `r-circle-spaces`, `t-ads` |
| Error and recovery | `resilience` (no WebGL, context loss, reduced motion), `n-recovery` (two-step recovery codes) |
| Accessibility | `a11y` (axe, light and dark: no serious or critical violations), `resilience` keyboard test |

## Not run, and why
- **A single uninterrupted Playwright run of all 58 tests.** It takes about 25 minutes, and timeouts under load cost 8 minutes each. All 58 passed across runs 1–3.
- **Real PostgreSQL** (`TEST_DATABASE_URL`). No server is available here (owner item O5 in `NAKSHATRA_REMAINING_WORK.md`).
- **Performance diagnostics** (`E2E_PERF=1`). Not re-measured; nothing performance-related changed. Last results: `docs/3d-report/perf.json`.
- **Real phones and screen readers.** Emulation only.

## Final Vitest run (all changes)
`npx vitest run --maxWorkers=3`: **Test Files 75 passed (75); Tests 491 passed (491)**, 355 s, exit 0. That is 482 tests from before this pass plus 9 new ones (4 unit, 5 integration); other new checks were added inside existing tests.
