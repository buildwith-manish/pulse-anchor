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
const LEVEL_COLS = ['len', 'gap', 'tight', 'v0', 'v1', 'glass', 'fragile', 'moving', 'gate', 'boost', 'wind', 'spinner'];
const LEVEL_TABLE = [
//  len    gap  tight v0   v1  glass fragl moving gate boost wind spin
  [  6500,  188,    0,  37,   81,    0,    0,    0,    0,    0,    0,    0], // 1
  [  7500,  190,  .07,  39,   86,  .11,    0,    0,    0,    0,    0,    0], // 2
  [  8500,  192,  .14,  41,   91,    0,  .14,    0,    0,    0,    0,    0], // 3
  [  9500,  191,  .09,  40,   87,    0,    0,  .12,    0,    0,    0,    0], // 4  after bonus: ease off
  [ 10500,  194,  .21,  43,   96,  .12,  .15,  .14,    0,    0,    0,    0], // 5  BOSS
  [ 11000,  192,  .14,  41,   91,    0,    0,    0,  .10,    0,    0,    0], // 6  after boss: ease off
  [ 11500,  193,  .18,  42,   94,  .12,  .15,  .13,  .10,  .16,    0,    0], // 7
  [ 12000,  196,  .26,  45,  100,  .13,  .16,  .14,  .11,  .16,    0,    0], // 8
  [ 12500,  198,  .32,  47,  104,    0,    0,    0,    0,    0,  .16,    0], // 9
  [ 13000,  196,  .25,  45,   99,  .13,  .16,  .14,  .11,  .16,  .15,    0], // 10  after bonus
  [ 13500,  195,  .23,  44,   97,  .13,  .16,  .14,  .11,  .16,  .15,    0], // 11  after boss
  [ 14000,  200,  .39,  49,  109,    0,    0,    0,    0,    0,    0,  .12], // 12
  [ 14500,  197,  .30,  46,  102,  .13,  .17,  .15,  .11,  .15,  .15,  .11], // 13  after bonus
  [ 15000,  200,  .40,  49,  110,  .14,  .18,  .16,  .12,  .14,  .17,  .12], // 14
  [ 15000,  203,  .48,  52,  115,  .14,  .20,  .17,  .12,  .14,  .17,  .13], // 15
  [ 15000,  199,  .37,  48,  107,  .14,  .18,  .16,  .12,  .15,  .16,  .12], // 16  after boss + bonus
  [ 15000,  203,  .49,  52,  116,  .14,  .20,  .17,  .12,  .14,  .18,  .13], // 17
  [ 15000,  205,  .56,  54,  121,  .15,  .21,  .18,  .13,  .13,  .18,  .13], // 18
  [ 15000,  202,  .46,  51,  114,  .14,  .19,  .17,  .12,  .14,  .17,  .13], // 19  after bonus
  [ 15000,  207,  .62,  56,  125,  .15,  .22,  .19,  .13,  .12,  .19,  .14], // 20
  [ 15000,  204,  .51,  53,  118,  .14,  .20,  .17,  .12,  .13,  .18,  .13], // 21  after boss
  [ 15000,  205,  .55,  54,  120,  .15,  .21,  .18,  .13,  .13,  .18,  .13], // 22
  [ 15000,  208,  .65,  57,  128,  .15,  .22,  .19,  .13,  .12,  .19,  .14], // 23
  [ 15000,  210,  .72,  59,  133,  .16,  .23,  .20,  .14,  .11,  .20,  .15], // 24
  [ 15000,  207,  .62,  56,  125,  .15,  .22,  .19,  .13,  .12,  .19,  .14], // 25  after bonus
  [ 15000,  206,  .60,  55,  124,  .15,  .22,  .18,  .13,  .13,  .19,  .14], // 26  after boss
  [ 15000,  214,  .84,  63,  141,  .17,  .25,  .21,  .15,  .10,  .21,  .16], // 27  final peak
].map(r => Object.fromEntries(LEVEL_COLS.map((k, i) => [k, r[i]])));
const levelRow = n => LEVEL_TABLE[Math.min(n, LEVEL_TABLE.length) - 1];

/* the mechanics that appear for the very first time in level n */
const introducedAt = n => FEATURES.map(f => f.id).filter(id => LEVEL_TABLE.findIndex(r => r[id] > 0) === n - 1);
