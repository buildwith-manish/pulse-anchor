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
| 2/6 | done (build only, nothing run) | see git log "Switches 2/6" | look-ahead, planner, bots, generator |
| 3/6 | done (build only, nothing run) | see git log "Switches 3/6" | rendering |
| 4/6 | done (build only, nothing run) | see git log "Switches 4/6" | hint + NEW banner |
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

## Step 2 - what was built

Files: `tools/planner.js`, `tools/windows.js`, `public/js/08-world.js`, `public/js/08a-levels.js`, `public/js/12-flow.js`, this file.

- Look-ahead (target ring, release hint): nothing needed. They only pick anchors / run `flightStep()`, and a gate never changes where an anchor is.
- `planner.js` (shared by bot.js, bot-free.js, windows.js, gap-search): `hit()` skips a gate that has a `gid` when `gateOffAt(gid, u)` says it is off `u` seconds from now:
  - the real timer is still running: `s.timer - 0.15 > u`, or
  - the path being planned touches the switch first: `touch(x, y, u)` is called at every simulated step of `safeSwing()` and `safeRelease()` and remembers the planned touch time in `trig[i]`; the gate is then off for `duration - 0.15` s after it.
  So a plan that arrives after the window has ended is NOT safe, and a plan that touches the switch on the way and then crosses the gate in time is. `safeSwing()` / `safeRelease()` are thin wrappers that manage `trig` (a swing tried from inside a release plan works on a copy that is put back); with `switches.length === 0` they call the old bodies directly, so bots on every old level are unchanged. The boss gate is not modelled by the planner (it never was).
- Bots solve a switch level without a special case: the switch is always on the orbit of the anchor below its gate, so the orbit touches it, `safeRelease()` becomes true only when the gate will be off on arrival, and the bot releases then. A bot that is too slow (weak) lets the window run out and dies on the laser, like a human.
- `tools/windows.js` ignores gates that have a `gid` (a puzzle wall has no "window").
- Generator (08-world.js, "Switches" section), active only when the table row has `switch > 0` (column added in step 5; `row.switch` is undefined on every old row, so nothing changes for them): `switchPlan()`, `trySwitch()`, `switchSection()` (called after every normal section next to `wellSection` / `portalSection`: one roll of the row's chance against `switchRng`, a late section forces it), `switchBoss()` (boss levels: a new std anchor just before the approach pocket, switch on its orbit, linked to the boss gate, hooked in `genSegment` next to `portalBoss`), `switchFirst()` (intro: called by `buildLevel()`, the switch on the first anchor's orbit, the wall at y -365, the second anchor moved up to y -480).
  - Section shape: S (std anchor about 185 px above the last anchor, to one side) with the switch on its orbit (110 px away, down and slightly away from the side of the next anchor), a full-width laser wall (gap 0, `gid`) 185 px above S, a catch anchor C about 300 px above S on the far side, one gem. All numbers from `switchRng`; anchors are made with `addAnchor()` while `genRng` is swapped to `switchRng`.
  - The switch is on the orbit of an anchor the player takes first anyway; the puzzle is how long after the touch he releases (about half a turn plus the flight), never where the switch is.
  - `portalClear()` and `wellClear()` keep rings / wells / the new anchors away from switches (switch levels only).
- `SWITCH_PLAN` (08a-levels.js, empty for now): n / first / boss / dur / minAlt. The `switch` intro level is excluded from the teaching stretch (`teachQ`), like wells and portals.

## Step 3 - what was built

Files: `public/js/10-rendering.js`, `public/js/09-simulation.js`, `public/js/07-audio.js`, this file.

- `drawSwitches(top, bot)` (10-rendering.js), drawn after the portals and before the anchors, only on levels that have switches:
  - gold diamond (`#ffd24a`, pale core, white outline) that pulses gently while the gate is on; soft glow (High quality only);
  - faint dotted ring marking the touch zone while idle;
  - dotted gold link from the switch to each linked gate (dots drift toward the gate, brighter while the timer runs);
  - countdown ring: while the timer runs the diamond turns hollow and a ring around it empties clockwise from the top (gold, then amber and flashing for the last `SWITCH_WARN` = 0.7 s, the same moment the gate flashes);
  - a short flash/enlarge right after a touch.
- Gate (`drawGate` / new `drawGateOff`): while off, no beam is drawn at all (only a faint red dashed outline 12 px apart + dim pods), so it can never be taken for a live laser. For the last 0.7 s: amber band + line, flashing faster and faster. When the timer ends it is the normal red laser again, with a 0.35 s white-hot flash on top. A wall with no gap (every switch wall) gets its emitter pods at the lane rails instead of the middle (switch walls only: `gid` set; the old portal wall is drawn as before).
- Boss gate (`drawBoss`): while a switch holds it open: dimmed to 16%, label GATE OPEN in gold, amber flash and amber label in the last 0.7 s; the red edge pulse of the screen is off while it is open.
- Trigger: `switchFx(s, fresh)` (09-simulation.js, called by `updateSwitches()` for the real ball only): gold ring + white ring + 16 gold sparks at the switch, a gold ripple + sparks at every linked gate (boss gate included), `Snd.switchOn()` (new, 07-audio.js: rising click + two soft bells) and a haptic tick, all only when the gate was ON before the touch. A re-touch while the timer runs (an orbit passing the switch every turn) gives only a small ring, no sound.
- Quality / accessibility: Low = no glow. Reduced motion = no pulse, no dot drift, no ring rotation, no ripples or sparks, steady amber (no blink) at the end; the flash and the ring stay.
- Colours: gold only for the switch, its link and ring; amber only for the warning; red only for the live gate.
- `switchHintOn()` is a stub returning false (step 4).
- Not done: a `tools/render-check.js` scene for switches (step 6 only if needed).

## Step 4 - what was built

Files: `public/js/01-config.js`, `public/js/09-simulation.js`, this file.

- `FEATURES` gets `{ id: 'switch', msg: 'NEW: SWITCHES', sub: 'Touch gold to open the gate' }`. The existing machinery shows it once per save, on the level that `introducedAt()` says introduces it (the first table row with `switch > 0`, level 31 after step 5), when the player gets within 450 px of `featAlt.switch` (set by `switchFirst()` to 365 so it shows at the start). The level map's NEW label uses the same entry ("SWITCHES"). Nothing is shown on any other level; there is no teaching stretch (`teachQ` skips `switch`).
- Hint: `switchHintOn()` = intro level only, until the level has been cleared once (`save.seen.switchHint`, set by `markSwitchHintSeen()` next to the well and portal ones in `levelComplete()`; old saves load unchanged because `seen` is an open object). While on, `drawSwitches()` makes the diamond pulse twice as strong, draws the dotted link brighter and a small gold word TOUCH above the switch (only while the gate is on).
- Not built (on purpose): a release-preview arc like the portal one. A switch has nothing to predict; the banner, the pulse and the word are the whole hint.

## Known issues to check in the final step (written during the build steps)

- The visual reference `tools/reference/pulse-anchor-portals-switches-demo-v2.html` is NOT in the repo (same as for portals): it is not in the tree or its history, so the look follows the written description (gold diamond, dotted gold link, countdown ring, gate flashing amber at the end). Drop the file into tools/reference/ to compare.
- relocate() clears barriers within 260 px of the respawn point. A switch gate that is cleared that way is simply gone (the switch stays, harmless).
