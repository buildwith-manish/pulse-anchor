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
/* "Level order" task: levels 1-50 are re-ordered ON PURPOSE, so the committed 'level N' hashes (old order) are not compared any more;
   bonus rounds and daily layouts still must match the snapshot. Set to false and run `--write` once the task is finished
   (the "Refresh layout snapshot" workflow does that) to pin the new order. */
const LEVELS_MOVED = false;    // level-beats task finished: all 50 levels, bonus rounds and dailies are pinned again
/* Laser motion: CI forces the switch on with MOTION=1 while players still have it off. The snapshot holds what players get, so the level
   hashes are skipped in that case only (the static job checks them again without MOTION). */
const forcedMotion = () => !!process.env.MOTION && /^let MOTION_ON = false;/m.test(fs.readFileSync(path.join(__dirname, '../public/js/08b-beats.js'), 'utf8'));
function check() {
  const skip = LEVELS_MOVED || forcedMotion();
  const now = hashes(), was = JSON.parse(fs.readFileSync(FILE, 'utf8')), keys = Object.keys(was).filter(k => !(skip && k.startsWith('level ')));
  const bad = keys.filter(k => was[k] !== now[k]);
  if (bad.length) { console.error('LAYOUT CHANGED: ' + bad.join(', ')); process.exit(1); }
  console.log('OK: ' + keys.length + ' ' + (skip ? 'bonus / daily' : 'level / bonus / daily') + ' layouts identical to the snapshot' + (LEVELS_MOVED ? ' (levels skipped: Level order task)' : skip ? ' (levels skipped: moving lasers forced on)' : ''));
}
module.exports = { hashes, check };
if (require.main === module) {
  if (process.argv.includes('--write')) { const now = hashes(); fs.writeFileSync(FILE, JSON.stringify(now, null, 1) + '\n'); console.log('wrote ' + Object.keys(now).length + ' layout hashes'); }
  else check();
}
