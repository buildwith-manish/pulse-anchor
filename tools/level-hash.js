'use strict';
/* Layout hash of every level 1-50 + the hash of the code the bots depend on: the key of the incremental bot cache in .github/workflows/verify.yml
   (task level-beats). A level's bot result is a pure function of (its layout + config, the bot / harness / simulation code, runs), so an unchanged level is never re-run.
     node tools/level-hash.js --out out/hashes.json     -> { code: "<hash>", levels: { "1": "<hash>", ... } }
   The level hash covers the generated course (anchors, barriers, gems, zones, wells, portals, switches) AND levelConfig / levelRow (goal, Void speed v0 / v1, boss tier ...). */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const sha = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 16);
/* Files the regex below is meant to admit, spelled out because the old `^0[0-7]-.*\.js$` regex silently dropped every file whose
   name has a letter before the dash (08a-levels.js, 08b-beats.js, 08b-chunks.js, 02a/02b/10a/11a/11b/11c, ...) and anything
   prefixed 08 or 09-12 (08-world.js: '8' is not in [0-7]). Found by the "Level beats" task: 08-world.js (genSegment, the chunk / hazard
   placement the bots are scored against) was not part of the bot cache key, so a change there could be served a stale cached result.
   Listed here, not by a wider regex, so a future unrelated file (UI, audio, shop, rendering) does NOT silently join the key and
   invalidate the whole 50-level cache: only code that can change a LAYOUT or a BOT RESULT belongs in it. */
const LEVEL_JS = ['01-config.js', '02-utilities.js', '03-save.js', '04-quality.js', '05-debug.js', '06-haptics.js', '07-audio.js',
  '08-world.js', '08a-levels.js', '08b-beats.js', '08b-chunks.js', '08d-motion.js', '09-simulation.js', '12-flow.js'];
function codeHash() {
  const files = [];
  for (const f of fs.readdirSync(path.join(ROOT, 'tools'))) if (/^bot.*\.js$/.test(f) || ['harness.js', 'planner.js', 'lo-eval.js'].includes(f)) files.push('tools/' + f);
  for (const f of LEVEL_JS) files.push('public/js/' + f);   // world generation, levels, beats, chunks/moves, physics/sim, buildLevel wiring
  files.sort();
  return sha(files.map(f => f + '\n' + fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n'));
}
function levelHashes() {
  const G = require('./harness').load();
  const extra = '["wells","portals","switches"].map(k => { try { return eval(k) || []; } catch (e) { return []; } })';
  const snap = () => G('JSON.stringify([anchors.map(a=>[a.x,a.y,a.type]), barriers, gems, zones, ' + extra + '])');
  const out = {};
  for (let i = 0; i < G('TOTAL_STAGES'); i++) {
    const c = JSON.parse(G(`JSON.stringify(levelConfig(${i}))`));
    if (c.bonus || c.n < 1 || c.n > 50) continue;
    G(`startRun(${i}); generate(-cfg.goal-400)`);
    out[c.n] = sha(snap() + JSON.stringify(c) + G(`JSON.stringify(levelRow(${c.n}))`));
  }
  return out;
}
if (require.main === module) {
  const res = { code: codeHash(), levels: levelHashes() };
  if (Object.keys(res.levels).length !== 50) { console.error('expected 50 levels, got ' + Object.keys(res.levels).length); process.exit(1); }
  const out = arg('--out', '');
  if (out) { fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.writeFileSync(out, JSON.stringify(res) + '\n'); }
  console.log('code ' + res.code + '; ' + Object.keys(res.levels).length + ' level hashes' + (out ? ' -> ' + out : ''));
  if (process.argv.includes('--print')) console.log(JSON.stringify(res.levels));
}
module.exports = { codeHash, levelHashes };
