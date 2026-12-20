'use strict';
/* Portals. Run: node tools/test-portals.js   (also run by tools/test.js)
     a. schedule: portals on the planned levels only (count = PORTAL_PLAN), none in bonus rounds; every exit has a catch anchor within grab
        reach, every entry has an anchor to come from, the exit is on screen from that anchor, no wind, the intro level is alone with a
        full-width laser wall between the rings, the NEW banner belongs to level 31 only
     b. speed and direction are kept: a ball through a ring has, at every step, exactly the velocity of the same ball in a world
        without portals; it leaves on the centre of the other ring; the cooldown is set
     c. no bounce loop: slow and resting balls jump once, never back
     d. never on a rope: a ball swinging through a ring on a rope is not moved
     e. look-ahead equals reality: the target ring named before the jump is the anchor that is grabbed after it, and it is the catch anchor
     f. planner: safeRelease() sees that a release through a ring reaches the catch anchor (and does not without the portal) */
const assert = require('assert'), G = require('./harness').load();

G(`(() => {
  for (const k in Snd) if (typeof Snd[k] === 'function') Snd[k] = () => {};
  Snd.sus = {}; burst = ringFx = pop = () => {}; Haptic.buzz = () => {};
  save.tutDone = true; TUT.stop(false); startRun(0);
  globalThis.__empty = () => {
    state = 'playing'; anchors = []; barriers = []; gems = []; zones = []; wells = []; portals = []; boss = null; held = false; awaitPress = false; hitStop = 0;
    P.anchor = null; P.target = null; P.vx = 0; P.vy = 0; P.pcd = 0; P.hop = 0; P.pin = 0; P.od = 0; P.boosted = false; P.charge = 0; P.bestY = 800;
    voidY = 1e9; lastAnchor = null; lastAnchorT = -9; lives = 3; time = 0; deathsThisLevel = 0;
  };
  /* the same ball flown with and without the portals: returns the largest velocity difference, where it jumped and what the cooldown was */
  globalThis.__twin = (ang, spd, enterB) => {
    __empty(); addPortal(120, 700, 360, 250);                  // different x: neither the rails nor the other ring come into play in the 12 steps after the jump
    const saved = portals, en = enterB ? saved[0].b : saved[0].a, ex = enterB ? saved[0].a : saved[0].b;
    const mk = () => ({ x: en.x - Math.cos(ang) * 80, y: en.y - Math.sin(ang) * 80, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r: 9, boosted: false, pcd: 0, hop: 0, pin: 0 });
    const withP = mk(), without = mk();
    let hopAt = -1, maxdv = 0, hx = 0, hy = 0, pcd = 0, hops = 0;
    for (let i = 0; i < 160; i++) {
      portals = saved; flightStep(withP, 1 / 120);
      portals = []; flightStep(without, 1 / 120);
      if (withP.hop) { hops++; if (hopAt < 0) { hopAt = i; hx = withP.x; hy = withP.y; pcd = withP.pcd; } withP.hop = 0; }
      maxdv = Math.max(maxdv, Math.abs(withP.vx - without.vx), Math.abs(withP.vy - without.vy));
      if (hopAt >= 0 && i >= hopAt + 12) break;
    }
    portals = saved;
    return { hopAt, hops, maxdv, hx, hy, pcd, exx: ex.x, exy: ex.y };
  };
  globalThis.__slow = (vx, vy, enterB) => {
    __empty(); addPortal(100, 700, 380, 250);
    const en = enterB ? portals[0].b : portals[0].a;
    const b = { x: en.x + 10, y: en.y, vx, vy, r: 9, boosted: false, pcd: 0, hop: 0, pin: 0 };
    let hops = 0;
    for (let i = 0; i < 6 * 120; i++) { flightStep(b, 1 / 120); if (b.hop) { hops++; b.hop = 0; } }
    return hops;
  };
})()`);

/* ---------- a. schedule ---------- */
{
  assert.strictEqual(G('portals.length'), 0, 'startRun leaves portals empty');
  const planned = [], banner = [];
  for (let i = 0; i < G('TOTAL_STAGES'); i++) {
    G(`startRun(${i}); for (let k = 0; k < 6; k++) generate(-cfg.goal-400)`);
    const c = JSON.parse(G('JSON.stringify({ n: cfg.n, bonus: !!cfg.bonus, boss: !!cfg.boss })'));
    const has = c.bonus ? 0 : G('levelRow(cfg.n).portal') > 0 ? G('parseBeats(BEAT_SCRIPTS[cfg.n]).reduce((s, b) => s + b.parts.filter(p => p.m === "P").length, 0)') + (c.boss && G('(PORTAL_PLAN[cfg.n] || {}).boss') ? 1 : 0) : 0;   // beat levels: one pair per P beat (+ the boss portal of the old boss approach)
    const tag = (c.bonus ? 'bonus stage ' + i : 'level ' + c.n);
    assert.strictEqual(G('portals.length'), has, tag + ': expected ' + has + ' portal pair(s), got ' + G('portals.length'));
    if (G('featAlt.portal') !== undefined) banner.push(c.n);
    if (!has) continue;
    planned.push(c.n);
    const ps = JSON.parse(G('JSON.stringify(portals)')), an = JSON.parse(G('JSON.stringify(anchors.map(a => [a.baseX, a.y, a.amp, a.type]))')), ws = JSON.parse(G('JSON.stringify(wells)'));
    assert.strictEqual(G('zones.length'), 0, tag + ': wind next to portals');
    const tether = G('MAX_TETHER'), by = c.boss ? G('boss.y') : 0;
    for (const q of ps) {
      for (const r of [q.a, q.b]) assert.ok(r.x >= q.R + 40 && r.x <= 480 - q.R - 40, tag + ': ring outside the lane');
      const ex = q.a.y <= q.b.y ? q.a : q.b, en = ex === q.a ? q.b : q.a;                       // the exit is the higher ring
      assert.ok(an.some(a => a[1] < ex.y && Math.hypot(a[0] - ex.x, a[1] - ex.y) <= tether * 0.8), tag + ': no catch anchor within grab reach above the exit');
      const from = an.filter(a => a[1] > en.y && Math.hypot(a[0] - en.x, a[1] - en.y) <= tether).sort((u, v) => u[1] - v[1])[0];
      assert.ok(from, tag + ': no anchor to approach the entry from');
      assert.ok(from[1] - ex.y <= 520, tag + ': the exit is not on screen from the anchor below the entry (' + Math.round(from[1] - ex.y) + ' px)');
      if (!c.boss) assert.ok(!an.some(a => a[1] < en.y - 10 && a[1] > ex.y + 10), tag + ': an anchor between the rings (the rings must be the way up)');
      for (const w of ws) for (const r of [q.a, q.b]) assert.ok(Math.hypot(w.x - r.x, w.y - r.y) >= w.R, tag + ': a ring inside a well\'s pull');
      if (c.boss) assert.ok(ex.y > by + 400 && en.y > by + 400, tag + ': a ring too close to the boss gate');
    }
    if (c.n === 31) {                                                                          // the intro: alone, with a full-width wall between the rings
      const bs = JSON.parse(G('JSON.stringify(barriers)'));
      const q = ps[0], hi = Math.min(q.a.y, q.b.y), lo = Math.max(q.a.y, q.b.y);
      const wall = bs.find(b => b.kind === 'gate' && b.gap === 0 && b.y > hi && b.y < lo);      // beat levels: glass (low density) may be in the level; the first meeting keeps its full-width wall between the rings
      assert.ok(wall, 'level 31: the first portal has no wall between the rings'); assert.strictEqual(wall.amp, 0);
    }
  }
  assert.deepStrictEqual(planned, [31, 32, 33, 34, 35, 39, 40, 48, 50], 'portal levels: ' + planned);   // Level order task: portal intro 31, block 31-35, then 39, 40 (boss), 48, 50 (final boss)
  assert.deepStrictEqual(banner, [31], 'the NEW banner belongs to level 31 only: ' + banner);
  assert.strictEqual(JSON.stringify(G('introducedAt(31)')), JSON.stringify(['portal']), 'level 31 introduces portals (and nothing else)');
  console.log('OK: portals on levels ' + planned.join(', ') + ' only; catch anchors, visible exits, no wind, intro alone with a wall, banner on 31 only');
}

/* ---------- b. speed and direction kept ---------- */
{
  let n = 0;
  for (const enterB of [false, true]) for (let k = 0; k < 8; k++) for (const spd of [400, 650, 900]) {
    const r = JSON.parse(G(`JSON.stringify(__twin(${k * Math.PI / 4}, ${spd}, ${enterB}))`)), tag = ' (dir ' + k * 45 + ', speed ' + spd + ', enter ' + (enterB ? 'b' : 'a') + ')';
    assert.ok(r.hopAt >= 0, 'the ball never jumped' + tag);
    assert.strictEqual(r.hops, 1, 'jumped ' + r.hops + ' times' + tag);
    assert.strictEqual(r.hx, r.exx, 'did not leave on the exit ring centre' + tag); assert.strictEqual(r.hy, r.exy, 'did not leave on the exit ring centre' + tag);
    assert.strictEqual(r.maxdv, 0, 'velocity changed by the jump (' + r.maxdv + ')' + tag);
    assert.strictEqual(r.pcd, G('CFG.PORTAL_CD'), 'cooldown not set' + tag);
    n++;
  }
  /* the catch zone is bigger than the drawn ring: a ball 1.1 R off the centre still jumps, 1.3 R does not */
  const R = G('CFG.PORTAL_R');
  const probe = off => G(`(() => { __empty(); addPortal(240, 700, 240, 250); const b = { x: 240 + ${off}, y: 700, vx: 0, vy: 0, r: 9, boosted: false, pcd: 0, hop: 0, pin: 0 }; portalHop(b); return b.hop; })()`);
  assert.ok(probe(R * 1.1) > 0, 'a ball just outside the drawn ring must still jump (catch zone larger than drawn)');
  assert.strictEqual(probe(R * 1.3), 0, 'a ball well outside the ring must not jump');
  console.log('OK: portals keep speed and direction (' + n + ' flights, bit-identical velocity), leave on the exit centre, catch zone larger than the ring');
}

/* ---------- c. no bounce loop ---------- */
{
  for (const enterB of [false, true]) for (const [vx, vy] of [[0, 0], [30, -20], [0, -60], [-40, 0], [0, 40]])
    assert.strictEqual(G(`__slow(${vx}, ${vy}, ${enterB})`), 1, `slow ball (${vx}, ${vy}) entering ${enterB ? 'b' : 'a'} must jump exactly once in 6 s`);
  console.log('OK: slow and resting balls jump once and never bounce back');
}

/* ---------- d. never on a rope ---------- */
{
  G(`__empty(); addAnchor(240, 400, 'std'); addPortal(340, 400, 100, 100);
     P.x = 340; P.y = 400; P.vx = 0; P.vy = -300; latch(anchors[0]); held = true;`);
  let inside = 0;
  for (let i = 0; i < 240; i++) {
    G('step(1 / 60)');
    assert.ok(G('P.anchor') !== null, 'the ball left the rope in the test');
    assert.strictEqual(G('P.hop'), 0, 'a portal fired on a rope'); assert.strictEqual(G('P.pcd'), 0, 'a portal cooldown ran on a rope');
    if (G('Math.hypot(P.x - portals[0].a.x, P.y - portals[0].a.y) < portals[0].R')) inside++;
  }
  assert.ok(inside > 0, 'the swing never passed through the ring (the test did not test anything)');
  assert.ok(G('Math.hypot(P.x - 240, P.y - 400)') < 200, 'the ball was moved away from its rope');
  console.log('OK: a ball on a rope swings through a ring untouched (' + inside + ' frames inside it)');
}

/* ---------- e. look-ahead equals reality ---------- */
{
  G('globalThis.__hops = 0; globalThis.__realFx = portalFx; portalFx = h => { __hops++; __realFx(h); }');
  for (const vx of [-80, -40, 0, 40, 80]) for (const vy of [-480, -560]) {
    G(`__empty(); addAnchor(130, 190, 'std'); addPortal(240, 600, 120, 300);
       P.x = 240 + ${vx > 0 ? 6 : -6}; P.y = 700; P.vx = ${vx}; P.vy = ${vy}; held = true; __hops = 0; updateFx(1 / 60);`);
    let grabbedWith = null, targetBeforeHop = null, ok = false;
    for (let i = 0; i < 180 && G('state') === 'playing'; i++) {
      const tg = G('P.target ? anchors.indexOf(P.target) : -1'), h0 = G('__hops');
      G('step(1 / 60)');
      if (G('__hops') > h0) targetBeforeHop = tg;
      if (G('P.anchor') !== null) { grabbedWith = tg; ok = G('anchors.indexOf(P.anchor)') === tg; break; }
      G('updateFx(1 / 60)');
    }
    const tag = ' (vx ' + vx + ', vy ' + vy + ')';
    assert.strictEqual(G('__hops'), 1, 'expected one jump' + tag + ', got ' + G('__hops'));
    assert.strictEqual(targetBeforeHop, 0, 'the target ring did not name the catch anchor before the jump' + tag + ' (named ' + targetBeforeHop + ')');
    assert.ok(grabbedWith === 0 && ok, 'the grabbed anchor is not the one the ring showed' + tag);
  }
  G('portalFx = __realFx');
  console.log('OK: the target ring names the catch anchor before the jump and that anchor is grabbed after it (10 flights)');
}

/* ---------- f. planner ---------- */
{
  G(require('./planner'));
  const setup = withPortal => G(`__empty(); addAnchor(240, 700, 'std'); addAnchor(130, 190, 'std'); ${withPortal ? 'addPortal(300, 520, 130, 300);' : ''}
    P.x = 260; P.y = 640; P.vx = 120; P.vy = -400; latch(anchors[0]); P.x = 260; P.y = 640; P.vx = 120; P.vy = -400; P.charge = 0; makePlanner().safeRelease(true)`);
  assert.strictEqual(setup(true), true, 'safeRelease must see that a release through the ring reaches the catch anchor');
  assert.strictEqual(setup(false), false, 'without the portal the same release reaches nothing (the test is meaningful)');
  console.log('OK: planner safeRelease() predicts the jump');
}
console.log('OK: portals');
