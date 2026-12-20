'use strict';
/* Level beats: the block / sector rules a-f of the brief on top of the PASS RULES of tools/level-rules.js (docs/progress/level-beats.md).
   Input is the same as level-rules.evaluate: { [n]: { rates: { 30, 80, 250 }, deaths, spots, runs } } for levels 1..50.
   DIFFICULTY SCORE used by a-d and f:  D(n) = botScore(n) + 0.35 * LOAD(n)
     botScore = tools/difficulty.js (100 - weighted clear rate at 30 / 80 / 250 ms). The bots clear levels 1-15 almost at 100%, so botScore alone cannot rank them:
     LOAD = hazard load from the PLACED SCRIPT = min(100, 100 * (sum of beat ratings * 60 / script seconds) / 24 + v1 / 10), script seconds = beats * 7 (a beat is 7 s),
            rating of R / FIN = 0, of BOSS = 1, v1 = the level's finish speed.
   Blocks are 1-5, 6-10, ... 46-50; sectors are 1-10 ... 41-50.
     a  each block's average D is >= 3 above the previous block's
     b  every boss has D >= 6 above the average of the other four levels of its block
     c  the level after each boss (n % 5 == 1, from 6) has D <= 5 below that boss
     d  the level before each boss (n % 5 == 4) is not easier than the other non-boss levels of its block by more than 2
     e  the block-average clear rate at 80 ms falls from block to block; inside a block the boss has the lowest rate
     f  the average D of each sector rises from sector to sector */
const base = require('./level-rules');
const { botScore } = require('./difficulty');
const A_STEP = 3, B_GAP = 6, C_DROP = 5, D_SLACK = 2;

let G = null;
const game = () => G || (G = require('./harness').load());
function load(n) {
  const g = game(), parsed = JSON.parse(g('JSON.stringify(parseBeats(BEAT_SCRIPTS[' + n + ']))')), v1 = JSON.parse(g('JSON.stringify(levelRow(' + n + ').v1)'));
  const sum = parsed.reduce((s, b) => s + b.rating, 0), secs = parsed.length * 7;
  return Math.min(100, Math.round(100 * (sum * 60 / secs) / 24 + v1 / 10));
}
const avg = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const r1 = x => Math.round(x * 10) / 10;

function evaluate(data, loadFn) {
  const ev = base.evaluate(data), fails = ev.failures.slice();
  const L = loadFn || load, loads = {}, D = {};
  for (let n = 1; n <= 50; n++) if (ev.scores[n] !== undefined) { loads[n] = L(n); D[n] = r1(ev.scores[n] + 0.35 * loads[n]); }
  const F = (rule, level, withL, msg) => fails.push({ rule, level, with: withL || [], msg });
  const have = (a, b) => { for (let n = a; n <= b; n++) if (D[n] === undefined) return false; return true; };
  const blk = b => [b * 5 + 1, b * 5 + 2, b * 5 + 3, b * 5 + 4, b * 5 + 5];          // b = 0..9
  const bavg = b => avg(blk(b).map(n => D[n])), brate = b => avg(blk(b).map(n => data[n].rates[80]));
  for (let b = 1; b < 10; b++) {
    if (!have(b * 5 - 4, b * 5 + 5)) continue;
    if (bavg(b) - bavg(b - 1) < A_STEP) F('block-rise', b * 5 + 5, [b * 5], 'rule a: block ' + (b * 5 + 1) + '-' + (b * 5 + 5) + ' averages D ' + r1(bavg(b)) + ', only ' + r1(bavg(b) - bavg(b - 1)) + ' above the block before (' + r1(bavg(b - 1)) + '), needs ' + A_STEP);
    if (brate(b) >= brate(b - 1)) F('block-rate', b * 5 + 5, [b * 5], 'rule e: block ' + (b * 5 + 1) + '-' + (b * 5 + 5) + ' averages ' + r1(brate(b)) + '% at 80 ms, not below the block before (' + r1(brate(b - 1)) + '%)');
  }
  for (let b = 0; b < 10; b++) {
    if (!have(b * 5 + 1, b * 5 + 5)) continue;
    const boss = b * 5 + 5, others = blk(b).filter(n => n !== boss), oa = avg(others.map(n => D[n]));
    if (D[boss] - oa < B_GAP) F('boss-gap', boss, [], 'rule b: boss ' + boss + ' has D ' + D[boss] + ', only ' + r1(D[boss] - oa) + ' above the other four of its block (' + r1(oa) + '), needs ' + B_GAP);
    const lowest = others.filter(n => data[n].rates[80] < data[boss].rates[80]);
    if (lowest.length) F('boss-lowest', boss, lowest.slice(0, 2), 'rule e: boss ' + boss + ' (' + data[boss].rates[80] + '%) is not the lowest 80 ms rate of its block: ' + lowest.map(n => n + ' (' + data[n].rates[80] + '%)').join(', '));
    const pre = boss - 1, nb = others.filter(n => n !== pre), pa = avg(nb.map(n => D[n]));
    if (pa - D[pre] > D_SLACK) F('pre-boss', pre, [boss], 'rule d: level ' + pre + ' (D ' + D[pre] + ') is ' + r1(pa - D[pre]) + ' easier than the other non-boss levels of its block (' + r1(pa) + '), max ' + D_SLACK);
    if (b >= 1) { const post = boss - 4, prev = boss - 5; if (D[post] > D[prev] - C_DROP) F('post-boss', post, [prev], 'rule c: level ' + post + ' (D ' + D[post] + ') is not ' + C_DROP + ' below boss ' + prev + ' (D ' + D[prev] + ')'); }
  }
  for (let s = 1; s < 5; s++) {
    if (!have(s * 10 - 9, s * 10 + 10)) continue;
    const cur = avg(Array.from({ length: 10 }, (_, i) => D[s * 10 + 1 + i])), prev = avg(Array.from({ length: 10 }, (_, i) => D[s * 10 - 9 + i]));
    if (cur <= prev) F('sector-rise', s * 10 + 10, [s * 10], 'rule f: sector ' + (s + 1) + ' averages D ' + r1(cur) + ', not above sector ' + s + ' (' + r1(prev) + ')');
  }
  const flagged = [];
  for (const f of fails) { if (f.rule === 'data') continue; for (const n of [f.level, ...f.with]) if (!flagged.includes(n)) flagged.push(n); }
  return { scores: ev.scores, loads, diff: D, failures: fails, flagged };
}
module.exports = Object.assign({}, base, { evaluate, load });
