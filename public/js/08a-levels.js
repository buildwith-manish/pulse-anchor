'use strict';
/* ======================================================================
   LEVEL TABLE  -  one hand-written row per level (bonus rounds not counted).
   This is the difficulty curve: edit a number here to change that level only.
     len      climb to the finish (world px), never above 15000 (about 2 minutes);
              past that, add challenge with density and combinations
     gap      vertical anchor spacing (px, plus up to 45 random)
     tight    0..1: how narrow laser gates are and how fast rotating lasers spin
     v0, v1   Void speed at the start and at the finish (px/s)
     the rest chance per section of that hazard / anchor type
     well     chance per section of a gravity well (0 = none; WELL_PLAN below has the count and strength).
     portal   chance per section of a portal pair (0 = none; PORTAL_PLAN below).
     switch   chance per section of a switch + gate section (0 = none; SWITCH_PLAN below has the count, the timer and the special cases).
     Ascent 2 (levels 41-50): ONE twist per level + at most one older mechanic (never wells / portals with wind); the final boss (50) is switch + portal + fog at low density.
     shrink   chance per plain hop that the anchor is a shrinking one (pink: it melts while the ball holds it; SHRINK_PLAN below has the time). 0 = none
     fog      radius in px of the visible circle around the ball (never below CFG.FOG_MIN = 320). 0 = clear
     gale     wind multiplier on every gust zone of the level (2 = doubled wind; the 'wind' column still says how many gusts). 0 = normal. Last column.
   Rhythm for a new hazard: introduce (alone) -> combine -> test.
   Shape: a sawtooth. After each boss and bonus round it eases off, then climbs past the old peak.
   ====================================================================== */
const LEVEL_COLS = ['len', 'gap', 'tight', 'v0', 'v1', 'glass', 'fragile', 'moving', 'gate', 'boost', 'wind', 'spinner', 'mine', 'well', 'portal', 'switch', 'shrink', 'fog', 'gale'];
const LEVEL_TABLE = [
//  len    gap  tight v0   v1  glass fragl moving gate boost wind spin  mine well portal switch shrink fog gale
  [6500, 188, 0, 37, 81, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 1  none
  [7500, 190, .07, 39, 86, .11, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 2  INTRO glass walls
  [8500, 192, .14, 41, 91, 0, 0, 0, .09, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 3  INTRO laser gates (GATE_EASE: wide early gates)
  [9500, 191, .09, 40, 87, 0, .14, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 4  INTRO amber anchors
  [10500, 194, .21, 43, 96, .12, .1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 5  BOSS: gate + glass + amber  [step 6 tuned]
  [11000, 192, .05, 41, 91, 0, 0, .12, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 6  INTRO sliding anchors
  [11500, 193, .14, 40, 88, 0, 0, 0, 0, 0, 0, .09, 0, 0, 0, 0, 0, 0, 0], // 7  INTRO rotating lasers (the laser fan)  [step 6 tuned: spinner]  [finish 2/5: v0 42 -> 40, v1 94 -> 88 = more room under the 15-point spike rule (L7 sat at 14 points, limit 15); the Void speed is not read by level generation]
  [12000, 196, .22, 44, 97, 0, 0, 0, 0, .16, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 8  INTRO boost anchors  [finish 2/5: gate .06 -> 0: the level never placed a gate (any chance >= .064 places 2 and fails the >= 90 % rule). GATE_EASE[8] stays: the daily challenge (n 8) still has gates]
  [12500, 198, .32, 47, 104, 0, 0, 0, 0, 0, .16, 0, 0, 0, 0, 0, 0, 0, 0], // 9  INTRO wind zones
  [13000, 196, .24, 46, 106, 0, 0, 0, .06, 0, .15, .08, 0, 0, 0, 0, 0, 0, 0], // 10  BOSS: rotors + laser gates + wind (GATE_EASE)  [step 6 tuned: spinner, gate, tight]
  [11000, 195, .15, 40, 89, 0, 0, 0, 0, 0, 0, 0, 0, .12, 0, 0, 0, 0, 0], // 11  INTRO gravity wells: one weak well, nothing else, short
  [14000, 200, .18, 49, 109, 0, 0, 0, 0, 0, 0, 0, 0, .1, 0, 0, 0, 0, 0], // 12  well  [finish 2/5: glass .13 -> 0: no glass wall was ever placed here]
  [14500, 197, .22, 46, 102, 0, .17, .15, 0, 0, 0, .08, 0, 0, 0, 0, 0, 0, 0], // 13  rotors + sliding + amber
  [15000, 200, .7, 49, 110, 0, 0, .22, 0, 0, 0, 0, 0, .1, 0, 0, 0, 0, 0], // 14  well + sliding anchors (tight capped at .70; the well is softened in WELL_PLAN)
  [15000, 203, .48, 52, 115, .12, 0, 0, .04, 0, 0, 0, 0, .1, 0, 0, 0, 0, 0], // 15  BOSS: well beside the last section before the gate + laser gates + glass  [step 6 tuned]
  [11000, 199, .15, 48, 99, 0, 0, 0, 0, 0, 0, 0, .12, 0, 0, 0, 0, 0, 0], // 16  INTRO drifting mines: alone, short, easy
  [15000, 203, .62, 52, 116, 0, 0, 0, 0, 0, .15, 0, .14, 0, 0, 0, 0, 0, 0], // 17  mines + wind
  [15000, 205, .56, 54, 121, 0, 0, 0, 0, 0, 0, 0, .14, .1, 0, 0, 0, 0, 0], // 18  mines + well
  [15000, 202, .7, 51, 114, 0, 0, 0, 0, .15, 0, 0, 0, .1, 0, 0, 0, 0, 0], // 19  two wells + boost anchors (tight capped at .70; wells softened in WELL_PLAN)
  [15000, 207, .6, 56, 125, 0, 0, .19, .1, 0, 0, 0, .1, 0, 0, 0, 0, 0, 0], // 20  BOSS: mines + laser gates + sliding anchors (no old data for this mix: retune in step 6)  [step 6 tuned: gate, mine, tight]
  [10500, 196, .15, 44, 96, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, .1, 0, 0, 0], // 21  INTRO switches: short, easy, alone (switch on the first anchor orbit, laser wall above it, longest timer)
  [15000, 205, .55, 54, 120, 0, 0, 0, .06, 0, 0, 0, 0, 0, 0, .12, 0, 0, 0], // 22  switch + laser gates  [step 6 tuned: gate]
  [15000, 208, .45, 57, 128, 0, 0, .19, 0, 0, 0, 0, 0, 0, 0, .12, 0, 0, 0], // 23  switch + sliding anchors
  [15000, 210, .66, 59, 133, 0, 0, 0, 0, 0, 0, 0, 0, .1, 0, .12, 0, 0, 0], // 24  switch + well
  [15000, 207, .4, 56, 125, .14, 0, 0, 0, 0, 0, 0, 0, 0, 0, .1, 0, 0, 0], // 25  BOSS: the switch (before the approach pocket) opens the boss gate + glass  [step 6 tuned: tight]
  [15000, 206, .5, 55, 124, 0, 0, 0, 0, 0, .15, .12, 0, 0, 0, 0, 0, 0, 0], // 26  after boss: rotors + wind (old row 26 base numbers)  [step 6 tuned: tight]
  [15000, 214, .6, 54, 122, 0, 0, 0, .06, 0, 0, 0, 0, .1, 0, 0, 0, 0, 0], // 27  well + laser gates (old row had v1 141: a spike; listed v0 56, v1 128, tight capped at .70)  [step 6 tuned: tight, gate]  [finish 2/5: v0 56 -> 54, v1 128 -> 122 = more room under the 15-point spike rule (L27 sat at 14 points, limit 15); the Void speed is not read by level generation]
  [15000, 204, .35, 54, 120, 0, .18, 0, 0, 0, 0, 0, .16, 0, 0, 0, 0, 0, 0], // 28  mines + amber anchors
  [15000, 208, .5, 55, 124, 0, 0, 0, 0, .14, 0, 0, 0, 0, 0, .12, 0, 0, 0], // 29  two switches + boost anchors
  [15000, 207, .5, 57, 128, 0, 0, .18, .14, 0, 0, .12, .1, 0, 0, 0, 0, 0, 0], // 30  BOSS: laser gates + sliding anchors + rotors + mines (4 types)  [step 6 tuned: tight]
  [11000, 198, .15, 46, 102, 0, 0, 0, 0, 0, 0, 0, 0, 0, .7, 0, 0, 0, 0], // 31  INTRO portals: one pair, alone, short, easy, a laser wall between the rings
  [15000, 208, .62, 59, 132, 0, 0, 0, .05, 0, 0, 0, 0, 0, .12, 0, 0, 0, 0], // 32  portal + laser gates (old gate chance .05 kept)
  [15000, 210, .62, 60, 134, .45, 0, 0, 0, 0, 0, 0, 0, 0, .1, 0, 0, 0, 0], // 33  portal + glass (the old row 33)
  [15000, 208, .45, 54, 122, 0, 0, .22, 0, 0, 0, 0, 0, 0, .12, 0, 0, 0, 0], // 34  two portal pairs + sliding anchors
  [15000, 210, .5, 59, 134, 0, 0, 0, .16, 0, 0, 0, 0, 0, .12, 0, 0, 0, 0], // 35  BOSS: side-by-side portal pair in the approach to the boss gate + laser gates  [step 6 tuned]
  [15000, 214, .55, 59, 134, 0, 0, 0, .07, 0, 0, 0, 0, .1, 0, 0, 0, 0, 0], // 36  after boss: two wells + laser gates (tight capped at .70)  [step 6 tuned: gate, tight]
  [15000, 210, .62, 59, 131, 0, 0, 0, 0, 0, 0, 0, 0, .1, 0, .12, 0, 0, 0], // 37  switch + one well
  [15000, 208, .5, 59, 132, 0, .12, 0, .13, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 38  laser gates + amber anchors  [finish 2/5: spinner .08 -> 0: no rotor was ever placed here]
  [15000, 210, .68, 60, 136, 0, 0, 0, 0, 0, 0, 0, 0, 0, .12, .12, 0, 0, 0], // 39  switch + portal
  [15000, 214, .65, 62, 141, 0, 0, .16, 0, 0, 0, 0, 0, 0, .08, .08, 0, 0, 0], // 40  BOSS: switch (also opens the boss gate) + portal + sliding anchors, low density, no wind  [step 6 tuned: moving, tight]
  // ---- Ascent 2 (41-50): one twist per level + at most one older mechanic (50: three at low density); no wells / portals with wind; bonus rounds after 42, 45, 48
  //  len    gap  tight v0   v1  glass fragl moving gate boost wind spin mine well portal switch shrink fog gale
  [11000, 200, .15, 48, 106, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, .35, 0, 0], // 41  after final boss: INTRO shrinking anchors - alone, short, long fuse (2.6 s)
  [15000, 208, .6, 56, 124, 0, 0, 0, .12, 0, 0, 0, .14, 0, 0, 0, .3, 0, 0], // 42  shrink + mines  [step 6 tuned: gate, tight]
  [11500, 200, .15, 49, 108, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 420, 0], // 43  after bonus: INTRO fog - alone, short, the widest circle (420 px)
  [15000, 208, .50, 57, 128, 0, 0, 0, 0, .18, 0, 0, 0, 0, 0, 0, 0, 380, 0], // 44  fog + boost anchors
  [15000, 212, .6, 59, 134, .14, 0, 0, 0, 0, 0, .12, 0, 0, 0, 0, .3, 0, 0], // 45  BOSS: shrink + glass + rotors (fuse 2.0 s) + the boss gate
  [11500, 200, .20, 49, 108, 0, 0, 0, 0, 0, .30, 0, 0, 0, 0, 0, 0, 0, 2], // 46  after boss + bonus: INTRO gale (doubled wind) - alone, short, easy gusts
  [15000, 208, .40, 58, 130, 0, 0, .18, 0, 0, .26, 0, 0, 0, 0, 0, 0, 0, 2], // 47  doubled wind + moving anchors
  [15000, 212, .45, 59, 128, 0, 0, 0, .07, 0, 0, 0, 0, 0, .12, 0, 0, 0, 0], // 48  portal + laser gates  [step 6 tuned: gate, tight, v1]
  [13000, 204, .35, 54, 120, 0, 0, 0, 0, .16, 0, 0, 0, 0, 0, 0, .30, 0, 0], // 49  after bonus: ease off - shrink + boost anchors (fuse 1.9 s)
  [15000, 214, .75, 64, 146, 0, 0, 0, .05, 0, 0, 0, 0, 0, .1, .14, 0, 420, 0] // 50  FINAL BOSS (KEPT ON PURPOSE: a 4th type, gate .05 - boss cap 4; see docs/progress/level-order.md "Human must look at"): switch (also opens the boss gate) + portal + fog (420 px) + a few gates (4th type, boss cap), low density, the hardest level; the only tight .75  [step 6 tuned: gate .05 / switch .14 keep every gate window >= 150 ms]
].map(r => Object.fromEntries(LEVEL_COLS.map((k, i) => [k, r[i]])));
const levelRow = n => LEVEL_TABLE[Math.min(n, LEVEL_TABLE.length) - 1];

/* The daily challenge plays level feels 4-11 (dailyConfig: n = 4..11). Its layouts must NEVER change, so it does not read LEVEL_TABLE at all:
   DAILY_TABLE is a frozen copy of the rows 4-11 as they were before the "Level order" task (commit ac1ba37; row 11 is the old pre-well row 11).
   The daily's void speed (09-simulation.js) and its chunk picker (08b-chunks.js, via dailyIntro) read the same frozen data.
   Bonus rounds and Free mode never read the table (bonus: safe anchors only; Free: freeRow()), so they need no copy. */
const DAILY_TABLE = [
//  len    gap  tight v0   v1  glass fragl moving gate boost wind spin mine well portal switch shrink fog gale
  [  9500,  191,  .09,  40,   87,    0,    0,  .12,    0,    0,    0,    0, 0, 0, 0, 0, 0, 0, 0], // 4
  [ 10500,  194,  .21,  43,   96,  .12,  .15,  .14,    0,    0,    0,    0, 0, 0, 0, 0, 0, 0, 0], // 5  (boss)
  [ 11000,  192,  .05,  41,   91,    0,    0,    0,  .07,    0,    0,    0, 0, 0, 0, 0, 0, 0, 0], // 6
  [ 11500,  193,  .18,  42,   94,  .12,  .15,  .13,  .10,  .16,    0,    0, 0, 0, 0, 0, 0, 0, 0], // 7
  [ 12000,  196,  .22,  44,   97,  .13,  .15,  .13,  .09,  .16,    0,    0, 0, 0, 0, 0, 0, 0, 0], // 8
  [ 12500,  198,  .32,  47,  104,    0,    0,    0,    0,    0,  .16,    0, 0, 0, 0, 0, 0, 0, 0], // 9
  [ 13000,  196,  .15,  45,   99,  .13,   .1,  .14,  .08,  .16,  .15,    0, 0, 0, 0, 0, 0, 0, 0], // 10 (boss)
  [ 13500,  195,  .23,  44,   97,  .13,  .16,  .14,  .11,  .16,  .15,    0, 0, 0, 0, 0, 0, 0, 0]  // 11 (the old pre-well row 11, was DAILY_ROW_11)
].map(r => Object.fromEntries(LEVEL_COLS.map((k, i) => [k, r[i]])));
/* the mechanics that were introduced at level n in the OLD table (the daily's chunk picker plays 'easy chunks' on them); frozen */
const DAILY_INTRO = { 4: ['moving'], 6: ['gate'], 7: ['boost'], 9: ['wind'], 11: ['well'] };
const rowFor = c => (c.daily && DAILY_TABLE[c.n - 4]) || levelRow(c.n);
const introFor = c => c.daily ? (DAILY_INTRO[c.n] || []) : introducedAt(c.n);

/* Gravity wells. The table's 'well' column is the chance per section; this is the rest of the plan for those levels
     n     how many wells the level gets (a section rolls the chance until n are placed; a late section forces the rest)
     K     pull strength (CFG.WELL_K = 1400 when missing); 11 is the weak intro well
     off   sideways distance (px) of the well from the middle of the hop it sits beside: smaller = closer to the path = stronger effect
     boss  the well goes beside the last section before the boss gate pocket (not at a random section)
   Wells use their own seeded RNG (wellRng), never the shared generation one. */
const WELL_PLAN = {
  11: { n: 1, K: 800,  off: 100 },
  12: { n: 1, K: 1000, off: 95 },
  14: { n: 1, K: 1600, off: 75 },
  15: { n: 1, K: 1100, off: 95, boss: true },
  18: { n: 1, K: 1400, off: 90 },
  19: { n: 2, K: 1800, off: 80 },
  24: { n: 1, K: 1200, off: 95 },
  27: { n: 1, K: 1300, off: 95 },
  36: { n: 2, K: 1400, off: 90 },
  37: { n: 1, K: 1400, off: 90 }
};

/* Portals. The table's 'portal' column is the chance per section; this is the rest of the plan for those levels (filled in step 5)
     n        how many pairs the level gets (a section rolls the chance until n are placed; a late section forces the rest)
     wall     a full-width laser wall just above the entry ring: the rings are the only way up (the intro)
     boss     the pair is built in the approach to the boss gate pocket, side by side (lateral), not at a random section
     rise     how far above the entry ring the exit ring is (default 280)
     minAlt   earliest altitude (default 600)
   Portals use their own seeded RNG (portalRng), never the shared generation one. */
const PORTAL_PLAN = {
  31: { n: 1, wall: true, minAlt: 500 },     // intro: one pair, alone, a laser wall between the rings: the portal is the obvious way
  32: { n: 1 },                              // portal + laser gates
  33: { n: 1 },                              // portal + glass
  34: { n: 2, minAlt: 900 },                 // test: two pairs, no wall, the rings are simply the way up (with sliding anchors around)
  35: { n: 1, boss: true },                  // boss twist: side-by-side pair in the approach to the boss gate
  39: { n: 1 },                              // switch + portal (SWITCH_PLAN 39)
  40: { n: 1 },                              // boss: switch + portal + moving anchors
  48: { n: 1 },                              // portal + laser gates
  50: { n: 2 }                               // final boss: switch + portal + fog (step 6: two pairs)
};

/* Switches. The table's 'switch' column (last column, 0 = none; step 5 adds it) is the chance per section; this is the rest of the plan for those levels
     n        how many ordinary switch sections the level gets (a section rolls the chance until n are placed; a late section forces the rest). 0 = none
     first    the intro: the switch sits on the orbit of the level's first anchor, the laser wall right above it
     boss     one more switch, just before the boss approach pocket, linked to the BOSS gate
     dur      seconds the gate stays off after a touch (default CFG.SWITCH_T 3.5)
     minAlt   earliest altitude (default 600)
   Switches use their own seeded RNG (switchRng), never the shared generation one. */
const SWITCH_PLAN = {
  21: { n: 2, first: true, dur: 4.5 },       // intro: the switch on the FIRST anchor's orbit, then two more of the same, alone, longest timer
  22: { n: 2, dur: 4.2 },                    // switch + laser gates
  23: { n: 2, dur: 4.0 },                    // switch + sliding anchors
  24: { n: 1, dur: 3.8 },                    // switch + one well
  25: { n: 0, boss: true, dur: 3.8 },        // boss: only the switch before the approach pocket; it opens the boss gate
  29: { n: 2, dur: 3.5 },                    // switch + boost anchors
  37: { n: 2, dur: 3.5 },                    // switch + one well
  39: { n: 2, dur: 3.25 },                   // switch + one portal pair
  40: { n: 2, boss: true, dur: 3.0 },        // boss: two ordinary switches + the boss-gate switch (step 6: was n 1, 90% clear)
  50: { n: 3, boss: true, dur: 2.75 }        // final boss: ordinary switches + the boss-gate switch, the shortest timer of the game (step 6: n 1 -> 3)
};

/* Shrinking anchors (Ascent 2). The table's 'shrink' column is the chance per plain hop; this is the rest of the plan.
     t   seconds the ball can hold a shrinking anchor before it has shrunk away (default CFG.SHRINK_T 2.4); shorter as the levels get harder
   Twist RNG: twistRng (own seeded RNG), never the shared generation one. Fog and doubled wind need no plan: the 'fog' column is the radius, the 'gale' column the multiplier. */
const SHRINK_PLAN = {
  41: { t: 2.6 },       // intro: alone, the longest fuse
  42: { t: 2.3 },       // + mines
  45: { t: 2.0 },       // boss: + glass
  49: { t: 1.9 }        // ease-off level: + boost anchors
};

/* Wider laser gates near the start of a level (px added to the gap, fading to nothing by 'until').
    Level 3: the gate intro - wide, forgiving gates for the first 300 m (level order task).
    Level 10: its first gates are static and 168 px wide, and they caused most of that level's deaths.
    Level 8: the first gate caused most weak-player deaths (old level 8). The level order task removed the gates from level 8, but the DAILY challenge (n 4-11, its own frozen table) still plays n = 8 with gates, so this entry must stay.
    (Levels 13 and 17 had an entry too; after the level order task they have no laser gates, so the entries are gone.) */
const GATE_EASE = { 3: { until: 3000, extra: 48 }, 8: { until: 1500, extra: 40 }, 10: { until: 3000, extra: 64 } };
const gateEase = (n, alt) => { const e = GATE_EASE[n]; return e && alt < e.until ? e.extra * (1 - alt / e.until * 0.35) : 0; };

/* the mechanics that appear for the very first time in level n */
const introducedAt = n => FEATURES.map(f => f.id).filter(id => LEVEL_TABLE.findIndex(r => r[id] > 0) === n - 1);
