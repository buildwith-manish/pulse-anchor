# Level beats - progress

BASE_SHA: ad56579ebb6babd778172d764945cb790cf3f70f
(`git rev-parse HEAD` of origin/main before any change of this task: "Accessibility: reduced-motion setting ...")

Changed levels: 1-50

(daily, bonus and free are NOT in the list: their layouts must stay byte-identical to BASE_SHA. `tools/verify.js` reads the two lines above.)

Verify: `gh workflow run verify.yml -f task=level-beats -f runs=30` (first run), then `-f runs=60`, 300 for flagged levels.
Start of every session: read this file, `gh run list --workflow verify.yml`, resume at the first step not marked done.
Commit message: "Level beats N/8: <what>". Work on main, `git pull --rebase origin main`, `git push origin main`, no force-push.

## Steps
| Step | Status | Commit | Pushed |
|---|---|---|---|
| 1/8 audit, mix table, plan tables, verify task | done (see "Step 1") | 0182e6c | pushed to main as 0182e6c |
| 2/8 08b-beats.js: parser, sequencer, switch, beats G L F M S B W (+R, FIN), scripts 1-10 | done (the library also already has Wl Mi Sw P Sh Fg Ga, BOSS: step 3 only has to script and tune them) | see Push log | see Push log |
| 3/8 beats Wl Mi Sw P Sh Fg Ga, pairs, BOSS, first meetings, shard lines, scripts 11-25 | done except shard lines (Open items 3a) | 5435738 | pushed to main as 5435738 |
| 4/8 scripts 26-50, lengths from the time plan, goals / stars / rewards | done (stars / rewards need no change, see Step 1 list) | d0865a8 | pushed to main as d0865a8 |
| 5/8 texts and stats, tools/level-strip.js, docs/levels.md | done (mix hint b27e637; docs/levels.md regenerated in e53f6ef) | e53f6ef | pushed to main as e53f6ef |
| 6/8 tools/test-beats.js (+ test-order.js) | done (07b44d5; identity pin, session 8) | 07b44d5 | pushed to main as 07b44d5 |
| 7/8 verify loops, 300-run confirmation, layout hashes | done (run 50738684158; LEVELS_MOVED = false) | 74fec9d | pushed to main as 74fec9d |
| 8/8 human playtest sheet | done (sheet written, not filled in) | 3bce55c | pushed to main as 3bce55c |

## Push log
(one line per push: step, sha)
- 1/8: pushed to main as 0182e6c. Verify run 50627038641 (runs=30): job `byte-identity` PASS (50 levels may differ; bonus rounds, 3 dailies, 2 Free seeds identical to BASE_SHA); `static` red as announced.
- 2/8: pushed to main as 1df0f78
- 3/8: pushed to main as 5435738
- 4/8: pushed to main as d0865a8
- 7/8 first loop: verify run 50628422852 (runs=30, commit d0865a8): result below; no tuning commit yet

## Session 2 (log)
- New clone, gh 2.63.2 in ~/bin, token again only in ~/.config/gh/hosts.yml (mode 600) + a credential helper (~/bin/git-cred); not in the repo. REVOKE IT at the end.
- The sector mix table of this session's brief was compared with LEVEL_TABLE: it is identical to the table applied in session 1 (see "Step 1 - mix table applied"); the same table is now the data MIX in tools/test-order.js, which asserts every level's type set,
  no repeated mix, the return windows (light 7 / wind 10 / heavy 12), sector bosses (20 well, 30 switch, 40 portal, 45 shrink, 50 four types). Nothing else changed in the table.
- Loop 2 (commit 2d83bb8, run 50634842290) is recorded below under "Verify loop 2" (it was not written down in session 1).
- Engine fix: shrink beats were dice (chance per hop, Sh1 often had no shrinking anchor): now EXACTLY `rating` shrinking anchors per Sh beat, never adjacent, none with a hazard 330 px above (08b-beats.js).
- The four old tests (test-wells / test-portals / test-switches / test-remix) and test-order now encode the beat-engine mix and counts (one well / portal pair / switch per Wl / P / Sw beat, +1 boss portal / switch from the old boss approach);
  tools/test.js length cap 22000. `node tools/test.js` and every tools/test-*.js are green locally, so the `static` job should be green.

## Session 3 (log)
- Precondition re-checked: level-order done and green (step 6/6, hashes refreshed). The brief of this session repeats the sector mix table; it was compared with LEVEL_TABLE / MIX in tools/test-order.js and is IDENTICAL to the table applied in session 1 and asserted since session 2 (no table change; recorded here as asked).
- New clone not needed (repo already at 78cf626); gh 2.63.2 in ~/bin; the pasted classic PAT is only in ~/.config/gh/hosts.yml (mode 600) + `gh auth git-credential`; in no repo file. REVOKE IT at the end.
- Finding: in this sandbox the job LOGS cannot be downloaded (`gh run view --log-failed` and the logs API both fail: blob hosts are not reachable), but run / job lists, check-run annotations and pushes work. So the windows job now also writes its findings (level, laser, median window) into one `::error title=tight windows` annotation (read with `gh api repos/.../check-runs/<job id>/annotations`).
  The bot results are read from docs/progress/level-beats-results.md (committed by CI), which needs no logs.
- verify.yml: new input `windows_only` (yes = only the 5 windows jobs run, ~15 s) for window fixes, as the brief asks.

- Windows loops (windows_only runs, 15 s each, findings read from annotations): loop 1 (7 lasers < 150 ms, all rotors, 133 ms medians) -> rotor speed factors and rating-3 blade shorter -> S3 = rotor, hop, rotor -> first rotor of S2 / S3 at offset 105 -> levels 3-9 rotors slower: run 50641241991 GREEN in all 5 groups (commit 564d0ab).
  Values now in 08b-beats.js: BEAT_EASE spin factor [r1, r2, r3] = levels 3-9 [.66 .62 .62], 10-20 [.62 .68 .74], 21-35 and 36+ [.74 .74 .74]; BEAT_SPIN_LEN (blade length factor) [1, .88, .8]; S unit = [spin 110] | [spin 105, hop -100, spin 110] | [spin 105, hop -100, spin -110].
  Finding: a window is not a function of speed alone: the first rotor of a pair (hub in the flight path, dx 120-130) was the weak spot, the offset fix cured 3 of 4 remaining.
- Verify loop 2 (run 50641301383, commit 564d0ab, runs 30): old PASS RULES down to 4 failures (boss 5 too easy 90%, spikes 13>14 and 27>28, final boss not lowest). Loop 3 (run 50642161225, commit e1e9572, runs 60): 3 failures (7>8 by 18, 37>38 by 18, final boss 55% not lowest: 10 41, 15 49, 25 52, 40 39, 45 53).
  Tuning applied: row 5 tight .21 -> .30, v1 96 -> 100; row 10 tight .24 -> .20, v0 46 -> 44, v1 106 -> 100; row 15 v0 52 -> 50, v1 115 -> 110; row 40 v0 62 -> 60, v1 141 -> 135; row 50 v0 64 -> 70, v1 146 -> 152 (the +6 limit; test-order now allows +-6);
  scripts 10 (S2 -> S1), 13 (S2+Wl2 -> B2+Wl2), 27 (L2 -> L1, M2+Wl2 -> M1+Wl2), 50 (L2+Fg2 -> L3+Fg2), then 7 (last S2 -> S1), 8 (B1+L1 -> B2+L1), 37 (Sw1+Wl2 -> Sw1+Wl1, B2+Wl2 -> B2+Wl1); SWITCH_PLAN 40 dur 3.0 -> 3.25 (gate deaths 1.9/run on 40 while 25 and 50 with a boss switch have 0.1-0.5), 50 dur 2.75 -> 2.5 (tests follow).
- New tools/level-rules-beats.js (rules a-f of the brief on top of the old PASS RULES; verify.js plan / report use it when TASK = level-beats). Score D(n) = botScore + 0.35 x LOAD, LOAD = min(100, 100 x (sum of beat ratings x 60 / (beats x 7 s)) / 24 + v1 / 10) (R / FIN 0, BOSS 1). The report table gets Load and D columns.
  Dry run on the loop-3 table: sectors 3-5 are NOT harder than sector 2 (D 36.5 / 36.1 / 32.2 / 30.9), blocks 16-20, 21-25, 31-35, 41-50 do not rise, levels 9 / 24 / 34 / 39 / 44 (before a boss) are 2-8 D points easier than their block: the late sectors need more hazard load (next loops).

## Session 4 (log)
- Repo access in this sandbox needed the session's add_repo tool (the API answered 403 before it); the pasted PAT is used only through the GH_TOKEN environment variable of the shell commands (a mode-600 file outside the repo), nowhere in the repo. REVOKE IT at the end.
- Loop 4 result (run 50642666271, commit 5a12ead, table in level-beats-results.md): old PASS RULES: only "level 50 not the lowest" fails (10: 39%, 25: 41%, 30: 51%, 40: 39%, 45: 54% are at or below 50's 55%). New rules: a fails in blocks 11-15, 21-25, 31-35, 36-40, 41-45; e in 11-15, 16-20, 31-35, 41-45; d on 9, 24, 34; f on sector 4. Rules b and c hold.
  Finding: levels 24 28 31 34 36 37 39 44 47 clear 100% at all three delays: the late non-boss levels are too easy; the beat windows are >= 150 ms by rule, so only speed (v0 / v1 = the rising Void), plan numbers and ratings can add difficulty.
- Loop 5 tuning (all inside the +-6 limit of BASE_SHA's v0 / v1): Void speed +4 / +6 on 9 12 13 14 17 22 23 24 26 27 28 32 33 34 36 37 38 39 42 44 47 48 49; bosses eased: 10 (v0 46 -> 41, rotor ease table now also for level 10), 25 (tight .4 -> .34, v0 / v1 52 / 120), 30 (v0 / v1 55 / 124), 40 (tight .5 -> .42, v0 58), 45 (tight .46, 57 / 131);
  final boss harder: SWITCH_PLAN 50 dur 2.5 -> 2.4 (tests follow). Scripts: 24 (B1+Sw1 -> B2+Sw1), 34 (B1+M1 -> B2+M1). Tried L2+M1 on level 9 and M2+Sw1 on 24: they do not fit a 7 s cell (test-beats caught it), reverted.
  Local: test-beats (3928 checks), test-order, test-switches, test-wells, test-portals, test-remix, test.js all green.
- Loop 5 result (run 50643577895, runs 60): the Void speed change did almost nothing (every non-boss level moved by <= 1 point: the bots are never caught by the Void; the deaths are hazards). Boss 10 got WORSE (39% -> 31%, new death spot rotor at 30% x197): the slower-rotor ease table I applied to level 10 and v0 41 are reverted (BEAT_EASE n <= 9 again, v0 44). Bosses 25 (46%) and 40 (41%) moved up a little, 30 (50%), 45 (54%), 50 (55%) unchanged. v0 / v1 is therefore NOT a useful difficulty lever for non-boss levels (kept, harmless).
- Loop 6 (rating upgrades): a small script (kept out of the repo) raised single parts of beats by one rating step, only after the first third of each level, accepting a step only when tools/test-beats.js still passes (grammar a-g, fit, windows by design). Levels 12 13 14 17 18 19 22 23 26 27 28 32 33 34 36 37 38 39 42 44 47 48 49 got 1-7 steps (see BEAT_SCRIPTS). Intros, bosses, 24 and 29 (no step fitted) unchanged. The load term of D rises with the rating sum; whether the bots notice is the question of the next run (window job first: higher ratings narrow gates / speed rotors).
- Side task (user request, not part of level-beats): the game's star icon is now the faceted crystal star from animated_stars_and_hearts.svg (symbol sA): public/js/02a-icons.js (ICONS.star outline, STAR_FACETS, sprite symbol i-star with facets + shine band, canvas facets in drawIcon) and src/style.css (facet / shine custom properties; empty and outline stars have none; html.rm pauses the shine). Hearts untouched. Not looked at on a real screen yet. Entry of an earned star (level complete + finish screen, class .pop): same as the heart gain - fill from the bottom, bump, gold ring (src/style.css, reuses keyframes heartFill / heartBump, new starRing); static under reduced motion.

## Preconditions checked (session 1)
- docs/progress/level-order.md: step 6/6 done ("verify 50603006819 fully green, 300 runs per level all PASS RULES hold, hashes refreshed by CI as the last commit").
  `LEVELS_MOVED = false` in tools/layouts.js, tools/layouts.json refreshed by commit 7bb6bc1, later verify runs (50607172095 etc.) green. => precondition met.
- docs/progress/level-beats.md did not exist. No "sector mix table" from an earlier session to replace.

## Decisions (session 1)
- Sandbox: the repo was cloned into `pulse-anchor/` next to the sandbox's Vite template (ignored). `gh` was missing: release binary 2.108.0 in ~/bin.
- The pasted token is a classic PAT without `read:org`, so `gh auth login --with-token` refuses it. As in the Level order task it is stored ONLY in gh's own config
  (~/.config/gh/hosts.yml, outside the repo, mode 600) and git uses a credential helper that reads that file. It is in no repo file, commit, log or workflow. REVOKE IT when the task is done.
- Every push to main triggers "Deploy game" (workflow left untouched, as ordered). So until step 4 is pushed the live game is in a half-built state (new mix table on the old generator).
  The Level order task had the same property. Pause or accept; steps 1-4 should be pushed close together.
- `tools/layouts.js` `LEVELS_MOVED = true` for the duration of the task (levels 1-50 are rebuilt on purpose; `tools/test.js` skips the `level N` hashes). Step 7 sets it back to false and refreshes the hashes.
- verify.yml: the `lo-*` jobs (static, byte-identity, bots, windows, render, plan, flagged, report) now run for `level-order` AND `level-beats`; the results file and the commit message are named after the task
  (`docs/progress/level-beats-results.md`). The old jobs are skipped for both. tools/verify.js: task `level-beats` (ALL_TASKS, TEST_FILE test-beats.js). PASS RULES of `plan` / `report` are still the old
  tools/level-rules.js: the new rules a-f and the hazard-load score come in step 7 (new file tools/level-rules-beats.js, chosen by the task).
- Bot job timeouts (bots 60 min, flagged 150 min): the whole level-order run (50 levels x 3 delays x 60 runs) took 1 m 41 s, so even 300 runs on 1.3x longer levels is far inside the limits. No change needed.

## Step 1 - mix table applied (replaces any earlier mix table)
`public/js/08a-levels.js` LEVEL_TABLE: only the mechanic columns changed (glass fragile moving gate boost wind spinner mine well portal switch shrink fog gale). len, gap, tight, v0, v1 are untouched.
A mechanic that was already in the old row keeps its old chance; a new one gets a default (glass .12, fragile .14, moving .16, gate .10, boost .15, wind .15, spinner .10, mine .16, well .10, portal .12,
switch .12, shrink .3, fog 420, gale 2); "low density" levels: 6 gate .06, 11 gate .05, 16 fragile .06, 21 glass .06, 31 glass .06. The chances only matter for the OLD generator (state during steps 1-3);
the beat engine reads them as "is this mechanic in the mix" and uses its own ratings.
Checked with a data-only script (no game run): the 14 intro levels are exactly glass 2, gate 3, fragile 4, moving 6, spinner 7, boost 8, wind 9, well 11, mine 16, switch 21, portal 31, shrink 41, fog 43, gale 46;
no type set appears twice; mines on 16 17 18 19 20 28 36 42 (mine .16 = level 28's number for new ones, 16 keeps .12).
Plan tables: WELL_PLAN +13 (like 12), +20 (like 18), +49 (like 37), -24 => 11 12 13 14 15 18 19 20 27 36 37 49. SWITCH_PLAN +30 (n 2, dur 3.5), +49 (n 2, dur 3.5) => 21 22 23 24 25 29 30 37 39 40 49 50.
PORTAL_PLAN unchanged (31-35, 39, 40, 48, 50). SHRINK_PLAN -49 => 41 42 45. Fog (43 44 50) and gale (46 47) are table columns, no plan.
Level 30 has a switch plan but no `boss: true` (no boss-gate switch); 25 and 40 and 50 keep their boss switch.

## Step 1 - how the generator works today (what the beat engine plugs into)
Sections and chunks (`08-world.js` genSegment, `08b-chunks.js`):
- `generate(topY)` calls `genSegment()` until the world is built `topY` high (at most 40 per call, up to goal + 350); the world is built while the player climbs, from one seeded RNG `genRng`
  (`mulberry32(hashStr('pulse-anchor:level:' + n))`, buildLevel in 12-flow.js). Hazard builders for wells / portals / switches / shrink use their OWN seeded RNGs (wellRng, portalRng, switchRng, twistRng): they never touch `gr()`.
- One section = one CHUNK from `CHUNKS` (kind: plain glass gate spinner fragile moving boost wind mine; tier easy / medium / hard; a chunk is a list of moves `[move, dx, anchorType?]`, move = hop glass gate spin gust mine).
  `pickChunk(row, allowHazard)` rolls the table chances (gate, glass, spinner first, then fragile / moving / wind / boost / mine), then the tier from `row.tight` (hard = max(0, tight-.25)*.8, medium = .1 + tight*.6;
  the intro level of a mechanic always plays tier easy), then the variant by height. `playMove(move, row)` builds one move: it takes `row.gap` (hop height = gap + 0..45), `row.tight` (gate gap = max(125, 175 - tight*45) + gateEase + gateExtra,
  gate sway amp 32 when tight > .35; spinner half length SPIN_LEN + tight*14 and speed 1 + tight*.8 (row.spinScale / spinMul scale them); mine amplitude 52 + tight*34, speed 1.1 + tight*.6), `row.fragile / moving / boost` (anchor type rolls),
  `row.gale` (z.k of gust zones) and places gems with `addGem`. Move heights: glass 320, gate 305, spin 390, mine 330. Everything draws random numbers from `gr()` in a fixed order, so a section depends on all sections before it.
  => Calling `playMove` per beat is possible with the parameters `row` (a plain object: gap, tight, chances, spinScale, spinMul, gateExtra) and the state genY / lastGenX / genRng. A beat can pass a sub-seeded `genRng` (swap `genRng`, like the
  portal / switch builders do) so replacing one beat never changes another. `pickChunk` itself is chance-driven (dice), so beats must build their moves directly (`playMove` with chosen moves) instead of rolling.
- Breather sections: after a section `mode` is 'normal' | 'sprint' | 'gemrun' (random after 14 sections; forced 'gemrun' in the boss pocket and in the last 650 px): plain anchors and gem trails only (`addAnchor`, `addGem`).
- Wells: `wellSection` (after a normal section, chance `row.well`, `alt` 700 .. goal - 1100, own RNG, `tryWell` puts the well BESIDE a hop of the section; plan: n, K, off, boss); `wellBoss()` for boss levels (beside the last hop
  before the boss pocket). Portals: `portalSection` / `portalBoss` (one section: entry ring, exit ring 280 px higher, catch anchor; plan: n, wall, boss, rise, minAlt). Switches: `switchSection` / `switchBoss` / `switchFirst`
  (one section: anchor + switch on its orbit + full-width laser wall 185 px above + catch anchor 300 px higher; plan: n, first, boss, dur, minAlt). Shrink: `twistAnchorType` (some plain hop anchors become pink, chance `row.shrink`, fuse
  `SHRINK_PLAN[n].t`). Fog: render only (`fogRadius()`), radius = row.fog (>= CFG.FOG_MIN 320). Gale: `z.k = row.gale` on every gust zone.
- `genTeach(id)` (08-world.js): for the INTRO level of fragile, moving, boost, glass, spinner, gate, mine, wind, shrink (not well / portal / switch / fog / gale) `teachQ` = [id, id] (set in buildLevel from `introducedAt(n)`): the first two sections
  of the level are two safe teaching anchors that cannot kill (glass wall / rotor / gate / mine drawn in a harmless place: gate gap 180, rotor len SPIN_LEN, mine amp 46, anchor pairs of the amber / moving / boost / shrink type), plus a gem.
  Called before the first normal section, so the first real hazard is after them. The beat engine's "first meeting" beat replaces this for levels 1-50 (own teaching beat: alone, rating 1, widest window, preceded by an R beat).
- Boss pockets and the first hazard: `spawnBoss()` puts the gate line at y = -(goal - BOSS_OFFSET 1500) and removes barriers within 330 px of it; `inBossZone(y)` = |y - boss.y| < 430 px; `genSegment` makes only plain anchors and gem trails in the
  pocket (`mode = 'gemrun'`) and in the last 650 px (`alt > goal - 650`); chunks that would reach the pocket or the last 500 px are replaced by one plain hop (`crowded`). Boss tier = floor(n / 5) (amplitude, frequency, gap).
  Boss pockets for well / portal / switch are `wellBoss`, `portalBoss`, `switchBoss` (only when the row has the column and the plan has `boss: true`). The first hazard: `CFG.HAZ_FIRST_ALT = 450` (gates / glass / any hazard chunk only above 450 world px
  = 45 m) via `pickChunk(row, alt > HAZ_FIRST_ALT)`; wells from 700 px, switches / portals from `plan.minAlt` (default 600). The brief asks for >= 8% of the level length: 8% of 6500 px = 520, of 19500 = 1560 px, so the beat engine has its own rule.
- Gems: `addGem` everywhere (chunks add one per hazard: glass above the wall, rotor beside the spinner, mine beside its sweep, gate in the gap, gusts 65% in the hop); there is NO shard-line placement beyond these gems today (no risk / reward line):
  step 3 adds `shardLine` (a gem arc close to a hazard) inside beats.

Time, length, goals, stars, texts (everything keyed to length or time):
- Length: `LEVEL_TABLE[n].len` (world px) = `cfg.goal`. Read by: the finish check (09-simulation.js:827 `-P.bestY >= cfg.goal`), progress / Void speed (`prog = alt / goal`, v0 -> v1, 09-simulation.js:751), the HUD level bar (11-ui.js:32, 09:971),
  the finish line drawing (10-rendering.js:306), boss gate position (goal - 1500), the pocket / crowded rules in genSegment, wellSection (`alt > goal - 1100`), switchSection (`goal - 1700`), the level start banner "REACH N m" (12-flow.js:44, goal / 10),
  the stats screen "sdGoal" (11-ui.js:69), the level map text (11-ui.js:354, below), debug helpers (05-debug.js). Nothing else.
- "about N sec" (11-ui.js stageDesc): `secs = goal / CFG.EST_PXS (130)`; < 90 s -> rounded to 10 s, else rounded to half minutes. MEASURED speed is about 208 px/s (see the time table), so today's text overstates the time by about 60%
  (15000 px: text "2 min", bots need 72 s). Step 5 re-keys EST_PXS (or the formula) to the measured speed and checks that new lengths show the right text.
- "Reach N m": goal / 10 (start banner, map text, stats screen): follows `len` automatically.
- Shard goals (`levelTask(n)` in 08-world.js, goal cycle combo / shards / glass / od / void / skim by `(n-1) % 6`): combo target min(8, 3 + floor((n-1)/3)); shards target min(30, 8 + 2n) (does NOT scale with length: step 4 scales it with len / old len);
  glass target min(5, 3 + k), needs `row.glass` (falls back to combo when the row has no glass: with the new table levels 3 8 14 21 31 35 39 45 get a glass goal: step 4 must check the beats place >= target glass walls);
  od target min(10, 4 + n/2); void 2-3; skim 2-4 (needs gate / spinner / boss). Goals are saved per stage index (`save.goals[seq]`, a 'done' flag): a changed goal TYPE keeps the old flag (no migration).
  Reward: `CFG.GOAL_SHARDS` 8 (flat, first completion), `GOAL_PTS`.
- Stars: lives based only (`levelComplete` in 09-simulation.js: 1 / 2 stars = lives left, 3 stars = no life lost and no laser hit). No par times, no time thresholds, no length dependence. Nothing to re-key.
- Gem rewards in the shop economy (11b-shop-econ.js): first well / portal / switch clear, by table column > 0, no level number; the new table keeps first well 11, first switch 21, first portal 31. Achievements: count based.
- Level stats screen: per level attempts / best (by level number n, rows 1..LEVEL_TABLE.length); unaffected.
- Hard-coded numbers elsewhere: `CFG.EST_PXS` (above), `ASCENT2_FROM 41` (label by position), `TOTAL_STAGES 66`, THEMES by position, `GATE_EASE` {3, 8, 10} (daily uses 8 and 10: do not delete), 05-debug.js helpers.

Daily, Free and bonus use the OLD generator path (read from the code, proved by CI):
- Bonus: `genSegment` starts with `if (cfg.bonus)`: plain anchors and shards, shared RNG, no table. Daily: `rowFor(cfg)` returns `DAILY_TABLE[n - 4]` (a frozen copy), `introFor(cfg)` returns `DAILY_INTRO`,
  well / portal / switch plans are null (`cfg.daily` guard), twist builders are off (`twistOn()`), the Void speed reads `rowFor`. Free: `cfg.free`, `freeRow(alt)`, `pickFreeChunk`, no table.
- The new beat path will be entered ONLY when `!cfg.bonus && !cfg.daily && !cfg.free && cfg.n in 1..50` (checked in step 2 with one predicate `beatsOn()`); step 1 changed no code of those paths.
- Proof: verify.yml job `byte-identity` hashes 50 levels + bonus rounds + 3 dailies + 2 Free seeds at BASE_SHA and HEAD; only levels 1-50 may differ (see the run in the Push log).

## Time plan (measured; step 4 uses it)
"Current time" = the bot's `time` at 80 ms (seconds per run) from verify run 50607172095 (60 runs per level); the speed is len / time. Target = 1.3 x current time, never below now, caps 100 s (normal), 120 s (boss), 135 s (level 50);
levels 1-2 unchanged. New length = target x px/s (rounded to 50 px). Even the longest target (94 s) is under the caps, so the caps do not bind with today's speeds.
| Level | len (px) | bot time @80 ms (s) | px/s | x1.3 (s) | cap (s) | target (s) |
|---|---|---|---|---|---|---|
| 1 | 6500 | 31 | 210 | 40 | 100 | 31 |
| 2 | 7500 | 35 | 214 | 46 | 100 | 35 |
| 3 | 8500 | 47 | 181 | 61 | 100 | 61 |
| 4 | 9500 | 48 | 198 | 62 | 100 | 62 |
| 5 | 10500 | 50 | 210 | 65 | 120 | 65 |
| 6 | 11000 | 51 | 216 | 66 | 100 | 66 |
| 7 | 11500 | 54 | 213 | 70 | 100 | 70 |
| 8 | 12000 | 58 | 207 | 75 | 100 | 75 |
| 9 | 12500 | 60 | 208 | 78 | 100 | 78 |
| 10 | 13000 | 68 | 191 | 88 | 120 | 88 |
| 11 | 11000 | 53 | 208 | 69 | 100 | 69 |
| 12 | 14000 | 68 | 206 | 88 | 100 | 88 |
| 13 | 14500 | 72 | 201 | 94 | 100 | 94 |
| 14 | 15000 | 72 | 208 | 94 | 100 | 94 |
| 15 | 15000 | 74 | 203 | 96 | 120 | 96 |
| 16 | 11000 | 51 | 216 | 66 | 100 | 66 |
| 17 | 15000 | 69 | 217 | 90 | 100 | 90 |
| 18 | 15000 | 68 | 221 | 88 | 100 | 88 |
| 19 | 15000 | 67 | 224 | 87 | 100 | 87 |
| 20 | 15000 | 73 | 205 | 95 | 120 | 95 |
| 21 | 10500 | 53 | 198 | 69 | 100 | 69 |
| 22 | 15000 | 74 | 203 | 96 | 100 | 96 |
| 23 | 15000 | 71 | 211 | 92 | 100 | 92 |
| 24 | 15000 | 71 | 211 | 92 | 100 | 92 |
| 25 | 15000 | 71 | 211 | 92 | 120 | 92 |
| 26 | 15000 | 74 | 203 | 96 | 100 | 96 |
| 27 | 15000 | 73 | 205 | 95 | 100 | 95 |
| 28 | 15000 | 66 | 227 | 86 | 100 | 86 |
| 29 | 15000 | 68 | 221 | 88 | 100 | 88 |
| 30 | 15000 | 68 | 221 | 88 | 120 | 88 |
| 31 | 11000 | 53 | 208 | 69 | 100 | 69 |
| 32 | 15000 | 72 | 208 | 94 | 100 | 94 |
| 33 | 15000 | 65 | 231 | 85 | 100 | 85 |
| 34 | 15000 | 70 | 214 | 91 | 100 | 91 |
| 35 | 15000 | 75 | 200 | 98 | 120 | 98 |
| 36 | 15000 | 71 | 211 | 92 | 100 | 92 |
| 37 | 15000 | 69 | 217 | 90 | 100 | 90 |
| 38 | 15000 | 71 | 211 | 92 | 100 | 92 |
| 39 | 15000 | 71 | 211 | 92 | 100 | 92 |
| 40 | 15000 | 72 | 208 | 94 | 120 | 94 |
| 41 | 11000 | 53 | 208 | 69 | 100 | 69 |
| 42 | 15000 | 75 | 200 | 98 | 100 | 98 |
| 43 | 11500 | 56 | 205 | 73 | 100 | 73 |
| 44 | 15000 | 69 | 217 | 90 | 100 | 90 |
| 45 | 15000 | 72 | 208 | 94 | 120 | 94 |
| 46 | 11500 | 53 | 217 | 69 | 100 | 69 |
| 47 | 15000 | 69 | 217 | 90 | 100 | 90 |
| 48 | 15000 | 73 | 205 | 95 | 100 | 95 |
| 49 | 13000 | 63 | 206 | 82 | 100 | 82 |
| 50 | 15000 | 72 | 208 | 94 | 135 | 94 |

## Difficulty rules for this task
Old PASS RULES stay (tools/level-rules.js). New block / sector rules a-f of the brief come in step 7 as tools/level-rules-beats.js. Bots clear levels 1-15 at 100%, so the score alone cannot separate them:
hazard-load score (defined here, implemented in step 7): load(n) = 100 * (sum of beat ratings x 60 / script seconds) / 24, plus finish speed (v1) / 10, capped at 100; the formula is written again with its numbers when it is coded.

## Step 2 - what was done
Files: `public/js/08b-beats.js` (new), `index.html` (script tag after 08-world.js), `public/js/08-world.js` (2 lines in genSegment), `public/js/12-flow.js` (3 small changes in buildLevel), `public/js/08a-levels.js` (len of levels 3-10),
`tools/test-beats.js` (new), `tools/beat-len.js` (new), `tools/test-anchor.js` (its level-6 set-up generates 7000 px instead of 3000: the first moving anchor is now beat 4).
- Switch: `beatsOn()` = not bonus, not daily, not Free, n 1-50 AND a script exists in BEAT_SCRIPTS. Levels without a script still use the old generator (so steps 3-4 can land level by level). genSegment: `if (beatsOn() && beatSt && !beatSt.legacy) { beatSegment(); return; }`
  and, on beat levels, the (boss-only) chunk line takes CHUNKS[0]. buildLevel: no teachQ, no switchFirst, `beatInit()` before the first generate(). Daily / bonus / Free read none of this.
- Geometry: the level is a grid of cells of height B = (goal - 380 - last cell) / (beats - 1); last cell FIN 1000 px, BOSS 2450 px (the start of the old boss approach: portalBoss / switchBoss / wellBoss then run unchanged, in plain hops).
  `tools/beat-len.js --write` sets `len` so that B = 1456 px = 7 s at the measured 208 px/s (test: |B - 1456| <= 12 from level 3). A cell = 0-2 calm lead-in hops + the beat's moves + plain hops + TWO GAP ANCHORS (the second at the top of the cell,
  its x from the gap seed hash(level, gapIndex)). So every beat starts at the same anchor whatever came before; the test replaces one beat and compares every other cell (relative to its cell start): identical.
- Sub-seeds: beat i = hash(level, i, token) for genRng, wellRng, portalRng, switchRng, twistRng (all re-seeded per cell). Beats call `playMove` (hops, glass, gate, spin, mine, gust), `trySwitch`, `tryPortal`, `tryWell`: the existing builders, with a row object built by
  `beatRow(rating, first)`: the level's own row with every chance zeroed (the script decides), `tight = row.tight x [0.6, 1, 1.35]` by rating (0.02 and wide gates / slow rotors for a first meeting: gateExtra 55, spinMul .75). Wells: K and off from WELL_PLAN scaled by rating
  (x .85 / 1 / 1.12, off +8 / 0 / -6); switches: dur from SWITCH_PLAN x 1.15 / 1 / .85 (first meeting x 1.2); portals: wall only on a first meeting of a level whose plan has it, rise 330 at rating 3; shrink: row.shrink .2 / .3 / .4, fuse from SHRINK_PLAN.
  The old section rolls are switched off (wellSt / portalSt / switchSt `.placed = 99`).
- Fit: every move has a worst-case height (hop 259, glass 320, gate 305, spin 390, mine 330, sw 520, portal 600); a beat must fit B - 350 (about 1106 px). If a pair does not fit the engine drops the calm hop between the parts, then lowers the highest rating, then drops a part
  and records it in `beatMeta[i].note / miss`; the test fails on any such note, so a script is always authored to fit. Consequence: pair beats are compact (two hazards of rating 1-2, e.g. G1+B2, F2+L1, L1+M2); heavy pairs (S2+anything) do not fit a 7 s cell.
- Beat data for tools: `beatMeta` (per cell: tok, cell y range, index ranges into anchors / barriers / gems / zones / wells / portals / switches, cost, budget, miss, note) and `beatSt`.
- Definitions the brief left open (used by the test): R beats are exempt from rule f (level 1 is R x 5 + FIN: nothing to repeat); rule f is "no THREE beats in a row with the same set" (= at most 2 consecutive); rating of FIN = 0, of BOSS = 1, of R = 0;
  half = floor(N / 2) beats for rule d; "first third" = the first ceil(N / 3) beats; a rating-3 beat may be followed by BOSS (boss levels), otherwise by a beat of rating <= 1.
- Scripts 1-10 (one line each in BEAT_SCRIPTS; see docs/levels.md in step 5 for the strips): all pass the grammar and the placement checks locally (634 checks, tools/test-beats.js): L1 R x5 + FIN | L2 G | L3 G L | L4 F L | L5 F G L (boss) | L6 L M | L7 F S | L8 B G L | L9 L M W | L10 L M S W (boss).
  Lengths now: L3 13050, L4 13050, L5 14500, L6 13050, L7 14500, L8 15950, L9 15950, L10 20300 px (levels 1-2 unchanged). Level 10 at 98 s is under the 120 s boss cap.
- The brief's example scripts have more beats than the time plan allows (L3 example 13 beats = 91 s, plan 9 beats = 61 s): the time plan (rule g) wins, so L3 is 9 beats.

## Step 3 - what was done
- Scripts 11-25 in BEAT_SCRIPTS (levels 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25), lengths set with `node tools/beat-len.js --write` (e.g. L24 18850 px, L25 20300 px). `node tools/test-beats.js`: 1883 checks pass for levels 1-25 (grammar a-g, placed mix, fit, first hazard, determinism, one-beat replacement).
- Engine changes: a beat with a well gets calm lead-in hops (one per 200 px of slack, max 2) and the well is looked for beside any hop from the beat's start anchor; if the first spot fails it retries with `off` +20 / +40 / +60 (weaker pull, same K). Sh3 and Fg3 are 4 hops (5 did not fit a cell).
- Test: a gate of width 0 is the wall of a switch / portal, not a laser gate (it is not counted as 'gate' in the placed mix).
- Authoring rule learned: a cell holds about 1106 px of worst-case moves, so a rotor pair (S2 / S3 1039 px) or mine pair (Mi2 / Mi3 920-990) only fits with a well (0 px) and never with another hazard; two-hazard beats are rating 1-2 compact pairs (L1+M2, G1+Sw2, F2+L1, B2+L1 ...).
- Level 15 and 25 keep their boss well / boss switch (old WELL_PLAN / SWITCH_PLAN boss logic in the BOSS cell). Level 20 and 30 have no boss-gate pocket logic of their own (plan.boss false): the BOSS cell is plain hops + the gate.

## Step 4 - what was done
- Scripts 26-50 added; with 1-25 that is all 50 levels on the beat engine. `node tools/beat-len.js --write` set `len` of levels 3-50 from the beat counts of the time plan (beats = round(1.3 x measured time / 7 s)); the engine's cell height is 1456 px everywhere (7 s).
  Lengths are 13050 .. 20300 px = 63 .. 98 s (caps 100 / 120 / 135 s are not reached); levels 1 and 2 keep 6500 / 7500 px. `TARGET_N` in tools/test-beats.js is the time plan (rule g); `node tools/test-beats.js`: 3926 checks pass for 50 levels.
- Mixes: pair beats are compact because a cell holds about 1106 px of worst-case moves (heavy pairs like S2+L2 or F1+P1 do not fit; the test fails on any adaptation). Fog beats and well beats add no hops of their own in a pair (fog is a draw radius; a well sits beside the other part's hops).
- Shard goal (`levelTask`): `min(30, 8 + 2n)` x `len / OLD_LEN[n]` (OLD_LEN = the lengths at BASE_SHA, kept in 08a-levels.js), capped at 40: level 20 now asks 40 shards (was 30 on 15000 px; 20300 px now). NOT verified by a bot: the bots do not play for goals; the human playtest must say if 38-40 is reachable.
  Glass goal: `min(5, 3 + k, glass walls in the script)`, and a level with fewer than 3 glass walls gets a combo goal instead (new goal types now: glass on 21, 39, 45; levels 3 / 8 / 14 / 31 / 35 have too few walls and fall back to combo). combo / od / void / skim targets unchanged (they do not depend on length; they get easier on longer levels, not harder).
- "about N sec": `CFG.EST_PXS` 130 -> 208 (measured). Level 1: "650 m, about 30 sec", level 50: "2,030 m, about 1.5 min". "Reach N m" is goal / 10 and follows `len`.
- Stars (lives + no-hit), par times (none exist), gem rewards (first well / portal / switch clear by table column; GOAL_SHARDS flat 8) and achievements (counts) are not keyed to length or time: nothing to re-key. `ASCENT2_FROM 41` stays by position.
- Bot-time check of the plan: the plan assumed 208 px/s from the measured bot times of run 50607172095; the verify loop (step 7) measures the new times.

## Verify loop 1 (run 50628422852, runs=30, commit d0865a8; full table: docs/progress/level-beats-results.md, written by CI)
Jobs: byte-identity PASS (daily, bonus, Free identical to BASE_SHA), render PASS, bots ran for all 50 levels. `static` FAIL (the four old tests listed under "Known red tests" + test-order), `windows` FAIL in all five groups (not read yet: run
`gh run view 50628422852 --log-failed` and look for the windows that are under 150 ms / 300 ms; fix by widening that beat), `report` FAIL = PASS RULES (the OLD rules of tools/level-rules.js; the new block rules a-f still have to be written, step 7).
PASS RULES (80 ms clear rate): level 3 76%, 4 79%, 8 58%, 9 74% (need >= 90%); bosses 10 (9%), 15 (14%), 30 (34%), 35 (33%), 40 (20%) are below 35%; levels 18 (27%) and 19 (39%) are below 50%; 20 is a spike partner of 19; the 300-run flagged levels
confirm 3, 10, 15, 30 (deaths/run 1.3 / 2.9 / 2.8 / 2.4). Other bosses 5 / 20 / 25 / 45 / 50 are inside 35-85%. The new levels are about 20-30 points harder than the old ones at the same number: the whole climb needs to come down.
Tuning knobs for the next session (never the mix table, the grammar or the rules): (1) `beatRow` tight multipliers [0.6, 1, 1.35] -> e.g. [0.45, 0.8, 1.05]; (2) swap rating-3 beats for rating 2 and rating-2 for rating 1 in the scripts of the failing levels
(grammar still has to pass: `node tools/test-beats.js`); (3) the BOSS cells use the old boss gate with the level's old `tight`: lower `tight` of the boss rows 10, 15, 30, 35, 40; (4) v0 / v1 by at most 6 on a flagged level; (5) plan numbers (K, off, dur, n).
Start with levels 3, 4, 8, 9 (the early levels are far too hard: the gate gap / spinner of rating 1 at tight x 0.6), then the bosses, then 18, 19.

## Loops 5-8 evidence (session 4)
Run table = docs/progress/level-beats-results.md (CI commits it). Runs: loop 5 50643577895, loop 6 50644749089, loop 7 50646919452, loop 8 50649083081 (all 60 runs per level, flagged bosses 300).
- Loop 7 added two spike failures (13 is 20 points harder than 14, 27 is 37 points harder than 28): 13, 14, 27 went back to their loop-6 scripts in loop 8 and the spikes are gone. Loop 8 also made 25, 40 and 45 one rating step easier (25: L2 -> L1, G1+Sw2 -> G1+Sw1; 40: Sw2 -> Sw1; 45: L2 -> L1) and 50 one step harder (Sw1 -> Sw2).
- STATE OF LOOP 8 (the commit on main, ccdf9fa): old PASS RULES: ONE failure, "level 50 (53%) is not the lowest 80 ms rate: 10 (39%) and 40 (39%) are as low or lower". Everything else of the old rules holds (levels 1-9 >= 90%, other non-boss >= 50%, bosses 35-85%, spikes, heavy intros, 26 / 36).
- New rules (hazard-load score D = botScore + 0.35 x LOAD): a fails in blocks 11-15 (+3.0 vs needs 3, borderline), 21-25, 31-35, 36-40, 41-45; e fails in 11-15, 21-25, 31-35, 41-45; d fails on 9 (D 13 vs 19.5), 24 (19.5 vs 31.2), 34 (21 vs 28), 39 (22.3 vs 24.7); f fails (sector 4 35.1 vs sector 3 36.8, sector 5 34.9 vs sector 4 35.1). Rules b and c hold.
- WHY these are stuck (evidence, not a guess):
  1. The Void speed (v0 / v1, +-6 allowed) has NO effect on the non-boss levels: loop 5 raised it on 23 levels and every D moved by <= 1. The bots are never caught by the Void; deaths are hazards. v0 / v1 is not a lever.
  2. Rating steps DO work where the level has lasers, rotors, mines, wells or switches (22: weak bot 58% -> 30%, 32: 70% -> 46%, 42: 57% -> 40%, 48: 70% -> 35%, 18: 62% -> 22%).
  3. Levels whose mix has only boost / wind / gale / moving / fragile / fog / glass / portal stay at 100% for all three bots whatever the rating (17, 24, 28, 34, 36, 37, 39, 44, 47). With the mix table fixed (not to be changed without asking) they cannot get a higher botScore; only the load term of D moves.
  4. The beat grammar (rating 3 needs a breather after it, 2 R beats minimum, first third calm, fit into a 7 s cell) caps the rating sum at about 15-17 per level; a greedy search (tools-side script, not in the repo) found no further step that passes tools/test-beats.js on 24, 29, 33, 34, 38, 39, 44, 47, 48, 49.
  5. Rule a needs +3 D per block for 8 blocks (from 31 to about 55); the non-boss levels would need D 45-50 in blocks 9-10 (about 65-70% clear at 80 ms), which the 100% levels of point 3 cannot reach.
  6. The boss gate (CFG.BOSS_* by tier) is the main killer on bosses (x350-560 gate deaths per 900 runs) and is not part of this task's knobs; bosses 10 and 40 stay at 39% at every tuning tried (tight, rotor ease, speed, switch timer), so "level 50 is the lowest" needs either a harder level 50 or a change of the boss-gate tiers.
- DECISION NEEDED FROM THE OWNER (nothing below was changed without asking):
  (a) accept a smaller block step for rule a / f (the brief allows it "if the score scale makes 3 unrealistic"; the evidence above is why), e.g. >= 1 point per block / strictly rising sectors, and rule d with slack 8; or
  (b) allow the mix table to put one bot-visible hazard (laser, rotor or well at low density) into the bot-trivial levels 17, 24, 28, 34, 36, 37, 39, 44, 47; or
  (c) allow a boss-gate tier tweak (CFG.BOSS_AMP_STEP / BOSS_FREQ_STEP) so that bosses 10 and 40 get easier and 50 stays hardest.
  Until then the game on main is playable and every unit test and the windows job (>= 150 ms / 300 ms) are green.

## Known red tests during steps 1-5 (expected, not a regression)
After the mix table: `node tools/test-order.js` (heavy intro 11 must be alone: it now has the laser at low density, as the brief says), `test-portals.js` (31 has glass), `test-remix.js` (44 has fragile + boost),
`test-switches.js` (switch level list now includes 30 and 49), `test-wells.js` (level 15 well count with the old generator). They encode the previous mix and are rewritten in steps 5-6 (test-order.js is extended by the new
mix table and rules, the other four get the new level lists); the beat engine places wells / portals / switches itself. The other unit tests (anchor, boost, difficulty, free, pause, replay, shop, stats) pass.
The `static` job of verify.yml therefore stays red until step 6; the `byte-identity` job is the one that counts for step 1.

## Deviations
- Brief example scripts (L3, L7, ...) have more beats than the time plan allows; the time plan wins (rule g).
- Sector story roles are only partly enforced in test-beats.js so far (h and the mix-table rules are step 6).

## NEXT SESSION - resume here
THE TASK IS FINISHED. Final full run 50739156034 (commit 74fec9d, cache_version final-v3) is fully green; see "Final summary" at the end.
The only open work is human: fill in docs/progress/level-beats-playtest.md, then tune with its decision rules (local check: `node tools/test-beats.js`, then `node tools/level-strip.js`; a changed level also needs `node tools/layouts.js --write` and a level-beats verify run).
REVOKE THE TOKEN(s) pasted into the chats.

## Open items
1. Every push deploys the half-built game (see Decisions).
2. levelTask goal types change with the new mixes (see "Shard goals" above): step 4.
3a. Shard lines (risk / reward gem arcs next to a hazard inside beats) are NOT built yet: today a beat only has the gems the old builders add (one per hazard, a trail in FIN, one in each gap). To do in step 4 or 5 (`beatShards`), together with scaling the shard goal.
3. Recommended next idea if the human playtest says long levels hurt retries: a checkpoint / save-point inside a level (a game change, NOT part of this task).
4. REVOKE THE TOKEN (classic PAT) when the work is done.


## Session 5 (log)
- Sandbox: gh 2.63.2 in ~/bin, the PAT only in a mode-600 file outside the repo (read into GH_TOKEN per command); nowhere in the repo. REVOKE IT (it was also pasted into the chat).
- State found on main (the table above is older than the code): D (CI restructure) is pushed as 1164989 (static x8, identity, beats-lint, hashes, bots x50 with incremental cache, windows x10, render x4, perf, plan, flagged shards, report, ~123 jobs incl. skipped old jobs);
  A (shard lines inside beats + reachability test) = 08ef28f; B (level-panel mix hint) = b27e637; C (sector story, roles, return windows, no repeated mix tests) = 07b44d5. Steps 3, 5, 6 are therefore done except the final docs/levels.md regeneration after the last script change.
- Windows: level 7 first-meeting rotor was 233 ms median (< 300). CI sweep (tmp workflow, removed again; results read from annotations, 36 + 60 combinations of hub offset, speed factor, blade factor): best 333 ms median / 300 ms worst at hub 60 px, speed x0.2, blade x0.25.
  Applied in 08b-beats.js (commit b1cd5b4). windows_only run 50655133021: all 10 groups green.
- Full run 50655220657 (commit b1cd5b4, 60 runs, flagged 300; cache hits for unchanged levels): every job green (static, identity, beats-lint, hashes, bots, windows, render, perf, plan, flagged) EXCEPT `report` = PASS RULES. Table: level-beats-results.md.
  Broken rules: level 50 (62%) is not the lowest 80 ms rate (10: 43%, 15: 56%, 30: 57%, 35: 54%, 40: 43%, 45: 62%); rule a in blocks 21-25 (-7.7), 31-35 (-5.6), 36-40 (-1.5), 41-45 (-3.7); rule e in 11-15, 16-20, 21-25, 31-35, 36-40, 41-45; rule d on 9, 24, 34, 39; rule f on sectors 3, 4, 5 (36.4 / 34.9 / 34.5 vs sector 2 36.8). Rules b and c hold; every old per-level rule holds.
- Decision policy applied: no rule was loosened and no fairness rule or the mix table was touched. Policy item 3 (rule a down to >= 1 point) does NOT help: three blocks are negative (-7.7, -5.6, -3.7), so even >= 1 fails. Items 2 / 4: loops 5-8 (session 4) already exhausted ratings, tight, v0 / v1 and plan numbers (see "Loops 5-8 evidence"):
  levels 17, 24, 28, 34, 36, 37, 39, 44, 47 clear 100% at all delays whatever the rating (mix has no bot-visible hazard) and bosses 10 / 40 stay at 43% at every tuning tried. Needed exceptions: level 50 (1) + rule d levels 9, 24, 34, 39 (4) + block / sector rules a, e, f (structural) = MORE THAN 3 => STOP, report to the owner (policy item 4).
- NOT done: 300-run confirmation of levels within 5 points of a limit (only after the rules above are settled), LEVELS_MOVED = false + layout hashes (last code commit), final full run with a new cache version, docs/levels.md regeneration, playtest sheet (F), final checklist.
- Options for the owner (the same a / b / c as in "Loops 5-8 evidence"; the policy covers only a-with-slack): (b) one bot-visible hazard in the bot-trivial levels, (c) boss-gate tier tweak (CFG.BOSS_AMP_STEP / BOSS_FREQ_STEP) so bosses 10 and 40 get easier and 50 can be the lowest, or (a+) rule a / e / f redefined on the hazard-load term only.

## Session 5b (log, "continue" without a decision: policy item 5)
- Chosen option = the one that touches the fewest levels: a final-boss-only gate tweak (08-world.js, cfg.n === 50: boss gate speed + extra rad/s, gap growth capped at tier 7 values). No other level, no fairness rule, no mix table touched.
- Evidence (80 ms clear rate of level 50, 300 runs): 62% (before) -> 50% (+0.3 rad/s, run 50655745937) -> 48% (+0.5 rad/s, run 50656216120). It saturates: the bot deaths on 50 are lasers (60% / 70%) as much as the gate. Bosses 10 and 40 stay at 43%, so "level 50 is the lowest" still fails by 5 points.
- All other broken rules are unchanged (a / e in blocks 21-25 31-35 36-40 41-45, d on 9 24 34 39, f on sectors 3-5). STILL STOPPED at the exception limit; the owner must pick (b) / (c: ease bosses 10 and 40) / (a+).
- Session 5c: slower boss gate on 10 and 40 (-0.15 rad/s, run 50656734066) did NOT help: level 10 41% (was 43%), level 40 43% (unchanged; note 08-world.js is not in the bot cache key, so unflagged-by-layout levels may be served from cache after a gate change: bump cache_version for a real test). Reverted. Gate speed is not a monotonic lever on bosses 10 / 40. Open: owner decision (b) / (a+); STOPPED.
- Session 6: (a+) was tested on the run-50656734066 numbers BEFORE any rule change. It does NOT pass: hazard-load-only block averages 29 41 48 52 48 53 49 55 44 52 (sectors 35 50 50 52 48); core levels only (no intros / breathers) D sectors 43.7 42.6 39.7 39.5 45.8; D without bot-trivial levels (all rates >= 95%, or >= 90%) sectors 50.9 50.5 41.5 41.9 55.8 / 50.9 50.5 44.6 49.9 55.8. No defensible cut makes blocks or sectors rise: the curve is a plateau from sector 2 on. Rules were NOT edited. Owner must choose between (b) (mix table) and dropping / replacing rules a, e, f.

## Owner decision (session 7, applied to main)
The owner was given the options recorded above ((b) change the mix table, (c) a new boss-gate tier tweak, (a+) redefine rules a/d/e/f on the hazard-load term) and chose (a+), in this form; (b) and (c) are REJECTED outright. **The exception count is RESET to 0 from this commit** (the 4 exceptions recorded in sessions 4-6 were against rules that no longer exist as enforced rules).

ENFORCED from here on (fails the CI job, `tools/level-rules-beats.js` `failures`):
1. levels 1-9 >= 90% clear at 80 ms; every other non-boss level >= 50%; bosses 35-85% (old rule 1, unchanged, `tools/level-rules.js`).
2. no non-boss level more than 15 difficulty points harder than the NEXT level, exempt the level before a heavy intro (old rule 2, unchanged).
3. heavy intros (11, 16, 21, 31, 41, 43, 46) at least 10 points easier than the level before them (old rule 3, unchanged).
4. levels 26 and 36 at most 10 points easier than the level before the boss (old rule 4, unchanged).
5. rule b (every boss D >= 6 above the average of the other four levels of its block) and rule c (the level after each boss, n % 5 == 1 from 6, D <= 5 below that boss): unchanged, they already held in every loop since session 2.
6. **REPLACES the old rule 5** ("level 50 is the lowest 80 ms clear rate", which sessions 4-6 showed cannot be met -- bosses 10 and 40 sit near 39-43% at every tuning tried): level 50's D (botScore + 0.35 x LOAD) is the highest of all 50 levels, or within 3 points of the highest (`FINAL_D_SLACK`); AND its 80 ms clear rate is <= 55% (`FINAL_RATE_CAP`) and within 8 points of the lowest 80 ms clear rate of any level (`FINAL_RATE_SLACK`).
7. **NEW safety net**: no sector's average D is more than 4 points below the previous sector's average D (`SECTOR_SAFETY`) -- a looser floor than rule f (f asked for a rise every time; this only forbids a big fall).
8. every fairness rule (windows, determinism, placement), all unit tests, and daily / bonus / Free byte-identical to BASE_SHA (unchanged).

REPORT-ONLY / INFORMATIONAL from here on (computed every run, printed in the results table and in a new "## Informational" section of the step summary, labelled "(informational)" in the message; NEVER fails the job; the human playtest judges the hardening feel instead, see step 8 below):
- rule a (each block's average D >= 3 above the previous block's)
- rule d (the level before each boss, n % 5 == 4, not easier than the other non-boss levels of its block by more than 2 D points)
- rule e, both halves (the block-average 80 ms clear rate falls from block to block; inside a block the boss has the lowest rate)
- rule f (the average D of each sector rises from sector to sector)

Evidence this rests on (already in this file, sessions 4-6, repeated here per the brief): levels 17, 24, 28, 34, 36, 37, 39, 44, 47 clear 100% at every bot delay whatever the rating, because their mix (fixed by the 50-level mix table, which stays untouched) has no bot-visible hazard (only boost / wind / gale / moving / fragile / fog / glass / portal); Void speed (v0 / v1) moves every non-boss level's score by <= 1 point; bosses 10 and 40 stay at 39-43% at every tuning tried (rating, tight, speed, switch timer, a dedicated gate-speed sweep). Session 6's own (a+) dry run on the run-50656734066 numbers found "no defensible cut makes blocks or sectors rise: the curve is a plateau from sector 2 on" -- so rules a/e/f, measured on bot clear rates, are not things tuning can satisfy; they are demoted to informational, and rule 7 (a much smaller, one-directional floor) stands in as the enforced sector-level guard instead of rule f.

Implementation (this commit):
- `tools/level-rules-beats.js`: `evaluate()` now returns `{ scores, loads, diff, failures, informational, flagged }`. Rules a, d, e (both halves) moved from `failures` (F) to a new `informational` (I) array; their messages now say "(informational)". Rules b and c unchanged (still F). The old rule 5 ("final") is filtered OUT of the base `level-rules.js` failures (`baseEv.failures.filter(f => f.rule !== 'final')`) and replaced by the new rule 6 (`final-d`, `final-rate`) and rule 7 (`sector-safety`), both F. New exported constants `FINAL_D_SLACK` (3), `FINAL_RATE_CAP` (55), `FINAL_RATE_SLACK` (8), `SECTOR_SAFETY` (4).
- `tools/level-rules.js` (the base file, SHARED with the already-finished `level-order` task) is untouched -- its own rule 5 still applies unmodified when `level-order` runs; only `level-rules-beats.js` filters that one failure back out for the `level-beats` task.
- `tools/verify.js`: `nearLimits()` branches on `R.FINAL_D_SLACK !== undefined` (true only for `level-rules-beats`): the level-order branch keeps the exact old "is level 50 the lowest" margin logic untouched; the level-beats branch adds margin checks for the new rule 6 (D-slack and rate-cap/rate-slack) and rule 7 (sector safety), driving the 300-run confirmation list. `report()` prints a new "## Informational (rules a, d, e, f...)" section from `ev.informational` (only present for level-beats) that never affects `status=pass|fail`. Added module-level `avg` / `r1` helpers used by the new `nearLimits` branch.
- `tools/test-beats.js`: new section D (synthetic data, independent of the harness/CI) asserts rules a/d/e/f (`block-rise`, `block-rate`, `boss-lowest`, `pre-boss`, `sector-rise`) never appear in `failures` and do appear in `informational` when violated; rules b/6/7 (`boss-gap`, `final-d`, `final-rate`, `sector-safety`) are confirmed enforced; the old `final` rule is confirmed gone for level-beats. All 4212 local checks pass (`node tools/test-beats.js`); `test-order.js`, `test-switches.js`, `test-wells.js`, `test-portals.js`, `test-remix.js`, `test.js` re-run locally, still green (unaffected).

## Step (remaining work item 2) - bot cache key fix
`tools/level-hash.js` `codeHash()` used a regex `^0[0-7]-.*\.js$` (+ `09-simulation.js` explicitly) to decide which `public/js` files are hashed into the bot-result cache key. That regex requires the character right after the leading digit(s) to be `-`, so it silently EXCLUDED every file with a letter before the dash (`08a-levels.js`, `08b-beats.js`, `02a/02b/10a/11a/11b/11c-*.js`) and, separately, excluded `08-world.js` itself (its second digit `8` is not in `[0-7]`). `08-world.js` is `genSegment` / the chunk and hazard placement the bots are scored against -- exactly the file session 5c flagged ("08-world.js is not in the bot cache key, so unflagged-by-layout levels may be served from cache after a gate change"). Fixed by replacing the regex with an explicit, reviewed list `LEVEL_JS` in `tools/level-hash.js`: kept everything the old code already covered (`01..07-*.js`, `09-simulation.js`) and added `08-world.js`, `08a-levels.js`, `08b-beats.js`, `08b-chunks.js` (the move/chunk builders `playMove` etc. that `08-world.js` and `08b-beats.js` both call -- same category of bug, left out of the brief's named list but equally code the bots depend on) and `12-flow.js` (`buildLevel`'s beat-engine wiring). Deliberately NOT a wider regex: an explicit list keeps unrelated files (rendering, UI, shop, audio) out of the key so they don't invalidate the whole 50-level cache. `.github/workflows/verify.yml` `cache_version` default bumped `v1` -> `v2` so the next run ignores every previously cached bot result (old cache entries are stale now that more code is covered). Verified locally: `node tools/level-hash.js --out ...` still produces exactly 50 level hashes and a `code` hash that differs from before the file-list change (confirming the new files now affect the key).

Next: remaining-work items 3-8 (full verify run and fix loops, 300-run confirmation, docs/levels.md regeneration + LEVELS_MOVED=false + hash refresh, final full run, playtest sheet, final write-up).

## Session 8 (log): finishing under the enforced rules
- State found: items 1 and 2 were done (cac76a3). Full run 50735689856 (cac76a3): `report` red on ONE enforced failure (rule 6: level 50 48% vs lowest 37%, level 40) AND `identity`, `beats-lint`, `static 6` red.
- Those three had one cause: commit 9a2b49a (green boost anchor, not part of this task) changed `daily 2026-02-09` on purpose. Checked: its parent equals BASE_SHA on every daily / bonus / Free layout; 9a2b49a introduces the only difference.
- DEVIATION (identity): tools/identity-moved.js excuses exactly that layout at exactly that hash (verify.js identity for level-beats, test-order.js h). Any other change still fails (checked with a wrong pin).

- identity pin: pushed to main as 56b4096
- Tuning (rule 6): level 50 beat 11 Sw3+Fg2 -> Sw3+Fg3. Local 300 runs at 80 ms with CI's flagged seed ranges (reproduces CI exactly: 144/300 before): 120/300 = 40% after (lowest 37%, max 45%; boss floor 35%). L2+Sw2 did not fit; first L1 -> L2 gave 34% (under the boss floor). docs/levels.md regenerated.
- Full run 50738684158 (e53f6ef): every level-beats job green, ALL ENFORCED PASS RULES hold. 300-run confirmation (levels 5 13 23 27 28 32 33 40 50; under the cap of 10, none left out): green. Level 50 = 40%, D 89.5 (highest); lowest = level 40 at 37%. Rules b / c margins are all > 5 points. Exceptions used since the reset: 0 of 3.
- Step 5 of the remaining work: LEVELS_MOVED = false, tools/layouts.json refreshed (level hashes only; bonus / daily unchanged), test.js green.
- Final full run 50739156034 (74fec9d, fresh cache final-v3): 105 jobs success, 15 skipped (other tasks' jobs). Playtest sheet pushed to main as 3bce55c.

## Final summary
ENFORCED (run 50739156034): **All ENFORCED PASS RULES hold.** 300-run confirmation green (levels 5 13 23 27 28 32 33 40 50). identity, beats-lint, static (all unit tests), windows, render, perf green. LEVELS_MOVED = false, layout hashes refreshed. docs/levels.md matches the scripts.
Exceptions since the reset: none (0 of 3).

Deviations:
- identity: `daily 2026-02-09` is compared to its hash after 9a2b49a (another task), not to BASE_SHA (tools/identity-moved.js).
- the pasted tokens were classic PATs, not fine-grained; used only from a mode-600 file outside the repo.
- level 22 takes 103 s for the 80 ms bot, over the 100 s normal cap (not an enforced rule; watch it in the playtest).
- brief example scripts have more beats than the time plan allows; the time plan won.

Follow-up ideas: (1) bots that can be hurt by boost / wind / moving / fragile / fog, so rules a / e / f become measurable; (2) real player data from Poki (retries and drop-off per level) for the first human tuning pass; (3) a checkpoint inside long levels if the playtest says retries hurt.

### Final bot table (time = seconds at 80 ms)
| Level | Sector | Role | Strong % | Medium % | Weak % | Deaths/run | Time s | Score | Load | D | Runs | Flags |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1 | normal | 100 | 100 | 100 | 0 | 29 | 0 | 8 | 2.8 | 60 |  |
| 2 | 1 | intro (light) | 100 | 100 | 100 | 0 | 34 | 0 | 24 | 8.4 | 60 |  |
| 3 | 1 | intro (light) | 98 | 100 | 98 | 0.08 | 63 | 1 | 33 | 12.5 | 60 |  |
| 4 | 1 | intro (light) | 100 | 100 | 98 | 0.12 | 61 | 1 | 36 | 13.6 | 60 |  |
| 5 | 1 | boss | 97 | 76 | 25 | 1.55 | 74 | 34 | 46 | 50.1 | 300* |  |
| 6 | 1 | breather + intro (light) | 100 | 100 | 100 | 0.02 | 61 | 0 | 41 | 14.4 | 60 |  |
| 7 | 1 | intro (light) | 97 | 98 | 72 | 0.42 | 74 | 10 | 41 | 24.4 | 60 |  |
| 8 | 1 | intro (light) | 100 | 98 | 100 | 0.17 | 72 | 1 | 39 | 14.7 | 60 |  |
| 9 | 1 | pressure + intro (light) | 100 | 100 | 100 | 0.03 | 73 | 0 | 37 | 13 | 60 |  |
| 10 | 1 | boss | 38 | 43 | 22 | 2.17 | 102 | 65 | 46 | 81.1 | 60 |  |
| 11 | 2 | intro (heavy) | 100 | 100 | 98 | 0.47 | 74 | 1 | 37 | 14 | 60 |  |
| 12 | 2 | normal | 100 | 100 | 95 | 0 | 85 | 2 | 50 | 19.5 | 60 |  |
| 13 | 2 | normal | 91 | 93 | 48 | 0.63 | 88 | 21 | 52 | 39.2 | 300* |  |
| 14 | 2 | normal | 100 | 100 | 80 | 0.13 | 85 | 6 | 53 | 24.5 | 60 |  |
| 15 | 2 | boss | 50 | 60 | 12 | 2.12 | 106 | 57 | 49 | 74.2 | 60 |  |
| 16 | 2 | breather + intro (heavy) | 100 | 100 | 100 | 0 | 61 | 0 | 38 | 13.3 | 60 |  |
| 17 | 2 | normal | 100 | 100 | 100 | 0 | 87 | 0 | 53 | 18.5 | 60 |  |
| 18 | 2 | normal | 100 | 83 | 22 | 1.13 | 91 | 31 | 59 | 51.7 | 60 |  |
| 19 | 2 | pressure | 87 | 93 | 43 | 0.68 | 84 | 24 | 56 | 43.6 | 60 |  |
| 20 | 2 | boss | 60 | 72 | 8 | 1.68 | 102 | 50 | 56 | 69.6 | 60 |  |
| 21 | 3 | intro (heavy) | 100 | 100 | 100 | 0.03 | 74 | 0 | 42 | 14.7 | 60 |  |
| 22 | 3 | normal | 100 | 90 | 30 | 0.87 | 103 | 26 | 51 | 43.8 | 60 |  |
| 23 | 3 | normal | 100 | 94 | 44 | 0.76 | 97 | 19 | 52 | 37.2 | 300* |  |
| 24 | 3 | normal | 100 | 100 | 88 | 0.13 | 93 | 4 | 50 | 21.5 | 60 |  |
| 25 | 3 | boss | 88 | 72 | 52 | 1.28 | 98 | 30 | 45 | 45.8 | 60 |  |
| 26 | 3 | breather | 100 | 98 | 58 | 0.35 | 98 | 14 | 51 | 31.9 | 60 |  |
| 27 | 3 | normal | 99 | 91 | 64 | 1.29 | 93 | 15 | 54 | 33.9 | 300* |  |
| 28 | 3 | normal | 100 | 100 | 99 | 0 | 79 | 0 | 51 | 17.8 | 300* |  |
| 29 | 3 | pressure | 98 | 82 | 17 | 1.35 | 99 | 34 | 54 | 52.9 | 60 |  |
| 30 | 3 | boss | 37 | 58 | 20 | 1.6 | 101 | 59 | 54 | 77.9 | 60 |  |
| 31 | 4 | intro (heavy) | 100 | 100 | 100 | 0 | 59 | 0 | 35 | 12.3 | 60 |  |
| 32 | 4 | normal | 99 | 84 | 49 | 1.31 | 83 | 23 | 55 | 42.3 | 300* |  |
| 33 | 4 | normal | 99 | 98 | 64 | 0.45 | 84 | 12 | 47 | 28.5 | 300* |  |
| 34 | 4 | normal | 100 | 98 | 97 | 0.05 | 81 | 2 | 57 | 22 | 60 |  |
| 35 | 4 | boss | 70 | 58 | 22 | 1.63 | 103 | 50 | 52 | 68.2 | 60 |  |
| 36 | 4 | breather | 100 | 100 | 90 | 0 | 87 | 3 | 50 | 20.5 | 60 |  |
| 37 | 4 | normal | 100 | 100 | 85 | 0.07 | 91 | 5 | 58 | 25.3 | 60 |  |
| 38 | 4 | normal | 98 | 97 | 73 | 0.78 | 92 | 10 | 55 | 29.3 | 60 |  |
| 39 | 4 | pressure | 100 | 100 | 97 | 0.15 | 88 | 1 | 61 | 22.3 | 60 |  |
| 40 | 4 | boss | 25 | 37 | 38 | 2.3 | 98 | 66 | 49 | 83.2 | 300* |  |
| 41 | 5 | intro (heavy) | 100 | 100 | 100 | 0.03 | 69 | 0 | 32 | 11.2 | 60 |  |
| 42 | 5 | normal | 100 | 90 | 40 | 0.92 | 97 | 23 | 51 | 40.8 | 60 |  |
| 43 | 5 | intro (heavy) | 100 | 100 | 100 | 0 | 65 | 0 | 32 | 11.2 | 60 |  |
| 44 | 5 | normal | 100 | 100 | 100 | 0 | 84 | 0 | 60 | 21 | 60 |  |
| 45 | 5 | boss | 22 | 62 | 53 | 1.5 | 96 | 51 | 46 | 67.1 | 60 |  |
| 46 | 5 | intro (heavy) | 100 | 100 | 100 | 0 | 65 | 0 | 32 | 11.2 | 60 |  |
| 47 | 5 | normal | 100 | 100 | 100 | 0.02 | 86 | 0 | 55 | 19.3 | 60 |  |
| 48 | 5 | normal | 100 | 83 | 35 | 1.02 | 88 | 27 | 57 | 47 | 60 |  |
| 49 | 5 | pressure | 97 | 93 | 32 | 0.7 | 88 | 24 | 51 | 41.8 | 60 |  |
| 50 | 5 | boss | 59 | 40 | 5 | 2.22 | 95 | 66 | 67 | 89.5 | 300* |  |

## Block and sector averages (D and 80 ms clear rate)

| Group | Levels | Average D | Change | Average 80 ms % | Average time s |
|---|---|---|---|---|---|
| Block 1 | 1-5 | 17.5 | - | 95.2 | 52.2 |
| Block 2 | 6-10 | 29.5 | +12 | 87.8 | 76.4 |
| Block 3 | 11-15 | 34.3 | +4.8 | 90.6 | 87.6 |
| Block 4 | 16-20 | 39.3 | +5.1 | 89.6 | 85 |
| Block 5 | 21-25 | 32.6 | -6.7 | 91.2 | 93 |
| Block 6 | 26-30 | 42.9 | +10.3 | 85.8 | 94 |
| Block 7 | 31-35 | 34.7 | -8.2 | 87.6 | 82 |
| Block 8 | 36-40 | 36.1 | +1.5 | 86.8 | 91.2 |
| Block 9 | 41-45 | 30.3 | -5.9 | 90.4 | 82.2 |
| Block 10 | 46-50 | 41.8 | +11.5 | 83.2 | 84.4 |
| Sector 1 | 1-10 | 23.5 | - | 91.5 | 64.3 |
| Sector 2 | 11-20 | 36.8 | +13.3 | 90.1 | 86.3 |
| Sector 3 | 21-30 | 37.7 | +0.9 | 88.5 | 93.5 |
| Sector 4 | 31-40 | 35.4 | -2.3 | 87.2 | 86.6 |
| Sector 5 | 41-50 | 36 | +0.6 | 86.8 | 83.3 |

## Informational (rules a, d, e, f -- never fail the job; judged by the human playtest instead)

- rule e (informational): block 11-15 averages 90.6% at 80 ms, not below the block before (87.8%)
- rule a (informational): block 21-25 averages D 32.6, only -6.7 above the block before (39.3), needs 3
- rule e (informational): block 21-25 averages 91.2% at 80 ms, not below the block before (89.6%)
- rule a (informational): block 31-35 averages D 34.7, only -8.2 above the block before (42.9), needs 3
- rule e (informational): block 31-35 averages 87.6% at 80 ms, not below the block before (85.8%)
- rule a (informational): block 36-40 averages D 36.1, only 1.5 above the block before (34.7), needs 3
- rule a (informational): block 41-45 averages D 30.3, only -5.9 above the block before (36.1), needs 3
- rule e (informational): block 41-45 averages 90.4% at 80 ms, not below the block before (86.8%)
- rule d (informational): level 9 (D 13) is 4.8 easier than the other non-boss levels of its block (17.8), max 2
- rule d (informational): level 24 (D 21.5) is 10.4 easier than the other non-boss levels of its block (31.9), max 2
- rule d (informational): level 34 (D 22) is 5.7 easier than the other non-boss levels of its block (27.7), max 2
- rule d (informational): level 39 (D 22.3) is 2.7 easier than the other non-boss levels of its block (25), max 2
- rule f (informational): sector 4 averages D 35.4, not above sector 3 (37.7)

