# Anchor picking: progress

Goal: change how the game picks the anchor it grabs (`findAnchor()` in `public/js/09-simulation.js`).
Work is split into parts; each part is its own commit pushed to `main` once `node tools/test.js` and the bot checks pass.
If any level's bot clear rate drops by more than 10 points (30 / 80 / 250 ms), adjust the rule, don't push it.

## How to continue
    git pull --ff-only origin main
    node tools/test.js                                   # all rules (includes tools/test-anchor.js)
    node tools/bot-compare.js run /tmp/after --runs 60   # bot at 30/80/250 ms, levels 1-36 + Free mode
    node tools/bot-compare.js diff <before-dir> /tmp/after
Baseline ("before") bot reports for commit `5b904f2`, 60 runs per level: `tools/baseline-5b904f2/` (pass it as the `<before-dir>`).

## Parts
- [x] 0. progress.md, `tools/bot-compare.js`, baseline clear rates (no game change)
- [x] 1. Picker refactor: `pickAnchor()` pure function, `findAnchor()` wraps it; determinism test (no behaviour change)
- [x] 2. Cap the upward bonus (`CFG.UP_BONUS`, `CFG.UP_SPAN`) + tests
- [ ] 3. Don't grab through danger (laser gate, rotor, boss beams, glass) + tests  -- BLOCKED, NOT ON MAIN: see notes; the work is on branch `wip/anchor-danger`
- [ ] 4. Target ring (only while flying, playing; reduced motion) + "highlighted == grabbed" tests (20 presses, sweep, holds) + `browser-check.js ring`  -- BUILT, TESTS PASS, NOT ON MAIN: level 5 bot rate fell (see notes); work is on branch `wip/anchor-ring`
- [ ] 5. Full before/after bot table, phone + desktop browser check, final report

## Decisions / notes
- A target ring already existed (`P.target`, dashed, drawn in `10-rendering.js`). It is kept, made fainter, only shown while flying in `playing`, and static under reduced motion.
- Rules are read from the same data the collision code uses (`laserLevel`, gate `cx/gap/y`, rotor `cx/cy/ang/len`, boss beams, glass `x/y/w/h`).
- Bot noise: 60 runs per level means two runs of the same code can differ by several points at mid clear rates. A level flagged by the 60-run screen is re-run with 300 runs before deciding.
- Part 1 check: level 8 and 11 at 80 ms give byte-identical bot lines before and after the refactor.
- Part 2 (cap): `UP_BONUS` 24 pts reached at `UP_SPAN` 200 px (was 45 pts over 260 px). Bot (60 runs): mean change -0.3 / +0.6 / -1.5 points per level at 30 / 80 / 250 ms. The one level flagged by the screen (level 5 @250 ms, 57% -> 43%) was noise: 400 runs give 47% before, 51% after. Levels 26 and 20 re-run at 300 runs: -7 / -5 / -4 points, inside the 10-point limit.
- Deploy: the GitHub Pages workflow fails at `configure-pages` ("Pages not enabled", the Pages API answers 404). The build step passes. This is a repo setting (Settings > Pages > Source: GitHub Actions), failing since before this work (5b904f2, b7c34f0 too); not changed here.

## Part 3 findings (why it is not on main)
- Strict rule (skip any anchor whose straight line crosses a live laser gate / rotor / boss beam / unbroken glass; none if all blocked): bot clear rates fell by up to 60 points (60 runs; mean -11.8 / -11.4 / -7.4 at 30 / 80 / 250 ms). Biggest cause: laser gates. Typical case: the ball is slow near the top of its arc under a gate bar, the only upper anchor is behind the bar, nothing is grabbed (or a lower anchor is), the ball falls. Before, the grab turned it onto the orbit.
- Tried: ball radius 0.2x (no help), only fully live lasers (no change), glass exempt while smashing (small help), a 'rescue' exemption: an anchor behind a hazard may still be grabbed when the ball's own ballistic flight hits that hazard within `CFG.RESCUE_T` = 0.5 s (big help: mean -3.2 / -3.9 / -4.8) but 18 level/delay cells still drop by more than 10 (worst -31; levels 21, 22, 26, 27 ...). Not pushed, as agreed.
- Ideas not yet tried: judge the swing arc (orbit radius = distance, direction from the cross product) instead of the straight line; block only when the ring would also be drawn on a blocked anchor (soft skip: big score penalty, still pickable when it is the only one); apply the rule to glass and boss beams only (gates and rotors are what hurt).
- Code + tests (strict rule, rescue, 14 test cases incl. laser between ball and a high anchor, rotor, glass, boss, null when all blocked): branch `wip/anchor-danger`. Rebase it on main (part 4 moved the grab to the top of `step()`).
## Part 4 notes (branch `wip/anchor-ring`, not on main)
- BLOCKER: level 5 @30 ms fell 64% -> 41% (150 runs each, old main vs this branch; @80 ms 87% -> 81%). Cause: moving the grab to the top of `step()` shifts every grab one sim step earlier. Next try: keep the old grab (after the ball moves) and instead compute the ring from the same look-ahead (pick at the position after one more step), or draw the ring only and drop the 'ring == grab to the pixel' guarantee to 'same findAnchor()'. Re-run level 5 (and the full table) before pushing.
- The grab now happens at the very top of `step()` (before the clock or anything moves) so it sees exactly the state the ring was computed from in `updateFx()`. The old grab ran after the ball moved and could disagree with the ring by one frame; the sweep test fails with the old timing.
- Ring: only `state === 'playing' && !P.anchor`; alpha 0.4, 1.5 px, dashed; dashes stand still with prefers-reduced-motion.
- Bot, part 4 only (20 runs, noisy): mean -1.0 / +1.2 / +2.0 points at 30 / 80 / 250 ms. Level 5 re-run with 150 runs each: @30 ms main 64% -> 41%, @80 ms main 87% -> 81%.
- Phone + desktop browser check: NOT done in the sandbox (Chromium needs system libs, no root). `PW_DIR=/tmp/pw node tools/browser-check.js ring` (after `npm run build && npx vite preview --port 4173`) does it, including 20 real presses and a reduced-motion context.
