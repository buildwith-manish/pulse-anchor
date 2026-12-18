'use strict';
/* tools/difficulty.js: one difficulty score per level from bot clear rates + the player's
   pasted Level-stats text; flags a level harder than the NEXT level by more than 15 points.
   Pure logic only (the bot itself is played by tools/bot.js). Run: node tools/test-difficulty.js */
const assert = require('assert');
const { parseStats, parseBotLine, botScore, playerScore, combine, flagSpikes } = require('./difficulty');

/* ---- 1. the "Copy as text" payload parses (header, comments, daily, '-' fields) ---- */
const TSV = [
  'PULSE ANCHOR PLAYER STATS',
  '# local attempt log, nothing leaves this device',
  '# lv attempts clears per_clear avg_height_m avg_seconds top_death',
  '1\t12\t10\t1.2\t650\t61\t-',
  '5\t4\t1\t4.0\t950\t84\tlaser(2)',
  '6\t7\t0\t-\t300\t40\tboss(5)',
  '7\t2\t2\t1.0\t700\t70\t-',
  'daily\t3\t0\t-\t300\t31\tvoid(2)',
  'not a level row',
  ''
].join('\n');
const s = parseStats(TSV);
assert.deepStrictEqual(Object.keys(s).map(Number).sort((a, b) => a - b), [0, 1, 5, 6, 7], 'levels parsed: 0=daily + 1,5,6,7');
assert.deepStrictEqual([s[1].attempts, s[1].clears, s[1].perClear], [12, 10, 1.2], 'level 1 row');
assert.strictEqual(s[5].topDeath, 'laser(2)', 'top death kept as text');
assert.strictEqual(s[6].perClear, null, 'never cleared -> perClear null');
assert.strictEqual(s[7].attempts, 2, 'few-attempts row still parses');

/* ---- 2. bot.js report lines parse, with and without boss / death spots ---- */
const b = parseBotLine('level 17 (boss)                 32%     2.1    75s  laser at 40% x14, laser at 60% x8');
assert.deepStrictEqual([b.n, b.boss, b.rate, b.deaths, b.time], [17, true, 32, 2.1, 75], 'boss line fields');
assert.strictEqual(b.spots, 'laser at 40% x14, laser at 60% x8', 'most-deaths string');
const b2 = parseBotLine('level 1                   100%     0.0    34s  ');
assert.deepStrictEqual([b2.n, b2.boss, b2.rate, b2.spots], [1, false, 100, ''], 'clean level, no deaths');
assert.strictEqual(parseBotLine('  clear  deaths  time  most deaths'), null, 'header ignored');
assert.strictEqual(parseBotLine('  ^ SPIKE: 31 points harder than the level before'), null, 'spike note ignored');

/* ---- 3. bot score: 0 when every delay clears, 100 when none does, weighted in between ---- */
assert.strictEqual(botScore({ 30: 100, 80: 100, 250: 100 }), 0, 'all clear -> 0');
assert.strictEqual(botScore({ 30: 0, 80: 0, 250: 0 }), 100, 'none clear -> 100');
assert.strictEqual(botScore({ 30: 100, 80: 100, 250: 0 }), 30, 'only the weak player fails -> 30 (0.30 weight)');
assert.strictEqual(botScore({ 30: 100, 80: 0, 250: 0 }), 75, 'casual+weak fail -> 75 (0.45+0.30 weight)');
assert.strictEqual(botScore({ 80: 50 }), 50, 'a single delay falls back to its own rate');

/* ---- 4. player score: too few attempts = no evidence; per-clear maps 1.0 -> 0, 6.0 -> 100 ---- */
assert.strictEqual(playerScore(null), null, 'no row');
assert.strictEqual(playerScore({ attempts: 2, perClear: 1.0 }), null, '2 attempts: not scored');
assert.strictEqual(playerScore({ attempts: 3, perClear: 1.0 }), 0, 'first try every time -> 0');
assert.strictEqual(playerScore({ attempts: 10, perClear: 4.0 }), 60, '4 tries per clear -> 60');
assert.strictEqual(playerScore({ attempts: 10, perClear: 6.0 }), 100, '6 tries per clear -> 100');
assert.strictEqual(playerScore({ attempts: 10, perClear: 12.0 }), 100, 'clamped at 100');
assert.strictEqual(playerScore({ attempts: 5, perClear: null }), 100, 'never cleared -> 100');

/* ---- 5. the one score: bot alone without player data, 60/40 with it ---- */
assert.strictEqual(combine(70, null), 70, 'no player data -> bot score');
assert.strictEqual(combine(null, 100), 100, 'bot missing (defensive) -> player score');
assert.strictEqual(combine(50, 100), 70, '60% bot + 40% player');

/* ---- 6. spikes: strictly more than 15 points above the NEXT level ---- */
const rows = [{ n: 16, score: 30 }, { n: 17, score: 61 }, { n: 18, score: 40 }, { n: 19, score: 25 }, { n: 20, score: 10 }];
let f = flagSpikes(rows, 15);
assert.strictEqual(f.length, 1, 'only level 17 flags');
assert.deepStrictEqual([f[0].n, f[0].next, f[0].gap], [17, 18, 21], 'gap 61-40 = 21');
assert.strictEqual(flagSpikes([{ n: 3, score: 50 }, { n: 4, score: 35 }], 15).length, 0, 'exactly 15 does not flag');
assert.strictEqual(flagSpikes([{ n: 3, score: 50 }, { n: 4, score: 34.9 }], 15).length, 1, '15.1 flags');
assert.strictEqual(flagSpikes([{ n: 9, score: 99 }], 15).length, 0, 'the last level has no next level');
assert.deepStrictEqual(flagSpikes([{ n: 2, score: 30, spots: 'laser at 40% x9' }, { n: 3, score: 10 }], 15)[0].spots, 'laser at 40% x9', 'the flagged level carries its most-deaths spots');

console.log('OK: difficulty tool (stats paste, bot line, bot/player scores, 60/40 combine, next-level spikes)');
