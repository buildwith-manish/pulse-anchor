'use strict';
/* Layout snapshot: every normal level, bonus round and a few daily-challenge dates must always generate the exact same
   course. `node tools/layouts.js` checks the committed hashes in tools/layouts.json; `--write` refreshes them (only do that
   when a level is changed on purpose). Used by tools/test.js. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const G = require('./harness').load();
const FILE = path.join(__dirname, 'layouts.json');
const DAYS = ['2025-01-15', '2025-06-30', '2026-02-09'];

function hashes() {
  const out = {};
  const h = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 16);
  const snap = () => G('JSON.stringify([anchors.map(a=>[a.x,a.y,a.type]), barriers, gems, zones])');
  for (let i = 0; i < G('TOTAL_STAGES'); i++) {
    G(`startRun(${i}); generate(-cfg.goal-400)`);
    out[(G('cfg.bonus') ? 'bonus ' : 'level ') + i] = h(snap());
  }
  for (const d of DAYS) {
    G(`localDateKey = () => ${JSON.stringify(d)}; startRun(-1); generate(-cfg.goal-400)`);
    out['daily ' + d] = h(snap());
  }
  return out;
}
function check() {
  const now = hashes(), was = JSON.parse(fs.readFileSync(FILE, 'utf8')), bad = Object.keys(was).filter(k => was[k] !== now[k]);
  if (bad.length) { console.error('LAYOUT CHANGED: ' + bad.join(', ')); process.exit(1); }
  console.log('OK: ' + Object.keys(was).length + ' level / bonus / daily layouts identical to the snapshot');
}
module.exports = { hashes, check };
if (require.main === module) {
  if (process.argv.includes('--write')) { const now = hashes(); fs.writeFileSync(FILE, JSON.stringify(now, null, 1) + '\n'); console.log('wrote ' + Object.keys(now).length + ' layout hashes'); }
  else check();
}
