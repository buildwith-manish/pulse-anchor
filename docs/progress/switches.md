# Switches - progress

BASE_SHA: edb4d15009d83674b82c374b199c8d295d40eab2
(the commit just before "Switches 1/6": the last commit of the portals task, "Portals 6/6: progress file - step 6 done ...")

Verify workflow: `gh workflow run verify.yml -f task=switches` (reads this file for BASE_SHA and "Changed levels"; tools/verify.js maps task `switches` to docs/progress/switches.md).

## Changed levels

Changed levels: none yet (filled in step 5)

## Steps

| Step | Status | Commit | What |
|---|---|---|---|
| 1/6 | done (build only, nothing run) | see git log "Switches 1/6" | data + logic |
| 2/6 | not done | | look-ahead, planner, bots, generator |
| 3/6 | not done | | rendering |
| 4/6 | not done | | hint + NEW banner |
| 5/6 | not done | | level schedule |
| 6/6 | not done | | tools/test-switches.js, verify, retune |

## Step 1 - what was built

Files: `public/js/01-config.js`, `public/js/08-world.js`, `public/js/09-simulation.js`, `public/js/12-flow.js`, this file.

- `CFG.SWITCH_R` 17 (drawn half-size), `CFG.SWITCH_TOUCH` 28 (touch zone: ball centre closer than 28 + ball radius, so a generous 37 px; an orbit of radius 85..135 around an anchor reaches a switch placed 110 px from it), `CFG.SWITCH_T` 3.5 s (default duration), `CFG.SWITCH_WARN` 0.7 s (amber flash at the end, used by step 3).
- `switches[]` (08-world.js): `{ x, y, gateIds, duration, timer, seed, ft }`, empty by default. `addSwitch(x, y, gateIds, { duration })`. Own RNG `switchRng = mulberry32(hashStr('pulse-anchor:switches:' + cfg.n))`, re-seeded by `switchInit()` in `buildLevel()`; it never touches `gr()`. `switchSt = { placed, bossDone, gid }` is the placement state (step 2).
- Gates are `barriers` of kind `gate` that carry a `gid`; the boss gate is the id `'boss'`. `switchRem(gid)` = seconds the gate stays off (0 = on); `barrierOff(b)`, `bossOff()` are the helpers the collision code, the planner and the renderer use.
- `updateSwitches(dt)` (09-simulation.js), called from `step()` once per step, after the ball has moved and before every hazard test: the timer counts down by `dt` (GAME time, so pause and slow motion stretch it like everything else), then a touch in ANY state (the check does not look at `P.anchor`) sets `timer = duration`. Touching again while it runs refreshes it, so an orbit that passes the switch every turn keeps the gate open.
- While `timer > 0`: the laser branch of the collision loop skips the gate (no death, no skim reward), `bossHitTest()` returns false and the boss skim check is skipped.
- `relocate()` sets every timer to 0 (the gate is red again after a respawn / revive). `buildLevel()` resets `switches` and the RNG. `updateFx()` drops a switch once it is below the Void cut line.
- `switchFx(s, fresh)` is only a stub (`s.ft = time`) here; step 3 builds the look and the sound.
- No old level has switches: every loop is guarded by `switches.length`, so old levels are byte-identical (not run, to be proven in step 6).

## Known issues to check in the final step (written during the build steps)

- The visual reference `tools/reference/pulse-anchor-portals-switches-demo-v2.html` is NOT in the repo (same as for portals): it is not in the tree or its history, so the look follows the written description (gold diamond, dotted gold link, countdown ring, gate flashing amber at the end). Drop the file into tools/reference/ to compare.
- relocate() clears barriers within 260 px of the respawn point. A switch gate that is cleared that way is simply gone (the switch stays, harmless).
