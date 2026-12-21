'use strict';
/* Laser motion (docs/progress/laser-motion.md). Step 1: an INVENTORY of the laser gates per level, no motion rules yet (step 4 adds them).
     node tools/test-motion.js [--levels 6-10]
   Fails only when a level cannot be built. "swaying" = gates that already move today (b.amp, the old +-32 px sine of 08b-chunks.js). */
const G = require('./harness').load();
const i = process.argv.indexOf('--levels');
const [lo, hi] = i < 0 ? [1, 50] : process.argv[i + 1].split('-').map(Number);
const rows = [];
for (let s = 0; s < G('TOTAL_STAGES'); s++) {
  const c = JSON.parse(G(`JSON.stringify(levelConfig(${s}))`));
  if (c.bonus || c.n < lo || c.n > hi) continue;
  const g = JSON.parse(G(`Math.random = mulberry32(${s + 1}); startRun(${s}); generate(-cfg.goal - 400);
    JSON.stringify(barriers.filter(b => b.kind === 'gate' && !b.safe).map(b => ({ gap: b.gap, amp: b.amp, sw: b.gid !== undefined })))`));
  const lasers = g.filter(b => b.gap && !b.sw);
  rows.push('L' + c.n + ' gates ' + lasers.length + ' swaying ' + lasers.filter(b => b.amp).length + ' switch/wall ' + (g.length - lasers.length));
}
if (!rows.length) { console.error('no level in range ' + lo + '-' + hi); process.exit(1); }
console.log(rows.join('\n'));
console.log('::notice title=gate inventory ' + lo + '-' + hi + '::' + rows.join(' | '));
