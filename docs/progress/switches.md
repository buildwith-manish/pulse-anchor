# Switches - progress

BASE_SHA: edb4d15009d83674b82c374b199c8d295d40eab2
(the commit just before "Switches 1/6": the last commit of the portals task, "Portals 6/6: progress file - step 6 done ...")

Verify workflow: `gh workflow run verify.yml -f task=switches` (reads this file for BASE_SHA and "Changed levels"; tools/verify.js maps task `switches` to docs/progress/switches.md).

## Changed levels

Changed levels: 31, 34, 35, 37, 39, 40

| Level | Before | Now |
|---|---|---|
| 31 | boost run (after boss) | INTRO switches: alone, 11000 px (was 15000), switch on the first anchor's orbit, laser wall above it, 4.5 s; plus 2 more of the same later |
| 34 | laser maze (everything, with wind) | switch + moving anchors only, 4.2 s |
| 35 (boss) | everything incl. wind + boss gate | switch before the approach pocket opens the boss gate, plus glass only, 3.8 s, no wind |
| 37 | portal + laser gates | switch + one well, 3.5 s (portal and gates removed) |
| 39 | portal + mines | switch + one portal pair, 3.25 s (mines removed) |
| 40 (final boss) | everything incl. wind | switch (one ordinary + one that opens the boss gate) + one portal pair + moving anchors, low density, 3.0 s, no wind, no mines/spinners/gates/glass/fragile/boost |

Not changed (no switch): 32, 33, 36, 38 and every level before 31. Pattern: 31 puzzle, 32 reflex, 33 reflex, 34 puzzle, 35 boss, 36 reflex, 37 puzzle, 38 reflex, 39 puzzle, 40 final boss.

## Steps

| Step | Status | Commit | What |
|---|---|---|---|
| 1/6 | done (build only, nothing run) | 628ec59 | data + logic |
| 2/6 | done (build only, nothing run) | ebfd41e | look-ahead, planner, bots, generator |
| 3/6 | done (build only, nothing run) | 58b63a3 | rendering |
| 4/6 | done (build only, nothing run) | 4598ca3 | hint + NEW banner |
| 5/6 | done (build only, nothing run) | d3b56a1 | level schedule |
| 6/6 | done | 60a3bd5 (test + portals list), 4c0e01d (layout snapshot, CI) | tools/test-switches.js, verify green, snapshot refreshed |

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

## Step 5 - what was built

Files: `public/js/08a-levels.js`, this file.

- `'switch'` appended at the END of `LEVEL_COLS`; every old row got a trailing `0` (levels 1-40; `DAILY_ROW_11` has no switch key, `row.switch` is undefined there = no switch). Only rows 31, 34, 35, 37, 39, 40 have a value > 0 (the chance per section: .10 / .12 / .10 / .12 / .12 / .08).
- `SWITCH_PLAN`: timers shorten gradually: 31: 4.5 s, 34: 4.2, 35: 3.8, 37: 3.5, 39: 3.25, 40: 3.0. `n` = ordinary switch sections (31: first anchor + 2; 34: 3; 35: 0 + the boss one; 37: 2; 39: 2; 40: 1 + the boss one).
- `WELL_PLAN[37]` added (one well, K 1400, off 90). `PORTAL_PLAN[37]` removed (37 has no portal any more), `PORTAL_PLAN[39]` now `n: 1` (was 2, next to a switch), `PORTAL_PLAN[40]` added (`n: 1`).
- Mechanics per level (never more than two; 40 has three at low density): 31 switch; 34 switch + moving; 35 switch + glass (+ boss gate); 37 switch + well; 39 switch + portal; 40 switch + portal + moving. Never with wind (wind column 0 on every switch row). Level 40 has no well on purpose: `tools/test-wells.js` pins "only boss 15 has a well".
- The NEW banner and the hint come from `introducedAt()` (first row with `switch > 0`): level 31 only.
- Level 31 is shorter (11000) like the portal intro 21 (10500): a short, alone, easy intro.
- Tests that pin the old schedule and will need the new lists in step 6: `tools/test-portals.js` (planned list: 37 out, 40 in; 39 now has 1 pair), `tools/test-wells.js` (37 has a well now), and `tools/layouts.json` (refresh by CI for the changed levels).

## Step 6 - verify (the only testing step)

- Added `tools/test-switches.js` (8 sections: schedule, timer in game time, touch in any state, reset on respawn, boss gate, planner, rendering High/Low, hint + banner) and wired it into `tools/test.js`. `tools/test-portals.js` pins the portal schedule, so its list became 21, 24, 25, 27, 29, 33, 39, 40 (37 gave its portal to a switch + well, 40 got one). Nothing else needed a change.
- Verify workflow, `task=switches`, run 50492531565 (https://github.com/buildwith-manish/pulse-anchor/actions/runs/50492531565), on HEAD 60a3bd5: unit-tests PASS, byte-identity PASS, bot-clear-rates done. Byte-identity: 56 layouts + every level at 30 / 80 / 250 ms + Free mode compared with BASE_SHA; only 31, 34, 35, 37, 39, 40 differ (all allowed); every other level, every bonus round, the three dailies and Free mode are byte-identical.
- Layout snapshot refresh (`layouts-refresh.yml`, runs the whole `tools/test.js` suite first), run 50493617738 (https://github.com/buildwith-manish/pulse-anchor/actions/runs/50493617738): every test script green, `tools/layouts.json` rewritten for the six changed levels and committed by CI (4c0e01d).
- No retune was needed: the first run was green on everything, so there is no retune history. Levels were not touched after step 5.

Bot clear rates, base -> HEAD, 60 runs per cell:

| Level | strong (30 ms) | medium (80 ms) | weak (250 ms) | deaths/run (80 ms) |
|---|---|---|---|---|
| 31 | 98% -> 100% | 87% -> 100% | 22% -> 100% | 0.0 |
| 34 | 98% -> 100% | 62% -> 100% | 12% -> 100% | 0.0 |
| 35 | 55% -> 100% | 37% -> 77% | 2% -> 52% | 1.2 |
| 37 | 95% -> 100% | 55% -> 100% | 13% -> 97% | 0.0 |
| 39 | 100% -> 100% | 100% -> 100% | 100% -> 100% | 0.0 |
| 40 | 30% -> 92% | 17% -> 93% | 5% -> 83% | 0.7 |

The bot is not a human: compare levels with each other, not the raw numbers. Bots solve every switch level (the planner waits for the window), which is what step 2 asked for.

## Known issues - status

- Judgement, not a failing check: 31, 34, 37 and 39 are easy for the bots (100% at every delay, about 0 deaths). A bot only releases when the planner says the gate will be open on arrival, so a timer never kills it; the pressure is on a human, who has to release soon after the touch (timers 4.5 -> 3.25 s, amber flash at the end). Same effect as wells 14 / 19 and portals 24 / 29 / 33 / 39. Not retuned: the timer schedule is fixed by the brief and there is no human data. 40 (final boss) is 17% -> 93% for the medium bot because the old row (wind, mines, rotors, lasers, glass, amber, boost at once) is gone by design; if it should feel harder, raise `moving` or add a second portal pair first. 35 (boss): 100 / 77 / 52, 1.2 deaths per run: the boss gate is still the killer for a slow bot.
- The brief's visual reference `tools/reference/pulse-anchor-portals-switches-demo-v2.html` is not in the repo (as with portals), so the look follows the written description: gold diamond, dotted gold link, countdown ring, gate faint while off and amber for the last 0.7 s. Drop the file into tools/reference/ and compare.
- Not built (on purpose): no `tools/render-check.js` scene for switches (the test renders every state on High and Low without errors but nobody has looked at the pictures); no release-preview arc for the switch hint.
- The deploy workflow fails on every push because GitHub Pages is not enabled for the repo (unrelated).

## Known issues to check in the final step (written during the build steps) (written during the build steps)

- The visual reference `tools/reference/pulse-anchor-portals-switches-demo-v2.html` is NOT in the repo (same as for portals): it is not in the tree or its history, so the look follows the written description (gold diamond, dotted gold link, countdown ring, gate flashing amber at the end). Drop the file into tools/reference/ to compare.
- relocate() clears barriers within 260 px of the respawn point. A switch gate that is cleared that way is simply gone (the switch stays, harmless).
