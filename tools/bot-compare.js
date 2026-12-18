'use strict';
/* Before / after clear rates for a change to the game rules.
     node tools/bot-compare.js run  <outDir> [--root <tree>] [--runs 60]   play every level at 30 / 80 / 250 ms + Free mode, save the reports
     node tools/bot-compare.js diff <beforeDir> <afterDir> [--limit 10]    table of clear rates; exits 1 if any level / delay / Free mode drops by more than the limit
   --root is the game tree to play (default: this one), so "before" is a checkout of the old commit, e.g.
     git worktree add /tmp/before <old-commit> && node tools/bot-compare.js run /tmp/before-res --root /tmp/before
   Free mode has no finish line: its "clear rate" is the share of 600 s runs still alive at the cap. */
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const REACTS = [30, 80, 250];
const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };

function sh(root, args, file) {
  return new Promise(res => {
    const out = fs.createWriteStream(file);
    const p = spawn('node', args, { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });
    p.stdout.pipe(out); p.on('close', res);
  });
}
async function run(dir) {
  const root = path.resolve(arg('--root', path.join(__dirname, '..'))), runs = arg('--runs', '60');
  fs.mkdirSync(dir, { recursive: true });
  const jobs = REACTS.map(r => () => sh(root, ['tools/bot.js', '--runs', runs, '--react', r], path.join(dir, 'lvl-' + r + '.txt')));
  jobs.push(() => sh(root, ['tools/bot-free.js', '--runs', String(Math.max(20, Math.round(runs * 2 / 3)))], path.join(dir, 'free.txt')));
  const lanes = Number(arg('--jobs', 2)), q = jobs.slice();
  await Promise.all(Array.from({ length: lanes }, async () => { while (q.length) await q.shift()(); }));
  console.log('saved reports in ' + dir);
}

function levels(dir, react) {
  const o = {};
  for (const l of fs.readFileSync(path.join(dir, 'lvl-' + react + '.txt'), 'utf8').split('\n')) {
    const m = l.match(/^level (\d+)( \(boss\))?\s+(\d+)%\s+([\d.]+)/);
    if (m) o[+m[1]] = { rate: +m[3], deaths: +m[4], boss: !!m[2] };
  }
  return o;
}
function free(dir) {
  const o = {}, txt = fs.readFileSync(path.join(dir, 'free.txt'), 'utf8');
  for (const m of txt.matchAll(/reaction delay up to (\d+) ms · (\d+) runs[\s\S]*?median (\d+) · p75 \d+ · max \d+\s+alive at the cap: (\d+)\/(\d+)/g))
    o[+m[1]] = { rate: Math.round(100 * +m[4] / +m[5]), median: +m[3] };
  return o;
}
function diff(a, b) {
  const limit = Number(arg('--limit', 10)); let worst = 0; const bad = [];
  const L = REACTS.map(r => [levels(a, r), levels(b, r)]);
  const rows = [];
  rows.push('| level | ' + REACTS.map(r => r + ' ms before → after').join(' | ') + ' |', '|---|' + REACTS.map(() => '---').join('|') + '|');
  const keys = Object.keys(L[0][0]).map(Number).sort((x, y) => x - y);
  for (const k of keys) {
    const cells = L.map(([x, y], i) => {
      if (!x[k] || !y[k]) return 'n/a';
      const d = y[k].rate - x[k].rate; worst = Math.min(worst, d);
      if (d < -limit) bad.push('level ' + k + ' @' + REACTS[i] + ' ms: ' + x[k].rate + '% → ' + y[k].rate + '% (' + d + ')');
      return x[k].rate + '% → ' + y[k].rate + '%' + (d ? ' (' + (d > 0 ? '+' : '') + d + ')' : '') + (d < -limit ? ' ⚠' : '');
    });
    rows.push('| ' + k + (L[0][0][k] && L[0][0][k].boss ? ' (boss)' : '') + ' | ' + cells.join(' | ') + ' |');
  }
  const fa = free(a), fb = free(b);
  rows.push('| Free (alive at 600 s cap; median height) | ' + REACTS.map(r => {
    if (!fa[r] || !fb[r]) return 'n/a';
    const d = fb[r].rate - fa[r].rate; worst = Math.min(worst, d);
    if (d < -limit) bad.push('free @' + r + ' ms: ' + fa[r].rate + '% → ' + fb[r].rate + '%');
    return fa[r].rate + '% → ' + fb[r].rate + '% · ' + fa[r].median + ' → ' + fb[r].median + ' m';
  }).join(' | ') + ' |');
  console.log(rows.join('\n'));
  const mean = i => { const r = keys.filter(k => L[i][0][k] && L[i][1][k]); return r.length ? (r.reduce((s, k) => s + L[i][1][k].rate - L[i][0][k].rate, 0) / r.length).toFixed(1) : 'n/a'; };
  console.log('\nmean change per level: ' + REACTS.map((r, i) => r + ' ms ' + mean(i)).join(' · ') + ' points; worst single drop ' + worst);
  if (bad.length) { console.log('\nDROPS OVER ' + limit + ' POINTS:\n  ' + bad.join('\n  ')); process.exit(1); }
  console.log('no level, delay or Free mode dropped by more than ' + limit + ' points');
}

const cmd = process.argv[2];
if (cmd === 'run' && process.argv[3]) run(process.argv[3]);
else if (cmd === 'diff' && process.argv[4]) diff(process.argv[3], process.argv[4]);
else { console.log('usage: bot-compare.js run <outDir> [--root tree] [--runs N]  |  diff <beforeDir> <afterDir> [--limit 10]'); process.exit(2); }
