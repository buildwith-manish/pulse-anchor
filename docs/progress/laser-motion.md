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
| 3/6 beat grammar, scripts, schedule, caps | tried (8100af0), REVERTED (895ab3a); see below | - |
| 4/6 test-motion.js, CI complete, identity | not started | |
| 5/6 verify loops, 300-run, hashes | not started | |
| 6/6 playtest sheet | not started | |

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
- SHUTTLE risk: the gate move has anchors about 180 px below and 125 px above the line, hops are about 190-260 px. A = 140 / 180 with a reserved band needs anchors 300-400 px apart, likely out of reach without changing movement (not allowed). Measure in step 2; expect smaller A.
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

## Step 3 attempt (8100af0, reverted by 895ab3a)
- Built: suffixes s h o t and ^, scripts for the gate levels, `gateM` move (line 220 below, anchor 130 above), ORBIT keeps 0.5 of the front-back travel, placement / first-meeting checks in test-motion.js. All of it is in commit 8100af0 (reuse it).
- Run 50744475568 failed: windows 16-50 had gates with 0 ms in some phases (L20, L22 h2; L32 o3; L29 s3; L48 t3), test-beats failed (beats-lint, static 1 and 2; details not read), report red.
- The moving gates were live for a few minutes. Revert verified: run 50745097295 green, bot table identical, game files identical to 16d7d63.
- Cause (likely): the swing (rope 85-135 px) reaches a moving line when the opening or the line has moved away. The spacing sweep only latched the anchor BELOW the gate, never the one ABOVE, and used gap 210 (real gates go down to about 149).
- windows.js also only latches the anchor below: extend it to the anchor above each moving gate BEFORE any level uses motion, or it can pass an unfair gate.

## Next step (3/6) - resume here
1. windows.js: check both anchors of a moving gate.
2. Sweep again with both anchors and the real minimum gap: spacing below / above of about 180-250, smaller travel. Moves must still fit a beat cell (about 1106 px; three tall gates may not: use fewer gates per motion beat).
3. Add an error annotation to the static / beats-lint jobs (job logs cannot be downloaded from the sandbox), then re-apply 8100af0 and get it green on a CI run BEFORE it reaches main if the owner allows a branch; today the brief forbids branches, so run the checks with the levels' motion behind a CI-only switch.
