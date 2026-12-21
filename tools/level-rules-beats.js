'use strict';
/* Level beats: the block / sector rules a-f of the brief on top of the PASS RULES of tools/level-rules.js (docs/progress/level-beats.md).
   Input is the same as level-rules.evaluate: { [n]: { rates: { 30, 80, 250 }, deaths, spots, runs } } for levels 1..50.
   DIFFICULTY SCORE used throughout:  D(n) = botScore(n) + 0.35 * LOAD(n)
     botScore = tools/difficulty.js (100 - weighted clear rate at 30 / 80 / 250 ms). The bots clear levels 1-15 almost at 100%, so botScore alone cannot rank them:
     LOAD = hazard load from the PLACED SCRIPT = min(100, 100 * (sum of beat ratings * 60 / script seconds) / 24 + v1 / 10), script seconds = beats * 7 (a beat is 7 s),
            rating of R / FIN = 0, of BOSS = 1, v1 = the level's finish speed.
   Blocks are 1-5, 6-10, ... 46-50; sectors are 1-10 ... 41-50.

   OWNER DECISION (docs/progress/level-beats.md "Owner decision"): the evidence of sessions 4-6 shows block / sector rules measured on bot
   clear rates cannot be met by any tuning the brief allows (levels whose mix is only boost / wind / gale / moving / fragile / fog / glass /
   portal clear 100% at every rating; Void speed has no effect on non-boss levels; bosses 10 and 40 sit near 43% at every tuning tried).
   (b) (change the mix table) and (c) (a new boss-gate tier tweak) were REJECTED. (a+) was accepted in this form:

   ENFORCED (fails the job):
     1-4  the old PASS RULES of tools/level-rules.js, MINUS its old rule 5 ("level 50 is the lowest 80 ms rate") which is REPLACED by:
     6    level 50's D is the highest of all 50 levels, or within FINAL_D_SLACK of the highest; AND its 80 ms clear rate is
          <= FINAL_RATE_CAP and within FINAL_RATE_SLACK points of the lowest 80 ms clear rate of any level
     b    every boss has D >= 6 above the average of the other four levels of its block (kept: it already holds)
     c    the level after each boss (n % 5 == 1, from 6) has D <= 5 below that boss (kept: it already holds)
     7    NEW safety net: no sector's average D is more than SECTOR_SAFETY points below the previous sector's average D

   REPORT-ONLY / INFORMATIONAL (computed, printed in the results table and the step summary labelled "informational", NEVER fails the job;
   judged by the human playtest instead, see docs/progress/level-beats-playtest.md):
     a  each block's average D is >= 3 above the previous block's
     d  the level before each boss (n % 5 == 4) is not easier than the other non-boss levels of its block by more than 2
     e  the block-average clear rate at 80 ms falls from block to block; inside a block the boss has the lowest rate
     f  the average D of each sector rises from sector to sector */
const base = require('./level-rules');
const { botScore } = require('./difficulty');
const A_STEP = 3, B_GAP = 6, C_DROP = 5, D_SLACK = 2;
const FINAL_D_SLACK = 3, FINAL_RATE_CAP = 55, FINAL_RATE_SLACK = 8, SECTOR_SAFETY = 4;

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
  const baseEv = base.evaluate(data);
  // old rule 5 ("level 50 is the lowest 80 ms rate") is REPLACED by the new rule 6 below; everything else of the
  // old PASS RULES (1-4) stays enforced as base computed it.
  const fails = baseEv.failures.filter(f => f.rule !== 'final');
  const informational = [];
  const L = loadFn || load, loads = {}, D = {};
  for (let n = 1; n <= 50; n++) if (baseEv.scores[n] !== undefined) { loads[n] = L(n); D[n] = r1(baseEv.scores[n] + 0.35 * loads[n]); }
  const F = (rule, level, withL, msg) => fails.push({ rule, level, with: withL || [], msg });
  const I = (rule, level, withL, msg) => informational.push({ rule, level, with: withL || [], msg });
  const have = (a, b) => { for (let n = a; n <= b; n++) if (D[n] === undefined) return false; return true; };
  const blk = b => [b * 5 + 1, b * 5 + 2, b * 5 + 3, b * 5 + 4, b * 5 + 5];          // b = 0..9
  const bavg = b => avg(blk(b).map(n => D[n])), brate = b => avg(blk(b).map(n => data[n].rates[80]));
  for (let b = 1; b < 10; b++) {
    if (!have(b * 5 - 4, b * 5 + 5)) continue;
    // rule a: informational only (owner decision: no tuning can make every block rise by >= 3)
    if (bavg(b) - bavg(b - 1) < A_STEP) I('block-rise', b * 5 + 5, [b * 5], 'rule a (informational): block ' + (b * 5 + 1) + '-' + (b * 5 + 5) + ' averages D ' + r1(bavg(b)) + ', only ' + r1(bavg(b) - bavg(b - 1)) + ' above the block before (' + r1(bavg(b - 1)) + '), needs ' + A_STEP);
    // rule e (block half): informational only
    if (brate(b) >= brate(b - 1)) I('block-rate', b * 5 + 5, [b * 5], 'rule e (informational): block ' + (b * 5 + 1) + '-' + (b * 5 + 5) + ' averages ' + r1(brate(b)) + '% at 80 ms, not below the block before (' + r1(brate(b - 1)) + '%)');
  }
  for (let b = 0; b < 10; b++) {
    if (!have(b * 5 + 1, b * 5 + 5)) continue;
    const boss = b * 5 + 5, others = blk(b).filter(n => n !== boss), oa = avg(others.map(n => D[n]));
    // rule b: ENFORCED (already holds)
    if (D[boss] - oa < B_GAP) F('boss-gap', boss, [], 'rule b: boss ' + boss + ' has D ' + D[boss] + ', only ' + r1(D[boss] - oa) + ' above the other four of its block (' + r1(oa) + '), needs ' + B_GAP);
    // rule e (boss-lowest half): informational only
    const lowest = others.filter(n => data[n].rates[80] < data[boss].rates[80]);
    if (lowest.length) I('boss-lowest', boss, lowest.slice(0, 2), 'rule e (informational): boss ' + boss + ' (' + data[boss].rates[80] + '%) is not the lowest 80 ms rate of its block: ' + lowest.map(n => n + ' (' + data[n].rates[80] + '%)').join(', '));
    // rule d: informational only
    const pre = boss - 1, nb = others.filter(n => n !== pre), pa = avg(nb.map(n => D[n]));
    if (pa - D[pre] > D_SLACK) I('pre-boss', pre, [boss], 'rule d (informational): level ' + pre + ' (D ' + D[pre] + ') is ' + r1(pa - D[pre]) + ' easier than the other non-boss levels of its block (' + r1(pa) + '), max ' + D_SLACK);
    // rule c: ENFORCED (already holds)
    if (b >= 1) { const post = boss - 4, prev = boss - 5; if (D[post] > D[prev] - C_DROP) F('post-boss', post, [prev], 'rule c: level ' + post + ' (D ' + D[post] + ') is not ' + C_DROP + ' below boss ' + prev + ' (D ' + D[prev] + ')'); }
  }
  for (let s = 1; s < 5; s++) {
    if (!have(s * 10 - 9, s * 10 + 10)) continue;
    const cur = avg(Array.from({ length: 10 }, (_, i) => D[s * 10 + 1 + i])), prev = avg(Array.from({ length: 10 }, (_, i) => D[s * 10 - 9 + i]));
    // rule f: informational only
    if (cur <= prev) I('sector-rise', s * 10 + 10, [s * 10], 'rule f (informational): sector ' + (s + 1) + ' averages D ' + r1(cur) + ', not above sector ' + s + ' (' + r1(prev) + ')');
    // rule 7: ENFORCED safety net (replaces rule f as the enforced floor: no sector may fall far behind the one before it)
    if (prev - cur > SECTOR_SAFETY) F('sector-safety', s * 10 + 10, [s * 10], 'rule 7: sector ' + (s + 1) + ' averages D ' + r1(cur) + ', ' + r1(prev - cur) + ' below sector ' + s + ' (' + r1(prev) + '), max drop ' + SECTOR_SAFETY);
  }
  // rule 6: replaces the old "level 50 is the lowest 80 ms rate" (session 4-6 evidence: bosses 10 / 40 cannot be
  // pushed above level 50 by any tuning tried). Level 50 only has to be near the hardest by the LOAD-aware score D,
  // and its own clear rate has to stay low and close to the game's lowest, not strictly the lowest.
  if (D[50] !== undefined) {
    const othersD = Object.keys(D).map(Number).filter(n => n !== 50 && D[n] !== undefined).map(n => D[n]);
    const maxAll = Math.max(D[50], othersD.length ? Math.max(...othersD) : -Infinity);
    if (maxAll - D[50] > FINAL_D_SLACK) F('final-d', 50, [], 'rule 6: level 50 D ' + D[50] + ' is not the highest or within ' + FINAL_D_SLACK + ' of the highest (' + r1(maxAll) + ')');
  }
  if (data[50] && data[50].rates && data[50].rates[80] !== undefined) {
    const r50 = data[50].rates[80];
    if (r50 > FINAL_RATE_CAP) F('final-rate', 50, [], 'rule 6: level 50 clear rate ' + r50 + '% at 80 ms must be <= ' + FINAL_RATE_CAP + '%');
    const allRates = []; for (let n = 1; n <= 50; n++) if (data[n] && data[n].rates && data[n].rates[80] !== undefined) allRates.push(data[n].rates[80]);
    const minRate = allRates.length ? Math.min(...allRates) : r50;
    if (r50 - minRate > FINAL_RATE_SLACK) F('final-rate', 50, [], 'rule 6: level 50 clear rate ' + r50 + '% is ' + (r50 - minRate) + ' points above the lowest rate in the game (' + minRate + '%), max ' + FINAL_RATE_SLACK);
  }
  const flagged = [];
  for (const f of fails) { if (f.rule === 'data') continue; for (const n of [f.level, ...f.with]) if (!flagged.includes(n)) flagged.push(n); }
  return { scores: baseEv.scores, loads, diff: D, failures: fails, informational, flagged };
}
module.exports = Object.assign({}, base, { evaluate, load, FINAL_D_SLACK, FINAL_RATE_CAP, FINAL_RATE_SLACK, SECTOR_SAFETY });
