'use strict';
/* One level, one variant (tooling for the \"Level order\" tuning loop; .github/workflows/sweep.yml runs it in a matrix).
     LO_EVAL='L(25, { tight: .5 }); SWITCH_PLAN[25].dur = 4.5' node tools/sweep.js --level 25 --label tight50 --runs 60 [--what bots,windows,wells]
   Prints one line starting with SWEEP: clear rates at 30 / 80 / 250 ms, deaths per run, death spots, laser windows under 150 ms, wells placed. */
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const level = Number(arg('--level')), label = arg('--label', 'base'), runs = arg('--runs', '60'), what = arg('--what', 'bots,windows,wells').split(',');
const root = path.join(__dirname, '..'), out = [];
if (what.includes('wells')) {
  const G = require('./harness').load();
  require('./lo-eval')(G);
  let stage = -1;
  for (let i = 0; i < G('TOTAL_STAGES') && stage < 0; i++) { const c = JSON.parse(G(`JSON.stringify(levelConfig(${i}))`)); if (!c.bonus && c.n === level) stage = i; }
  G(`startRun(${stage}); for (let k = 0; k < 6; k++) generate(-cfg.goal-400)`);
  out.push('wells ' + G('wells.length') + ' portals ' + G('portals.length') + ' switches ' + G('switches.length'));
  // boss pockets: the boss well must be 380..2300 px below the gate, boss portal rings > 400 px below it (tools/test-wells.js, test-portals.js)
  const pk = JSON.parse(G('JSON.stringify({ b: boss ? Math.round(boss.y) : null, w: wells.map(w => boss ? Math.round(w.y - boss.y) : null), p: portals.map(q => boss ? [Math.round(q.a.y - boss.y), Math.round(q.b.y - boss.y)] : null) })'));
  if (pk.b !== null) out.push('pocket well ' + JSON.stringify(pk.w) + ' portal ' + JSON.stringify(pk.p));
}
if (what.includes('windows')) {
  const r = spawnSync('node', ['tools/windows.js', '--level', String(level), '--min', '150'], { cwd: root, encoding: 'utf8', env: process.env });
  const bad = (r.stdout || '').split('\n').filter(l => l.includes('<-- tight')).map(l => l.trim().replace(/\s+/g, ' '));
  const cnt = ((r.stdout || '').match(/level \d+: (\d+) lasers/) || [])[1], kinds = {};
  for (const l of (r.stdout || '').split('\n')) { const m = l.match(/^\s+(gate|spinner)\s/); if (m) kinds[m[1]] = (kinds[m[1]] || 0) + 1; }
  out.push('windows ' + (bad.length ? 'TIGHT: ' + bad.join(' | ') : 'ok') + ' (' + cnt + ' lasers ' + JSON.stringify(kinds) + ')');
}
if (what.includes('bots')) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sweep-'));
  const r = spawnSync('node', ['tools/bot-level.js', '--level', String(level), '--runs', runs, '--out', dir, '--name', 'sw'], { cwd: root, encoding: 'utf8', env: process.env, maxBuffer: 1 << 26 });
  const f = path.join(dir, 'sw-' + level + '.json');
  if (r.status !== 0 || !fs.existsSync(f)) out.push('bots FAILED ' + (r.stderr || r.stdout));
  else {
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    out.push('bots ' + j.rates[30] + '/' + j.rates[80] + '/' + j.rates[250] + '% deaths80 ' + j.deaths[80] + ' spots80 ' + j.spots[80].slice(0, 3).map(s => s[0] + ' x' + s[1]).join(', '));
  }
}
console.log('SWEEP L' + level + ' [' + label + '] ' + out.join('  ||  '));
