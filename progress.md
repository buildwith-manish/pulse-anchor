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
- [x] 4. Target ring (only while flying, playing; reduced motion) + "highlighted == grabbed" tests (20 presses, sweep, holds) + `browser-check.js ring`  -- BUILT, TESTS PASS, NOT ON MAIN: level 5 bot rate fell (see notes); work is on branch `wip/anchor-ring`
- [ ] 4b. NEAR_RATIO picker (nearest, then highest above within NEAR_RATIO x) + ring on top of the OLD grab timing -- BUILT, TESTS PASS, NOT ON MAIN: fails the bot check at every ratio 1.4-1.9; work is on branch `wip/near-ratio-rule`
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

## Part 4b: NEAR_RATIO rule + ring with the old grab timing (branch `wip/near-ratio-rule`, NOT on main)
What is on the branch (all tests in `node tools/test.js` pass):
- `pickAnchor()`: nearest eligible anchor, then the highest anchor above the ball within `CFG.NEAR_RATIO` (1.6) x that distance, else the nearest; ties by anchor order. `UP_BONUS` / `UP_SPAN` and the approach-angle score are gone. Exclusions unchanged (dead, > MAX_TETHER, < 22 px, 0.3 s last-anchor cooldown). `findAnchor()` is still the wrapper.
- Ring with the OLD grab timing (the grab still runs after the ball moves in `step()`): `flightStep()` is the free-flight arithmetic shared by `step()` and `lookAheadAnchor()`, which moves a copy of the ball (and the moving anchors) one step ahead and asks the same `pickAnchor()`; `updateFx()` sets `P.target` from it. `grabTarget()`: if the next step had another length than the ring guessed and the pick flipped, the ringed anchor is still grabbed as long as it is grabbable. With the OLD scoring this code gives identical bot results to main (level 5 @30 ms, 100 runs: 66% / 1.1 deaths / boss x106 on both) and the guard never fires in the bot (0 of 5030 grabs). So the ring itself costs nothing; the part-4 level-5 drop is fixed.
- Bug found on the way (covered by a test): the look-ahead moves moving anchors on copies, so the `a === last` cooldown must point at the copy.
- Tests added: each part of the rule, exclusions, ties, 20 presses from one spot, a sweep of 11,616 positions / speeds / step lengths, step-length jitter (17,640 trials), moving anchors + wind, cooldown on a moving anchor, ring only while flying in play, static under reduced motion. Residual: when the next step has another length, 0.07-0.34% of presses had the ringed anchor carried just out of reach by that step, so the ring could not be honoured (0 with equal step lengths).
- Phone + desktop browser check: NOT verified. Chromium runs in the sandbox with unpacked Debian libs (see below) and `node tools/browser-check.js ring` is on the branch, but it hung at the 20-press step and the phone "flying" screenshot did not show a clean flying frame. Next: serve `index.html` + `public/*` on :4173, run the scene with a longer timeout, read `/tmp/shots/ring-*.png`.

### Why it is not on main
Bot, 60 runs per level, ratio 1.6, vs `tools/baseline-5b904f2` (reports and diff in `tools/after-near-1.6/`): mean change 0.0 / -3.2 / -5.0 points per level at 30 / 80 / 250 ms; Free mode alive at the cap 15% -> 5% / 10% -> 3% / 0% -> 0%. 16 level/delay cells drop by more than 10. Re-run with 300 runs at 1.6 (only the first five flagged cells finished): level 5 @30 ms 26% (baseline 73%, -47), @80 ms 73% (87%), @250 ms 44% (57%, -13); level 10 @30 ms 78% (82%); level 15 @250 ms 35% (48%, -13).
Tuning (60 runs): level 5 @30 ms is 22-35% at every ratio from 1.4 to 1.9 (baseline 73%); level 17 @80 ms 32-52% (baseline 80%); level 17 @250 ms 7-12% (18%). No ratio in 1.4-1.9 gets them within 10 points, so nothing is pushed. Levels 5 and 17 die to the boss beam / lasers: "highest anchor in range" takes the ball into hazards more often than the old score (closeness + perpendicular approach). The ratio sweep over all other flagged cells was cut short (1.4 and 1.5 were no better on the cells they reached).
Ideas, each changes the agreed rule so it needs a decision: keep a small approach-angle / closeness term as a tie-breaker inside the near set; only prefer "higher" while the ball is moving up; combine with the part-3 hazard idea (soft skip), since the deaths are lasers and the boss.
Headless Chromium without root: unpack the Debian bookworm .debs for libnspr4 libnss3 libatk1.0-0 libatk-bridge2.0-0 libdbus-1-3 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 libxkbcommon0 libasound2 libatspi2.0-0 libdrm2 libwayland-server0 libxext6 libxrender1 libsystemd0 libexpat1 libxi6 into a folder and set `LD_LIBRARY_PATH` to its `usr/lib/x86_64-linux-gnu`.

## Part 4 resolved (on main)
- Target ring merged from `wip/anchor-ring` (look + tests) and `wip/near-ratio-rule` (look-ahead on the OLD grab timing: `flightStep()`, `lookAheadAnchor()`, `grabTarget()`). The picker is main's own; neither branch's picker change was taken. The grab still runs after the ball moves, so the level-5 drop is gone.
- Bot (40 runs, 30 / 80 / 250 ms, every level that finished in the time box) gives output identical to the previous main; the ring costs no difficulty.
- The `wip/*` and `phaser` branches were deleted after this; their last commits: anchor-danger 7a6610e, anchor-ring 77dba49, near-ratio-rule b8f1bf4.

## Visual polish (visual only, straight on `main`)
Rule for every step: no gameplay / physics / collision / layout / difficulty / bot change. Per step: `node tools/test.js` (layouts identical), render check at LOW quality (`Q.profile.glow` off) and with prefers-reduced-motion, commit, `git pull --ff-only origin main`, push.
Colour roles: red = danger only, amber = warning + fragile, cyan = normal anchor, purple = moving, green = boost, pink = gems. Ball body is always white with a dark outline; skins tint only trail + glow.
- [x] 1. Red lasers: live = `#ff4d5e` + white-hot core + red glow (gate, rotor, boss, mine); warning stays amber and pulsing; sleeping stays dim; Void deeper crimson and dimmer than the laser. Timings (`LASER_ARM_DIST`, `LASER_WARN_T`) untouched. Cleared boss beams are now dimmed red (were green, which is the boost colour).
- [x] 2. Themes: Ember Core aubergine-indigo, Solar Drift less saturated, Ion Storm darker/bluer
- [x] 3. Rails: soft glow + 1.8 px bright dashed line, altitude markers kept, still under reduced motion
- [x] 4. Gem dark stroke, popup dark outline, brighter moving-anchor track
- [x] 5. White ball with dark outline; skins tint trail + glow only; skin colours distinct from amber / purple / green anchors
- [x] 6. One background motif per theme (cheap, reduced/skipped on LOW, static under reduced motion) + perf-check vs `tools/perf-baseline.md`
  - Full 24-case / 20 s perf matrix passed with no blank frames or page errors. At dpr 2 / 4x CPU, average frame time vs the baseline: boss High 104.5 → 81.3 ms, boss Low 52.8 → 25.6 ms, dense High 93.5 → 79.9 ms, dense Low 46.6 → 22.0 ms.
- [x] Follow-up: balanced premium glow for the two warm backgrounds. Solar Drift now has a layered sun halo, restrained luminous disc and cleaner rings; Bonus Round has a broad golden atmosphere behind brighter soft beams. LOW remains reduced and reduced-motion remains static.
- [x] Follow-up fix: the Solar Drift sun read as an opaque brown ball (hard-edged core + stacked rings under `lighter`). It is now a real light source — a wide soft halo, a core gradient that fades to zero at the rim, and rings whose alpha falls off outward, so nothing has a hard edge. Bonus Round shafts now fade at their sides (linear gradient across each shaft) instead of ending on hard polygon edges. Verified at HIGH/LOW and with reduced motion.
- [x] Follow-up: the Solar Drift sun no longer draws the eye. Its centred disc and concentric rings looked like a gameplay object (an attractor / target zone), so the sun now sits off-screen past the top-right corner: only a soft corona, limb light and three faint light shafts (High only) reach the play area. No hard edges, no strokes. This replaces the centred-sun version above; the Bonus Round shaft change above is kept.

# Difficulty & content pass (2026-12-18, separate work stream from the anchor notes above)

Five tasks agreed with the owner, done in order; after each one: `node tools/test.js`, a phone-sized + desktop browser check, one commit pushed to `main`. Never force-push; never commit tokens.

## Tasks
- [x] 1. Player stats: every level / daily attempt (cleared, or died with cause + height in m + seconds) goes into `save.attempts` (localStorage, latest 2000 = `CFG.ATTEMPTS_MAX`). Bonus rounds and Free mode are not attempts; a mid-run death with lives left is not the end; a rewarded-ad revive pops the game-over record and the attempt is recorded at its real end. Hidden LEVEL STATS screen: long-press the version text in the menu (550 ms, a drag cancels). Per level: tries, clears, per-clear, top death, plus a DAILY row; "Copy as text" writes the TSV that task 2's `tools/difficulty.js` parses. Nothing leaves the device. Tests: `tools/test-stats.js`; browser check: `node tools/browser-check.js stats`.
- [x] 2. `tools/difficulty.js`: bot clear rates (30/80/250 ms) + pasted player stats -> one score per level; flag a level harder than the NEXT level by more than 15 points; for each flagged level, the bot's most-deaths spot.
- [x] 3. Ease level 17 (its first laser region) first, then the levels around it; retune rows, not the level order (move a level only if a test proves the layout stays valid); target the sawtooth (the level after a boss is easier than the boss).
- [x] 4. Levels 37-40 (40 = final boss); the map shows all 40; layouts of 1-36 unchanged except task-3 retunes (watch `TOTAL_STAGES`, bonus numbering, the "of 36" menu text).
- [x] 5. Before/after bot clear-rate table for levels 1-40.

## Notes
- The task-5 "before" is `main` at `fbb10f4` (NEAR_RATIO picker), taken before task 3's retunes; regenerate the baseline if `main` moves first. `fbb10f4` itself carries "local, not pushed: bot clear rates drop" in its own message while sitting on `main` - worth a decision from the owner (its rule makes levels 5 and 17 harder for the bot; see the part-4b numbers above).
- Task 1 landed in parts (storage, recording, screen, wiring), and two of its full-file pushes stepped on the owner's parallel work: part 2 (`4602ef3`) dropped `1296f7b`'s anchorDied hunk (crash on every run start; `7b477ca` from the owner's session fixed it first), and the `e328b0a` re-apply dropped the target ring and object pools (`f39d7b3`, `3ffc719`) plus carried a `b.gap` typo at the boss-gate skim line (ReferenceError on boss levels). The recovery commit restores ring + pools + the typo fix on top of the play log. Lesson, now enforced: fetch before every push, three-way-merge files another session touched, never blind-replace a whole file.
- Task 2's tool: `node tools/difficulty.js --stats <paste-file> [--runs N] [--limit 15]` (the paste can also be piped on stdin). Bot score = 100 - weighted clears (0.25 / 0.45 / 0.30 at 30 / 80 / 250 ms); the player's per-clear maps 1.0 -> 0, 6.0+ -> 100, never cleared -> 100 and counts 40% once a level has 3+ attempts; exits 1 when any level scores >15 points higher than the next level, listing each with the bot's most-deaths spots. Pure logic is unit-tested in `tools/test-difficulty.js` (also run by `tools/test.js`).
- Bot clear rates for the task-5 "before" (60 runs, 30/80/250 ms, on `fbb10f4`): `/tmp/bot-before/` in the session sandbox; regenerate with `node tools/bot-compare.js run <dir> --runs 60` if missing.
- First difficulty screen with the tool (2 runs/level, noisy, bot-only scores): level 17 vs 18 is by far the biggest spike; also 5>6, 13>14, 20>21, 25>26, 27>28, 30>31. Task 3 eases 17 first, then re-runs with more runs.
- Task 3 result (difficulty.js, 15 runs/level, before -> after): the two non-boss spikes are gone - level 8 25 -> 10 (row: tight .26->.22, gate .11->.09, void 45/100 -> 44/97) and level 17 42 -> 31 (row kept as the intended 16->18 climb; GATE_EASE 17 widens its gates to half height, the weak-player killer). 17's 250 ms rate 7% -> 27%, 80 ms 73% -> 80%; 16(22) < 17(31) climb kept. First attempt (easing the whole 17 row) made it WORSE (65): a row change regenerates the whole course from the same seed, and the new roll was harsher - GATE_EASE only widens existing gates without re-rolling. Remaining >15 flags are the by-design boss sawtooths (5, 10, 20, 25, 30) and the final peak 27 easing into its bonus. Layout snapshot: level 8 + level 17 + daily 2025-01-15 (it plays row 8) refreshed; full test suite + replay browser check (phone + desktop) pass.
- Task 4 result: rows 37-40 appended to LEVEL_TABLE (37 = after-bonus dip: glass .30 + crosswinds; 38-39 = climb; 40 = FINAL BOSS, tight .70 / spinner .08 / void 62-141), TOTAL_STAGES 48 -> 53 (stages 48-52 = L37 / L38 / L39 / bonus / L40; 40 % 5 = 0 makes it a boss), index.html "of 36" -> "of 40" twice; daily rows are unaffected (dailyConfig plays rows 4-11). Bot, 40 runs: 36(66) -> 37(43) -> 38(46) -> 39(59) -> 40(85; rates 25/15/8, most deaths the boss gate itself - the finale kills you at the boss). The layout lottery needed a search: first rolls of 37 scored 8 or 66 (a tools/gap-search.js sweep (committed) found gap 210 -> 43), and 40's early rolls all had a lethal opening-rotor wall (spinner .12 x tight .74; dropped to spinner .08 / tight .70, gap 214 -> 85 with sane rate ordering). difficulty 15-run panorama: the only new flag is 36 > 37 (30 points), the same finale -> bonus -> ease-off shape as the accepted 27 > 28. Browser check (phone + desktop): 53 map nodes, both "of 40" texts, level-40 footer shows the boss gate, and it plays without page errors; layout snapshot gained 5 entries, 1-36 and the dailies byte-identical.
- Task 5 result (60 runs/level, 30/80/250 ms; before = fbb10f4 via git worktree, after = final main; raw reports in `tools/task5-reports/`): every untouched level (1-36 except 8 and 17) scores BYTE-IDENTICAL before/after at all three delays - same seeds, same layouts, no accidental behaviour change. The two retuned levels: 8 -> 30/80/250 ms 97/68/50% -> 100/100/72% (+3/+32/+22; its mid-laser spike gone) and 17 -> 98/67/5% -> 98/80/23% (+0/+13/+18; weak players survive its first laser region). New levels: 37 = 75/70/18%, 38 = 80/60/20%, 39 = 70/38/2%, 40 (FINAL BOSS) = 30/17/5% - the hardest level in the game at every delay, above 35B (55/37/2%) and the old finale 36 (70/35/17%). Mean change over levels 1-36: 0.0 / 0.4 / 0.4 points; worst single drop 0. Full table in the task-5 reply; reproducible from the two report dirs with the same line parser as tools/difficulty.js (parseBotLine).

---

# Gravity wells (new hazard, new levels only)

Rule: while the ball is in FREE FLIGHT and d < R, v += dir * K * (1 - d/R)^2 * dt toward the well centre. No pull on a rope or on an anchor. Ball dies at d < core + ball radius. Static wells. Defaults R 150, core 16, K 1400. Old levels, daily challenges, difficulty tables and saves must not change (`node tools/test.js` keeps every layout hash identical). The reference demo is NOT shipped.
Each step: `node tools/test.js`, bot / solvability check, LOW quality + reduced motion check, commit, `git pull --ff-only origin main`, push to main.

- [x] 1. Data and physics: `wells` array (empty by default), `addWell()`, `wellPull()` inside `flightStep()`, core kill in `step()` (`die('well')`, red/white burst), `tools/test-wells.js` (old levels unchanged, straight-at-well dies, 22 deg off passes and curves, no pull on a rope, pull formula)
- [x] 2. Look-ahead, anchor picking and bots: `lookAheadAnchor()` already runs `flightStep()` so it gets the pull for free (tested: ring == grab near wells, look-ahead ball pulled exactly like the real one); `tools/planner.js` (bot, bot-free, windows, gap-search, store-art) had its own flight copy in `safeRelease()` -> now calls `wellPull()`, and `hit()` treats a well core as a hazard
- [ ] 3. Rendering (swirl, glow, dust, core, reach ring; LOW + reduced motion; every theme)
- [ ] 4. Pull hint + "NEW: GRAVITY WELLS" tutorial (seen flag in save.seen)
- [ ] 5. New levels A, B, C (+ well near a laser gate)
- [ ] 6. Sound, perf-check, README / changelog

## Gravity wells notes
- Step 1 check: bot output on levels 3 / 8 / 17 / 30 (20 runs, 80 ms) is byte-identical before and after (`diff` empty). No rendering change in step 1, so LOW quality and reduced motion are unaffected.
- A well within reach+60 px of the respawn point is dropped on respawn, the same way `relocate()` already clears other hazards near the respawn.
- Step 2 check: ring == grab in 2277 trials around a well (K 800 / 1400 / 2400). Bot (levels 3 / 8 / 17 / 30, 20 runs, 80 ms) byte-identical to before the wells work; bot-free and windows tools run. The ring looks ONE step ahead, so near a well it only changes by the one-step pull (about K*dt px/s); the multi-step aim prediction is the step-4 dotted hint.
- Browser (Playwright Chromium) checks are not available in this sandbox so far; rendering steps are checked with headless canvas-call assertions where possible (see step 3 notes).
