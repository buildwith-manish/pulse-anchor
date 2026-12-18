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
- [ ] 3. Don't grab through danger (laser gate, rotor, boss beams, glass) + tests
- [ ] 4. Target ring (only while flying, playing; reduced motion) + "highlighted == grabbed" test (20 presses)
- [ ] 5. Full before/after bot table, phone + desktop browser check, final report

## Decisions / notes
- A target ring already existed (`P.target`, dashed, drawn in `10-rendering.js`). It is kept, made fainter, only shown while flying in `playing`, and static under reduced motion.
- Rules are read from the same data the collision code uses (`laserLevel`, gate `cx/gap/y`, rotor `cx/cy/ang/len`, boss beams, glass `x/y/w/h`).
- Bot noise: 60 runs per level means two runs of the same code can differ by several points at mid clear rates. A level flagged by the 60-run screen is re-run with 300 runs before deciding.
- Part 1 check: level 8 and 11 at 80 ms give byte-identical bot lines before and after the refactor.
- Part 2 (cap): `UP_BONUS` 24 pts reached at `UP_SPAN` 200 px (was 45 pts over 260 px). Bot (60 runs): mean change -0.3 / +0.6 / -1.5 points per level at 30 / 80 / 250 ms. The one level flagged by the screen (level 5 @250 ms, 57% -> 43%) was noise: 400 runs give 47% before, 51% after. Levels 26 and 20 re-run at 300 runs: -7 / -5 / -4 points, inside the 10-point limit.
- Deploy: the GitHub Pages workflow fails at `configure-pages` ("Pages not enabled", the Pages API answers 404). The build step passes. This is a repo setting (Settings > Pages > Source: GitHub Actions), failing since before this work (5b904f2, b7c34f0 too); not changed here.
