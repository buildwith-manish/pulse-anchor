'use strict';
/* Splits the byte-identity bot run of verify.yml across N parallel jobs and puts the reports back together.
     node tools/bot-shard.js run <shard> <total> --base-root DIR [--head-root DIR] --out DIR [--runs 20]
        plays this shard's share of (level x delay) units and the Free-mode units, for the base tree and HEAD, into DIR/bot-base/parts and DIR/bot-head/parts
     node tools/bot-shard.js merge <dir>
        builds <dir>/bot-base|bot-head/lvl-30|80|250.txt and free.txt from every parts folder found under <dir> (same files tools/bot-compare.js writes)
   Free mode units (one per delay) are the slow ones: they get shards 0..5 to themselves (2 trees x 3 delays), the level units are spread over the rest. */
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const REACTS = [30, 80, 250];
const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const ROOT = path.join(__dirname, '..');

function levelNumbers() {
  const G = require('./harness').load(), n = G('TOTAL_STAGES'), out = [];
  for (let i = 0; i < n; i++) { const c = JSON.parse(G('JSON.stringify(levelConfig(' + i + '))')); if (!c.bonus) out.push(c.n); }
  return out;
}
function plan() {                                        // deterministic list of units: { tree, kind, react, level }
  const units = [], trees = ['base', 'head'];
  for (const t of trees) for (const r of REACTS) units.push({ tree: t, kind: 'free', react: r });
  const lv = []; for (const t of trees) for (const r of REACTS) for (const n of levelNumbers()) lv.push({ tree: t, kind: 'lvl', react: r, level: n });
  return { free: units, lvl: lv };
}
function run() {
  const shard = Number(process.argv[3]), total = Number(process.argv[4]), runs = arg('--runs', '20');
  const baseRoot = path.resolve(arg('--base-root')), headRoot = path.resolve(arg('--head-root', ROOT)), out = path.resolve(arg('--out', 'out/shard'));
  const p = plan(), mine = [];
  const nFree = p.free.length, rest = Math.max(1, total - nFree);
  p.free.forEach((u, i) => { if (i % total === shard) mine.push(u); });
  p.lvl.forEach((u, i) => { if (nFree + (i % rest) === shard || (total <= nFree && i % total === shard)) mine.push(u); });
  console.log('shard ' + shard + '/' + total + ': ' + mine.length + ' units');
  for (const u of mine) {
    const root = u.tree === 'base' ? baseRoot : headRoot, dir = path.join(out, 'bot-' + u.tree, 'parts');
    fs.mkdirSync(dir, { recursive: true });
    const args = u.kind === 'free' ? ['tools/bot-free.js', '--runs', String(Math.max(20, Math.round(runs * 2 / 3))), '--react', String(u.react)]
      : ['tools/bot.js', '--level', String(u.level), '--runs', runs, '--react', String(u.react)];
    const r = spawnSync('node', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 });
    if (r.status !== 0) { console.error('FAILED ' + JSON.stringify(u) + '\n' + (r.stderr || '')); process.exit(1); }
    fs.writeFileSync(path.join(dir, u.kind === 'free' ? 'free-' + u.react + '.txt' : 'lvl-' + u.react + '-' + u.level + '.txt'), r.stdout);
    console.log('done ' + JSON.stringify(u));
  }
}
function walk(d, acc) { for (const e of fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []) { const f = path.join(d, e.name); e.isDirectory() ? walk(f, acc) : acc.push(f); } return acc; }
function merge() {
  const dir = path.resolve(process.argv[3] || 'out'), files = walk(dir, []);
  for (const tree of ['bot-base', 'bot-head']) {
    const parts = files.filter(f => f.includes(path.sep + tree + path.sep + 'parts' + path.sep));
    const dest = path.join(dir, tree); fs.mkdirSync(dest, { recursive: true });
    for (const r of REACTS) {
      const rows = parts.filter(f => path.basename(f).startsWith('lvl-' + r + '-')).map(f => ({ n: Number(path.basename(f).match(/-(\d+)\.txt$/)[1]), t: fs.readFileSync(f, 'utf8') }))
        .sort((a, b) => a.n - b.n);
      if (!rows.length) { console.error('no level parts for ' + tree + ' @' + r + ' ms'); process.exit(1); }
      const head = rows[0].t.split('\n')[0], lines = rows.map(x => x.t.split('\n').filter(l => /^level \d+/.test(l)).join('\n'));
      fs.writeFileSync(path.join(dest, 'lvl-' + r + '.txt'), head + '\n' + lines.join('\n') + '\n');
      const fp = parts.find(f => path.basename(f) === 'free-' + r + '.txt');
      if (!fp) { console.error('no free part for ' + tree + ' @' + r + ' ms'); process.exit(1); }
    }
    fs.writeFileSync(path.join(dest, 'free.txt'), REACTS.map(r => fs.readFileSync(parts.find(f => path.basename(f) === 'free-' + r + '.txt'), 'utf8')).join(''));
    console.log('merged ' + tree + ': ' + parts.length + ' parts');
  }
}
const cmd = process.argv[2];
if (cmd === 'run') run(); else if (cmd === 'merge') merge(); else { console.log('usage: bot-shard.js run <shard> <total> --base-root DIR --out DIR | merge <dir>'); process.exit(2); }
