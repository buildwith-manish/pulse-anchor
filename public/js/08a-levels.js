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
   Rhythm for a new hazard: introduce (alone) -> combine -> test.
   Shape: a sawtooth. After each boss and bonus round it eases off, then climbs past the old peak.
   ====================================================================== */
const LEVEL_COLS = ['len', 'gap', 'tight', 'v0', 'v1', 'glass', 'fragile', 'moving', 'gate', 'boost', 'wind', 'spinner', 'mine'];
const LEVEL_TABLE = [
//  len    gap  tight v0   v1  glass fragl moving gate boost wind spin  mine
  [  6500,  188,    0,  37,   81,    0,    0,    0,    0,    0,    0,    0, 0], // 1
  [  7500,  190,  .07,  39,   86,  .11,    0,    0,    0,    0,    0,    0, 0], // 2
  [  8500,  192,  .14,  41,   91,    0,  .14,    0,    0,    0,    0,    0, 0], // 3
  [  9500,  191,  .09,  40,   87,    0,    0,  .12,    0,    0,    0,    0, 0], // 4  after bonus: ease off
  [ 10500,  194,  .21,  43,   96,  .12,  .15,  .14,    0,    0,    0,    0, 0], // 5  BOSS
  [ 11000, 192, .05, 41, 91, 0, 0, 0, .07, 0, 0, 0, 0], // 6  after boss: ease off
  [ 11500,  193,  .18,  42,   94,  .12,  .15,  .13,  .10,  .16,    0,    0, 0], // 7
  [ 12000,  196,  .22,  44,   97,  .13,  .15,  .13,  .09,  .16,    0,    0, 0], // 8
  [ 12500,  198,  .32,  47,  104,    0,    0,    0,    0,    0,  .16,    0, 0], // 9
  [ 13000, 196, .15, 45, 99, .13, .1, .14, .08, .16, .15, 0, 0], // 10  after bonus
  [ 13500,  195,  .23,  44,   97,  .13,  .16,  .14,  .11,  .16,  .15,    0, 0], // 11  after boss
  [ 14000, 200, .18, 49, 109, 0, 0, 0, 0, 0, 0, .14, 0], // 12
  [ 14500, 197, .22, 46, 102, .13, .17, .15, .11, .15, .15, .08, 0], // 13  after bonus
  [ 15000,  200,  .40,  49,  110,  .14,  .18,  .16,  .12,  .14,  .17,  .12, 0], // 14
  [ 15000,  203,  .48,  52,  115,  .14,  .20,  .17,  .12,  .14,  .17,  .13, 0], // 15
  [ 15000, 199, .28, 48, 107, .14, .18, .16, .08, .15, .16, .07, 0], // 16  after boss + bonus
  [ 15000,  203,  .49,  52,  116,  .14,  .20,  .17,  .12,  .14,  .18,  .13, 0], // 17
  [ 15000,  205,  .56,  54,  121,  .15,  .21,  .18,  .13,  .13,  .18,  .13, 0], // 18
  [ 15000,  202,  .46,  51,  114,  .14,  .19,  .17,  .12,  .14,  .17,  .13, 0], // 19  after bonus
  [ 15000,  207,  .62,  56,  125,  .15,  .22,  .19,  .13,  .12,  .19,  .14, 0], // 20
  [15000, 204, .40, 53, 118, .14, .20, .17, .08, .13, .18, .09, .10], // 21  after boss
  [15000, 205, .55, 54, 120, .15, .21, .18, .10, .13, .18, .11, .12], // 22
  [15000, 208, .65, 57, 128, .15, .22, .19, .11, .12, .19, .12, .13], // 23
  [15000, 210, .66, 59, 133, .16, .23, .20, .11, .11, .20, .12, .14], // 24
  [15000, 207, .62, 56, 125, .15, .22, .19, .10, .12, .19, .11, .12], // 25  after bonus
  [15000, 206, .54, 55, 124, .15, .22, .18, .10, .13, .19, .12, .13], // 26  after boss
  [15000, 214, 1, 63, 141, .14, .2, .21, .19, .10, .21, .20, .15], // 27  final peak
  [15000, 204, .35, 54, 120, .08, .10, .10, 0, .12, .10, .22, 0], // 28  after bonus: rotor garden
  [15000, 208, .50, 55, 124, .08, .08, .30, .08, .22, .34, 0, 0], // 29  crosswinds
  [15000, 207, .60, 57, 128, .15, .18, .18, .14, .14, .18, .12, .10], // 30  BOSS
  [15000, 205, 0.23, 51, 114, 0.13, 0.07, 0.15, 0.05, 0.45, 0.1, 0.05, 0], // 31  after boss: boost run
  [15000, 208, 0.62, 59, 132, 0.1, 0.3, 0.18, 0.05, 0.12, 0.14, 0.12, 0.22], // 32  mine field
  [15000, 210, 0.62, 60, 134, 0.4, 0.22, 0.14, 0.11, 0.24, 0.1, 0, 0], // 33  glass rush
  [15000, 208, 0.39, 52, 120, 0.04, 0.07, 0.25, 0.17, 0.16, 0.12, 0.13, 0], // 34  laser maze
  [15000, 210, .66, 59, 134, .15, .20, .20, .13, .14, .18, .13, .12], // 35  BOSS
  [15000, 214, 0.75, 59, 134, 0.18, 0.22, 0.2, 0.12, 0.14, 0.2, 0.13, 0.12], // 36  grand finale
  [15000, 210, 0.62, 59, 131, 0.30, 0.21, 0.16, 0.12, 0.16, 0.22, 0.12, 0.08], // 37  after bonus: glass & crosswinds
  [15000, 208, 0.62, 59, 132, 0.12, 0.21, 0.20, 0.13, 0.12, 0.16, 0.13, 0.13], // 38
  [15000, 210, 0.68, 60, 136, 0.14, 0.22, 0.20, 0.14, 0.11, 0.18, 0.14, 0.15], // 39
  [15000, 214, 0.70, 62, 141, 0.17, 0.22, 0.21, 0.15, 0.10, 0.22, 0.08, 0.14], // 40  FINAL BOSS
].map(r => Object.fromEntries(LEVEL_COLS.map((k, i) => [k, r[i]])));
const levelRow = n => LEVEL_TABLE[Math.min(n, LEVEL_TABLE.length) - 1];

/* Wider laser gates near the start of a level that the bot found too sharp (px added to the gap, fading to nothing by 'until').
   Level 10: its first gates are static and 168 px wide, and they caused most of that level's deaths.
   Levels 8 and 13: the first gate caused most weak-player deaths.
   Level 17: weak players died in its first laser region (10% height); the row itself is the intended climb between 16 and 18, so only its early gates are widened, keeping the rest of the course intact. */
const GATE_EASE = { 8: { until: 1500, extra: 40 }, 10: { until: 3000, extra: 64 }, 13: { until: 1200, extra: 40 }, 17: { until: 7500, extra: 72 } };
const gateEase = (n, alt) => { const e = GATE_EASE[n]; return e && alt < e.until ? e.extra * (1 - alt / e.until * 0.35) : 0; };

/* the mechanics that appear for the very first time in level n */
const introducedAt = n => FEATURES.map(f => f.id).filter(id => LEVEL_TABLE.findIndex(r => r[id] > 0) === n - 1);
