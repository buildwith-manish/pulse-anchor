# Gravity wells - progress

BASE_SHA: 063f9860b94c19edac8255be003b5feddaabaf9d
(the commit just before "Gravity wells 1/6": task 5 progress notes of the earlier difficulty pass)

Verify workflow: `gh workflow run verify.yml -f task=wells` (reads this file for BASE_SHA and "Changed levels"; tools/verify.js maps task `wells` to this file name).

## Steps

| Step | Status | Commit | What |
|---|---|---|---|
| 1/6 | done | a624731 | data + physics: `wells[]`, `addWell()`, pull K*(1-d/R)^2 in `flightStep()` (free flight only), core kill `die('well')`, tools/test-wells.js |
| 2/6 | done | 960404e | look-ahead, anchor picking and bots (planner.js `safeRelease()` uses `wellPull()`, `hit()` treats a core as a hazard) |
| 3/6 | done | 013ffd8 | rendering `drawWell()` (High / Low / reduced motion), tools/render-check.js |
| 4/6 | done | 4fdb667 | pull hint arc + "NEW: GRAVITY WELLS" banner with subtitle, `save.seen.wellHint` |
| 5/6 | done (build only, nothing run) | see git log: "Gravity wells 5/6" | level schedule: `well` column, placement, WELL_PLAN, banner on level 11 only |
| 6/6 | not done | | verify workflow, byte-identity, bot retune, results table |

(Steps 1-4 were recorded from `git log`; the first four commits were made before this file existed.)

## Step 5 - what was built

Files: `public/js/08a-levels.js`, `public/js/08-world.js`, `public/js/12-flow.js`, `tools/verify.js` (file-name alias only), `progress.md` (checklist line), this file.

- `LEVEL_COLS` gets `'well'` as its LAST column; every old row got a trailing `0`. `introducedAt('well')` = first row with well > 0 = level 11 (also drives the map text "NEW: GRAVITY WELLS", the hint arc and `save.seen.wellHint`).
- Banner: `featAlt.well` is set only when `introducedAt(cfg.n)` contains `well`, so the in-level banner appears on level 11 only (and only once per save, like every other NEW banner).
- Placement (08-world.js, "Gravity well placement"): own RNG `wellRng = mulberry32(hashStr('pulse-anchor:wells:' + n))`, created in `buildLevel()` through `wellInit()`. It never calls `gr()`, so the shared generation stream of every level is untouched. Wells are only built when the row's `well` > 0 and never in bonus, daily or Free mode.
  - Chance per section: after each normal (non-crowded) section between altitude 700 and goal-1100, one roll against the row's `well`; a section later than `goal * (0.32 + 0.26 * placed)` forces the placement. `WELL_PLAN[level].n` caps the count.
  - Position: beside the middle of a hop (sideways `off` px from the line between two anchors, side chosen by the well RNG). `wellClear()` rejects spots closer than 115 px to any anchor (moving anchors: to their whole slide range), 80 px to a gate line, rotor length + 70, 110 px to a mine, 75 px to glass, 500 px to another well, outside x 70..410, and anything within the boss pocket (|y - boss.y| < 380 on a boss level, 580 elsewhere). If a hop does not fit, the next hop / other side is tried.
  - Boss level 15: the well goes beside the LAST hop of the last normal section before the boss gate pocket (`wellBoss()`, called when the pocket is reached).
  - Level 11 has no teaching stretch for wells (`teachQ` skips `well`): exactly one well plus the hint arc.
- `WELL_PLAN` (08a-levels.js): per level count `n`, strength `K` (11 = 800 = weak; 14 = 1000; 15, 17, 19 = 1100; 23 = 1200; 26 = 1300; later 1400) and sideways offset `off`. These (and `tight`) are the knobs for step 6.
- Daily challenge: it plays rows 4-11, and row 11 changed, so `DAILY_ROW_11` keeps the old level-11 row for `cfg.daily` (`rowFor(cfg)` in `genSegment`). Daily layouts must stay identical.

### Schedule as built (non-listed levels: well column 0, row untouched)

| Level | Well | Other mechanics in the row |
|---|---|---|
| 11 | 1 weak well (K 800), chance .12, hint on | none (all other hazard columns 0) |
| 12, 13 | none | unchanged rows |
| 14 | 1 well (K 1000), .10 | moving anchors .22 |
| 15 (boss) | 1 well beside the last section before the boss gate (K 1100) | none besides the boss gate |
| 16 | none | unchanged |
| 17 | 1 well (K 1100) | laser gates .13 |
| 18 | none | unchanged |
| 19 | 2 wells (K 1100) | none |
| 20 (boss) | none | unchanged |
| 21, 22, 24, 25, 27, 29, 30, 31, 33, 34, 35, 37, 39, 40 | none | unchanged (25, 30, 35, 40 are bosses) |
| 23 | 1 well (K 1200) | lasers (gate .11, rotor .12) + moving .19 |
| 26 | 1 well (K 1300) | lasers (gate .10, rotor .12) + amber .22 |
| 28 | 1 well (K 1400) | rotor .22 + boost .12 |
| 32 | 1 well (K 1400) | lasers (gate .05, rotor .12) + mines .22 |
| 36 | 2 wells (K 1400) | lasers (gate .12, rotor .13) + glass .18 |
| 38 | 2 wells (K 1400) | lasers (gate .13, rotor .13) + moving .20 |

Wells return on 6 of the 20 levels from 21 on (23, 26, 28, 32, 36, 38; never a boss, never next to wind: wind is 0 on every well row). "Lasers" = laser gates and rotors; every 21+ well level has at most one other mechanic besides them. Level 21 is untouched (it introduces mines), levels 12 and 13 are untouched.

## Changed levels

11, 14, 15, 17, 19, 23, 26, 28, 32, 36, 38

(Everything else - levels 1-10, 12, 13, 16, 18, 20-22, 24, 25, 27, 29-31, 33-35, 37, 39, 40, all bonus rounds, the daily challenge and Free mode - must be byte-identical to BASE_SHA.)

## Known issues to check in the final step (written, not tested)

- Nothing from step 5 has been run. Expect the first verify run to show problems; fix them in step 6 only.
- `tools/test-wells.js` part (a) asserts that levels 1-40 have no wells: it must now allow the changed levels above (and still demand none for the others, the daily and the bonus rounds).
- `tools/layouts.json` / `tools/layouts.js` (run by `tools/test.js`): the snapshot hashes of levels 11, 14, 15, 17, 19, 23, 26, 28, 32, 36, 38 change on purpose; refresh with `--write` only after the byte-identity workflow shows nothing else changed. The snapshot does not hash `wells`.
- Level 15's goal task was "smash glass walls"; its row has no glass any more, so `levelTask()` turns it into "reach a combo". Only this level's task changes (all other changed levels keep their task type).
- Placement may fail to find a spot on some level (the force rule keeps retrying every section); check each changed level really gets its `WELL_PLAN.n` wells, and that level 15's well exists and is near the gate pocket (distance to `boss.y`).
- Unknown: whether level 11 (only plain hops + one weak well, tight .23) is at least as easy as 10 and 12 for the bots; retune K / `off` / tight if not.
- The spare "(+ well near a laser gate)" idea from the old checklist is covered by level 17 (well + gates may share a section; `wellClear` keeps >= 80 px from a gate line).

## Final results (step 6)

Not run yet.
