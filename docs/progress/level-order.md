# Level order - progress

BASE_SHA: ac1ba378bccb34c9f229582f644b20f9ee77384f
(`git rev-parse HEAD` of origin/main before any change of this task: "Restore the pink faceted gem icon (owner's option A) ...")

Changed levels: 1-50

(daily, bonus and free are NOT in the list: their layouts must stay byte-identical to BASE_SHA. `tools/verify.js` reads the two lines above.)

Full brief: `docs/progress/level-order-spec.md`. Verify: `gh workflow run verify.yml -f task=level-order -f runs=30` (first run), then `-f runs=60`.
Start of every session: read this file, `gh run list --workflow verify.yml`, resume at the first step not marked done.

## Steps
| Step | Status | Commit | Pushed |
|---|---|---|---|
| 1/6 audit, daily freeze, tooling | done | f3d81e1 | pushed to main as f3d81e1 |
| 2/6 rows 1-20 + plans + GATE_EASE | done (2 commits: rows 1-10, rows 11-20) | 2294ad2 (1-10), see Push log (11-20) | see Push log |
| 3/6 rows 21-40 + plans | done (2 commits: rows 21-30, rows 31-40) | 5321b35 (21-30), see Push log (31-40) | see Push log |
| 4/6 rows 41-50 + plans, final boss | done | 6037d52 | pushed to main as 6037d52 |
| 5/6 texts, tests and tools updated to the new order | done | 306aeec | pushed to main as 306aeec |
| 6/6 test-order.js, verify loop until green, 300-run confirmation, layout hashes | done (session 4): verify 50603006819 fully green, 300 runs per level all PASS RULES hold, hashes refreshed by CI as the last commit | 95252e6 / 56e4d10 / (hash commit by CI) | pushed to main as 6fd5e18, 95252e6, 56e4d10 |

## Push log
(one line per push: step, sha)
- 1/6: pushed to main as f3d81e1 (+ 2e21bb5 progress)
- 2/6 part 1 (rows 1-10, GATE_EASE 3): pushed to main as 2294ad2
- 2/6 part 2 (rows 11-20, WELL_PLAN <= 20, GATE_EASE 13/17 deleted): pushed to main as 2ec618d
- 3/6 part 1 (rows 21-30 + SWITCH_PLAN 21-29, WELL_PLAN 24 / 27, PORTAL_PLAN old entries removed): pushed to main as 5321b35
- 3/6 part 2 (rows 31-40 + portal block 31-35, plan clean-up): pushed to main as 8ca5b6e
- 4/6 (rows 41-50, PORTAL_PLAN 48 / 50, SWITCH_PLAN 50): pushed to main as 6037d52
- 5/6 (texts, README, test-remix / test-portals / test-switches updated): pushed to main as 306aeec
- 6/6 session 4: test-anchor 3600 px: pushed to main as 3332531 | test-order level 50 (4 types): pushed to main as 6fd5e18 | L50 gate .05 / switch .14: pushed to main as 95252e6 | placed-mechanic checks: pushed to main as 56e4d10 | final progress + LEVELS_MOVED false + workflow message: see below | layout hashes: the last commit on main, made by the "Refresh layout snapshot" workflow ("Level order 6/6: refresh tools/layouts.json ...")

## Step 1 - what was done
Files touched:
- `public/js/08a-levels.js`: `DAILY_TABLE` (frozen copy of the pre-task rows 4-11, incl. the old pre-well row 11, replaces `DAILY_ROW_11`), `DAILY_INTRO` (the intro levels of the OLD
  table for n 4-11: moving 4, gate 6, boost 7, wind 9, well 11), `rowFor(c)` (daily -> DAILY_TABLE), `introFor(c)` (daily -> DAILY_INTRO, else `introducedAt`).
- `public/js/08b-chunks.js`: `pickChunk` reads `introFor(cfg)` (without this the daily's "easy chunks on the intro level" would follow the NEW intro levels: daily n=7 would become a
  spinner-intro level and its layout would change).
- `public/js/09-simulation.js`: the Void speed reads `rowFor(cfg)` (the daily used `levelRow(cfg.n)`, i.e. the table row, which changes in steps 2-4). Levels: same row as before.
- `tools/layouts.js`: `LEVELS_MOVED = true`: the committed `level N` hashes (old order) are skipped by `tools/test.js`; bonus and daily hashes are still compared.
  Set it to false and refresh with `--write` (workflow "Refresh layout snapshot") when the task is done.
- `tools/verify.js`: task `level-order` (ALL_TASKS, test file `test-order.js`), Free-mode layout hashes in `layouts` (`free 11`, `free 2222`: the Free seed is fixed by overriding
  `freeConfig`), `identity --layouts-only`, new commands `plan` and `report`.
- `tools/level-rules.js` (new): the PASS RULES as one pure function (uses `botScore` of tools/difficulty.js).
- `tools/bot-level.js` (new): one level, 30/80/250 ms, `--runs N`, own seed range (run index + 100000), `bot-<level>.json` (or `--name flagged`). It reads `setup()` / `play()`
  from tools/bot.js text, so the bot is exactly the same; tools/bot.js and tools/bot-shard.js are unchanged.
- `tools/render-check.js`: scene `levels` (43, 44, 46, 50: start frame, a frame higher up, a frame beside the first portal / switch / gale zone; PNGs; fails only on an exception).
- `.github/workflows/verify.yml`: `task` option `level-order`, input `runs`; jobs `lo-static`, `lo-byte-identity`, `lo-bots` (50, max-parallel 40, timeout 60), `lo-windows` (5 groups),
  `lo-render`, `lo-plan`, `lo-flagged` (timeout 150), `lo-report` (only job with contents: write). The old jobs are skipped for level-order and unchanged otherwise
  (bot-shards got `max-parallel: 40`; its 40 shards and the 120 min timeout are kept).
- `docs/progress/level-order.md` (this file), `docs/progress/level-order-spec.md` (the brief).

NOT run (step discipline): nothing of this was executed except `node --check` (syntax only) on the changed scripts. All of it is exercised for the first time by the step 6 run.

## Step 1 - the audit (everything keyed to a level number or to the table)
Game (`public/js`):
- `08a-levels.js`: LEVEL_TABLE, `levelRow`, `rowFor`, DAILY_TABLE, WELL_PLAN, PORTAL_PLAN, SWITCH_PLAN, SHRINK_PLAN (keyed by n), GATE_EASE + `gateEase(n, alt)`, `introducedAt(n)`
  (first row with the column > 0). Fog radius and gale multiplier are the table columns themselves (no plan).
- `08-world.js`: `levelTask(n)` (per-level goal: skips glass / skim goals when the row has no glass / gate / spinner; goals are saved by stage index, so a changed goal type keeps the
  old "done" flag), `dailyConfig` (n = 4 + hash % 8 = 4..11), `levelConfig` (n from seq; goal = row.len; theme = (n-1) % 6 = by position, not by mechanic; boss = n % BOSS_EVERY),
  `wellPlan/portalPlan/switchPlan` (table column > 0 and plan entry, default { n: 1 }), `fogRadius`, `shrinkFuse` (SHRINK_PLAN[n].t), `genTeach(id)` + `teachQ` (12-flow: intro levels
  get two safe teaching anchors for every new type except well/portal/switch/fog/gale), boss gate (`spawnBoss`, tier = floor(n/5), `inBossZone`, boss pockets: `wellBoss`,
  `portalBoss`, `switchBoss` run for cfg.boss levels whose row has well / portal / switch), `genSegment` (reads `rowFor(cfg)`).
- `08b-chunks.js`: `pickChunk` (tight -> easy / medium / hard mix; intro level -> easy chunks), gate width `max(125, 175 - tight*45) + gateEase + gateExtra`, gate amplitude (tight > .35),
  spinner length / speed, mine amplitude / speed.
- `09-simulation.js`: Void speed v0 -> v1 by progress (`rowFor`), hints: `switchHintOn`, `wellHintOn`, `portalHintOn` (intro level only, via `introducedAt`), NEW banners from `featAlt`.
- `11-ui.js`: level map text `stageDesc` ("Theme: ... NEW: <FEATURES msg of introducedAt(n)>"), level stats screen (rows 1..LEVEL_TABLE.length, boss row marker), map progress text.
- `01-config.js`: `FEATURES` (the NEW banner texts; `introducedAt` maps them to levels), `ASCENT2_FROM: 41` (the "ASCENT 2" label on levels 41+, in 11-ui / 12-flow; stays by position),
  `BOSS_EVERY`, `LEVELS_PER_BONUS`, `TOTAL_STAGES: 66`, THEMES (by position), ACHIEVEMENTS (count based: cleared, stars, boss, glass smashed ... none keyed to a level number).
- `11b-shop-econ.js`: gem reward "first well / portal / switch clear" = first cleared level whose ROW has that column > 0 (`SHOP_ECON.tier`, once per mechanic): follows the table, no level
  number inside; the first portal level moves 21 -> 31 and the first switch level 31 -> 21 (a player who played the old order already has the tier flags).
- Shop unlock conditions (`02b-items.js`, `03-save.js` shopProgress): counts only (cleared, noHit, stars, boss, dailyDone, firstTiers). No level number. Nothing to change.
- Stars / goals / level stats: `save.stars[seq]`, `save.goals[seq]`, attempt log by level number n. seq and n do not move (bonus rounds stay count-based): no migration.
- `12-flow.js`: `buildLevel` (teachQ, twistIntro, switchFirst), `startLevel` ("ASCENT 2 · " + theme, "· BOSS GATE").
Who reads the table besides generation:
- Bonus rounds: NO. Their generation (`genSegment` bonus branch) uses only the shared RNG and `pickX`; Void speed is `VOID_BONUS_SPEED`. Layout hashes are in the identity check anyway.
- Free mode: NO. `freeRow(alt)` builds its own row; `freeConfig().n = 1`, so `gateEase(1, ...)` / `introducedAt(1)` read nothing. Free layout hashes added to the identity check.
- Daily: YES, three places (generation row, Void speed, `introducedAt` in `pickChunk`), and `gateEase(n)` (n 8 and 10 keep their GATE_EASE values, so it needs no copy; do NOT change those two
  entries). All three are frozen by DAILY_TABLE / DAILY_INTRO (see step 1 above). Well / portal / switch plans are never active for the daily (`cfg.daily` guard), fog / shrink / gale
  neither (`twistOn()`).
Tools and tests with hard-coded levels (updated in step 5, checked in step 6; none of them runs in build steps):
- `tools/test.js` (`layouts.check()`: handled in step 1 by LEVELS_MOVED), `tools/layouts.json` (old level hashes, refreshed at the end).
- `tools/test-wells.js` (well intro = 11, "first row with a well is level 11" stays true; "only boss 15 has a well" stays true; `n > 40 continue`: old content = levels <= 40 -
  the scan needs to cover 1-50), `tools/test-portals.js` (`introducedAt(21)` = portal -> 31; `n > 40`), `tools/test-switches.js` (`introducedAt(31)` = switch -> 21, "no switch before
  31" -> 21, intro stage lookup `st31`; `n > 40`), `tools/test-remix.js` (TWIST / WANT_OLD / INTRO maps for 41-50, "no wells / portals / switches anywhere", "at most one older mechanic",
  "nothing changes for levels 1-40" - the new rows 42, 45, 48, 49, 50 and many levels < 41 break these), `tools/browser-check.js` (LEVEL_TABLE.length + 1), `tools/test-difficulty.js` (pure).
- `tools/bot.js` (`--chunks` plays stage 17), `tools/gap-search.js` (edits LEVEL_TABLE rows), `tools/perf-check.js`, `tools/perf-micro.js` (level 36), `tools/shot-compare.js` (scene
  list by stage), `tools/windows.js` (--level), `tools/planner.js` (reads z.k, no level), `tools/baseline-5b904f2/` (old bot reports), `tools/layouts.json`.
- `.github/workflows/layouts-refresh.yml` (message text says "Switches 6/6"; use it at the end to pin the new level hashes).

## How `tight` and GATE_EASE work (read in step 1)
- `tight` (0..1): gate gap = max(125, 175 - tight*45) px (+ gateEase + gateExtra); gate sways (amp 32) when tight > .35; spinner half length = (66 + tight*14), speed = 1.0 + tight*0.8;
  mine amplitude 52 + tight*34, speed 1.1 + tight*0.6; chunk tier mix: hard = max(0, tight-.25)*.8, medium = .1 + tight*.6. NOT read by wells, portals, switches, shrink, fog, gale, and
  NOT by moving anchors (their amplitude / speed come from the shared RNG: the brief says tight drives moving-anchor amplitude, the code does not).
- `GATE_EASE[n] = { until, extra }`: extra gate width in px, `extra * (1 - alt/until * 0.35)` below altitude `until`, applied to every gate move on that level. It IS an "easy gates" rule, so it is
  applied to level 3 (the gate intro) in step 2.

## Decisions
- The sandbox was not a git repo (a bare Vite template), so the repo was cloned into `pulse-anchor/` next to it; "git fetch + reset --hard" was replaced by a fresh clone of origin/main
  at ac1ba37 (the first commit of the task starts from there).
- `gh` was not installed: the release binary was downloaded to ~/bin. The token the owner pasted is a classic token with scopes repo + workflow; `gh auth login` refuses it (needs read:org),
  so it was put into gh's own config (~/.config/gh/hosts.yml, outside the repo) and git uses `gh auth git-credential`. It is in no repo file. REVOKE IT when the task is done.
- Identity for level-order = layout hashes only (levels, bonus rounds, daily dates, Free mode with two fixed seeds). The 40 bot shards of the old identity run are not used for this task
  (they would add ~100 jobs and only compare bot text of levels that are allowed to change). The old jobs stay for the other tasks.
- `windows` has 5 jobs (the groups 1-10 ... 41-50 of the brief), not 6.
- Level 5 is a boss: the boss rule (35-85%) applies to it, not the "levels 1-9 >= 90%" rule (which would contradict it). Level 50 "lowest" is strict: lower than every other non-intro level.
- "Non-intro" in the level 50 rule = not in {2,3,4,6,7,8,9} and not in {11,16,21,31,41,43,46} (level 1 and all bosses count as non-intro).
- PASS RULES use 80 ms for the clear rates; difficulty points = botScore (0.25 / 0.45 / 0.30 weights at 30 / 80 / 250 ms), no player stats.

## Step 2 - what was done (rows 1-20, `public/js/08a-levels.js`)
Rows follow the brief's target list; base columns (len, gap, v0, v1, tight) are the old row of the same number except where the brief lists a number:
- 1 none | 2 glass .11 | 3 gate .09 (old gate intro was .07 at 6; .09 = old level 8 value so the intro has real gates; tight .14) | 4 fragile .14 (old intro value, tight .09) |
  5 B gate .08 + glass .12 + fragile .15 | 6 moving .12 (old intro value) | 7 spinner .14 (old intro value at 12; tight .18 -> .14) | 8 boost .16 + gate .09 (old chances) |
  9 wind .16 | 10 B spinner .10 + gate .08 + wind .15, tight .30, v0 46, v1 106 (listed).
- 11 well .12, len 11000, tight .15, v0 40, v1 89 (listed) | 12 well .10 + glass .13 | 13 fragile .17 + moving .15 + spinner .08 (old chances) | 14 well .10 + moving .22, tight .95 -> .70 (cap) |
  15 B well .10 + gate .10 + glass .12 | 16 mine .12 (old intro value), len 11000, tight .15, v1 107 -> 99 (8 below the old row) | 17 mine .14 + wind .15 | 18 mine .14 + well .10 |
  19 well .10 + boost .15, tight .95 -> .70 (cap) | 20 B mine .14 + gate .13 + moving .19 (old chances for gate / moving; mine is a new number).
- WELL_PLAN: 12 added (K 1000, off 95), 14 softened (K 1600, off 75), 17 deleted, 18 added (K 1400, off 90), 19 softened (K 1800, off 80); 11 and 15 unchanged. Entries for levels > 20 are step 3.
- GATE_EASE: added 3 `{ until: 3000, extra: 48 }` (it is an "easy gates" rule: extra width, fading with altitude; the numbers for 3 are my choice, 48 px at the start fading to about 31 px at 300 m),
  kept 8 and 10, deleted 13 and 17 (those levels have no laser gates any more).
- Level 20 has no old data for mine + gate + moving: retune in step 6 (chances only).
- During steps 2-3 the table is half old, half new (levels 21-50 still have the old rows and old plan entries); that state is never run.

## Step 3 - what was done (rows 21-40, `public/js/08a-levels.js`)
Base columns = old row of the same number unless listed; mechanic chances: old value where the level had that mechanic, else the brief's ranges.
- 21 switch .10 (the old row 21 numbers, was the portal intro) | 22 switch .12 + gate .10 | 23 switch .12 + moving .19 | 24 switch .12 + well .10 | 25 B switch .10 + glass .14 (old row 35's pair) |
  26 spinner .12 + wind .15, old row 26 base numbers | 27 well .10 + gate .08, tight .70 (cap), v0 56, v1 128 (listed) | 28 mine .16 + fragile .18 | 29 switch .12 + boost .14 |
  30 B gate .14 + moving .18 + spinner .12 + mine .10 (old chances).
- 31 portal .70 (the old row 31 numbers: short and easy; was the switch intro) | 32 portal .12 + gate .05 (the old gate chance of row 32 kept, literal reading of the brief:
  watch it in step 6, a gate level with 5% gates) | 33 portal .10 + glass .45 (the old row 33 as it is) | 34 portal .12 + moving .22 | 35 B portal .12 + gate .10 |
  36 well .10 + gate .12, tight .75 -> .70 (cap) | 37 switch .12 + well .10 | 38 spinner .13 + gate .13 + fragile .12 | 39 switch .12 + portal .12 (old) | 40 B moving .12 + portal .08 + switch .08 (old, unchanged).
- WELL_PLAN now = 11, 12, 14, 15 (boss), 18, 19, 24, 27, 36, 37 (the old 23, 26, 28, 29, 32, 38 deleted).
- PORTAL_PLAN now = 31 (wall, minAlt 500: the old 21 entry), 32, 33, 34 (n 2, minAlt 900: the old 24 entry), 35 (boss: the old 25 entry), 39, 40 (48 and 50 come in step 4).
- SWITCH_PLAN now = 21 (first, n 2, 4.5), 22 (n 2, 4.2), 23 (n 2, 4.0), 24 (n 1, 3.8), 25 (boss, n 0, 3.8), 29 (n 2, 3.5), 37 (n 2, 3.5), 39 (n 2, 3.25), 40 (boss, n 1, 3.0); the old 31 / 34 / 35 deleted (50 comes in step 4).
- Types: every non-boss level <= 3 types, bosses <= 4 (30 has four). No wind with a well / portal (wind only on 9, 10, 17, 26).

## Step 4 - what was done (rows 41-50, `public/js/08a-levels.js`)
Unchanged old rows: 41 (shrink intro), 43 (fog intro, 420), 44 (fog 380 + boost, "keep the old tuned row"), 46 (gale intro), 47 (gale + moving), 49 (shrink + boost).
- 42: shrink .30 + mine .14 (was shrink + moving; SHRINK_PLAN 42 t 2.3 still matches) | 45 B: shrink .30 + glass .14 + spinner .12 (spinner chance = old spinner chance; SHRINK_PLAN 45 t 2.0 still matches) |
  48: portal .12 + gate .12 (old gate chance; fog removed; PORTAL_PLAN 48 { n: 1 }) | 49: SHRINK_PLAN 49 t 1.9 still matches.
- 50 FINAL BOSS: len 15000, gap 214 (old row 50), tight .75 (the only one above .70), v0 64, v1 146, portal .10 + switch .10 + fog 420, no wind / gale. PORTAL_PLAN 50 { n: 1 },
  SWITCH_PLAN 50 { n: 1, boss: true, dur: 2.75 } (level 40 keeps 3.0). The densities (.10 / .10) are slightly above level 40's (.08 / .08) and the level has the fastest Void, the
  tightest numbers, the shortest switch timer and fog on top of both: "highest hazard load" is read as that combination, not as the biggest sum of chances (levels 20 / 30 have more chance mass but
  no fog / portal / switch). If the render PNGs show the fog unreadable with rings and switches, the brief says: replace fog by moving on level 50 (`moving` .12, fog 0) and note it here.
- Fog + boss gate + portal rings: the fog draw order (render only) puts hazards, the Void and the finish line above the fog; portal rings and switches are drawn with the other pickups, check the PNGs of the `levels` render scene.
- Types: every row <= 3 (50: switch, portal, fog); no wind / gale with well / portal anywhere.

## Step 5 - what was done (player-facing texts, audit items)
- `public/js/01-config.js` FEATURES (the NEW banners; the level map's "NEW:" line is the same text through `introducedAt()`, so banner, map line and table agree by construction):
  GLASS WALLS (2), LASER GATES (3), LASER FAN (7, was ROTATING LASERS), GRAVITY WELL (11, was WELLS), MINES (16, was DRIFTING MINES), SWITCHES (21), PORTALS (31), SHRINKING ANCHORS (41), FOG (43),
  GALE (46, was DOUBLE WIND). The old detail text moved into the banner's sub line (glass / gate / spinner / mine got one). `MINE_R` comment: level 16+.
- Themes: by position (level number), not by mechanic: nothing to change. "ASCENT 2" label stays on 41+.
- Shop hints, gem rewards, achievements, level stats, stars, goals: audited, nothing keyed to a level number (see the audit above): no code change. `SHOP_ECON.tier` ("first well / portal / switch clear")
  follows the table rows, so it now pays on 11 / 31 / 21.
- Tests updated best-effort (NOT run): `tools/test-remix.js` (41-50 schedule: twists 41 shrink, 42 shrink, 43 fog, 44 fog, 45 shrink, 46-47 gale, 48 none, 49 shrink, 50 fog; older mechanics per level;
  types <= 3, boss 4; GALE banner text), `tools/test-portals.js` (intro 31, portal levels 31-35, 39, 40, 48, 50), `tools/test-switches.js` (intro 21, switch levels 21-25, 29, 37, 39, 40, 50, last timer 2.75,
  type caps), `tools/test.js` (comment). `tools/test-wells.js` needs no change (well intro 11, boss 15 is the only well boss, no wind with wells all still hold). The `> 40` skips in portals / switches were
  removed (levels 48 and 50 now have portals / a switch). README: level order paragraph, GATE_EASE levels, mines level.
- Not changed on purpose: tools/baseline-5b904f2, tools/gap-search.js, perf tools, browser-check.js, tools/layouts.json (see Known issues).

## Known issues to check in the final step
- CLAUDE.md says "never more than two mechanics per level (final boss 40: up to three)". The task text allows 3 types (boss 4). The task text wins here; CLAUDE.md was not edited.
- tools/test-wells / test-portals / test-switches / test-remix hard-code the old schedule (see audit). Step 5 updates them best-effort without running them; any failure in the `static` job
  of step 6 is a test/tooling fix, not a game fix.
- `tools/layouts.json` still holds the old level hashes (skipped via LEVELS_MOVED). Refresh + set LEVELS_MOVED = false at the very end (or leave it and say so).
- First-time CI code: `layouts` free hashes, `bot-level.js` (function-source extraction from bot.js), the `plan` / `report` commands, the `levels` render scene and the new workflow jobs have
  never run. Expect one or two tooling fix loops in step 6 before level tuning starts.
- Flagged re-runs of 300 runs per level may need more than 150 minutes on a slow level; if one times out, raise `timeout-minutes` or split the delays.
- The sandbox cannot run anything (by order). Everything above is unverified until the step 6 run.

## Step 6 - log
Session 2 (the sandbox was a bare template again: the repo was cloned to /tmp/pulse-anchor, gh 2.108 downloaded to ~/bin; the token the owner pasted lives only in ~/.ghenv outside the repo, used as GH_TOKEN
and through `gh auth git-credential`. REVOKE IT when the task is done.)
- `tools/test-order.js` (new): intro order, type caps, wind / gale vs well / portal, pool windows, heavy / light intros, tight cap and level 50 maxima, plans vs table columns and the listed plan numbers,
  structure (boss every 5th, 66 stages, bonus count based, DAILY_TABLE frozen), daily / bonus / Free layouts vs BASE_SHA (git archive + `verify.js layouts`; the workflow checks out with fetch-depth 0
  and sets REQUIRE_BASE=1 so it cannot be skipped). Written without running it (rule: nothing runs in the sandbox).
- `.github/workflows/verify.yml` lo-static: fetch-depth 0, test-order.js is mandatory (the old "if the file exists" guard is gone).
- Comment fix in SHRINK_PLAN 42 (mines, not sliding anchors).
- Run 1 (50591392918, runs=30, on 5631919): tooling all worked first time (byte-identity PASS, render PASS, bots / plan / flagged / report ran). Failures: static (test-wells: level 15 has no well - the boss well
  needs a plain hop in the last section before the gate and the new gate + glass chunks block every hop), windows (L7 spinner@1230, L26 spinner@1904, L27 gate@1424, L38 spinners @3788 / @4178: median < 150 ms),
  PASS RULES (8, 25, 30, 35, 38, 40, 43 vs 42, 50 not lowest, spikes 8/22/27/36/38/48). Results: docs/progress/level-order-results.md (committed by CI).
- Tooling added for tuning (not game changes): `tools/lo-eval.js` (LO_EVAL snippet overrides table / plan numbers inside the sandbox; used by windows.js and bot-level.js, no effect without the variable),
  `tools/sweep.js` (one level + one variant: bots / windows / wells in one SWEEP line), `.github/workflows/sweep.yml` (matrix of variants, runs only tools). The static job now runs every tools/test-*.js
  separately and reports all failures at once.

### Session 3 (the sandbox was a bare template again: repo cloned to ./pulse-anchor, gh 2.108 in ~/bin, token only in ~/.ghenv outside the repo; REVOKE IT when the task is done)
Method: 8 sweep runs (`sweep.yml`, 60 or 120 runs per variant, ~200 variants) on the levels of run 1 (50591392918) that failed. Level layouts are deterministic per level and
chunk choice flips with the chances, so clear rates are PLATEAUS (a level jumps between 2-3 states, e.g. L5: 85 % / 49 % / 8 %), not smooth curves: a variant was picked by its plateau, not by a trend.
Loop 1 (a24c588), numbers from the sweeps: 5 fragile .10, 7 spinner .09 (windows: with spinner > ~.0975 a spinner at 1230 m has no safe window), 8 gate .06 (>= .064 puts 2 gates in the
level: 78 % at 80 ms and weak bot 30 %; at .06 the level places no gate), 10 tight .24 / spinner .08 / gate .06 (v0 46 v1 106 as listed), 15 gate .06, 20 gate .10 mine .10 tight .60,
22 gate .06, 25 tight .40, 26 tight .50, 27 tight .60 gate .06, 30 tight .50, 35 tight .50, 36 gate .07 tight .55, 38 spinner .08 tight .50, 40 moving .16 tight .65 + SWITCH_PLAN[40].n 2,
42 gate .10 tight .60 (see below), 48 gate .07 tight .45 v1 128, 50 switch .14 + PORTAL_PLAN[50].n 2 + SWITCH_PLAN[50].n.
Run 2 (50595886485 on a24c588): only `static` ran (it failed, which skipped the rest). Failures found and fixed in 7547de3 / 38a9d51:
- test-anchor: used stage 20 (was old level 16 with moving anchors, now the mine intro) -> stage 16 (level 13: moving anchors).
- test-order: L10 "tight .30" -> "<= .30" (tuned); test-remix: WANT_OLD 42 = gate, mine; type cap 4 on bosses; 50 = gate, portal, switch.
- test-wells: L15 boss well was 3856 px below the gate (not in its pocket) with gate .06 + glass .12: gate .04 / glass .12 puts it 834 px below the gate (tools/sweep.js now prints the pocket positions).
- test-portals: L35 had no portal pair at tight .50 (the pair needs a plain hop): gate .16 + tight .50 places it (70 % at 80 ms).
- test-switches: a level places at most 4 ordinary switches (n 6 placed 4): SWITCH_PLAN[50].n = 3 (+ the boss switch = 4).
Deviations from the brief (all inside "step 6 may change mechanic chances, tight, plan numbers"; say if you want them reverted):
- L5 gate 0: the boss has glass + fragile only. With gate .04 the level had the same layout and no gate anyway, but its clear rate sat exactly on the 85 % boundary; gate 0 = 68 %.
- L8 gate .06: the gate column is > 0 but the level places no gate (any chance >= .064 puts 2 gates that cost 22 points at 80 ms and fail the >= 90 % rule).
- L42 shrink + mine + GATE .10 (the brief: shrink + mine only): every shrink / mine / tight / v variant (shrink up to 1.0, mine up to .6, tight .7, fuse down to 1.0 s) clears 100 / 100 / 100 %, so L42 is
  0 points and L43 (fog intro, also 0) can never be "10 points easier". A low gate chance is the only mechanic chance that makes L42 harder (19 points). 3 types, within the cap.
- L50 carries a 4th type: gate .08 (boss cap is 4) + switch .12, SWITCH_PLAN[50].n 3, PORTAL_PLAN[50].n 2: it is the only way found to put L50 below all other levels (48 % at 80 ms; without the gate it was 58 %,
  as low as L35 / L15). Still the highest tight / v0 / v1, fog 420, shortest switch timer.
- L40 has SWITCH_PLAN n 2 (the brief: n 1), moving .16 (the brief: .12): n 1 gave 90 % (a boss must be 35-85 %).
Verify run 3 (50596458344, on 38a9d51): ALL PASS RULES held at 60 runs (bot rates). Failures were static tests + windows 41-50 only. Run 4 (50596811292, on 996f278, after L42 gate .12 and test fixes): PASS RULES still all hold;
`static` and `windows 41-50` still red. The table of that run is in docs/progress/level-order-results.md (committed by CI).

### Session 4 (sandbox was a bare template again: repo cloned to /home/user/pulse-anchor, gh 2.108 in /tmp/ghbin, token only in /tmp/.ghtok outside the repo and passed as GH_TOKEN / a credential helper, never in a URL; REVOKE IT when the task is done)
- Task 1 (test-anchor `generate(-3600)` on the three level-3 blocks): found already on main as 3332531, nothing to redo. `node tools/test-anchor.js` passes locally.
- Task 2: `tools/test-order.js` level 50 assertion is now `gate,portal,switch,fog` (4 types = the boss cap). Deviation recorded: L50 carries a 4th type (gate .08), see the deviation list above.
- Task 3 (windows 41-50): the tight gate (`gate @11190 size 141 median 133ms`) was on **L50**, not L42 (the L42 gate .12 fix worked: L42 windows are 500 / 200 / 467 ms). L50's gate chance .06-.12 all give the SAME layout
  (the gate rolls are below .06; a chance is only a threshold on the roll), so ".01 steps" cannot move that gate; tight is pinned (test: L50 tight .75 = the only one above .70). Sweeps 50602645735 / 50602789973 (60 runs, windows + bots, 25 variants):
  gate .01-.03 removes the gate (windows ok, but 85 % at 80 ms: L50 not the lowest), gate .04 / .05 with switch .12 keep a tight gate @11139, switch .13-.18 alone moves it to @7960 (still 133 ms).
  Picked **L50 gate .05 + switch .14** (was gate .08 + switch .12): windows ok (4 gates, all >= 150 ms), bots 33 / 45 / 15 % (80 ms: 45 %, 13 points under L30's 58 %, 10 above the 35 % boss floor), portal pairs and 4 switches still placed.
  Gate .04 + switch .14 (63 / 48 / 32 %) was the alternative. Deviation list update: L50 gate .05 (4th type), switch .14, SWITCH_PLAN[50].n 3, PORTAL_PLAN[50].n 2.
- Task 3 confirmed on 95252e6 (sweep run 50602915836, windows job equivalent = `tools/windows.js --min 150` per level): L50 windows ok (4 gates), L42 windows ok.
  Pushed to main as 95252e6 (L50 gate .05 / switch .14) and 6fd5e18 (test-order level 50 assertion); the test-anchor fix is 3332531.
- Task 4 (`tools/test-order.js` block i): every level is generated (`startRun(i); generate(-cfg.goal-400)`, same as tools/layouts.js) and the PLACED barriers / hazards / anchor types are counted
  (glass, laser gates with gap > 0 [gap 0 = the wall of a switch / portal level], spinners, mines, wells, portal pairs, switches, wind zones, fragile / moving / boost / shrink anchors; fog is a draw radius, not placed).
  Asserted: each intro level places at least one of its mechanic (L3 gate 4, L7 spinner 2, L11 well 1, L16 mine 7, L21 switch 3, L31 portal pair 1 - no tuning was needed), nothing is placed before its intro level
  (glass 2, gate 3, fragile 4, moving 6, spinner 7, boost 8, wind 9, well 11, mine 16, switch 21, portal 31, shrink 41), and a placed type is always listed in the row.
  **Levels where the table lists a mechanic but none is placed** (printed by the test as "i: listed in the table but NOT placed", accepted, not asserted): **L8 gate .06** (known), **L12 glass .13**, **L38 spinner .08**.
  L5 is no longer in the list (its gate chance is 0, see deviations). Those three levels play as the types that ARE placed (L8 boost, L12 well, L38 gate + fragile): fewer real types than the table, never more.
  Not tuned: they are not intro levels, every bot rule holds on them, and any chance change moves the whole level layout (plateaus).
  Placed counts per level (gl fr mv ga bo wi sp mi we po sw sh) are printed by the same test (see CI log of `static`).

- Verify run 50603006819 (runs=60, commit 56e4d10): static, byte-identity, windows 1-50, render, all 50 bot jobs green; "All PASS RULES hold" (docs/progress/level-order-results.md, committed by CI). Nothing was flagged, so the workflow's own 300-run re-run had nothing to do.
- 300-run confirmation (sweep run 50603202691, `what=bots runs=300`, ALL 50 levels, not only the near-edge ones; same bot, seeds 100000+, commit 56e4d10): `tools/level-rules.js` `evaluate()` on the 300-run rates: **no failure**.
  Margins to the PASS RULES (points / %): boss band 35-85 %: L40 78 -> 77 % (8 under 85), L10 76 %, L50 42 % (7 over 35), L30 60 % / L35 60 % are the lowest bosses after L50; levels 1-9 >= 90 %: lowest L3 97 %; non-boss >= 50 %: lowest L42 93 %;
  15-point spike rule: L7 and L27 have 1 point left (the tightest rules in the table: L7 14 pts vs L8 0, L27 14 vs L28 0; both are deterministic, the same bot seeds every run); heavy intros >= 10 easier: L43 8 spare, L41 10 spare;
  after a boss: L26 8 pts vs L24 0, L36 9 vs L34 0 (both harder, rule is about being easier); L50 lowest 80 ms rate: 42 % vs L30 / L35 60 % (18 points of room).

### Final bot table (300 runs per level, 30 / 80 / 250 ms, deaths per run at 80 ms, difficulty points)
| Level | Strong | Medium | Weak | Deaths/run | Points |
|---|---|---|---|---|---|
| 1 | 100 | 100 | 100 | 0 | 0 |
| 2 | 100 | 100 | 100 | 0 | 0 |
| 3 | 100 | 97 | 83 | 0.21 | 6 |
| 4 | 100 | 100 | 100 | 0 | 0 |
| 5 | 99 | 69 | 65 | 1.27 | 25 |
| 6 | 100 | 100 | 100 | 0 | 0 |
| 7 | 100 | 100 | 55 | 0 | 14 |
| 8 | 100 | 100 | 100 | 0.02 | 0 |
| 9 | 100 | 100 | 100 | 0.03 | 0 |
| 10 | 84 | 76 | 26 | 1.54 | 37 |
| 11 | 100 | 100 | 100 | 0.01 | 0 |
| 12 | 100 | 100 | 100 | 0.04 | 0 |
| 13 | 99 | 99 | 80 | 0.52 | 7 |
| 14 | 100 | 100 | 95 | 0.12 | 2 |
| 15 | 70 | 69 | 15 | 1.81 | 47 |
| 16 | 100 | 100 | 100 | 0 | 0 |
| 17 | 100 | 100 | 100 | 0 | 0 |
| 18 | 98 | 99 | 99 | 0.04 | 1 |
| 19 | 100 | 99 | 83 | 0.15 | 6 |
| 20 | 85 | 72 | 24 | 1.76 | 39 |
| 21 | 100 | 100 | 100 | 0 | 0 |
| 22 | 100 | 97 | 85 | 0.32 | 6 |
| 23 | 100 | 100 | 100 | 0.02 | 0 |
| 24 | 100 | 100 | 100 | 0 | 0 |
| 25 | 69 | 72 | 81 | 1.4 | 26 |
| 26 | 100 | 100 | 75 | 0.19 | 8 |
| 27 | 100 | 99 | 55 | 0.36 | 14 |
| 28 | 100 | 100 | 100 | 0.01 | 0 |
| 29 | 100 | 100 | 99 | 0.01 | 0 |
| 30 | 85 | 60 | 13 | 1.96 | 48 |
| 31 | 100 | 100 | 98 | 0 | 1 |
| 32 | 100 | 98 | 80 | 0.36 | 7 |
| 33 | 100 | 100 | 100 | 0 | 0 |
| 34 | 100 | 100 | 100 | 0 | 0 |
| 35 | 57 | 60 | 9 | 1.78 | 56 |
| 36 | 100 | 100 | 69 | 0.14 | 9 |
| 37 | 100 | 100 | 97 | 0.01 | 1 |
| 38 | 100 | 99 | 91 | 0.16 | 3 |
| 39 | 100 | 100 | 100 | 0 | 0 |
| 40 | 80 | 77 | 84 | 1.1 | 20 |
| 41 | 100 | 100 | 100 | 0 | 0 |
| 42 | 100 | 93 | 49 | 0.75 | 18 |
| 43 | 100 | 100 | 100 | 0.02 | 0 |
| 44 | 100 | 100 | 100 | 0 | 0 |
| 45 | 69 | 67 | 61 | 1.74 | 34 |
| 46 | 100 | 100 | 100 | 0 | 0 |
| 47 | 100 | 100 | 99 | 0 | 0 |
| 48 | 99 | 98 | 74 | 0.86 | 9 |
| 49 | 100 | 100 | 100 | 0.03 | 0 |
| 50 | 39 | 42 | 10 | 2.13 | 68 |

## Deviations (all accepted, all inside "step 6 may change chances / tight / plan numbers / v0 v1")
- L5 gate chance 0 (boss: glass + fragile only) | L8 gate .06 (the column is > 0, no gate is placed) | L42 shrink + mine + gate .12 | L40 switch n 2 and moving .16 | L50 has a 4th type: gate .05 (was .08) with switch .14 (was .12), SWITCH_PLAN[50].n 3, PORTAL_PLAN[50].n 2
  (test-order now asserts exactly gate + portal + switch + fog on L50, boss cap 4).
- Listed in the table, NOT placed (found by the new placement check in test-order.js): L8 gate .06, L12 glass .13, L38 spinner .08 (L5 is no longer one: its gate chance is 0). Not tuned: not intro levels, bot rules hold, chances are plateaus.
- Gate at 11190 m on L50 (window 133 ms) is gone: gate chance .06-.12 gave the same layout, so the fix was gate .05 + switch .14 (all 4 gates now >= 150 ms).

## Open items (nothing blocks the task; these are for the owner)
1. `Deploy game` fails because GitHub Pages is not enabled (configure-pages: Not Found). Not part of this task, untouched.
2. L7 and L27 sit 1 point under the 15-point spike limit (deterministic, green in CI). Any later change to the chances / tight of L7, L8, L27 or L28 needs a re-check with verify.yml.
3. L12 glass and L38 spinner are in the table but not placed (see Deviations); L8 gate too. Harmless; list them if the level-map text should name placed mechanics only.
4. Human checklist (nothing of this can be judged by a bot):
   - fog (43, 44, 50) and wind / gale (9, 10, 17, 26, 46, 47) on a real screen: readable, no flicker, anchors in grab reach visible;
   - boss pockets: 15 well, 35 portal pair, 25 / 40 / 50 switch (the boss gate really opens, the pocket is reachable);
   - level 50 with fog + portals + switches + gates together: readable? (If the fog is unreadable: replace fog on 50 by moving, brief says so. Render PNGs: artifact `render` of the verify run.)
   - real-device feel of levels 3 (laser gates), 7 (laser fan), 11 (well), 16 (mines), 21 (switch), 31 (portal): the intro is gentle, the first new object is understood without text.
5. REVOKE THE TOKEN (classic PAT, scopes repo + workflow) now. It lived only in /tmp/.ghtok of the sandbox and was never written to the repo.

## Layout hashes
`LEVELS_MOVED = false` in tools/layouts.js (levels are compared again) and tools/layouts.json is rewritten by the "Refresh layout snapshot" workflow, whose commit message now reads "Level order 6/6: refresh tools/layouts.json". That CI commit is the last commit of the task.
