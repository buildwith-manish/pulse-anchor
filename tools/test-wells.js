'use strict';
/* Gravity wells. Run: node tools/test-wells.js   (also run by tools/test.js)
     a. old levels are unchanged: no level / daily has a well, and the free-flight step is bit-identical with an empty wells list
     b. a ball launched straight at a well dies (reason 'well')
     c. a ball launched 22 degrees off passes by, and its path curves toward the well
     d. no pull while attached to an anchor (swing identical with and without a well in reach)
     e. the pull follows the rule: a = K * (1 - d/R)^2 toward the centre, zero at and beyond R */
const assert = require('assert'), G = require('./harness').load();

G(`(() => {
  for (const k in Snd) if (typeof Snd[k] === 'function') Snd[k] = () => {};
  Snd.sus = {}; burst = ringFx = pop = () => {}; Haptic.buzz = () => {};
  save.tutDone = true; TUT.stop(false); startRun(0);
  /* an empty arena: ball at (76, 500), nothing else, no Void, no gravity (so only the well bends the path) */
  globalThis.__arena = (wellList, grav) => {
    state = 'playing'; anchors = []; barriers = []; gems = []; zones = []; boss = null; wells = []; held = false; awaitPress = false; hitStop = 0;
    for (const w of wellList) addWell(w.x, w.y, w);
    P.x = 76; P.y = 500; P.vx = 0; P.vy = 0; P.anchor = null; P.target = null; P.bestY = 500; P.od = 0; P.boosted = false;
    voidY = 1e9; lastAnchor = null; lastAnchorT = -9; lives = 3; time = 0; deathsThisLevel = 0;
    globalThis.__g = grav ? G_FREE : 0;
  };
  /* fly for up to t seconds in 1/120 steps; returns { died, path, minD } */
  globalThis.__fly = (ang, spd, t, well) => {
    P.vx = Math.cos(ang) * spd; P.vy = Math.sin(ang) * spd;
    const path = []; let minD = 1e9, died = false;
    for (let i = 0; i < t * 120 && state === 'playing'; i++) {
      const vy0 = P.vy; step(1 / 120);
      if (!__g) { /* cancel the game's gravity so the test isolates the well */ P.vy -= G_FREE / 120; }
      if (well) minD = Math.min(minD, Math.hypot(well.x - P.x, well.y - P.y));
      if (i % 6 === 0) path.push([P.x, P.y]);
    }
    return { died: state === 'dead', reason: lastDeath, path, minD, x: P.x, y: P.y };
  };
})()`);
const W = { x: 240, y: 300 };
const base = Math.atan2(W.y - 500, W.x - 76);
const noGravFlight = (list, ang) => { G(`__arena(${JSON.stringify(list)}, false)`); return G(`__fly(${ang}, 300, 2.0, wells[0] || {x:240,y:300})`); };

/* a. old content untouched */
{
  assert.strictEqual(G('wells.length'), 0, 'startRun leaves wells empty');
  for (let i = 0; i < G('TOTAL_STAGES'); i++) {
    if (G(`levelConfig(${i}).n`) > 40) continue;                          // levels 1-40 + their bonus rounds are the old content
    G(`startRun(${i}); generate(-cfg.goal-400)`);
    assert.strictEqual(G('wells.length'), 0, 'old stage ' + i + ' has a well');
  }
  G(`localDateKey = () => '2025-01-15'; startRun(-1); generate(-cfg.goal-400)`);
  assert.strictEqual(G('wells.length'), 0, 'the daily challenge has a well');
  /* free-flight step: identical numbers with wells = [] and with a well whose reach cannot touch the ball */
  const run = list => { G(`__arena(${JSON.stringify(list)}, true)`); return G(`JSON.stringify(__fly(-1.1, 320, 1.5, null).path)`); };
  assert.strictEqual(run([]), run([{ x: 4000, y: -4000 }]), 'a far-away well changed the flight');
  console.log('OK: old levels, bonus rounds and the daily challenge have no wells; empty wells list leaves free flight bit-identical');
}

/* e. the rule */
{
  const f = d => { G(`wells = []; addWell(0, 0, {})`); return G(`(() => { const b = { x: ${d}, y: 0, vx: 0, vy: 0 }; wellPull(b, wells[0], 1 / 120); return b.vx * -120; })()`); };
  for (const d of [20, 60, 100, 140]) {
    const want = 1400 * Math.pow(1 - d / 150, 2);
    assert.ok(Math.abs(f(d) - want) < 1e-9, 'pull at d=' + d + ': ' + f(d) + ' vs ' + want);
  }
  assert.ok(f(150) === 0, 'no pull at the reach edge'); assert.ok(f(400) === 0, 'no pull beyond reach');
  console.log('OK: pull = K * (1 - d/R)^2 toward the centre, zero at and beyond R');
}

/* b. straight at the well: dies. */
{
  const r = noGravFlight([W], base);
  assert.ok(r.died, 'ball aimed straight at a well must die'); assert.strictEqual(r.reason, 'well');
  assert.ok(G('lives') === 2, 'dying to a well costs a life like any other hazard (lives = ' + G('lives') + ')');
  console.log('OK: straight at a well -> dies (reason "well", a life lost)');
}

/* c. 22 degrees off: passes, and curves. */
{
  const r = noGravFlight([W], base - 22 * Math.PI / 180);
  assert.ok(!r.died, 'ball launched 22 deg off must pass the well (min distance ' + r.minD.toFixed(1) + ')');
  assert.ok(r.minD > 16 + 9, 'passes outside the core');
  const free = noGravFlight([{ x: 4000, y: -4000 }], base - 22 * Math.PI / 180);          // same shot, no well in reach: a straight line
  /* path curves: it ends up deflected toward the well, relative to the straight line */
  const dev = r.path.map((p, i) => Math.hypot(p[0] - free.path[i][0], p[1] - free.path[i][1]));
  assert.ok(Math.max(...dev) > 20, 'the path barely bends (max deviation ' + Math.max(...dev).toFixed(1) + ' px)');
  const side = (p) => (W.x - 76) * (p[1] - 500) - (W.y - 500) * (p[0] - 76);               // which side of the anchor->well line
  const end = r.path[r.path.length - 1], endFree = free.path[free.path.length - 1];
  assert.ok(Math.abs(side(end)) < Math.abs(side(endFree)), 'the pull bends the path toward the well');
  console.log('OK: 22 deg off -> passes at ' + r.minD.toFixed(0) + ' px, path bends up to ' + Math.max(...dev).toFixed(0) + ' px toward the well');
}

/* d. no pull while attached to an anchor. */
{
  const swing = list => {
    G(`__arena(${JSON.stringify(list)}, true)`);
    return G(`(() => {
      const a = addAnchor(160, 420, 'std'); a.type = 'std';
      P.x = 160 + 90; P.y = 420; P.vx = 0; P.vy = -320; latch(a, true); const out = [];
      for (let i = 0; i < 180 && state === 'playing'; i++) { step(1 / 60); out.push([+P.x.toFixed(6), +P.y.toFixed(6), P.anchor === a]); }
      return JSON.stringify(out);
    })()`);
  };
  const a1 = swing([]), a2 = swing([{ x: 160, y: 230, R: 150, K: 2400 }]);
  /* the well sits inside the swing's reach but its core is clear of the orbit (radius 85-135 around (160,420), well 190 px above the anchor) */
  assert.ok(JSON.parse(a2).every(p => p[2]), 'ball stayed on the rope');
  assert.strictEqual(a1, a2, 'a well changed a swing on a rope (there must be no pull while attached)');
  console.log('OK: no pull on a rope: a 180-step swing is identical with and without a strong well in reach');
}
