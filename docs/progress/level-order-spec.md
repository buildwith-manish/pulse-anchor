# Level order - the task spec (copy of the owner's brief, kept here because the work spans several sessions)

TASK: put the 50 Pulse Anchor levels into the right order. Keep all 50 levels. Smooth easy-to-hard. Each mechanic is introduced in a fixed order, then mixes
with the older ones. This is a CHEAP re-order: most of the current bot-tuned table stays. Only mechanics move between levels, plus a short list of listed
number changes. Do NOT regenerate rows from formulas.

## Process
- 6 steps. CLAUDE.md step discipline: build steps 1-5 have no testing and no bug-fix passes; step 6 is the only testing step. Commit message: "Level order N/6: <what>".
- Start at origin/main at or after ac1ba37 (BASE_SHA = ac1ba378bccb34c9f229582f644b20f9ee77384f). tools/bot-shard.js exists on main.
- Progress file: docs/progress/level-order.md (BASE_SHA, status, SHA, files, decisions, "Known issues to check in the final step"), updated in every step's commit.
- Work directly on `main` of buildwith-manish/pulse-anchor, push after EVERY step (big steps 2-4: one commit per 10 levels, each pushed right away).
  Before each push `git pull --rebase origin main`, never force-push. Write "pushed to main as <sha>" next to each step in the progress file.
- Nothing runs locally (no game, bots, tests): everything runs on GitHub Actions (`gh workflow run verify.yml -f task=level-order`, `gh run watch`, `gh run view --log-failed`).
  The first step-6 run uses runs=30, later runs runs=60.
- The GitHub credential is never written into a file, commit, log or workflow. Revoke it at the very end.

## DO NOT CHANGE
anchor movement, hold/release/grab rules, gravity, grab reach, Overdrive logic; boss detection (boss = n % CFG.BOSS_EVERY === 0, every 5th level, with a boss gate);
the LEVEL_COLS order; bonus rounds (LEVELS_PER_BONUS stays 3, count-based); daily challenge layouts; Free mode layouts; saved stars stay on their level numbers (no migration).

## Types
A level's types are the columns > 0 among: glass, fragile, moving, gate, boost, wind (wind and gale count as ONE), spinner (the laser fan), mine, well, portal, switch,
shrink, fog. The boss gate does not count.
- Non-boss levels: at most 3 types. Boss levels (5, 10, 15 ... 50): at most 4. Old rows that stacked 6-8 types (7, 8, 13, 16, 18, 20, 22, 30) are rewritten.
- No wind/gale together with well or portal.
- A mechanic never appears before its intro level.

## Intro order
Light intros: glass 2, gate 3 (laser gates), fragile 4, moving 6, spinner 7 (laser fan), boost 8, wind 9.
Heavy intros: well 11, mine 16, switch 21, portal 31, shrink 41, fog 43, gale 46.
- Light intro = the new type + at most one already-taught type at low density. No dip rule (levels 2-9 are intros in a row).
- Heavy intro = the new type ALONE, short (len <= 11500), easy, at least 10 difficulty points easier than the level before it (tools/difficulty.js score).
- Post-boss rule: a NON-intro level right after a boss (26 and 36) may be at most 10 difficulty points easier than the level before that boss. Intro levels are exempt.
- Pool rule: from each intro on, a mechanic appears at least once in each of the windows 12-23, 24-35, 36-50 (only windows that start after its intro).

## Target mechanics per level (I = intro, B = boss)
```
 1: none
 2: glass (I)
 3: gate (I)
 4: fragile (I)
 5: B gate + glass + fragile
 6: moving (I)
 7: spinner (I)
 8: boost (I) + gate (low)
 9: wind (I)
10: B spinner + gate + wind
11: well (I, one weak well, nothing else)
12: well + glass
13: spinner + moving + fragile
14: well + moving
15: B well (beside the last section before the boss gate) + gate + glass
16: mine (I, alone)
17: mine + wind
18: mine + well
19: well (n 2) + boost
20: B mine + gate + moving
21: switch (I; switch on the first anchor's orbit, laser wall above it, longest timer)
22: switch + gate
23: switch + moving
24: switch + well
25: B switch (opens the boss gate) + glass
26: spinner + wind
27: well + gate
28: mine + fragile
29: switch (n 2) + boost
30: B gate + moving + spinner + mine
31: portal (I; one pair, laser wall between the rings)
32: portal + gate
33: portal + glass
34: portal (n 2) + moving
35: B portal pair side by side before the boss gate + gate
36: well (n 2) + gate
37: switch + well
38: spinner + gate + fragile
39: switch + portal
40: B switch + portal + moving
41: shrink (I)
42: shrink + mine
43: fog (I)
44: fog + boost (keep the old tuned row 44 as it is)
45: B shrink + glass + spinner
46: gale (I)
47: gale + moving
48: portal + gate
49: shrink + boost
50: FINAL BOSS switch + portal + fog, low density, hardest level of the game
```

## Numbers
- Base columns len, gap, v0, v1, tight stay as the OLD row of the same level number (the tuned curve is by position), except where listed. Mechanic columns, plan entries
  and the listed numbers change.
- Mechanic chances: reuse the old intro/chance value of that mechanic where one exists (portal intro .70, switch .10-.12, shrink .30-.35, fog 340-420, gale 2,
  well .10-.12, mine .12-.22); .10-.15 for mixed levels; keep the old gate/spinner chances on levels that had them. Mechanic columns not in a level's target list are 0.
- Heavy intros: 11: len 11000, tight .15, v0 40, v1 89. 16: len 11000, tight .15, v1 about 8 below the old row. 21 and 31: the old rows are already short and easy: keep them.
  41, 43, 46: keep.
- Light intros 3, 4, 6, 7: tight <= .14.
- Level 10 (boss, old row too easy): tight .30, v0 46, v1 106.
- Level 27 (old row has v1 141, a spike between 125 and 120): v0 56, v1 128, tight capped at .70.
- Cap tight at .70 on every level except the final boss (.75). `tight` drives only gate width, spinner length/speed, mine amplitude/speed and the easy/hard chunk mix
  (moving anchors do NOT read tight in the code), not wells; for 14 and 19 the spike is the well, so soften the wells: 14 (K 1600, off 75), 19 (K 1800, off 80).
- Level 26 keeps old row 26 base numbers (v1 124, tight .54): allowed by the post-boss rule (9 points below level 24).
- Final boss 50: highest tight (.75), v0 64, v1 146, and the highest hazard load of all 50 levels; fog radius 420 (the widest); switch timer dur 2.75 (level 40 stays 3.0).
  If the render check or a human finds the fog unreadable with portal rings and switches, replace fog by moving on level 50 and note it in the progress file.
- Plan tables: every level with a well/portal/switch has an entry; old entries on levels that no longer have that mechanic are deleted.
  - WELL_PLAN: 11 (K 800, off 100), 12 (K 1000, off 95), 14, 15 (boss), 18 (K 1400, off 90), 19 (n 2), 24 (K 1200, off 95), 27 (K 1300, off 95), 36 (n 2), 37.
  - PORTAL_PLAN: 31 (wall, old 21), 32, 33, 34 (n 2, minAlt 900), 35 (boss, old 25), 39, 40, 48, 50.
  - SWITCH_PLAN: 21 (first, n 2, dur 4.5), 22 (n 2, dur 4.2), 23 (n 2, dur 4.0), 24 (n 1, dur 3.8), 25 (boss, n 0, dur 3.8), 29 (n 2, dur 3.5), 37 (n 2, dur 3.5),
    39 (n 2, dur 3.25), 40 (boss, n 1, dur 3.0), 50 (boss, n 1, dur 2.75).
  - SHRINK_PLAN, fog and gale plans: keep as they are (check 42, 45, 49 still match).
- GATE_EASE (keyed to levels 8, 10, 13, 17): read what it does, keep it on 8 and 10, delete 13 and 17, apply it to level 3 (gate intro) if it is an "easy gates" rule.
- Level 20 has no old-row data for mine + gate + moving: use old row 20 base columns and set the three chances; expect to retune it in step 6.

## Steps
1/6: Fetch main, progress file + BASE_SHA. Read how `tight` and GATE_EASE are used. Audit everything keyed to a level number and list it with file names. CHECK whether
     bonus rounds, Free mode or anything else reads levelRow / LEVEL_TABLE. FREEZE the daily challenge (old rows 4-11 incl. old 11 in a DAILY_TABLE), and bonus / Free the same
     way if they read the table. Add a `level-order` task to tools/verify.js (ALL_TASKS; allowed "Changed levels": 1-50; daily, bonus and free are NOT allowed to change).
     Tooling changes (verify.js task, per-level bot mode, render scene for fog/gale, workflow) are allowed in step 1. No game change.
2/6: Rows 1-20 and their plan entries (including GATE_EASE).
3/6: Rows 21-40 and their plan entries (switch block 21-25, portal block 31-35).
4/6: Rows 41-50 and plan entries, final boss.
5/6: Player-facing texts: "NEW: ..." line, themes and banners match the new intros (2 GLASS WALLS, 3 LASER GATES, 7 LASER FAN, 11 GRAVITY WELL, 16 MINES, 21 SWITCHES,
     31 PORTALS, 41 SHRINKING ANCHORS, 43 FOG, 46 GALE). Update everything the step 1 audit found (shop hints, gem rewards, achievements).
6/6: add tools/test-order.js asserting: first appearance of each mechanic = its intro level; type caps (3, boss 4); no wind/gale with well/portal; the pool windows;
     heavy intros alone; level 50 has the highest tight/v0/v1; daily, bonus and Free layouts byte-identical to BASE_SHA (no monotonic check). Then run the verify workflow
     and tools/difficulty.js (bot 30/80/250 ms, 60 runs; 300 runs for flagged levels).

## PASS RULES (the only rules CI enforces) - implemented in tools/level-rules.js
- Levels 1-9: >= 90% clear at 80 ms. Every other non-boss level: >= 50%. Bosses (every 5th level): 35-85%.
- No non-boss level is more than 15 difficulty points harder than the NEXT level (exempt: a level whose next level is a heavy intro).
- Heavy intros (11, 16, 21, 31, 41, 43, 46) are at least 10 points easier than the level before them.
- Non-intro levels right after a boss (26, 36): at most 10 points easier than the level before that boss.
- Level 50 has the lowest 80 ms clear rate of all non-intro levels.
Step 6 may change only mechanic chances, tight, well/portal/switch plan numbers, and v0/v1 by at most 6 on a flagged level. Fix all failed levels of one run in ONE
commit. Repeat until green, then stop and write the final bot table and what a human must look at (fog and wind on a real screen, boss pockets, level 50 fog + portal +
switch, real-device feel) into the progress file.

## Workflow shape (verify.yml, task=level-order)
static (syntax, tools/test.js, tools/test-order.js) | byte-identity (daily, bonus, Free by layout hash; levels 1-50 may differ) | bots (matrix level 1..50, tools/bot-level.js,
timeout 60, max-parallel 40) | windows (level groups 1-10 ... 41-50, tools/windows.js --min 150) | render (existing scenes + `levels`) | plan + flagged (300-run re-run of every
level that breaks a PASS RULE, up to 10) | report (always; table to $GITHUB_STEP_SUMMARY and docs/progress/level-order-results.md; fails only for PASS RULES; commits only
that file with "Level order CI: results <run id> [skip ci]"). Permissions: top-level contents: read, only `report` gets contents: write.
Step-6 loop: `gh workflow run verify.yml -f task=level-order` -> watch -> `gh run view --log-failed` -> fix ALL failed levels in ONE commit -> pull --rebase -> push -> run again.
If a job fails because of CI or the new tooling, fix the workflow or tool, not the game, and write it in the progress file.
Level 44 stays fog + boost (its old tuned row); fog with portal and switch only exists on level 50 and needs a human look at the render PNGs.
