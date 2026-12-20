'use strict';
/* One level, the three reaction delays (30 / 80 / 250 ms), written to one JSON file. Used by the "Level order" CI matrix (one job per level)
   and by the flagged re-runs (300 runs).
     node tools/bot-level.js --level 17 --runs 60 --out out            writes out/bot-17.json
     node tools/bot-level.js --level 17 --runs 300 --out out --name flagged   writes out/flagged-17.json
     node tools/bot-level.js --level 17 --runs 100 --seed-base 200000 --shard 0 --out out --name flagged   (writes flagged-17-0.json; the shards are merged by tools/verify.js)
   The bot itself is tools/bot.js: its setup() and play() are read from that file and run unchanged (so the logic cannot drift), only the run
   index is shifted by SEED_BASE: this tool has its own seed range and does not repeat the runs of tools/bot.js / tools/bot-shard.js.
   The three delays run in three child processes at the same time (a runner has 4 cores). Output (JSON):
     { level, boss, runs, seedBase, rates: {30,80,250} (clear %), clears: {..}, deaths: {..} (per run), time: {..} (s per run),
       spots: { 80: [[ "laser at 40%", count ], ...] } (top death spots), causes: { 80: { laser: n, void: n, ... } } } */
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const REACTS = [30, 80, 250];
const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const SEED_BASE = Number(arg('--seed-base', 100000));      // flagged shards use their own ranges (200000 + 100000 x shard)
const level = Number(arg('--level', 0)), runs = Number(arg('--runs', 60)), child = process.argv.includes('--child');
if (!(level >= 1 && level <= 50)) { console.error('usage: node tools/bot-level.js --level N --runs R [--out DIR] [--name bot]'); process.exit(2); }

if (child) {
  const react = Number(arg('--react', 80)) / 1000;
  const src = fs.readFileSync(path.join(__dirname, 'bot.js'), 'utf8');
  const a = src.indexOf('function setup()'), b = src.indexOf('const arg = ');
  if (a < 0 || b < a) { console.error('tools/bot.js changed shape: cannot find setup() / play()'); process.exit(2); }
  const defs = new Function(src.slice(a, b) + '\nreturn { setup, play };')();
  const G = require('./harness').load();
  require('./lo-eval')(G);          // sweeps only: LO_EVAL overrides table numbers (no effect without the variable)
  G(require('./planner'));
  G('(' + defs.setup + ')')();
  const play = G('(' + defs.play + ')');
  let stage = -1;
  for (let i = 0; i < G('TOTAL_STAGES'); i++) { const c = JSON.parse(G(`JSON.stringify(levelConfig(${i}))`)); if (!c.bonus && c.n === level) { stage = i; break; } }
  if (stage < 0) { console.error('level ' + level + ' not found'); process.exit(2); }
  const boss = !!JSON.parse(G(`JSON.stringify(levelConfig(${stage}))`)).boss;
  let clears = 0, total = 0, time = 0; const where = {}, causes = {};
  for (let i = 0; i < runs; i++) {
    const r = play(stage, SEED_BASE + i, react, -1);
    clears += r.clear ? 1 : 0; total += r.deaths.length; time += r.time;
    for (const [c, pct] of r.deaths) { const key = c + ' at ' + pct + '%'; where[key] = (where[key] || 0) + 1; causes[c] = (causes[c] || 0) + 1; }
  }
  const spots = Object.entries(where).sort((x, y) => y[1] - x[1]).slice(0, 6);
  process.stdout.write(JSON.stringify({ boss, clears, deaths: total / runs, time: time / runs, spots, causes }));
} else {
  const out = path.resolve(arg('--out', 'out')), name = arg('--name', 'bot');
  const one = react => new Promise((res, rej) => {
    const p = spawn('node', [__filename, '--child', '--level', String(level), '--runs', String(runs), '--seed-base', String(SEED_BASE), '--react', String(react)], { stdio: ['ignore', 'pipe', 'inherit'] });
    let o = ''; p.stdout.on('data', d => o += d);
    p.on('close', c => c ? rej(new Error('bot child (react ' + react + ') exited ' + c)) : res(JSON.parse(o)));
    p.on('error', rej);
  });
  Promise.all(REACTS.map(one)).then(parts => {
    const res = { level, boss: parts[0].boss, runs, seedBase: SEED_BASE, rates: {}, clears: {}, deaths: {}, time: {}, spots: {}, causes: {} };
    REACTS.forEach((r, i) => {
      res.rates[r] = Math.round(100 * parts[i].clears / runs); res.clears[r] = parts[i].clears;
      res.deaths[r] = Math.round(parts[i].deaths * 100) / 100; res.time[r] = Math.round(parts[i].time);
      res.spots[r] = parts[i].spots; res.causes[r] = parts[i].causes;
    });
    fs.mkdirSync(out, { recursive: true });
    const shard = arg('--shard', ''), f = path.join(out, name + '-' + level + (shard !== '' ? '-' + shard : '') + '.json');
    fs.writeFileSync(f, JSON.stringify(res, null, 1) + '\n');
    console.log('level ' + level + (res.boss ? ' (boss)' : '') + ': ' + REACTS.map(r => r + ' ms ' + res.rates[r] + '%').join(', ') + '  deaths/run (80 ms) ' + res.deaths[80] + '  -> ' + f);
  }).catch(e => { console.error(String(e && e.message || e)); process.exit(1); });
}
