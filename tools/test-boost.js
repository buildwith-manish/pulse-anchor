'use strict';
/* Green boost anchors must never fling the player into a hazard. Run: node tools/test-boost.js   (also run by tools/test.js)
     - safe:       no boost anchor has a laser, rotor, mine, glass wall or boss within CFG.BOOST_SAFE px above it
     - only colour: the rule changes an anchor's type and nothing else (same positions, same hazards, same gems) */
const assert = require('assert'), G = require('./harness').load();
const world = () => JSON.parse(G('JSON.stringify([anchors.map(a=>[a.x,a.y,a.type]), barriers, gems, zones, boss && boss.y])'));
const build = i => { G(`startRun(${i}); generate(-cfg.goal-400)`); return world(); };
const SAFE = G('CFG.BOOST_SAFE');
let boostKept = 0, converted = 0, levelsChanged = new Set();
for (let i = 0; i < G('TOTAL_STAGES'); i++) {
  G('CFG.BOOST_SAFE = 0'); const raw = build(i);
  G(`CFG.BOOST_SAFE = ${SAFE}`); const safe = build(i);
  assert.deepStrictEqual([safe[1], safe[2], safe[3], safe[4]], [raw[1], raw[2], raw[3], raw[4]], 'stage ' + i + ': hazards, gems or wind changed');
  assert.deepStrictEqual(safe[0].map(a => [a[0], a[1]]), raw[0].map(a => [a[0], a[1]]), 'stage ' + i + ': an anchor moved');
  safe[0].forEach((a, k) => {
    if (raw[0][k][2] === 'boost' && a[2] !== 'boost') { converted++; levelsChanged.add(i); }
    if (a[2] !== 'boost') return;
    boostKept++;
    const hit = y => y < a[1] - 20 && y > a[1] - SAFE;
    assert.ok(!safe[1].some(b => hit(b.y)) && !(safe[4] !== null && hit(safe[4])), 'stage ' + i + ': boost anchor at y=' + a[1] + ' has a hazard within ' + SAFE + ' px above it');
  });
}
console.log(`OK: green anchors are safe (${boostKept} kept, ${converted} turned into normal anchors, in ${levelsChanged.size} levels; nothing else moved)`);
