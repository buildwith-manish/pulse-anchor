# Portals - progress

BASE_SHA: 41c595f810139dc6ea378f131365c17e7cb688af
(the commit just before "Portals 1/6": the last commit of the gravity-wells task)

Verify workflow: `gh workflow run verify.yml -f task=portals` (reads this file for BASE_SHA and "Changed levels"; tools/verify.js maps task `portals` to docs/progress/portals.md).

## Steps

| Step | Status | Commit | What |
|---|---|---|---|
| 1/6 | done (build only, nothing run) | 39ee3c2 | data + physics |
| 2/6 | done (build only, nothing run) | 8993779 | look-ahead, anchor picking, bots |
| 3/6 | done (build only, nothing run) | 17bca62 | rendering |
| 4/6 | done (build only, nothing run) | 1bbaade | hint + NEW banner |
| 5/6 | done (build only, nothing run) | 1a8956f | level schedule |
| 6/6 | done | ee424bf (last retune), then the layouts-refresh commit | tools/test-portals.js, b.pin, retune runs 1-3, verify green, snapshot refreshed |

## Step 1 - what was built

Files: `public/js/01-config.js`, `public/js/08-world.js`, `public/js/09-simulation.js`, `public/js/12-flow.js`, this file.

- `CFG.PORTAL_R` 38 (drawn radius), `CFG.PORTAL_CATCH` 1.18 (entry zone = drawn radius * 1.18, so a near miss on the player's side still counts), `CFG.PORTAL_CD` 0.25 s.
- `portals[]` (08-world.js): pairs `{ a:{x,y}, b:{x,y}, R, seed }`, empty by default. `addPortal(ax, ay, bx, by, o)`. Own RNG `portalRng = mulberry32(hashStr('pulse-anchor:portals:' + cfg.n))`, re-seeded by `portalInit()` in `buildLevel()`; it never touches `gr()`. `seed` (0..TAU) only de-syncs the look of a pair.
- `portalHop(b)` (09-simulation.js), called from INSIDE `flightStep()` right after the ball has moved and only when `portals.length`: if the ball centre is inside either ring (R * PORTAL_CATCH) the ball is put on the centre of the other ring. Velocity is not touched (same speed, same direction). Then `b.pcd = PORTAL_CD`; while `b.pcd > 0` it counts down by dt and no ring takes the ball. `b.hop = 1 + 2 * pair + enteredSide` records the jump for the effects of step 3 (step() will read and clear `P.hop`).
- A rope never uses a portal because `flightStep()` is never run on a rope. `latch()` and `relocate()` reset `P.pcd` / `P.hop` (the cooldown is frozen on a rope otherwise).
- The look-ahead ball (`lookAheadAnchor`) and the hint ball copy `pcd` from `P`, so they predict the jump with the same code. Nothing else was needed for the target ring to see it.
- `updateFx()` drops a pair once both rings are below the Void cut line.
- No old level has portals: all loops are guarded by `portals.length`, so old levels are byte-identical (not run, to be proven in step 6).

## Step 2 - what was built

Files: `tools/planner.js`, `public/js/08-world.js`, `public/js/08a-levels.js`, this file.

- Look-ahead: nothing more was needed. `lookAheadAnchor()` (target ring) and the hint run `flightStep()`, which already contains the jump (step 1), so the ring points at the catch anchor when the ball is about to enter a ring.
- `planner.js safeRelease()`: after each simulated move it calls the game's own `portalHop()` on a scratch ball (same ring test, same cooldown), so a release through a ring is predicted; `hit()` is checked at the exit position. The bots (`bot.js`, `bot-free.js`, `windows.js`, gap-search) all go through `makePlanner()`, so they all use portals; after the exit they take the catch anchor through the game's own `findAnchor()`.
- Generator (08-world.js, "Portals" section), active only when the table row has `portal > 0` (column added in step 5; `row.portal` is undefined on every old row, so nothing changes for them):
  - `portalSection(row, crowded)` is called after every normal section next to `wellSection`: one roll of the row's chance against `portalRng`, a late section forces the pair (`goal * (0.30 + 0.28 * placed)`), window altitude `minAlt` (600) .. goal - 1500, never when crowded or in a boss pocket. `PORTAL_PLAN[level]` (08a-levels.js, empty for now) holds n / wall / boss / rise / minAlt.
  - `tryPortal(plan)` builds the pair as one section on top of the last anchor L: entry ring E about 160 px above L and 65-135 px to the side (where the next anchor would be), exit ring X 280-300 px above E and mirrored sideways (so X is on screen while L is held: the view shows at least 520 px above the ball; E to X is 280-300 and L to X about 450), and a CATCH ANCHOR C 95-120 px above X and 30-70 px further in the direction of travel. C is a normal `std` anchor well inside grab reach (MAX_TETHER 260) of X. No other anchor is between E and X.
  - `plan.wall`: a full-width laser wall (gate with gap 0, no motion), midway between L and C. Midway on purpose: `relocate()` clears hazards within 260 px of the respawn point, so the wall has to be more than 260 px from both L and C or it would vanish after a death.
  - `plan.boss` (lateral): `portalBoss()` builds the pair at the start of the boss approach (when the next section would be 520 px from the pocket): E and X side by side on opposite sides (|dx| >= 200), C at least 340 px below the boss beams. It replaces that section.
  - `portalClear()` keeps rings and C away from anchors, gates, rotors, mines, glass, wells (outside their pull) and other rings; `wellClear()` keeps wells away from rings (only when a level has portals).
  - Own RNG: all geometry comes from `portalRng`; anchors are created with `addAnchor()` while `genRng` is swapped to `portalRng`, so `gr()` is never advanced by portals.
- No decoy pair (one ring into a laser) is built: the brief only allows it after 3 clean portals and it is not part of the schedule. Left out on purpose.

## Step 3 - what was built

Files: `public/js/10-rendering.js`, `public/js/09-simulation.js`, `public/js/08-world.js`, this file.

- `drawPortals(top, bot)` (10-rendering.js), drawn after the barriers and before the wells / anchors, only for levels that have portals:
  - faint dotted link between the pair (dots drift toward the exit; a little brighter as the ball nears and after a jump);
  - two white rings per ring: outer ring 2.6 px and a thinner inner ring at 0.66 R, with a faint lighter opening;
  - slow INWARD shimmer: three thin rings contract from the ring toward the centre and fade (period about 4.5 s);
  - soft glow (High quality only);
  - EXIT pulse: the exit is the ring farther from the ball (the ball is heading for the near one). It gets a gentle size beat, a stronger glow and two beacon rings that grow out of it and fade, stronger as the ball gets closer (full from 500 px, starts at 900 px). Pulse is off while the cooldown runs and when not playing;
  - after a jump both rings flash for 0.7 s.
- `portalFx(h)` (09-simulation.js), called by `step()` once per real jump (never by a look-ahead copy): ripples at the entry (2 rings) and a bigger pair at the exit, 10 sparks at the exit, `Snd.whoosh()`, and `trailClear()` (no streak across the screen between the rings). Sets `p.ft/p.fs` (flash) and `hopT`.
- Ball stretch: `portalStretch()` (0..1) in `drawPlayer()`: the disc is drawn longer along its velocity and thinner across, while it is pulled toward a ring (within 2.4 R) and for 0.22 s after it came out. Never on a rope.
- Quality / accessibility: Low = no glow (shimmer, link, rings stay). Reduced motion = no dot drift, no shimmer motion (static rings), no beacon (a steady outer ring instead), no ripples, no sparks, no stretch, steady exit ring; the post-jump flash is kept.
- Colours: white / pale blue only. Red (lasers), gold (switches, pickups) and amber (warnings) are not used.
- Not done: a `tools/render-check.js` scene for portals (testing step only if needed).

## Step 4 - what was built

Files: `public/js/01-config.js`, `public/js/09-simulation.js`, `public/js/10-rendering.js`, `public/js/12-flow.js`, this file.

- `FEATURES` gets `{ id: 'portal', msg: 'NEW: PORTALS', sub: 'Enter one ring, leave the other' }`. Which level introduces it comes from the table (`introducedAt('portal')` = first row with portal > 0, which step 5 makes level 21), so the in-level banner, the map text and the hint are all tied to that one level. `tryPortal()` sets `featAlt.portal` only when `introducedAt(cfg.n)` contains `portal`, so the banner shows on level 21 only, once per save (like every NEW banner). Until step 5 adds the column nothing matches.
- No teaching stretch for portals (`teachQ` skips `portal`, like `well`): the intro level has the real pair and the hint.
- Release preview: the wells hint code (`updateWellHint()`: `releaseKick()` + `flightStep()` while hanging on a rope) now also runs on the first portal level (`portalHintOn()`, `save.seen.portalHint`, set by `markPortalHintSeen()` when that level is cleared). Because `flightStep()` contains the jump, the dots leave by the exit ring and go on to the catch anchor; `hintJump` marks where the preview enters and leaves with a small white ring (drawn in `drawWellHint()`). Pre-allocated, no per-frame allocation. A ring within 800 px of the ball switches it on.
- Wells hint is unchanged (same conditions, same look).

## Step 5 - what was built

Files: `public/js/08a-levels.js` (the table, `PORTAL_PLAN`, `WELL_PLAN[29]`), this file.

- `LEVEL_COLS` gets `'portal'` as its LAST column; every old row got a trailing `0`. Rows that are not listed below have the same numbers as at BASE_SHA plus that `0`. `introducedAt('portal')` = first row with portal > 0 = level 21 (also drives the banner, the hint and `save.seen.portalHint`). The daily challenge (rows 4-11), bonus rounds and Free mode are untouched (their rows have no `portal`).
- Schedule as built (portal chance = the row's `portal`, count / options = `PORTAL_PLAN`):

| Level | Portal | Other mechanics in the row |
|---|---|---|
| 21 (intro) | 1 pair, chance .70, `wall: true` (full-width laser wall between the rings), earliest at 500 px. Row eased: 10500 px long, gap 196, tight .15, Void 44 -> 96 | none (all hazard columns 0). The laser wall comes from the plan, not from the gate column |
| 22, 23 | none | unchanged rows |
| 24 | 1 pair, chance .12, no wall, earliest 900 px | moving anchors .22 (all else 0) |
| 25 (boss) | 1 pair, side by side, built at the start of the approach to the boss gate pocket ("twist": the exit is on the far side of the gate approach) | none besides the boss gate |
| 26 | none | unchanged |
| 27 | 2 pairs, chance .12 | laser gates .19 at tight 1 (all else 0) |
| 28 | none | unchanged |
| 29 | 1 pair, chance .12 | 1 well (WELL_PLAN 29: K 1200, off 100, chance .10); wind 0 |
| 30 (boss) | none | unchanged |
| 31, 32, 34, 35, 36, 38, 40 | none | unchanged (32, 36, 38 keep their wells; 35, 40 are bosses) |
| 33 | 1 pair, chance .10 | glass .30 only |
| 37 | 1 pair, chance .10 | laser gates .14 only |
| 39 | 2 pairs, chance .12 | mines .15 only |

From level 31 on: 3 of the 10 levels (33, 37, 39), each with at most one other mechanic and never wind. No level has portals together with wind. A portal level never has a well except 29 (portal + well, two mechanics).

- Side effect that is NOT a portal level: level 21 used to be the level that introduced MINES (first row with mine > 0). Making 21 "alone" moves that intro to level 22, whose row is unchanged but which now gets the mine banner and the two practice mines at its start (the teaching stretch is driven by `introducedAt`). So 22 changes layout on purpose; it is listed below. Level 21's goal also changes (its glass column is 0, the task falls back to "reach a combo"); 24, 25, 27, 29, 33, 37, 39 have the same task fallback where their hazards changed.
- The decoy pair (one ring leads into a laser) is not built.
- Boss twist (25): interpretation, see Step 2: side-by-side pair so the player comes out on the other side of the gate approach; the gate itself is not skipped.

## Changed levels

21, 22, 24, 25, 27, 29, 33, 37, 39

(22: only because the mine introduction (banner + practice mines) moves there from 21. Everything else - levels 1-20, 23, 26, 28, 30-32, 34-36, 38, 40, all bonus rounds, the daily challenge and Free mode - must be byte-identical to BASE_SHA.)

## Step 6 - what was done

- `tools/test-portals.js` (also in `tools/test.js`): schedule (portals on 21, 24, 25, 27, 29, 33, 37, 39 only; catch anchor within grab reach above every exit; an anchor to approach every entry; exit within 520 px above that anchor; no wind; level 21 = one wall + plain anchors; banner on 21 only), speed and direction kept (48 flights, the velocity is bit-identical to the same ball in a world without portals, leaves on the exit centre, cooldown set), catch zone larger than the drawn ring, no bounce loop (slow / resting balls jump once in 6 s), never on a rope (32 frames inside a ring while swinging, not moved), look-ahead equals reality (target ring names the catch anchor before the jump and that anchor is grabbed: 10 flights), planner `safeRelease()` sees the jump (and does not without the portal). All passed on the first CI run.
- Fix made while writing the test: the exit ring stays disarmed (`b.pin`) until the ball has left it, in addition to the 0.25 s cooldown, so a resting or very slow ball cannot ping-pong.
- Retune history (each run = `verify.yml -f task=portals`, changed levels only): run 1 (ea79203): 27 and 37 too hard (a row with ONE hazard column gets a much larger share of that hazard, because chunk choice is relative), 24, 29, 33, 39 at 100% with 0 deaths. Run 2 (ebae1a6): gates 27 .19 -> .08, 37 .14 -> .07; 24 moving .22 -> .40 and two pairs; 29 well K 2400 off 58; 33 glass .30 -> .45; 39 mines .15 -> .35. 27 back in range, 37 over-corrected (100/100/95). Run 3 (ee424bf): 37 gate .07 -> .11 = final.
- `tools/layouts.json` refreshed by the `layouts-refresh` workflow for exactly the changed levels (the workflow's commit message still says "Gravity wells 6/6", it is a fixed string in the workflow file).

## Final results (step 6)

Workflow run (task=portals, HEAD ee424bf): https://github.com/buildwith-manish/pulse-anchor/actions/runs/50489975522 - all 3 jobs green (byte-identity, unit-tests, bot-clear-rates). BASE_SHA 41c595f810139dc6ea378f131365c17e7cb688af.

Identity proof: every level outside the allowed list is byte-identical at all delays and in Free mode ("PASS: every level outside the allowed list is byte-identical (9 allowed change(s))").

Bot clear rates, base -> HEAD, 60 runs per cell:

| Level | strong (30 ms) | medium (80 ms) | weak (250 ms) | deaths/run (80 ms) |
|---|---|---|---|---|
| 21 | 98% -> 100% | 83% -> 100% | 7% -> 100% | 0.0 |
| 22 | 87% -> 82% | 68% -> 62% | 23% -> 18% | 2.0 |
| 24 | 43% -> 100% | 72% -> 100% | 17% -> 100% | 0.1 |
| 25 | 45% -> 60% | 27% -> 15% | 7% -> 30% | 2.8 |
| 27 | 53% -> 78% | 48% -> 32% | 0% -> 3% | 2.5 |
| 29 | 97% -> 100% | 92% -> 100% | 62% -> 100% | 0.0 |
| 33 | 100% -> 100% | 75% -> 100% | 22% -> 100% | 0.0 |
| 37 | 75% -> 95% | 70% -> 55% | 18% -> 13% | 2.0 |
| 39 | 70% -> 100% | 38% -> 100% | 2% -> 100% | 0.0 |

The bot is not a human: compare levels with each other, not the raw numbers.

## Known issues - status

- Judgement, not a failing check: levels 24, 29, 33 and 39 are easy for the bots (100% at every delay, about 0 deaths). Their rows keep ONE other mechanic (moving anchors, a well, glass, mines) as the brief says, and the bots handle those cheaply; this is the same effect as wells levels 14 and 19. Not retuned further. 25 (boss): 60 / 15 / 30 against 45 / 27 / 7 before, 2.8 deaths/run, the boss gate is the killer, as before.
- Level 22 is in the changed list only because the mine banner and practice mines moved there from 21 (82 / 62 / 18 against 87 / 68 / 23).
- The brief's visual reference `pulse-anchor-portals-switches-demo-v2.html` was never available (not in the repo, its history or the sandbox), so `tools/reference/` was not created and the look follows the written description. Drop the file in and compare.
- Decoy pair (a ring into a laser): not built (optional in the brief).
- The deploy workflow fails on every push because GitHub Pages is not enabled for the repo (unrelated).

## Known issues to check in the final step (written during the build steps)

- The visual reference `pulse-anchor-portals-switches-demo-v2.html` was NOT available: it is not in the repo, its history or the sandbox, so it could not be copied into tools/reference/. Step 3 builds the look from the written description (two white rings, faint dotted link, ripples at entry and exit). Drop the file into tools/reference/ to compare.
- The game already has a global `Portal` (the Poki SDK adapter in 07-audio.js). The new code uses `portals`, `addPortal`, `portalHop`, `portalInit`, `portalRng` and never the name `Portal`.
