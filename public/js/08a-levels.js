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
  [6500, 188, 0, 37, 81, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 1  FOUNDATIONS | slot 1 - | none  [level-beats 1/8: mix table; mechanic columns only]
  [7500, 190, .07, 39, 86, .11, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 2  FOUNDATIONS | slot 2 I | G  [level-beats 1/8: mix table; mechanic columns only]
  [13050, 192, .14, 41, 91, .12, 0, 0, .09, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 3  FOUNDATIONS | slot 3 I | G L  [level-beats 1/8: mix table; mechanic columns only]
  [13050, 191, .09, 40, 87, 0, .14, 0, .10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 4  FOUNDATIONS | slot 4 I | F L  [level-beats 1/8: mix table; mechanic columns only]
  [14500, 194, .30, 43, 100, .12, .1, 0, .10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 5  FOUNDATIONS | slot 5 MB | F G L  [level-beats 1/8: mix table; mechanic columns only]
  [13050, 192, .05, 41, 91, 0, 0, .12, .06, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 6  FOUNDATIONS | slot 6 I, easier | L M  [level-beats 1/8: mix table; mechanic columns only]
  [14500, 193, .14, 40, 88, 0, .14, 0, 0, 0, 0, .09, 0, 0, 0, 0, 0, 0, 0], // 7  FOUNDATIONS | slot 7 I | F S  [level-beats 1/8: mix table; mechanic columns only]
  [15950, 196, .22, 44, 97, .12, 0, 0, .10, .16, 0, 0, 0, 0, 0, 0, 0, 0, 0], // 8  FOUNDATIONS | slot 8 I | B G L  [level-beats 1/8: mix table; mechanic columns only]
  [15950, 198, .32, 51, 110, 0, 0, .16, .10, 0, .16, 0, 0, 0, 0, 0, 0, 0, 0], // 9  FOUNDATIONS | slot 9 I | L M W  [level-beats 1/8: mix table; mechanic columns only]
  [20300, 196, .20, 41, 100, 0, 0, .16, .06, 0, .15, .08, 0, 0, 0, 0, 0, 0, 0], // 10  FOUNDATIONS | slot 10 SB | L M S W  [level-beats 1/8: mix table; mechanic columns only]
  [14500, 195, .15, 40, 89, 0, 0, 0, .05, 0, 0, 0, 0, .12, 0, 0, 0, 0, 0], // 11  GRAVITY | slot 1 I | L Wl  [level-beats 1/8: mix table; mechanic columns only]
  [18850, 200, .18, 53, 115, 0, 0, .16, 0, 0, 0, 0, 0, .1, 0, 0, 0, 0, 0], // 12  GRAVITY | slot 2 Ln | M Wl  [level-beats 1/8: mix table; mechanic columns only]
  [18850, 197, .22, 50, 108, 0, 0, 0, 0, .15, 0, .08, 0, .10, 0, 0, 0, 0, 0], // 13  GRAVITY | slot 3 Pr | B S Wl  [level-beats 1/8: mix table; mechanic columns only]
  [18850, 200, .7, 53, 116, .12, .14, 0, 0, 0, 0, 0, 0, .1, 0, 0, 0, 0, 0], // 14  GRAVITY | slot 4 Pr | F G Wl  [level-beats 1/8: mix table; mechanic columns only]
  [21750, 203, .34, 50, 110, 0, 0, .16, .04, 0, 0, .10, 0, .1, 0, 0, 0, 0, 0], // 15  GRAVITY | slot 5 MB | L M S Wl  [level-beats 1/8: mix table; mechanic columns only]
  [13050, 199, .15, 48, 99, 0, .06, 0, 0, 0, 0, 0, .12, 0, 0, 0, 0, 0, 0], // 16  GRAVITY | slot 6 BR + mine intro | F Mi  [level-beats 1/8: mix table; mechanic columns only]
  [18850, 203, .62, 56, 122, 0, 0, 0, 0, .15, .15, 0, .14, 0, 0, 0, 0, 0, 0], // 17  GRAVITY | slot 7 CB | B Mi W  [level-beats 1/8: mix table; mechanic columns only]
  [18850, 205, .45, 54, 121, 0, 0, 0, .10, 0, 0, 0, .14, .1, 0, 0, 0, 0, 0], // 18  GRAVITY | slot 8 CB | L Mi Wl  [level-beats 1/8: mix table; mechanic columns only]
  [17400, 202, .55, 51, 114, 0, 0, 0, 0, 0, 0, .10, .16, .1, 0, 0, 0, 0, 0], // 19  GRAVITY | slot 9 PS | S Mi Wl  [level-beats 1/8: mix table; mechanic columns only]
  [21750, 207, .6, 56, 125, 0, 0, .19, .1, 0, 0, 0, .1, .10, 0, 0, 0, 0, 0], // 20  GRAVITY | slot 10 SB | L M Mi Wl  [level-beats 1/8: mix table; mechanic columns only]
  [14500, 196, .15, 44, 96, .06, 0, 0, 0, 0, 0, 0, 0, 0, 0, .1, 0, 0, 0], // 21  CONTROL | slot 1 I | G Sw  [level-beats 1/8: mix table; mechanic columns only]
  [20300, 205, .55, 58, 126, 0, 0, 0, .06, 0, 0, 0, 0, 0, 0, .12, 0, 0, 0], // 22  CONTROL | slot 2 Ln | L Sw  [level-beats 1/8: mix table; mechanic columns only]
  [18850, 208, .45, 61, 134, 0, .14, 0, 0, 0, 0, .10, 0, 0, 0, .12, 0, 0, 0], // 23  CONTROL | slot 3 Pr | F S Sw  [level-beats 1/8: mix table; mechanic columns only]
  [18850, 210, .66, 63, 139, 0, 0, .16, 0, .15, 0, 0, 0, 0, 0, .12, 0, 0, 0], // 24  CONTROL | slot 4 Pr | B M Sw  [level-beats 1/8: mix table; mechanic columns only]
  [20300, 207, .34, 52, 120, .14, 0, 0, .10, 0, 0, .10, 0, 0, 0, .1, 0, 0, 0], // 25  CONTROL | slot 5 MB | G L S Sw  [level-beats 1/8: mix table; mechanic columns only]
  [20300, 206, .5, 59, 130, 0, 0, .16, 0, 0, .15, .12, 0, 0, 0, 0, 0, 0, 0], // 26  CONTROL | slot 6 BR | M S W  [level-beats 1/8: mix table; mechanic columns only]
  [20300, 214, .6, 57, 128, 0, 0, .16, .06, 0, 0, 0, 0, .1, 0, 0, 0, 0, 0], // 27  CONTROL | slot 7 CB | L M Wl  [level-beats 1/8: mix table; mechanic columns only]
  [17400, 204, .35, 58, 126, 0, .18, 0, 0, 0, .15, 0, .16, 0, 0, 0, 0, 0, 0], // 28  CONTROL | slot 8 CB | F Mi W  [level-beats 1/8: mix table; mechanic columns only]
  [18850, 208, .5, 55, 124, 0, 0, 0, .10, .14, 0, 0, 0, 0, 0, .12, 0, 0, 0], // 29  CONTROL | slot 9 PS | B L Sw  [level-beats 1/8: mix table; mechanic columns only]
  [20300, 207, .42, 55, 124, 0, 0, .18, .14, 0, 0, .12, 0, 0, 0, .12, 0, 0, 0], // 30  CONTROL | slot 10 SB | L M S Sw  [level-beats 1/8: mix table; mechanic columns only]
  [14500, 198, .15, 46, 102, .06, 0, 0, 0, 0, 0, 0, 0, 0, .7, 0, 0, 0, 0], // 31  WARP | slot 1 I | G P  [level-beats 1/8: mix table; mechanic columns only]
  [18850, 208, .62, 63, 138, 0, 0, 0, .05, 0, 0, 0, 0, 0, .12, 0, 0, 0, 0], // 32  WARP | slot 2 Ln | L P  [level-beats 1/8: mix table; mechanic columns only]
  [17400, 210, .62, 64, 140, 0, .14, 0, 0, 0, 0, .10, 0, 0, .1, 0, 0, 0, 0], // 33  WARP | slot 3 Pr | F S P  [level-beats 1/8: mix table; mechanic columns only]
  [18850, 208, .45, 58, 128, 0, 0, .22, 0, .15, 0, 0, 0, 0, .12, 0, 0, 0, 0], // 34  WARP | slot 4 Pr | B M P  [level-beats 1/8: mix table; mechanic columns only]
  [21750, 210, .42, 59, 134, .12, 0, 0, .16, 0, 0, .10, 0, 0, .12, 0, 0, 0, 0], // 35  WARP | slot 5 MB | G L S P  [level-beats 1/8: mix table; mechanic columns only]
  [18850, 214, .55, 63, 140, 0, .14, 0, 0, 0, 0, 0, .16, .1, 0, 0, 0, 0, 0], // 36  WARP | slot 6 BR | F Mi Wl  [level-beats 1/8: mix table; mechanic columns only]
  [18850, 210, .62, 63, 137, 0, 0, 0, 0, .15, 0, 0, 0, .1, 0, .12, 0, 0, 0], // 37  WARP | slot 7 CB | B Sw Wl  [level-beats 1/8: mix table; mechanic columns only]
  [18850, 208, .5, 63, 138, 0, .12, 0, 0, 0, .15, .10, 0, 0, 0, 0, 0, 0, 0], // 38  WARP | slot 8 CB | F S W  [level-beats 1/8: mix table; mechanic columns only]
  [18850, 210, .68, 64, 142, .12, 0, 0, 0, 0, 0, 0, 0, 0, .12, .12, 0, 0, 0], // 39  WARP | slot 9 PS | G Sw P  [level-beats 1/8: mix table; mechanic columns only]
  [20300, 214, .42, 58, 135, 0, 0, .16, .10, 0, 0, 0, 0, 0, .08, .08, 0, 0, 0], // 40  WARP | slot 10 SB | L M Sw P  [level-beats 1/8: mix table; mechanic columns only]
  // ---- Ascent 2 (41-50): one twist per level + at most one older mechanic (50: three at low density); no wells / portals with wind; bonus rounds after 42, 45, 48
  //  len    gap  tight v0   v1  glass fragl moving gate boost wind spin mine well portal switch shrink fog gale
  [14500, 200, .15, 48, 106, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, .35, 0, 0], // 41  MASTERY | slot 1 I, alone | Sh  [level-beats 1/8: mix table; mechanic columns only]
  [20300, 208, .6, 60, 130, 0, 0, 0, .12, 0, 0, 0, .14, 0, 0, 0, .3, 0, 0], // 42  MASTERY | slot 2 Ln | L Mi Sh  [level-beats 1/8: mix table; mechanic columns only]
  [14500, 200, .15, 49, 108, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 420, 0], // 43  MASTERY | slot 3 I, alone | Fg  [level-beats 1/8: mix table; mechanic columns only]
  [18850, 208, .50, 61, 134, 0, .14, 0, 0, .18, 0, 0, 0, 0, 0, 0, 0, 380, 0], // 44  MASTERY | slot 4 Pr | B F Fg  [level-beats 1/8: mix table; mechanic columns only]
  [20300, 212, .46, 57, 131, .14, 0, 0, .10, 0, 0, .12, 0, 0, 0, 0, .3, 0, 0], // 45  MASTERY | slot 5 MB | G L S Sh  [level-beats 1/8: mix table; mechanic columns only]
  [14500, 200, .20, 49, 108, 0, 0, 0, 0, 0, .30, 0, 0, 0, 0, 0, 0, 0, 2], // 46  MASTERY | slot 6 I, alone | W gale (gale)  [level-beats 1/8: mix table; mechanic columns only]
  [18850, 208, .40, 62, 136, 0, 0, .18, 0, 0, .26, 0, 0, 0, 0, 0, 0, 0, 2], // 47  MASTERY | slot 7 CB | M W (gale)  [level-beats 1/8: mix table; mechanic columns only]
  [20300, 212, .45, 63, 134, 0, .14, 0, .07, 0, 0, 0, 0, 0, .12, 0, 0, 0, 0], // 48  MASTERY | slot 8 CB | F L P  [level-beats 1/8: mix table; mechanic columns only]
  [17400, 204, .35, 58, 126, 0, 0, 0, 0, 0, 0, .10, 0, .10, 0, .12, 0, 0, 0], // 49  MASTERY | slot 9 PS | S Sw Wl  [level-beats 1/8: mix table; mechanic columns only]
  [20300, 214, .75, 70, 152, 0, 0, 0, .05, 0, 0, 0, 0, 0, .1, .14, 0, 420, 0] // 50  MASTERY | slot 10 FINAL BOSS | L Sw P Fg  [level-beats 1/8: mix table; mechanic columns only]
].map(r => Object.fromEntries(LEVEL_COLS.map((k, i) => [k, r[i]])));
/* level length before the Level beats task (world px): shard goals scale with len / OLD_LEN (08-world.js levelTask) */
const OLD_LEN = [6500, 7500, 8500, 9500, 10500, 11000, 11500, 12000, 12500, 13000, 11000, 14000, 14500, 15000, 15000, 11000, 15000, 15000, 15000, 15000, 10500, 15000, 15000, 15000, 15000, 15000, 15000, 15000, 15000, 15000, 11000, 15000, 15000, 15000, 15000, 15000, 15000, 15000, 15000, 15000, 11000, 15000, 11500, 15000, 15000, 11500, 15000, 15000, 13000, 15000];
const lenScale = n => (LEVEL_TABLE[Math.min(n, LEVEL_TABLE.length) - 1].len) / (OLD_LEN[n - 1] || LEVEL_TABLE[Math.min(n, LEVEL_TABLE.length) - 1].len);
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
  13: { n: 1, K: 1000, off: 95 },            // level-beats: like 12 (pair level: new thing + partner)
  14: { n: 1, K: 1600, off: 75 },
  15: { n: 1, K: 1100, off: 95, boss: true },
  18: { n: 1, K: 1400, off: 90 },
  19: { n: 2, K: 1800, off: 80 },
  20: { n: 1, K: 1400, off: 90 },            // level-beats: sector boss, like 18
  27: { n: 1, K: 1300, off: 95 },
  36: { n: 2, K: 1400, off: 90 },
  37: { n: 1, K: 1400, off: 90 },
  49: { n: 1, K: 1400, off: 90 }             // level-beats: like 37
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
  30: { n: 2, dur: 3.5 },                    // level-beats: sector boss, like 29 (no boss-gate switch)
  37: { n: 2, dur: 3.5 },                    // switch + one well
  49: { n: 2, dur: 3.5 },                    // level-beats: like 37
  39: { n: 2, dur: 3.25 },                   // switch + one portal pair
  40: { n: 2, boss: true, dur: 3.25 },        // boss: two ordinary switches + the boss-gate switch (step 6: was n 1, 90% clear)
  50: { n: 3, boss: true, dur: 2.4 }        // final boss: ordinary switches + the boss-gate switch, the shortest timer of the game (step 6: n 1 -> 3)
};

/* Shrinking anchors (Ascent 2). The table's 'shrink' column is the chance per plain hop; this is the rest of the plan.
     t   seconds the ball can hold a shrinking anchor before it has shrunk away (default CFG.SHRINK_T 2.4); shorter as the levels get harder
   Twist RNG: twistRng (own seeded RNG), never the shared generation one. Fog and doubled wind need no plan: the 'fog' column is the radius, the 'gale' column the multiplier. */
const SHRINK_PLAN = {
  41: { t: 2.6 },       // intro: alone, the longest fuse
  42: { t: 2.3 },       // + mines
  45: { t: 2.0 }        // boss: + glass + rotors + laser gates (level 49 has no shrink any more: level-beats)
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
