# Remix (Ascent 2) - progress

BASE_SHA: fa333747ad6f3d3278dbf05ed6213c8ec4d42886
(the commit just before "Remix 1/7": the last commit of the switches task, "Switches 6/6: progress file - step 6 done, verify green ...")

Verify workflow: `gh workflow run verify.yml -f task=remix` (reads this file for BASE_SHA and "Changed levels"; step 7 adds the `remix` task to tools/verify.js and the workflow's task list).

Brief: add the "Ascent 2" levels (41-50). Each level has ONE twist and at most two older mechanics. The twists are: shrinking anchors that vanish, fog (a visible circle around the ball), doubled wind (no wells, no portals). Each twist is introduced with a "NEW:" banner on an ease-off level, never on a boss. Build steps first (push after each), then one final verify step.

How the brief meets the working rules in CLAUDE.md ("never more than two mechanics per level; final boss 40 is the only exception"): every Ascent 2 level has the twist + AT MOST ONE older mechanic (two mechanics in total). The brief's "at most two older mechanics" is a ceiling, and the hard rule is stricter, so the hard rule wins. The boss gate is part of a boss level, not a mechanic (as in 35: switch + glass + boss gate).

## Changed levels

Changed levels: 41-50

Levels 1-40, every old bonus round (stages 3, 7, ... 51), the three dailies and Free mode must stay byte-identical. New stages (the map grows from 53 to 66 stages: levels 41-50 and the bonus rounds after 42, 45 and 48) cannot be "changed", they did not exist at BASE_SHA.

## The twists (design decisions)

| Twist | What it is | How it works | Table column |
|---|---|---|---|
| Shrinking anchors | A new anchor type `shrink` (pink). While the ball holds one it shrinks and, when it has shrunk away (`fuse` s of holding), it vanishes and lets the ball go. Latching again starts a new count (like the amber anchor, `crack` is reset by latch(), no change to latch / grab rules). | `a.fuse` (seconds) per anchor, from `SHRINK_PLAN[n].t` (default `CFG.SHRINK_T`). Tethered branch of `step()`: `crack += dt`, at `fuse` the anchor dies (`dead`, `anchorDied`) and `releaseTether(true)`. Never two in a row, never under a hazard (turned into a normal anchor). Own seeded RNG (`twistRng`). | `shrink` (chance per hop) |
| Fog | A visible circle around the ball. Anchors, shards, rails and the sky go dark outside it. Everything dangerous (lasers, rotors, mines, glass, wells, the Void, the boss gate) and the finish line are drawn ON TOP of the fog, so they are always visible. | Render only: no simulation change at all, so bots and look-ahead are unaffected. The radius is never below 320 px (a grabbable anchor is at most 260 px away) so an anchor you can grab is always visible. | `fog` (radius in px, 0 = none) |
| Doubled wind | The wind zones push twice as hard (`z.k = 2`, the field `flightStep()` and the planner already read). Marked "x2" and drawn with double arrows. Never with wells or portals. | Generator only: `gale` multiplier on every `gust` zone. | `gale` (multiplier, 0 = none; `wind` is the chance as before) |

Columns go at the END of `LEVEL_COLS` (`shrink`, `fog`, `gale`), 0 on every old row (step 6). The generator code uses `row.shrink > 0` etc., so `undefined` (daily row, Free mode, old rows before step 6) means off.

## Level plan (Ascent 2)

| Level | Role | Twist | Older mechanic |
|---|---|---|---|
| 41 | after final boss: INTRO shrink (NEW banner), alone, short | shrink | - |
| 42 | test | shrink | moving |
| 43 | after bonus: INTRO fog (NEW banner), alone, short | fog | - |
| 44 | test | fog | boost |
| 45 | BOSS | shrink | glass |
| 46 | after boss + bonus: INTRO doubled wind (NEW banner), alone, short | gale | wind (the twist itself) |
| 47 | test | gale | moving |
| 48 | test | fog | gate |
| 49 | after bonus: ease off | shrink | boost |
| 50 | BOSS (Ascent 2 finale) | gale | glass |

## Steps

| Step | Status | Commit | What |
|---|---|---|---|
| 1/7 | done (build only, nothing run) | 659ee14 | shrinking anchors: data + logic + generator + bots |
| 2/7 | done (build only, nothing run) | 6075a17 | shrinking anchors: rendering + effects |
| 3/7 | done (build only, nothing run) | fa525cb | doubled wind: generator + rendering |
| 4/7 | done (build only, nothing run) | 2b6e6c8 | fog: rendering |
| 5/7 | done (build only, nothing run) | 148b918 | NEW banners, hints, "ASCENT 2" labels |
| 6/7 | done (build only, nothing run) | 26a5436 | level schedule (columns, rows 41-50, plans, TOTAL_STAGES) |
| 7/7 | done, verify green | ac6a754 (+ CI snapshot d24a309) | verify (the only testing step) |

## Step 2 - what was built

Files: `public/js/07-audio.js`, `public/js/08-world.js`, `public/js/09-simulation.js`, `public/js/10-rendering.js`, this file.

- Look (`drawAnchor`): a shrinking anchor is pink; while the ball holds it, the ring, the white core and the glow shrink from 100% to `CFG.SHRINK_MIN` (20%) of their size. The full-size ring stays behind as a faint dotted outline (`DASH_SHRINK`), so the player sees it melting inside its own outline. While held, a countdown arc (r + 11) empties clockwise: white, then amber and flashing for the last 0.6 s (amber is only for warnings; reduced motion: steady, no flash). The visual size is `a.sk` (0..1, set from `crack / fuse` while held, eases back to 0 at 2.5 per second after a release), drawing only. Every other anchor gets `sc = 1`, so it is drawn exactly as before.
- Effects (`shrinkFx`): when it has vanished: a small white ring, 14 pink + 5 white motes, `Snd.vanish()` (new in 07-audio.js: a short falling tone and a soft puff). No blast, no shake, no damage. While held it sheds a pink mote now and then. Reduced motion: only the ring and the sound.
- The ring of the target look-ahead, the pulse and the glow code are unchanged; a dead shrinking anchor is removed by the existing `anchorDied` filter.

## Step 3 - what was built

Files: `public/js/08b-chunks.js`, `public/js/10-rendering.js`, this file.

- Generator (`playMove`, the `gust` move): when the row has `gale > 0` the zone gets `k = row.gale` (the table holds the multiplier, 2). `flightStep()` (`WIND_ACCEL * (z.k || 1)`) and `tools/planner.js` already read `z.k`, so the real ball, the target-ring look-ahead, the release hint and the bots all use the doubled push with no other change. The zone is built exactly as before otherwise (same two `gr()` calls in the same order), so every old level's zones are identical (no `k` field appears on them).
- The doubled wind does not change which levels get wind: the `wind` column still decides how many gust chunks a level has. Gale rows will have `well = 0` and `portal = 0` (step 6), as for every wind level.
- Intro level: `pickChunk()` uses the easy tier for gust chunks on the level that introduces `gale` (`introducedAt(n).includes('gale')`), and the first doubled zone sets `featAlt.gale` so the NEW banner (step 5) shows just before it. The teaching stretch is skipped for gale (see step 1).
- Look (`drawZone`): a doubled zone has twice the tint, 15 streaks instead of 9, 1.7x faster and 1.5x longer, two chevrons at each rail and a small "x2" tag under them. A normal zone is drawn exactly as before (same numbers).

## Step 4 - what was built

Files: `public/js/10-rendering.js`, this file.

- `drawFog(top, bot, left, right, R)`: one world-space radial gradient centred on the ball (`P.x`, `P.y`), fully clear out to 80% of the radius, half dark at 93%, 97% dark (`rgba(4,6,20)`) at the radius and beyond; one `fillRect` over the whole view (cheap on Low too, no glow used). The gradient is cached with `rad('fog', ...)` relative to the ball. The first 1.6 s of a level start with the circle opened up to 1.7x and close to the real size (not with reduced motion), so the player sees what it is.
- Draw order in `render()` on a fog level (`fogRadius() > 0`, never in the menu / map / bonus / daily / Free): rails, wind zones, shards, ANCHORS -> FOG -> finish line, Void, every barrier (lasers, glass, rotors, mines), boss gate, wells, portals, switches -> rope, ball, trail, particles. So the way up (anchors, shards, the target ring) is fogged, and everything dangerous is always visible at full strength, as are the finish line and the Void. On a clear level the order is exactly as before (`fogR` is 0, the old statements run in the old order).
- The radius comes from `fogRadius()` (08-world.js, step 1): the table's `fog` column in px, never below `CFG.FOG_MIN` = 320, which is above the grab reach (260) so any anchor the ball can grab is in the clear part.
- Nothing in the simulation, the planner or the look-ahead knows about fog, so bots are unaffected (they do not see the screen).

## Step 5 - what was built

Files: `public/js/01-config.js`, `public/js/09-simulation.js`, `public/js/10-rendering.js`, `public/js/11-ui.js`, `public/js/12-flow.js`, `index.html`, this file.

- `FEATURES` gets three entries with `twist: true`: `shrink` ("NEW: SHRINKING ANCHORS" / "Pink anchors melt away while you hold them"), `fog` ("NEW: FOG" / "You only see a circle around you"), `gale` ("NEW: DOUBLE WIND" / "Zones marked x2 push twice as hard"). The existing machinery shows each once per save, on the level `introducedAt()` says introduces it (the first table row with that column > 0, so 41, 43 and 46 after step 6: all ease-off levels, none a boss), when the player gets within 450 px of `featAlt[id]`. The banner's small head line says NEW TWIST for these (`showHazard(msg, sub, head)`; every older call is unchanged and still says NEW HAZARD). The level map's description uses the same entries ("NEW: SHRINKING ANCHORS").
  - shrink: `featAlt.shrink` comes from the teaching stretch (two safe practice anchors, step 1), so the banner shows at the start.
  - fog: `buildLevel()` sets `featAlt.fog = 365` on the intro level, the banner shows at once.
  - gale: `featAlt.gale` is set at the first doubled wind zone (step 3), so the banner shows about 450 px before the first gust.
- First-time hints (`twistHintOn(id)`, `twistIntro` set by `buildLevel()`, retired when the level is cleared: `save.seen.shrinkHint` / `fogHint` / `galeHint`, an open object so old saves load unchanged): shrink: the word MELTS over every pink anchor; fog: no marker (the dotted ring was removed; the fog and the NEW banner are enough). gale needs none: every doubled zone carries the x2 tag all the time.
- "Ascent 2" labels: `CFG.ASCENT2_FROM` = 41. Level start line "ASCENT 2 · <theme>" (levels 41+), the map's level title "ASCENT 2 · LEVEL n", and the map's sector label on level 41 "ASCENT 2 · SECTOR 9". The static "0 of 40 levels cleared" in `index.html` is now "0 of 50" (the script rewrites it from `LEVEL_TABLE.length` anyway).

## Step 6 - what was built

Files: `public/js/08a-levels.js`, `public/js/01-config.js`, `README.md`, this file.

- `'shrink', 'fog', 'gale'` appended at the END of `LEVEL_COLS`; every old row (1-40) got a trailing `0, 0, 0`. `DAILY_ROW_11` and the Free rows have no such keys (= off). Rows 41-50 are new (see the table below). `CFG.TOTAL_STAGES` 53 -> 66 (50 levels + 16 bonus rounds; the new bonus rounds follow levels 42, 45 and 48). Stages 0-52 are the same stages as before.
- `SHRINK_PLAN` (fuse in seconds): 41: 2.6, 42: 2.3, 45: 2.0, 49: 1.9.
- Mechanics per level (twist + at most one older; the boss gate is not counted): 41 shrink; 42 shrink + moving; 43 fog (420 px); 44 fog (380) + boost; 45 BOSS shrink + glass; 46 doubled wind (the `wind` column gives the gusts, `gale` = 2); 47 doubled wind + moving; 48 fog (340) + gate; 49 shrink + boost; 50 BOSS doubled wind + glass.
- Introductions on ease-off levels (`introducedAt()` = first row with the column > 0): shrink 41 (after the final boss), fog 43 (after a bonus round), gale 46 (after boss 45 and its bonus round). None is a boss. Levels 41, 43 and 46 are short (11000 / 11500 / 11500) and alone, with `tight` .15-.20 and Void speeds near level 31 / 21.
- Level table (len, gap, tight, v0 -> v1, then the used columns):

| Level | len | gap | tight | Void | used |
|---|---|---|---|---|---|
| 41 | 11000 | 200 | .15 | 48 -> 106 | shrink .35 |
| 42 | 15000 | 208 | .50 | 56 -> 124 | shrink .30, moving .20 |
| 43 | 11500 | 200 | .15 | 49 -> 108 | fog 420 |
| 44 | 15000 | 208 | .50 | 57 -> 128 | fog 380, boost .18 |
| 45 BOSS | 15000 | 212 | .60 | 59 -> 134 | shrink .30, glass .14 |
| 46 | 11500 | 200 | .20 | 49 -> 108 | wind .16, gale 2 |
| 47 | 15000 | 208 | .40 | 58 -> 130 | wind .20, gale 2, moving .18 |
| 48 | 15000 | 212 | .55 | 59 -> 132 | fog 340, gate .12 |
| 49 | 13000 | 204 | .35 | 54 -> 120 | shrink .30, boost .16 |
| 50 BOSS | 15000 | 214 | .45 | 60 -> 138 | wind .18, gale 2, glass .12 |

- Boss gates use the existing tier formula (`tier = floor(n / 5)`: 9 for level 45, 10 for 50): the sweep is a little faster and the gap wider than on level 40, as the formula already did between 35 and 40. Not changed.
- Expected to fail until step 7 refreshes it: `tools/test.js` compares every stage with `tools/layouts.json`, which has no entry for the 13 new stages (the `layouts-refresh.yml` workflow rewrites it, like in the earlier tasks).

## Step 7 - verify log (retune history)

- Run 1 (Verify, task=remix, HEAD 1b81733): unit-tests FAIL: my own test asserted `z.k === undefined` on old levels, but the teaching-stretch wind zones carry `k: 1` (test bug, fixed: undefined or 1).
- Full suite (layouts-refresh.yml runs tools/test.js): `test-switches` pinned "the switch column is the last column" (fixed: it is now followed by the three twist columns). Then `test-remix`: level 46 (the doubled-wind intro) generated only 1 wind zone at `wind` .16: too few gusts for an introduction. Retune: wind .16 -> .30 on 46 (easy gusts only on the intro), .20 -> .26 on 47, .18 -> .24 on 50.

- Run 2 (layouts-refresh.yml / tools/test.js, HEAD 148e7eb): schedule + shrink tests OK; `test-remix` section c failed with "planner present": test bug (the planner source was never loaded into the harness; fixed: `G(require('./planner'))` first). Deploy workflow fails at `actions/configure-pages@v5` (the build itself passes): a GitHub Pages setting, not game code; noted, not touched.

- Run 3 (Verify task=remix, run 50497041679, HEAD ac6a754): unit-tests PASS, byte-identity PASS (only levels 41-50 and the new bonus stages 55 / 59 / 63 differ from BASE_SHA; 13 allowed changes), bot-clear-rates PASS. Layout refresh (layouts-refresh.yml, run 50497550880): the whole tools/test.js suite PASS, CI committed tools/layouts.json as d24a309 (69 layouts identical to the snapshot afterwards).

Bot clear rates (60 runs, strong 30 ms / medium 80 ms / weak 250 ms, deaths per run at 80 ms):

| Level | strong | medium | weak | deaths |
|---|---|---|---|---|
| 41 | 100% | 100% | 100% | 0.0 |
| 42 | 100% | 100% | 100% | 0.0 |
| 43 | 100% | 100% | 100% | 0.0 |
| 44 | 100% | 100% | 100% | 0.0 |
| 45 BOSS | 97% | 55% | 30% | 2.1 |
| 46 | 100% | 100% | 100% | 0.0 |
| 47 | 100% | 100% | 100% | 0.0 |
| 48 | 97% | 82% | 18% | 1.3 |
| 49 | 100% | 100% | 100% | 0.1 |
| 50 BOSS | 85% | 85% | 85% | 1.4 |

Judgement: the three intro levels (41 / 43 / 46) are cleared 100% at every delay, so they are real ease-off levels. Boss 45 (strong 97 / medium 55 / weak 30) sits in the range of the earlier bosses (35: 100 / 77 / 52, 25: 60 / 15 / 30). No retune was needed after the one in run 2. Open for a person: level 50 is flat at 85% for every delay (a bot-limited spot, probably in the boss pocket, not a reaction-time one); level 48 weak is 18% (fog + gate cluster; the bots do not see the screen, so fog itself costs them nothing); fog and the doubled-wind look were not looked at on a real screen. Deploy (deploy.yml) fails at `actions/configure-pages@v5` on every run since before this task (the vite build step before it passes): a GitHub Pages setting, not touched.

## Known issues to check in the final step (written during the build steps)

- Step 1: `twistAnchorType()` rolls `twistRng` once per candidate hop and only converts plain anchors made by a `hop` / `gust` move; a hazard move (glass, gate, rotor, mine) turns a shrinking anchor directly below it back into a normal one (`playMove`). Shrinking anchors need `alt >= 300`. Check in step 7 that no shrink level has a hazard it cannot be solved around.
- Step 1: `tools/windows.js` still only flags `fragile` in its report; a shrinking anchor is not flagged there (cosmetic, only used for the window report).
- Step 3: doubled wind with the hardest gust chunk ('crosswinds', three gusts in a row) may be too much; the `tight` value of the gale rows keeps the hard tier rare (hard share = (tight - .25) * .8). Check the bot rates of 46, 47 and 50 in step 7.
- Step 4: fog was never looked at (no screenshot taken, by the working rules). Check in the final step that `tools/render-check.js` or the unit test renders a fog level on High and Low without errors; the look (how dark, how soft the edge) is a judgement call for a person.
- Step 5: after the last level (stage 65, level 50) the menu button reads "PLAY LEVEL 51" because `levelConfig(66)` keeps counting; the same already happened after level 40 / stage 52 before this task. Not changed here (a new end-of-game screen is out of scope); check what the player sees.
- Step 6: `tools/test-switches.js` has a `MECH` list of old columns (glass ... portal) to count mechanics on its own rows; it does not know shrink / fog / gale. Step 7 adds `tools/test-remix.js` with the Ascent 2 mechanic count and must not rely on that list.
- Step 6: the layouts of levels 41-50 were never generated (nothing run). Look for: a hazard directly after a shrinking anchor at the start of a level, a wind zone near the boss pocket on 50, a laser gate cluster in the fog on 48.
- Step 1: nothing was run (no syntax check either, by the working rules). `shrinkFx()` is a stub until step 2.

## Step 1 - what was built

Files: `public/js/01-config.js`, `public/js/08-world.js`, `public/js/08b-chunks.js`, `public/js/09-simulation.js`, `public/js/12-flow.js`, `tools/bot.js`, `tools/bot-free.js`, `tools/gap-search.js`, this file.

- `CFG.SHRINK_T` 2.4 (default fuse), `CFG.SHRINK_MIN` 0.2 (drawn size just before it vanishes, step 2), `CFG.FOG_MIN` 320 (smallest fog radius, step 4), `CFG.GALE_K` 2 (step 3).
- `ANCHOR_COL.shrink` pink `#ff7ad9` (std cyan, amber is a warning, purple sliders, green boost; pink is not used by anything else, red stays for lasers).
- `addAnchor(x, y, 'shrink')` gives the anchor a `fuse` (seconds) from `SHRINK_PLAN[cfg.n].t` or `CFG.SHRINK_T` (`shrinkFuse()`). No other anchor gets that field, so old layouts are unchanged.
- Twist RNG: `twistRng = mulberry32(hashStr('pulse-anchor:twist:' + cfg.n))`, re-seeded in `buildLevel()` (`twistInit()`); it never touches `gr()`. `twistAnchorType(type, move, row, alt)` (called in `playMove` just before `addAnchor`) returns `'shrink'` with chance `row.shrink`; `row.shrink` is undefined on every old row, so it returns the type untouched and rolls nothing.
- `anchorFuse(a)` (09-simulation.js): FRAGILE_T for an amber anchor, `a.fuse` for a shrinking one, 0 otherwise. In `step()` (tethered branch) a held shrinking anchor counts `crack` up; at its fuse it is `dead` + `anchorDied` and `releaseTether(true)` lets the ball go, exactly like the amber anchor's burn-out, without the blast, shake or damage. `latch()` is NOT changed (it already resets `crack`).
- Bots (`bot.js`, `bot-free.js`, `gap-search.js`): the "urgent, let go before it goes" test is generic now (`anchorFuse(P.anchor)`), so amber behaves as before and a shrinking anchor is released in time. The planner needs no change: it never plans on an anchor's life, and a shrinking anchor never sits under a hazard.
- Teaching stretch: the shrink intro keeps the normal "two safe practice anchors" (`genTeach('shrink')` makes shrinking anchors); fog and gale intro levels skip it (their banner and an easy level are the teaching).
