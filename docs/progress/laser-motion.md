# Laser motion - progress

BASE_SHA: 3fe167a684fe1a21c9bf7f7bf9383007a54b7b51

Changed levels: 3, 4, 5, 6, 8, 9, 10, 11, 15, 18, 20, 22, 25, 27, 29, 30, 32, 35, 40, 42, 45, 48, 50

(Only levels with a gate. daily, bonus and free must stay byte-identical to BASE_SHA.)

Verify: `gh workflow run verify.yml -f task=laser-motion -f runs=30`, then `-f runs=60`, 300 for flagged levels.
New session: read this file, `gh run list --workflow verify.yml`, resume at the first step not marked done.
Only `node --check` runs locally. Commit "Laser motion N/6: <what>", `git pull --rebase origin main`, `git push origin main`.

## Precondition
Level beats: done and green. Run 50739156034 (74fec9d) success, 105 jobs, 15 skipped; later commits are docs only. Playtest sheet not filled in yet.

## Steps
| Step | Status | Commit |
|---|---|---|
| 1/6 audit, verify task, CI jobs | done (run 50740387113 green) | 23a488f |
| 2/6 motion core, live drawing and hit test, windows.js and bots | done (run 50742011510 green) | 16d7d63 |
| 3/6 beat grammar, scripts, schedule, caps | done behind `let MOTION_ON = false` (08b-beats.js, overrides in MOTION_SCRIPTS) | beda6f3..06b9c28 |
| 4/6 test-motion.js, CI complete, identity | in progress | |
| 5/6 verify loops, 300-run, hashes | in progress (643ecf0 tuned L10, 27, 32, 42, 50) | |
| 6/6 playtest sheet | not started | |

## Current state
- Run 50749430381 (643ecf0): only boss 30 (27%) and the level 50 rule that follows from it failed, plus `static 1`.
- `static 1` also failed on earlier runs: the layout snapshot ran with MOTION=1, and shard 1's tests were skipped.
- Geometry: a moving gate is 170 px below and 165 px above the line; SHUTTLE / ORBIT front-back half-range 35 px.
- tools/windows.js checks both anchors and fails if a moving line reaches a swing.
- Recorded exceptions: none.
- Switch stays OFF until a full run passes with it on; turning it on is its own commit.

## How gates work at BASE_SHA
- Built by `playMove('gate')` in 08b-chunks.js: barrier {kind 'gate', y, baseCx, cx, gap, amp, spd 1.2, ph, armT}. Gap = max(125, 175 - tight*45) + gateEase + gateExtra; beats set tight and gateExtra (08b-beats.js `beatRow`).
- Some gates ALREADY move: amp = 32 when tight > .35 (cx = baseCx + sin(time*1.2 + ph)*32, global clock). From the table, levels 3-8 never reach .35; level 9 (rating 3) and several later ones do.
- Simulated in 09-simulation.js step() (cx update, then armT warning, LASER_ARM_DIST 800), hit-tested there with cx / gap, drawn by drawGate (10-rendering.js) from the live barrier. Switch gates carry `gid`; portal walls have gap 0. Boss gate is separate (`boss`).
- tools/planner.js (bots) PREDICTS gates with the sway formula at time+u (two places): it needs one shared pure "gate position at time t" function.
- tools/windows.js: 6 phases over 6 s for swaying gates, flags on the MEDIAN, skips switch gates. Motion needs phases over each gate's full period and the WORST case.
- tools/level-hash.js hashes an explicit JS file list: a new motion file must be added to LEVEL_JS.

## Decisions
- PASS RULES = the ones CI enforces for Level beats (tools/level-rules-beats.js). Deviation from the brief's wording: its "level 50 lowest 80 ms rate" and block/sector rules a, d, e, f already fail at BASE_SHA
  (level 50 40% vs level 40 37%; see level-beats.md "Owner decision"), so rules a, d, e, f stay informational and rule 6 replaces "lowest".
- A gate without motion data keeps the old sway. A gate WITH motion data replaces it.
- Level 50: SLIDE only up to rating 2 (the fog / final boss rule wins over "STEP on 45, 48, 50").
- "First visible" = a fixed world distance below the gate, not the screen edge (screen height differs per device; determinism). MOTION.see = 520.
- A relocate after a lost life must reset gate clocks.

## Open items
- Levels 39 and 49 have no gates in the mix table.
- The pasted token is a CLASSIC PAT (repo, workflow), not fine-grained. `gh auth login` rejects it (no read:org), so it is used as GH_TOKEN from a mode-600 file outside the repo. REVOKE IT.

## Push log
- 1/6: pushed to main as 23a488f. Run 50740387113 (runs=30) green: 118 jobs success, 15 skipped.
- 2/6: pushed to main as a19e9d1 (ORBIT dwell test was wrong, fixed in d1a9b5a), then 16d7d63. Run 50742011510: 118 success, 15 skipped.

## Step 2 - what was done
- public/js/08d-motion.js (attachMotion, motionPose, updateGateMotion, reset, motionBand); step() and relocate() in 09-simulation.js; planner.js predicts moving gates; windows.js: worst phase of 24 over a full cycle, `--motion s1` preview; level-hash.js LEVEL_JS; tools/test-motion.js core checks.
- Half-ranges are shortened so the opening never exceeds the speed cap (e.g. SHUTTLE A: about 87 / 107 / 122 px instead of 90 / 140 / 180).
- Not done yet: reserved bands are only a function (motionBand); placement must use it in step 3. The band / windows / schedule checks of test-motion.js are step 4.

## Measured (window preview, run 50742011510, motion forced on existing gates, geometry unchanged)
- SLIDE rating 1: on most levels the lowest window is 300-400 ms. Levels 5, 18, 22, 29, 32, 42, 48, 50 have 1-2 gates at 0 ms: those gates need another beat, a wider gap or no motion.
- SHUTTLE rating 1: 0 ms on EVERY gate of every gate level. The line travels into the swing of the anchor below / above (orbit radius 85-135 px, anchors about 180 below and 125 above).
