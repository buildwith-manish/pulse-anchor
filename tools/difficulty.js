'use strict';
/* Combines bot clear rates (30 / 80 / 250 ms) with the player's own pasted Level-stats
   text into ONE difficulty score per level (0 = trivial, 100 = brutal), flags every level
   that scores more than 15 points higher than the NEXT level, and prints the bot's
   most-deaths spots for each flagged level (where players actually die).

     node tools/difficulty.js [--runs 20]                     bot rates only
     node tools/difficulty.js --stats stats.txt [--runs 20]   + the "Copy as text" payload
                                                               from the hidden Level stats screen
     node tools/difficulty.js --stats - < stats.txt           the paste can come from stdin

   The bot is not a human, so the bot score uses the three reaction delays as three skill
   levels (30 ms strong, 80 ms casual, 250 ms struggling) weighted 0.25 / 0.45 / 0.30 -
   80 ms is the closest to how most people play. Player data, when a level has 3+ attempts,
   counts for 40% (attempts per clear: 1.0 -> 0 points, 6.0+ -> 100 points; never cleared
   -> 100). Levels the player has not tried enough are scored by the bot alone.
   Bonus rounds and the daily challenge (lv 0) are not part of the level ladder. */
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');

const REACTS = [30, 80, 250];
const BOT_W = { 30: 0.25, 80: 0.45, 250: 0.30 };      // bot reaction-delay weights
const PLAYER_SHARE = 0.4;                             // player evidence, when there is enough
const SPIKE = 15;                                     // flag: harder than the NEXT level by more than this

const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };

/* ---------- pure parts (unit-tested in tools/test-difficulty.js) ---------- */

/* The "Copy as text" payload of the hidden Level stats screen:
     PULSE ANCHOR PLAYER STATS
     # local attempt log, nothing leaves this device
     # lv attempts clears per_clear avg_height_m avg_seconds top_death
     1\t12\t10\t1.2\t650\t61\t-
     5\t4\t1\t4.0\t950\t84\tlaser(2)
     daily\t3\t0\t-\t300\t31\tvoid(2)
   -> { lv: { attempts, clears, perClear, avgH, avgS, topDeath } }; lv 0 = the daily (kept, not part of the ladder) */
function parseStats(txt) {
  const out = {};
  for (const line of String(txt).split(/\r?\n/)) {
    if (!line || line[0] === '#' || line === 'PULSE ANCHOR PLAYER STATS') continue;
    const f = line.split('\t');
    if (f.length < 6) continue;
    const lv = f[0] === 'daily' ? 0 : parseInt(f[0], 10);
    if (!(lv >= 0) || f.slice(1, 3).some(x => x !== '' && !/^\d+$/.test(x))) continue;
    out[lv] = {
      attempts: +f[1] || 0, clears: +f[2] || 0,
      perClear: f[3] === '-' ? null : (parseFloat(f[3]) || null),
      avgH: +f[4] || 0, avgS: +f[5] || 0, topDeath: f[6] && f[6] !== '-' ? f[6] : ''
    };
  }
  return out;
}

/* one line of tools/bot.js output:
   "level 17 (boss)                 32%     2.1    75s  laser at 40% x14, laser at 60% x8"
   -> { n, boss, rate, deaths, time, spots } (spots = the bot's most-deaths string, '' when it never dies) */
function parseBotLine(line) {
  const m = line.match(/^level (\d+)( \(boss\))?\s+(\d+)%\s+([\d.]+)\s+(\d+)s\s*(.*)$/);
  if (!m) return null;
  return { n: +m[1], boss: !!m[2], rate: +m[3], deaths: +m[4], time: +m[5], spots: (m[6] || '').trim() };
}

/* bot score 0..100 from the three clear rates (all three present; a missing rate is treated as the mean of the rest) */
function botScore(rates) {
  const have = REACTS.filter(r => typeof rates[r] === 'number');
  if (!have.length) return null;
  const fill = have.reduce((s, r) => s + rates[r], 0) / have.length;
  let s = 0;
  for (const r of REACTS) s += BOT_W[r] * (typeof rates[r] === 'number' ? rates[r] : fill);
  return Math.round(100 - s);
}

/* player score 0..100 from one stats row; null = not enough evidence (fewer than 3 attempts) */
function playerScore(row) {
  if (!row || row.attempts < 3) return null;
  if (!row.perClear) return 100;                       // tried 3+ times, never cleared: as hard as it gets
  return Math.round(Math.max(0, Math.min(100, (row.perClear - 1) / 5 * 100)));
}

/* the one score per level: bot alone, or 60% bot + 40% player */
function combine(bot, player) {
  if (bot === null) return player;
  if (player === null) return bot;
  return Math.round((1 - PLAYER_SHARE) * bot + PLAYER_SHARE * player);
}

/* rows: [{ n, score, spots }] in level order -> [{ n, gap, spots }] for every level
   whose score is more than `limit` points above the NEXT level's */
function flagSpikes(rows, limit) {
  const flags = [];
  for (let i = 0; i + 1 < rows.length; i++) {
    const gap = rows[i].score - rows[i + 1].score;
    if (gap > limit) flags.push({ n: rows[i].n, next: rows[i + 1].n, gap: Math.round(gap * 10) / 10, spots: rows[i].spots });
  }
  return flags;
}

/* ---------- the tool itself ---------- */

function runBot(runs, react) {
  return new Promise((res, rej) => {
    const p = spawn('node', ['tools/bot.js', '--runs', String(runs), '--react', String(react)],
      { cwd: path.join(__dirname, '..'), stdio: ['ignore', 'pipe', 'inherit'] });
    let out = '';
    p.stdout.on('data', d => out += d);
    p.on('close', c => c ? rej(new Error('bot.js --react ' + react + ' exited ' + c)) : res(out));
    p.on('error', rej);
  });
}

function readStats() {
  const f = arg('--stats', null);
  if (!f) return null;
  if (f === '-' || !fs.existsSync(f)) {                  // stdin (piped) even without --stats -
    try { return fs.readFileSync(0, 'utf8'); } catch (e) { return null; }
  }
  return fs.readFileSync(f, 'utf8');
}

async function main() {
  const runs = Math.max(1, parseInt(arg('--runs', 20), 10) || 20);
  const limitArg = parseFloat(arg('--limit', SPIKE));
  const limit = isNaN(limitArg) ? SPIKE : limitArg;
  const stats = parseStats(readStats() || '');

  console.log('bot clear rates: ' + runs + ' runs at ' + REACTS.join(' / ') + ' ms' + (Object.keys(stats).length ? ' + player stats (' + Object.keys(stats).filter(k => +k > 0).length + ' levels, daily ignored)' : ''));
  const reports = await Promise.all(REACTS.map(r => runBot(runs, r)));

  const levels = {};                                     // n -> { rates, spots80, boss }
  for (const [i, txt] of reports.entries()) {
    const react = REACTS[i];
    for (const line of txt.split('\n')) {
      const r = parseBotLine(line);
      if (!r) continue;
      const L = levels[r.n] = levels[r.n] || { rates: {}, spots80: '', boss: r.boss };
      L.rates[react] = r.rate;
      if (react === 80) L.spots80 = r.spots;             // 80 ms = the most human-like delay
      L.boss = L.boss || r.boss;
    }
  }

  const rows = Object.keys(levels).map(Number).sort((a, b) => a - b).map(n => {
    const L = levels[n], s = stats[n] || null;
    const bot = botScore(L.rates), p = playerScore(s);
    return { n, boss: L.boss, rates: L.rates, spots: L.spots80, stats: s, bot, player: p, score: combine(bot, p) };
  });
  if (!rows.length) { console.error('no levels parsed from the bot reports'); process.exit(1); }

  const pad = (v, w) => String(v).padStart(w);
  const playerCol = r => !r.stats ? '-'                                   // never played
    : r.player === null ? (r.stats.perClear === null ? 'never' : r.stats.perClear.toFixed(1)) + '?'   // < 3 attempts: shown, not scored
    : (r.stats.perClear === null ? 'never' : r.stats.perClear.toFixed(1)) + '*';                      // counted (40%)
  console.log('\n' + pad('lv', 4) + pad('30ms', 7) + pad('80ms', 7) + pad('250ms', 7) + pad('bot', 6) + pad('player', 8) + pad('score', 7));
  for (const r of rows) {
    console.log(pad(r.n + (r.boss ? 'B' : ''), 4) +
      pad(r.rates[30] + '%', 7) + pad(r.rates[80] + '%', 7) + pad(r.rates[250] + '%', 7) +
      pad(r.bot, 6) + pad(playerCol(r), 8) + pad(r.score, 7));
  }

  const flags = flagSpikes(rows, limit);
  console.log('\n' + (flags.length ? 'LEVELS HARDER THAN THE NEXT LEVEL BY MORE THAN ' + limit + ' POINTS:' : 'no level is more than ' + limit + ' points harder than the next level'));
  for (const f of flags) {
    console.log('  level ' + f.n + ': ' + f.gap + ' points harder than level ' + f.next +
      (f.spots ? '\n    bot most-deaths: ' + f.spots : ''));
  }
  process.exitCode = flags.length ? 1 : 0;               // non-zero = there is retuning to do (task 3)
}

if (process.argv.includes('--selftest')) {              // quick sanity without playing anything
  const s = parseStats('PULSE ANCHOR PLAYER STATS\n# local attempt log, nothing leaves this device\n# lv attempts clears per_clear avg_height_m avg_seconds top_death\n1\t12\t10\t1.2\t650\t61\t-\n5\t4\t1\t4.0\t950\t84\tlaser(2)\ndaily\t3\t0\t-\t300\t31\tvoid(2)\n7\t2\t2\t1.0\t700\t70\t-\n');
  console.log('parsed:', JSON.stringify(s));
  console.log('bot line:', JSON.stringify(parseBotLine('level 17 (boss)                 32%     2.1    75s  laser at 40% x14, laser at 60% x8')));
  console.log('scores:', botScore({ 30: 100, 80: 100, 250: 100 }), botScore({ 30: 0, 80: 0, 250: 0 }), playerScore(s[5]), playerScore(s[7]), combine(botScore({ 30: 26, 80: 52, 250: 12 }), playerScore(s[5])));
  console.log('flags:', JSON.stringify(flagSpikes([{ n: 16, score: 30 }, { n: 17, score: 61 }, { n: 18, score: 40 }], 15)));
} else if (require.main === module) {
  main().catch(e => { console.error(String(e && e.message || e)); process.exit(1); });
}
module.exports = { parseStats, parseBotLine, botScore, playerScore, combine, flagSpikes, REACTS, BOT_W, PLAYER_SHARE, SPIKE };
