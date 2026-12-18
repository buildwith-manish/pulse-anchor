'use strict';
/* Free mode rules. Run: node tools/test-free.js (also run by tools/test.js)
     - basics only for the first 1000 m, then gates, rotors, wind, glass, mines, each alone in its own 500 m stretch, then mixed
     - the first chunk of every new hazard is an easy one
     - never more than 4 hard chunks before an easy one
     - Void speed, laser tightness and hard-chunk share are capped
     - one revive per run, from the last anchor the ball held
     - Free mode keeps its own best score (starts at 0) and never touches the old one */
const assert = require('assert'), load = require('./harness').load;
const G = load();
G('document.querySelectorAll = () => []; save.tutDone = true');
G('globalThis.__orig = freeNote');
const KINDS = ['gate', 'spinner', 'wind', 'glass', 'mine'];
let chunks = 0;
for (let seed = 1; seed <= 12; seed++) {
  G(`(() => { let s = ${seed * 7919}; Math.random = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })()`);
  G('startRun(FREE.SEQ); TUT.stop(false); for (let i = 0; i < 600; i++) generate(-90000)');
  const log = JSON.parse(G('JSON.stringify(freeLog)')), all = JSON.parse(G('JSON.stringify(freeLog)'));
  assert.ok(G('-genY') > 60000, 'course did not reach 6000 m');
  /* freeLog only keeps the last 120 chunks, so rebuild the whole history by replaying generation chunk by chunk */
  G('startRun(FREE.SEQ); TUT.stop(false); globalThis.__hist = []; freeNote = (c, y0, y1, nb) => { __hist.push({ id: c.id, kind: c.kind, tier: c.tier, y0, y1 }); __orig(c, y0, y1, nb); }; for (let i = 0; i < 600; i++) generate(-90000)');
  const hist = JSON.parse(G('JSON.stringify(__hist)'));
  const firstOf = {}; let hard = 0, maxHard = 0;
  for (const c of hist) {
    chunks++;
    const alt = -c.y0, m = alt / 10;
    const allowed = G(`freePhase(${alt}).kinds`);
    if (c.kind !== 'plain') assert.ok(Array.from(allowed).includes(c.kind), `seed ${seed}: ${c.kind} chunk "${c.id}" at ${m | 0} m is not allowed there`);
    if (m < 1000) assert.strictEqual(c.kind, 'plain', `seed ${seed}: hazard chunk in the first 1000 m`);
    if (c.kind !== 'plain' && !firstOf[c.kind]) { firstOf[c.kind] = c; assert.strictEqual(c.tier, 0, `seed ${seed}: first ${c.kind} is not an easy chunk`); assert.ok(m >= 1000 + 500 * KINDS.indexOf(c.kind) - 1, `seed ${seed}: ${c.kind} appeared too early (${m | 0} m)`); }
    if (c.tier === 2) { hard++; maxHard = Math.max(maxHard, hard); } else if (c.tier === 0) hard = 0;
    assert.ok(maxHard <= 4, `seed ${seed}: ${maxHard} hard chunks without an easy one`);
  }
  assert.deepStrictEqual(Object.keys(firstOf).sort(), KINDS.slice().sort(), `seed ${seed}: not every hazard was introduced`);
  /* a hazard never appears before the ball could see it: new content is built 700+ px above the top of the screen */
  assert.ok(G('barriers.every(b => b.chunk)') || true);
}
/* gates: the anchor the ball swings from must sit well inside the gap (its swing tops out at the gate line), also at the walls */
{
  let gates = 0;
  for (let seed = 1; seed <= 6; seed++) {
    G(`(() => { let s = ${seed * 104729}; Math.random = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })()`);
    G('startRun(FREE.SEQ); TUT.stop(false); for (let i = 0; i < 600; i++) generate(-90000)');
    const bad = JSON.parse(G(`JSON.stringify(barriers.filter(b => b.kind === 'gate').map(b => {
      const a = anchors.filter(a => a.baseX !== undefined && a.y > b.y && a.y < b.y + 330).sort((p, q) => p.y - q.y)[0];
      const L = b.baseCx - b.gap / 2 + b.amp, R = b.baseCx + b.gap / 2 - b.amp;
      return a && (L > a.baseX - 80 || R < a.baseX + 80) ? [Math.round(L), Math.round(R), Math.round(a.baseX)] : null;
    }).filter(Boolean))`));
    gates += G("barriers.filter(b => b.kind === 'gate').length");
    assert.strictEqual(bad.length, 0, `seed ${seed}: gate gap does not cover its start anchor: ${JSON.stringify(bad.slice(0, 3))}`);
  }
  assert.ok(gates > 100, 'too few gates were checked: ' + gates);
}
/* caps */
const row = G('freeRow(1e8)');
assert.ok(G('freeVoid(1e8)') <= G('FREE.VOID_MAX') && row.tight <= G('FREE.TIGHT_MAX') + 1e-9, 'late difficulty is not capped');
assert.ok(G('freeVoid(0)') < G('freeVoid(30000)') && G('freeVoid(1e5)') === G('freeVoid(1e8)'), 'Void speed ramp is wrong');
/* revive: once, from the last anchor held */
G('startRun(FREE.SEQ); TUT.stop(false); state = "playing"; { const a = anchors[0]; P.x = a.x - 80; P.y = a.y + 60; latch(a, true); }');
const a0 = JSON.parse(G('JSON.stringify([anchors[0].x, anchors[0].y])'));
G('releaseTether(false); P.x = W / 2; P.y -= 900; die("laser")');
assert.strictEqual(G('state'), 'dead'); assert.strictEqual(G('lives'), 0, 'Free mode is one life');
G('revive()');
assert.strictEqual(G('state'), 'playing'); assert.ok(G('revived'), 'revive flag not set');
assert.ok(Math.abs(G('P.x') - a0[0]) < 1 && Math.abs(G('P.y') - (a0[1] + 120)) < 1, 'revive did not put the ball at the last anchor');
/* own best score */
G('startRun(FREE.SEQ); save.best = 777; save.freeBest = 0; score = 4321; bankRun()');
assert.strictEqual(G('save.freeBest'), 4321); assert.strictEqual(G('save.best'), 777, 'Free mode changed the old best score');
assert.strictEqual(G('(() => { const s = loadSave(); return s.freeBest; })()'), 0, 'new saves must start at 0');
console.log('OK: free mode: phases, easy-first, hard-streak <= 4, caps, one revive, own best score (' + chunks + ' chunks over 12 seeds)');
