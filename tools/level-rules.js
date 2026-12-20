'use strict';
/* The PASS RULES of the "Level order" task (docs/progress/level-order.md), as one pure function. Used by `tools/verify.js plan` / `report`.
   Input: { [n]: { rates: { 30, 80, 250 } (clear %), deaths: { 80 }, spots: {...}, runs } } for levels 1..50.
   "difficulty points" = tools/difficulty.js botScore() (100 - weighted clear rate 0.25 / 0.45 / 0.30 at 30 / 80 / 250 ms; no player stats in CI).
   Rules:
     1  levels 1-9 that are not bosses: >= 90% clear at 80 ms.  Other non-boss levels: >= 50%.  Bosses (5, 10, ... 50): 35-85%.
        (level 5 is a boss: it follows the boss rule, not the 90% rule)
     2  no non-boss level is more than 15 points harder than the NEXT level (exempt: the next level is a heavy intro)
     3  heavy intros (11, 16, 21, 31, 41, 43, 46) are at least 10 points easier than the level before them
     4  levels right after a boss that are not intros (26, 36): at most 10 points easier than the level before that boss (24, 34)
     5  level 50 has the lowest 80 ms clear rate of all non-intro levels (strictly lower than every other one) */
const { botScore } = require('./difficulty');

const HEAVY = [11, 16, 21, 31, 41, 43, 46];
const LIGHT = [2, 3, 4, 6, 7, 8, 9];
const INTROS = [...LIGHT, ...HEAVY].sort((a, b) => a - b);
const POST_BOSS = [26, 36];
const SPIKE = 15, HEAVY_EASIER = 10, POST_BOSS_EASIER = 10;
const isBoss = n => n % 5 === 0;

/* -> { scores: {n: pts}, failures: [{ rule, level, with: [levels], msg }], flagged: [levels, most relevant first] } */
function evaluate(data) {
  const fails = [], score = {}, rate = n => data[n] && data[n].rates ? data[n].rates[80] : undefined;
  for (let n = 1; n <= 50; n++) {
    if (!data[n] || !data[n].rates) { fails.push({ rule: 'data', level: n, with: [], msg: 'level ' + n + ': no bot data' }); continue; }
    score[n] = botScore(data[n].rates);
  }
  const F = (rule, level, withL, msg) => fails.push({ rule, level, with: withL || [], msg });
  for (let n = 1; n <= 50; n++) {
    const r = rate(n); if (r === undefined) continue;
    if (isBoss(n)) { if (r < 35 || r > 85) F('boss', n, [], 'boss ' + n + ': ' + r + '% at 80 ms, must be 35-85%'); }
    else if (n <= 9) { if (r < 90) F('clear', n, [], 'level ' + n + ': ' + r + '% at 80 ms, levels 1-9 need >= 90%'); }
    else if (r < 50) F('clear', n, [], 'level ' + n + ': ' + r + '% at 80 ms, needs >= 50%');
  }
  for (let n = 1; n < 50; n++) {
    if (isBoss(n) || HEAVY.includes(n + 1) || score[n] === undefined || score[n + 1] === undefined) continue;
    const gap = score[n] - score[n + 1];
    if (gap > SPIKE) F('spike', n, [n + 1], 'level ' + n + ' is ' + gap + ' points harder than level ' + (n + 1) + ' (max ' + SPIKE + ')');
  }
  for (const n of HEAVY) {
    if (score[n] === undefined || score[n - 1] === undefined) continue;
    const easier = score[n - 1] - score[n];
    if (easier < HEAVY_EASIER) F('heavy', n, [n - 1], 'heavy intro ' + n + ' is only ' + easier + ' points easier than level ' + (n - 1) + ' (needs ' + HEAVY_EASIER + ')');
  }
  for (const n of POST_BOSS) {
    if (score[n] === undefined || score[n - 2] === undefined) continue;
    const easier = score[n - 2] - score[n];
    if (easier > POST_BOSS_EASIER) F('postboss', n, [n - 2], 'level ' + n + ' (after boss ' + (n - 1) + ') is ' + easier + ' points easier than level ' + (n - 2) + ' (max ' + POST_BOSS_EASIER + ')');
  }
  if (rate(50) !== undefined) {
    const others = []; for (let n = 1; n < 50; n++) if (!INTROS.includes(n) && rate(n) !== undefined) others.push([n, rate(n)]);
    const lowest = others.filter(o => o[1] <= rate(50)).map(o => o[0]);
    if (lowest.length) F('final', 50, lowest.slice(0, 4), 'level 50 (' + rate(50) + '%) is not the lowest 80 ms rate: ' + lowest.map(n => n + ' (' + rate(n) + '%)').join(', ') + ' are as low or lower');
  }
  const flagged = [];
  for (const f of fails) { if (f.rule === 'data') continue; for (const n of [f.level, ...f.with]) if (!flagged.includes(n)) flagged.push(n); }
  return { scores: score, failures: fails, flagged };
}
module.exports = { evaluate, HEAVY, LIGHT, INTROS, POST_BOSS, isBoss, SPIKE, HEAVY_EASIER, POST_BOSS_EASIER };
