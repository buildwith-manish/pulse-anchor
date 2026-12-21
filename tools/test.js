'use strict';
/* Rules the levels must keep. Run: node tools/test.js */
const assert = require('assert'), G = require('./harness').load();
const snap = i => G(`startRun(${i}); generate(-cfg.goal-400); JSON.stringify([anchors.map(a=>[a.x,a.y,a.type]), barriers, gems, zones])`);
for (let i = 0; i < G('TOTAL_STAGES'); i++) assert.strictEqual(snap(i), snap(i), 'stage ' + i + ' layout changes between runs');
assert.ok(G('LEVEL_TABLE.every(r => r.len <= 22000)'), 'level longer than the cap (level-beats: lengths up to 21750 px)');
console.log('OK: layouts fixed, length cap respected');
require('./test-pause');            // pause -> resume -> hold (touch, mouse, Space)
require('./test-replay');           // replay level: same layout, best stars kept, goal and shards paid once
require('./test-free');             // free mode: phases, caps, revive, own best score
require('./test-boost');            // green boost anchors never launch into a hazard
require('./test-portals');          // portals: speed and direction kept, no bounce loop, never on a rope, look-ahead == reality, schedule
require('./test-switches');         // switches: timer in game time, gate off / live, touch in any state, reset on respawn, boss gate, planner, schedule
require('./test-remix');            // Ascent 2: one twist per level (shrinking anchors, fog, doubled wind), <= 3 types (4 on a boss), intros on ease-off levels, fog draw order, old levels untouched
require('./test-regrab');            // no automatic re-grab after a fragile/shrinking anchor falls while the button stays down
require('./test-wells');            // gravity wells: pull rule, core kill, 22 deg pass, no pull on a rope, old levels unchanged
require('./test-anchor');           // anchor picking: consistent, capped upward bonus, no grab through danger, ring == grab
require('./test-stats');            // player stats: local attempt log, revive rollback, cap, aggregation, TSV
require('./test-difficulty');       // difficulty scoring: stats paste + bot rates -> one score, next-level spikes
require('./layouts').check();            // normal levels, bonus rounds and daily layouts never change
