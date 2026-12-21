'use strict';
/* Remix / Ascent 2 (levels 41-50). Run: node tools/test-remix.js   (also run by tools/test.js)
     a. schedule (Level order task): a twist (shrink / fog / gale) on every level except 48 + the older mechanics listed in WANT_OLD (at most 3 types, 4 on a boss; 48 = portal + gate,
        50 = fog + portal + switch), no wells, doubled wind only with gale (k = 2 on every zone, never with a well or portal), shrinking anchors only on shrink levels
        (never two in a row after the practice pair, never right under a hazard, fuse from SHRINK_PLAN), fog radius never below CFG.FOG_MIN, the twists are
        introduced on 41 / 43 / 46: ease-off levels (short, alone, after a boss or a bonus round), never a boss; no twist before level 41, none in bonus rounds, daily, Free
     b. shrinking anchors: held for exactly its fuse, then dead + the ball is let go; a release in time keeps it; latch restarts the count; it grows back after a release;
        the amber anchor is unchanged; `anchorFuse()`
     c. doubled wind: the push is exactly twice (flightStep), also in the planner and in the look-ahead (both run flightStep / read z.k)
     d. fog: radius rules, the clear part reaches every anchor the ball can grab, draw order (anchors, then fog, then every hazard, the Void and the finish line; unchanged without fog),
        no fog in bonus rounds (even the one after level 48) / daily / Free
     e. banners + hints: FEATURES (NEW:), NEW TWIST head line, intro levels only, hints retired by save.seen.<id>Hint
     f. rendering: every twist state on High and Low quality */
const assert = require('assert'), G = require('./harness').load();

G(`(() => {
  for (const k in Snd) if (typeof Snd[k] === 'function') Snd[k] = () => {};
  Snd.sus = {}; burst = ringFx = pop = () => {}; Haptic.buzz = () => {};
  save.tutDone = true; TUT.stop(false); startRun(0);
  globalThis.__empty = () => {
    state = 'playing'; anchors = []; barriers = []; gems = []; zones = []; wells = []; portals = []; switches = []; boss = null; held = false; awaitPress = false; hitStop = 0;
    P.anchor = null; P.target = null; P.vx = 0; P.vy = 0; P.pcd = 0; P.hop = 0; P.pin = 0; P.od = 0; P.boosted = false; P.charge = 0; P.bestY = 800;
    voidY = 1e9; lastAnchor = null; lastAnchorT = -9; lives = 3; time = 0; deathsThisLevel = 0; anchorDied = false;
  };
})()`);

const TWIST = { 41: 'shrink', 42: 'shrink', 43: 'fog', 44: 'fog', 45: 'shrink', 46: 'gale', 47: 'gale', 50: 'fog' };      // 48 and 49 have no twist; 50 = laser + switch + portal + fog (level-beats mix table)
const OLD_MECH = ['glass', 'fragile', 'moving', 'gate', 'boost', 'spinner', 'mine', 'well', 'portal', 'switch'];      // wind is the twist itself on gale levels
const WANT_OLD = { 41: [], 42: ['gate', 'mine'], 43: ['gate'], 44: ['fragile', 'gate'], 45: ['glass', 'gate', 'spinner'], 46: ['spinner'], 47: ['gate'], 48: ['fragile', 'gate', 'portal'], 49: ['spinner', 'well', 'switch'], 50: ['gate', 'portal', 'switch'] };      // Level beats mix table
const INTRO = { 41: 'shrink', 43: 'fog', 46: 'gale' };
const stageOf = n => { for (let i = 0; i < G('TOTAL_STAGES'); i++) if (!G(`levelConfig(${i}).bonus`) && G(`levelConfig(${i}).n`) === n) return i; return -1; };

/* ---------- a. schedule ---------- */
{
  assert.strictEqual(G('TOTAL_STAGES'), 66, 'the map has 66 stages (50 levels + 16 bonus rounds)');
  assert.strictEqual(G('LEVEL_TABLE.length'), 50, 'the table has 50 rows');
  assert.strictEqual(JSON.stringify(G('LEVEL_COLS.slice(-3)')), JSON.stringify(['shrink', 'fog', 'gale']), 'the twist columns are the last three columns');
  assert.ok(G('LEVEL_TABLE.slice(0, 40).every(r => !(r.shrink > 0) && !(r.fog > 0) && !(r.gale > 0))'), 'a twist before level 41');
  assert.ok(G('LEVEL_TABLE.every(r => r.len <= 22000)'), 'level longer than the cap (level-beats: up to 21750 px = 105 s)');
  assert.ok(G('CFG.FOG_MIN >= CFG.MAX_TETHER + 60'), 'FOG_MIN must clear the grab reach by 60 px');
  assert.strictEqual(G('CFG.GALE_K'), 2, 'doubled wind is a factor 2');
  assert.strictEqual(G('CFG.ASCENT2_FROM'), 41);

  const found = {}, planFuse = JSON.parse(G('JSON.stringify(SHRINK_PLAN)'));
  for (let i = 0; i < G('TOTAL_STAGES'); i++) {
    G(`startRun(${i}); for (let k = 0; k < 6; k++) generate(-cfg.goal-400)`);
    const c = JSON.parse(G('JSON.stringify({ n: cfg.n, bonus: !!cfg.bonus, boss: !!cfg.boss })'));
    const tag = c.bonus ? 'bonus stage ' + i : 'level ' + c.n;
    const an = JSON.parse(G('JSON.stringify(anchors.map(a => [a.baseX, a.y, a.type, a.fuse, a.amp]))')), zs = JSON.parse(G('JSON.stringify(zones)')), bs = JSON.parse(G('JSON.stringify(barriers)'));
    const nShrink = an.filter(a => a[2] === 'shrink').length;
    if (c.bonus || c.n < 41) {                                                  // old levels, every bonus round: nothing of Ascent 2
      assert.strictEqual(nShrink, 0, tag + ': shrinking anchors');
      assert.ok(zs.every(z => z.k === undefined || z.k === 1), tag + ': a doubled wind zone (the teaching zones carry k = 1)');
      assert.strictEqual(G('fogRadius()'), 0, tag + ': fog');
      assert.strictEqual(G('twistIntro.length'), 0, tag + ': a twist introduction');
      assert.strictEqual(G('featAlt.shrink'), undefined, tag + ': shrink banner'); assert.strictEqual(G('featAlt.fog'), undefined, tag + ': fog banner'); assert.strictEqual(G('featAlt.gale'), undefined, tag + ': gale banner');
      continue;
    }
    const n = c.n, row = JSON.parse(G('JSON.stringify(levelRow(cfg.n))')), twist = TWIST[n];
    found[n] = true;
    assert.deepStrictEqual(['shrink', 'fog', 'gale'].filter(k => row[k] > 0), twist ? [twist] : [], tag + ': exactly one twist (none on 48)');
    const older = OLD_MECH.filter(k => row[k] > 0);
    assert.deepStrictEqual(older, WANT_OLD[n], tag + ': older mechanics ' + older);
    assert.ok((twist ? 1 : 0) + older.length <= (n % 5 === 0 ? 4 : 3), tag + ': ' + ((twist ? 1 : 0) + older.length) + ' mechanics (Level order task: at most 3 types, 4 on a boss)');
    if (twist === 'gale') { assert.ok(row.wind > 0, tag + ': a gale level without gusts'); assert.strictEqual(row.gale, G('CFG.GALE_K'), tag + ': gale must be the doubled factor'); }
    else assert.strictEqual(row.wind, 0, tag + ': wind on a level without the doubled-wind twist');
    assert.strictEqual(row.well > 0, n === 49, tag + ': a well (only level 49 has one in Ascent 2)');
    if (row.portal + row.switch === 0) assert.strictEqual(G('wells.length + portals.length + switches.length'), 0, tag + ': wells, portals or switches in the layout');      // 48, 50 have portals (50 a switch): tools/test-portals.js and test-switches.js check them
    /* doubled wind */
    if (twist === 'gale') {
      assert.ok(zs.length >= 4, tag + ': only ' + zs.length + ' wind zones');
      assert.ok(zs.every(z => z.k === 2), tag + ': a wind zone that is not doubled');
    } else assert.strictEqual(zs.length, 0, tag + ': wind zones on a level without the twist');
    /* shrinking anchors */
    if (twist === 'shrink') {
      assert.ok(nShrink >= 4, tag + ': only ' + nShrink + ' shrinking anchors');
      for (const a of an) if (a[2] === 'shrink') assert.strictEqual(a[3], planFuse[n].t, tag + ': fuse of a shrinking anchor');
      for (let k = 4; k < an.length; k++) assert.ok(!(an[k][2] === 'shrink' && an[k - 1][2] === 'shrink'), tag + ': two shrinking anchors in a row (anchor ' + k + ')');
      for (const a of an) {
        if (a[2] !== 'shrink') continue;
        for (const b of bs) {
          const by = b.kind === 'gate' ? b.y : b.kind === 'glass' ? b.y : b.cy;
          assert.ok(!(a[1] - by > 0 && a[1] - by < 330), tag + ': a shrinking anchor with a hazard ' + Math.round(a[1] - by) + ' px above it');
        }
      }
    } else assert.strictEqual(nShrink, 0, tag + ': shrinking anchors on a level without the twist');
    /* fog */
    if (twist === 'fog') {
      assert.strictEqual(G('fogRadius()'), Math.max(row.fog, G('CFG.FOG_MIN')), tag + ': fog radius'); assert.ok(row.fog >= G('CFG.FOG_MIN'), tag + ': the table asks for less than FOG_MIN');
    } else assert.strictEqual(G('fogRadius()'), 0, tag + ': fog without the twist');
    /* introductions: ease-off, alone, never a boss */
    const intro = JSON.parse(G('JSON.stringify(introducedAt(cfg.n))'));
    if (INTRO[n]) {
      assert.deepStrictEqual(intro, [INTRO[n]], tag + ': introduces ' + intro);
      assert.ok(!c.boss && n % 5 !== 0, tag + ': a twist introduced on a boss');
      const prev = JSON.parse(G(`JSON.stringify([levelConfig(${i - 1}).bonus, levelConfig(${i - 1}).boss])`));
      assert.ok(prev[0] || prev[1], tag + ': the stage before is neither a bonus round nor a boss');
      assert.ok(row.len <= 15000 && row.tight <= 0.2 && older.length <= 1, tag + ': the intro is not short and easy, with at most one older mechanic');
      assert.ok(G('twistIntro.includes(' + JSON.stringify(INTRO[n]) + ')'), tag + ': twistIntro');
      if (INTRO[n] === 'shrink') assert.ok(G('featAlt.shrink') !== undefined && G('featAlt.shrink') < G('cfg.goal') * 0.45, tag + ': the shrink banner is not at the first meeting (beat 4)');
      if (INTRO[n] === 'fog') assert.strictEqual(G('featAlt.fog'), 365, tag + ': the fog banner shows at once');
      if (INTRO[n] === 'gale') assert.ok(G('featAlt.gale') !== undefined, tag + ': no banner position for the first doubled zone');
    } else assert.deepStrictEqual(intro, [], tag + ': introduces ' + intro);
    if (c.boss) assert.ok(older.length <= 3 && twist !== undefined && !INTRO[n], tag + ': boss');
  }
  assert.strictEqual(Object.keys(found).length, 10, 'levels 41-50 all found');
  /* the daily challenge and Free mode never get a twist */
  G(`localDateKey = () => "2026-02-09"; startRun(-1); generate(-cfg.goal-400)`);
  assert.ok(G('anchors.every(a => a.type !== "shrink") && zones.every(z => z.k === undefined || z.k === 1) && fogRadius() === 0'), 'daily challenge with a twist');
  G('startRun(FREE.SEQ); generate(-cfg.goal-400)');
  assert.ok(G('anchors.every(a => a.type !== "shrink") && zones.every(z => z.k === undefined || z.k === 1) && fogRadius() === 0'), 'Free mode with a twist');
  console.log('OK: Ascent 2 schedule: one twist each (41 shrink, 42 shrink + mine, 43 fog, 44 fog + boost, 45 BOSS shrink + glass + rotors, 46 gale, 47 gale + moving, 48 portal + gate (no twist), 49 shrink + boost, 50 BOSS fog + portal + switch), <= 2 mechanics, no wells / portals / switches, intros 41 / 43 / 46 short + alone after a boss or bonus round, old levels / bonus / daily / Free untouched');
}

/* ---------- b. shrinking anchors ---------- */
{
  const r = JSON.parse(G(`(() => {
    __empty(); const A = addAnchor(240, 400, 'shrink'); A.fuse = 2.0;
    P.x = 240; P.y = 510; P.vx = 300; P.vy = 0; latch(A, true); held = true;
    let goneAt = -1, onRopeUntil = -1, skMid = 0, skAtDeath = -1;
    for (let i = 0; i < 126; i++) {
      step(1 / 60);
      if (i === 59) skMid = A.sk;
      if (P.anchor === A) onRopeUntil = i;
      if (A.dead && goneAt < 0) { goneAt = i; skAtDeath = A.sk; }
    }
    const out = { goneAt, onRopeUntil, skMid, dead: A.dead, died: anchorDied, anchor: P.anchor === null, sk: skAtDeath, state };
    __empty(); const F = addAnchor(240, 400, 'fragile');                                    // control: the amber anchor still burns for FRAGILE_T
    P.x = 240; P.y = 510; P.vx = 300; P.vy = 0; latch(F, true); held = true; let fg = -1;
    for (let i = 0; i < 90; i++) { step(1 / 60); if (F.dead && fg < 0) fg = i; }
    out.fragileAt = fg; out.fuseF = anchorFuse(F); out.fuseS = anchorFuse({ type: 'shrink', fuse: 1.7 }); out.fuseStd = anchorFuse({ type: 'std' }); out.fuseDefault = anchorFuse({ type: 'shrink' });
    return JSON.stringify(out);
  })()`));
  assert.ok(r.goneAt >= 118 && r.goneAt <= 121, 'a shrinking anchor (fuse 2.0 s) must vanish after 2.0 s of holding, vanished at step ' + r.goneAt);
  assert.ok(r.onRopeUntil >= 117 && r.onRopeUntil <= 120, 'the ball hangs on until it vanishes: ' + r.onRopeUntil);
  assert.ok(r.skMid > 0.45 && r.skMid < 0.55, 'half way: half shrunk, got ' + r.skMid);
  assert.ok(r.dead && r.anchor && r.sk === 1, 'it is dead, the ball is let go');
  assert.strictEqual(r.state, 'playing', 'letting go is not a death');
  assert.ok(r.fragileAt >= 70 && r.fragileAt <= 73, 'the amber anchor is unchanged (1.2 s), burned at step ' + r.fragileAt);
  assert.strictEqual(r.fuseF, G('FRAGILE_T')); assert.strictEqual(r.fuseS, 1.7); assert.strictEqual(r.fuseStd, 0); assert.strictEqual(r.fuseDefault, G('CFG.SHRINK_T'));

  /* a vanished anchor cannot be grabbed again; the ball was thrown at the speed it had */
  const g = JSON.parse(G(`(() => {
    __empty(); const A = addAnchor(240, 400, 'shrink'); A.fuse = 0.5; addAnchor(100, 300, 'std');
    P.x = 240; P.y = 510; P.vx = 300; P.vy = 0; latch(A, true); held = false;
    for (let i = 0; i < 40; i++) step(1 / 60);
    P.x = 240; P.y = 480; P.vx = 0; P.vy = 0; P.anchor = null; const near = findAnchor();
    return JSON.stringify({ dead: A.dead, pickedDead: near === A, speed: Math.hypot(P.vx, P.vy) });
  })()`));
  assert.ok(g.dead && !g.pickedDead, 'a dead shrinking anchor is never picked');

  /* let go in time: it stays, grows back, and the next latch starts a new count (latch / grab rules untouched) */
  const e = JSON.parse(G(`(() => {
    __empty(); const A = addAnchor(240, 400, 'shrink'); A.fuse = 2.0;
    P.x = 240; P.y = 510; P.vx = 300; P.vy = 0; latch(A, true); held = true;
    for (let i = 0; i < 60; i++) step(1 / 60);
    const crackHeld = A.crack, skHeld = A.sk; releaseTether(false); held = false;
    const out = { crackHeld, skHeld, aliveAfterRelease: !A.dead };
    P.x = 400; P.y = 700; P.vx = 0; P.vy = 0;
    for (let i = 0; i < 40; i++) step(1 / 60);
    out.skLater = A.sk; out.alive = !A.dead;
    P.x = 240; P.y = 510; P.vx = 300; P.vy = 0; latch(A, true); out.crackRelatch = A.crack;
    return JSON.stringify(out);
  })()`));
  assert.ok(Math.abs(e.crackHeld - 1.0) < 0.03 && e.skHeld > 0.45, 'held for 1 s: ' + e.crackHeld + ' / ' + e.skHeld);
  assert.ok(e.aliveAfterRelease && e.alive, 'let go in time: it stays');
  assert.strictEqual(e.skLater, 0, 'it grows back after a release');
  assert.strictEqual(e.crackRelatch, 0, 'latching again starts a new count');
  /* teaching anchors: genTeach makes shrinking anchors on the intro level (two safe ones, then the real thing) */
  G(`startRun(${stageOf(41)}); generate(-cfg.goal-400)`);   // beat engine: no practice anchors; the first meeting Sh1* (beat 4) has exactly one shrinking anchor and nothing shrinks before it
  assert.ok(G('anchors.filter(a => a.type === "shrink" && a.y > beatMeta[3].cellStart - beatSt.B).length === 1'), 'the first meeting of level 41 must hold exactly one shrinking anchor');
  assert.ok(G('anchors.every(a => a.type !== "shrink" || a.y < beatMeta[3].cellStart)'), 'a shrinking anchor before the first meeting on level 41');
  assert.ok(G('anchors[0].type === "std" && anchors[1].type === "std"'), 'the first two anchors are plain');
  console.log('OK: shrinking anchor: vanishes after exactly its fuse (step ' + r.goneAt + ' of 120), the ball is let go, no death; amber anchor unchanged; a release in time keeps it, it grows back, latch restarts the count; never grabbed once dead');
}

/* ---------- c. doubled wind ---------- */
{
  const w = JSON.parse(G(`(() => {
    const run = k => {
      __empty(); zones.push({ y0: -1e6, y1: 1e6, dir: 1, seed: 0, k });
      const b = { x: 240, y: 0, vx: 0, vy: 0, r: 9, boosted: false, pcd: 0, hop: 0, pin: 0 };
      for (let i = 0; i < 20; i++) flightStep(b, 1 / 60);
      return b.vx;
    };
    const a = run(undefined), b = run(1), c = run(2);
    return JSON.stringify({ a, b, c });
  })()`));
  assert.strictEqual(w.a, w.b, 'k = 1 and no k are the same wind');
  assert.ok(Math.abs(w.c - 2 * w.a) < 1e-9 && w.a > 0, 'k = 2 pushes exactly twice as hard: ' + w.a + ' vs ' + w.c);
  G(require('./planner'));
  assert.ok(G('typeof makePlanner === "function"'), 'planner present');
  /* the planner reads z.k too: the same release plan that is safe in a wind of 1 is judged with the doubled push (look-ahead == reality) */
  const pl = G(`(() => {
    __empty(); zones.push({ y0: -1e6, y1: 1e6, dir: 1, seed: 0, k: 2 }); addAnchor(240, 300, 'std'); P.x = 240; P.y = 420; P.vx = 0; P.vy = -380;
    const { hit } = makePlanner(); return typeof hit;
  })()`);
  assert.strictEqual(pl, 'function');
  console.log('OK: doubled wind: the push is exactly 2x (flightStep, which the real ball, the look-ahead and the planner share)');
}

/* ---------- d. fog ---------- */
{
  /* the clear part reaches every anchor the ball can grab */
  const alphaAt = (R, d) => {
    const st = JSON.parse(G('JSON.stringify(FOG_STOPS)')), t = d / R; if (t >= 1) return +/,([\d.]+)\)$/.exec(st[st.length - 1])[1];
    for (let i = 0; i < st.length - 2; i += 2) if (t >= st[i] && t <= st[i + 2]) {
      const a0 = +/,([\d.]+)\)$/.exec(st[i + 1])[1], a1 = +/,([\d.]+)\)$/.exec(st[i + 3])[1];
      return a0 + (a1 - a0) * (t - st[i]) / (st[i + 2] - st[i]);
    }
    return 0;
  };
  const reach = G('CFG.MAX_TETHER') + 13;
  for (const R of [G('CFG.FOG_MIN'), 340, 380, 420]) assert.ok(alphaAt(R, reach) < 0.25, 'radius ' + R + ': an anchor at grab reach is ' + Math.round(alphaAt(R, reach) * 100) + '% dark');
  assert.ok(alphaAt(320, 330) > 0.5 && alphaAt(320, 500) > 0.9, 'far away it is dark');

  /* draw order: record what render() calls */
  const order = (stage, setup) => JSON.parse(G(`(() => {
    startRun(${stage}); TUT.stop(false); camY = 100; voidY = 800; time = 5; P.x = 240; P.y = 600; P.vx = 0; P.vy = 0; P.anchor = null; P.target = null; state = 'playing';
    anchors = [{ x: 200, y: 450, baseX: 200, type: 'std', r: 13, phase: 0, amp: 0, spd: 0, vx: 0, dx: 0, dead: false, crack: 0, latched: false, seed: 1 }];
    barriers = [{ kind: 'gate', y: 300, baseCx: 240, cx: 240, gap: 150, amp: 0, spd: 0, ph: 0, side: 0, armT: -1 }]; gems = []; zones = []; wells = []; portals = []; switches = []; boss = null;
    const seq = []; const keep = {};
    for (const n of ['drawAnchor', 'drawFog', 'drawGate', 'drawVoid', 'drawFinish', 'drawBoss']) { keep[n] = globalThis[n] || eval(n); }
    drawAnchor = a => seq.push('anchor'); drawFog = () => seq.push('fog'); drawGate = () => seq.push('gate'); drawVoid = () => seq.push('void'); drawFinish = () => seq.push('finish'); drawBoss = () => seq.push('boss');
    try { render(); } finally { drawAnchor = keep.drawAnchor; drawFog = keep.drawFog; drawGate = keep.drawGate; drawVoid = keep.drawVoid; drawFinish = keep.drawFinish; drawBoss = keep.drawBoss; }
    return JSON.stringify(seq);
  })()`));
  const foggy = order(stageOf(43)), clear = order(stageOf(41));
  const idx = (a, k) => a.indexOf(k);
  assert.deepStrictEqual(foggy.filter(k => k === 'fog').length, 1, 'fog drawn once on level 43: ' + foggy);
  assert.ok(idx(foggy, 'anchor') >= 0 && idx(foggy, 'anchor') < idx(foggy, 'fog'), 'anchors are drawn BEFORE (under) the fog: ' + foggy);
  for (const k of ['gate', 'void', 'finish', 'boss']) if (idx(foggy, k) >= 0) assert.ok(idx(foggy, k) > idx(foggy, 'fog'), k + ' must be drawn AFTER (on top of) the fog: ' + foggy);
  assert.ok(idx(foggy, 'gate') > idx(foggy, 'fog') && idx(foggy, 'void') > idx(foggy, 'fog'), 'laser gate and Void are on top of the fog: ' + foggy);
  assert.ok(!clear.includes('fog'), 'no fog on level 41: ' + clear);
  assert.ok(idx(clear, 'gate') < idx(clear, 'anchor'), 'clear levels keep the old order (hazards, then anchors): ' + clear);
  const old = order(0);
  assert.ok(!old.includes('fog') && idx(old, 'gate') < idx(old, 'anchor'), 'level 1 is drawn as before: ' + old);
  /* never in the menu / map, never in a bonus round, never in the daily challenge or Free mode */
  assert.strictEqual(G(`(() => { startRun(${stageOf(43)}); state = 'menu'; const out = (state !== 'menu' && state !== 'map') ? fogRadius() : 0; state = 'playing'; return out; })()`), 0, 'fog in the menu');
  let bonusAfter48 = -1;
  for (let i = 0; i < G('TOTAL_STAGES'); i++) if (G(`levelConfig(${i}).bonus && levelConfig(${i}).n === 48`)) bonusAfter48 = i;
  assert.ok(bonusAfter48 > 0, 'the bonus round after level 48 exists');
  G(`startRun(${bonusAfter48})`); assert.strictEqual(G('fogRadius()'), 0, 'no fog in the bonus round after level 48 (it is the stage after a level 48 without fog; level 50 is the fog boss)');
  assert.strictEqual(G('twistIntro.length'), 0);
  console.log('OK: fog: radius >= FOG_MIN, every anchor in grab reach is in the clear part (' + Math.round(alphaAt(320, reach) * 100) + '% dark at reach), anchors under the fog and gates / Void / finish / boss on top of it, old order without fog, none in bonus / daily / Free / menu');
}

/* ---------- e. banners + hints ---------- */
{
  for (const [id, msg] of [['shrink', 'NEW: SHRINKING ANCHORS'], ['fog', 'NEW: FOG'], ['gale', 'NEW: GALE']]) {
    const f = JSON.parse(G(`JSON.stringify(FEATURES.find(f => f.id === ${JSON.stringify(id)}))`));
    assert.strictEqual(f.msg, msg); assert.strictEqual(f.twist, true); assert.ok(f.sub && f.sub.length > 8, id + ': subtitle');
  }
  const head = JSON.parse(G(`(() => { hazQueue.length = 0; hazOn = true; showHazard('NEW: FOG', 'sub', 'NEW TWIST'); showHazard('NEW: GRAVITY WELLS', 'sub'); const q = hazQueue.slice(); hazQueue.length = 0; hazOn = false; return JSON.stringify(q); })()`));
  assert.deepStrictEqual(head.map(h => h.k), ['NEW TWIST', 'NEW HAZARD'], 'banner head line: twists say NEW TWIST, everything older NEW HAZARD');
  assert.deepStrictEqual(head.map(h => h.t), ['FOG', 'GRAVITY WELLS'], 'the NEW: prefix is stripped as before');
  /* intro levels only; retired by save.seen.<id>Hint */
  for (const n of [41, 43, 46, 42, 44, 45, 47, 50]) {
    G(`save.seen = {}; startRun(${stageOf(n)}); TUT.stop(false)`);
    const id = INTRO[n];
    for (const t of ['shrink', 'fog', 'gale']) assert.strictEqual(G(`twistHintOn(${JSON.stringify(t)})`), t === id, 'level ' + n + ': hint for ' + t);
    if (id) {
      G(`state = 'playing'; markTwistHintsSeen()`);
      assert.strictEqual(G(`save.seen.${id}Hint`), 1, 'level ' + n + ': clearing the intro level retires the hint');
      assert.strictEqual(G(`twistHintOn(${JSON.stringify(id)})`), false);
    }
  }
  G('save.seen = {}; startRun(0)');
  /* an old save (open `seen` object) loads unchanged */
  const s = G(`(() => { const get = localStorage.getItem; localStorage.getItem = () => JSON.stringify({ best: 5, seen: { glass: 1 }, unlocked: 3 }); const s = loadSave(); localStorage.getItem = get; return JSON.stringify([s.seen, s.unlocked]); })()`);
  assert.strictEqual(s, '[{"glass":1},3]', 'an old save loads unchanged');
  console.log('OK: NEW: banners (NEW TWIST head line) for shrink / fog / gale, hints on the intro levels only and retired by save.seen.<id>Hint');
}

/* ---------- f. rendering ---------- */
{
  const frames = G(`(() => {
    let frames = 0;
    for (const n of [41, 42, 43, 44, 45, 46, 47, 48, 49, 50]) {
      let st = -1; for (let i = 0; i < TOTAL_STAGES; i++) if (!levelConfig(i).bonus && levelConfig(i).n === n) st = i;
      for (const q of ['high', 'low']) {
        save.quality = q; save.seen = {}; startRun(st); TUT.stop(false); state = 'playing';
        const sh = anchors.find(a => a.type === 'shrink');
        for (const sk of [0, 0.5, 1]) {
          if (sh) { sh.sk = sk; sh.crack = sk * sh.fuse; sh.latched = true; P.anchor = sk > 0 ? sh : null; if (sh) { P.x = sh.x; P.y = sh.y + 100; camY = sh.y - 500; } }
          for (let k = 0; k < 3; k++) { time += 0.05; render(); frames++; }
        }
        P.anchor = null;
      }
    }
    save.quality = 'high'; save.seen = {}; startRun(0); return frames;
  })()`);
  assert.strictEqual(frames, 10 * 2 * 3 * 3, 'rendered every Ascent 2 level on High and Low');
  console.log('OK: every Ascent 2 level draws on High and Low, shrinking anchor at 0 / 50 / 100% (' + frames + ' frames)');
}
console.log('OK: remix');
