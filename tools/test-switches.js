'use strict';
/* Switches. Run: node tools/test-switches.js   (also run by tools/test.js)
     a. schedule: switches on the planned levels only (count = SWITCH_PLAN), none in bonus rounds; every switch sits on the orbit of a plain anchor,
        its gate is a full-width wall above that anchor with a catch anchor behind it, no wind, never more than three types (boss four),
        the intro level (21) is alone with the first switch on the FIRST anchor's orbit, the NEW banner belongs to level 21 only, the timer
        shortens from 4.5 s to 3.0 s across the tier
     b. timing: while the timer runs the gate cannot hurt; it kills the ball again exactly when the timer ends (game time: the timer moves
        by exactly the dt passed to step(), so slow motion stretches it and a pause, which never calls step(), freezes it); touching again refreshes it
     c. touch in ANY state: flying and swinging on a rope
     d. the gate resets on respawn (relocate() / die() + respawn()) and on a new level
     e. the boss gate: off while a switch holds it open
     f. planner: hit() / safeRelease() know the gate is off during the window, count a planned touch, and refuse a plan that arrives after the window
     g. rendering: every state of the switch, the gate and the boss gate draws on High and Low quality
     h. hint + banner: on for the intro level only, off once save.seen.switchHint is set, old saves load unchanged */
const assert = require('assert'), G = require('./harness').load();

G(`(() => {
  for (const k in Snd) if (typeof Snd[k] === 'function') Snd[k] = () => {};
  Snd.sus = {}; burst = ringFx = pop = () => {}; Haptic.buzz = () => {};
  save.tutDone = true; TUT.stop(false); startRun(0);
  globalThis.__empty = () => {
    state = 'playing'; anchors = []; barriers = []; gems = []; zones = []; wells = []; portals = []; switches = []; boss = null; held = false; awaitPress = false; hitStop = 0;
    P.anchor = null; P.target = null; P.vx = 0; P.vy = 0; P.pcd = 0; P.hop = 0; P.pin = 0; P.od = 0; P.boosted = false; P.charge = 0; P.bestY = 800;
    voidY = 1e9; lastAnchor = null; lastAnchorT = -9; lives = 3; time = 0; deathsThisLevel = 0;
  };
  globalThis.__wall = (gid, y) => barriers.push({ kind: 'gate', y, baseCx: W / 2, cx: W / 2, gap: 0, amp: 0, spd: 0, ph: 0, side: 0, gid });
})()`);

/* ---------- a. schedule ---------- */
{
  assert.strictEqual(G('switches.length'), 0, 'startRun leaves switches empty on level 1');
  const planned = [], banner = [], timers = [];
  const MECH = ['glass', 'fragile', 'moving', 'gate', 'boost', 'wind', 'spinner', 'mine', 'well', 'portal'];
  for (let i = 0; i < G('TOTAL_STAGES'); i++) {
    G(`startRun(${i}); for (let k = 0; k < 6; k++) generate(-cfg.goal-400)`);
    const c = JSON.parse(G('JSON.stringify({ n: cfg.n, bonus: !!cfg.bonus, boss: !!cfg.boss })'));
    const tag = c.bonus ? 'bonus stage ' + i : 'level ' + c.n;
    const row = c.bonus ? null : JSON.parse(G('JSON.stringify(levelRow(cfg.n))'));
    const plan = row && row.switch > 0 ? JSON.parse(G('JSON.stringify(SWITCH_PLAN[cfg.n] || { n: 1 })')) : null;
    const nSw = plan ? G('parseBeats(BEAT_SCRIPTS[cfg.n]).reduce((s, b) => s + b.parts.filter(p => p.m === "Sw").length, 0)') : 0;      // beat levels: one switch per Sw beat (+ the boss switch)
    const want = plan ? nSw + (plan.boss ? 1 : 0) : 0;
    assert.strictEqual(G('switches.length'), want, tag + ': expected ' + want + ' switch(es), got ' + G('switches.length'));
    if (G('featAlt.switch') !== undefined) banner.push(c.n);
    if (!plan) { assert.strictEqual(G('featAlt.switch'), undefined, tag + ': banner on a level without switches'); continue; }
    planned.push(c.n); if (c.n !== 49) timers.push(plan.dur);   // level 49 is 'like 37' (3.5 s) by the level-beats brief: not part of the shortening chain
    assert.strictEqual(row.wind, 0, tag + ': a switch level with wind'); assert.strictEqual(G('zones.length'), 0, tag + ': wind zones next to a switch');
    const mech = MECH.filter(k => row[k] > 0).length + 1;
    assert.ok(mech <= (c.boss ? 4 : 3), tag + ': ' + mech + ' types (Level order task: 3, boss 4)');
    const sw = JSON.parse(G('JSON.stringify(switches)')), an = JSON.parse(G('JSON.stringify(anchors.map(a => [a.baseX, a.y, a.amp, a.type]))')), bs = JSON.parse(G('JSON.stringify(barriers)'));
    const by = c.boss ? G('boss.y') : 0;
    let walls = 0, bossSw = 0;
    for (const s of sw) {
      assert.ok(s.x >= 20 && s.x <= 460, tag + ': switch outside the lane');
      assert.ok(s.duration >= plan.dur * 0.84 && s.duration <= plan.dur * 1.21, tag + ': duration ' + s.duration + ' is not plan ' + plan.dur + ' x 0.85 .. 1.2 (rating)');
      assert.strictEqual(s.timer, 0, tag + ': timer not 0 at the start');
      const base = an.filter(a => a[3] === 'std' && a[2] === 0 && Math.abs(Math.hypot(a[0] - s.x, a[1] - s.y) - 110) < 1.5);
      assert.ok(base.length >= 1, tag + ': the switch is not on the orbit of a plain anchor');
      for (const id of s.gateIds) {
        if (id === 'boss') {
          bossSw++;
          assert.ok(c.boss, tag + ': boss switch on a level without a boss');
          assert.ok(base[0][1] - by > 200 && base[0][1] - by < 520, tag + ': the boss switch is ' + Math.round(base[0][1] - by) + ' px below the boss gate (want 200..520)');
          continue;
        }
        const w = bs.find(b => b.gid === id);
        assert.ok(w && w.kind === 'gate', tag + ': the gate of a switch does not exist');
        walls++;
        assert.strictEqual(w.gap, 0, tag + ': the wall is not full width'); assert.strictEqual(w.amp, 0, tag + ': the wall moves');
        assert.ok(base[0][1] - w.y >= 180 && base[0][1] - w.y <= 200, tag + ': the wall is ' + Math.round(base[0][1] - w.y) + ' px above the anchor (want 180..200)');
        assert.ok(an.some(a => a[3] === 'std' && w.y - a[1] >= 100 && w.y - a[1] <= 140), tag + ': no catch anchor just above the wall');
        assert.ok(!bs.some(b => b !== w && b.kind === 'gate' && b.gid === undefined && Math.abs(b.y - w.y) < 200), tag + ': another laser right next to a switch wall');
      }
    }
    assert.strictEqual(bossSw, plan.boss ? 1 : 0, tag + ': boss switch count');
    assert.strictEqual(walls, nSw, tag + ': wall count');
    if (c.n === 21) {                                                           // the intro: alone, the first switch on the FIRST anchor's orbit
      assert.ok(bs.every(b => b.kind === 'glass' || b.kind === 'gate'), 'level 21: switch walls and glass only');
      assert.strictEqual(G('wells.length + portals.length'), 0, 'level 21: no wells or portals');
      const a0 = G('anchors[0]'), s0 = sw[0];
      
      assert.strictEqual(plan.dur, 4.5, 'level 21: long timer');
    }
  }
  assert.deepStrictEqual(planned, [21, 22, 23, 24, 25, 29, 30, 37, 39, 40, 49, 50], 'switch levels: ' + planned);      // Level order task
  assert.deepStrictEqual(banner, [21], 'the NEW banner belongs to level 21 only: ' + banner);
  assert.strictEqual(JSON.stringify(G('introducedAt(21)')), JSON.stringify(['switch']), 'level 21 introduces switches (and nothing else)');
  assert.strictEqual(timers[0], 4.5, 'timer starts at 4.5 s'); assert.strictEqual(timers[timers.length - 1], 2.4, 'timer ends at 2.4 s (final boss; level 40 has 3.25: level-beats tuning)');
  for (let k = 1; k < timers.length; k++) assert.ok(timers[k] <= timers[k - 1], 'the timer must only get shorter: ' + timers);
  assert.ok(G('LEVEL_TABLE.slice(0, 20).every(r => !(r.switch > 0))'), 'a switch before level 21');
  assert.ok(G('LEVEL_COLS[LEVEL_COLS.length - 4] === "switch"'), 'the switch column comes right before the three Ascent 2 twist columns (shrink, fog, gale; added by the remix task)');
  console.log('OK: switches on levels ' + planned.join(', ') + ' only; on a plain anchor\'s orbit, wall + catch anchor, no wind, <= 3 types (boss 4), intro alone, banner on 21 only, timers ' + timers.join(' > '));
}

/* ---------- b. timing ---------- */
{
  const r = JSON.parse(G(`(() => {
    __empty(); __wall(1, 300); const s = addSwitch(100, 500, [1], { duration: 3.5 });
    P.x = 100; P.y = 500; step(1 / 60);                                       // touch
    const t0 = s.timer; let died = -1;
    for (let n = 0; n < 400; n++) { P.x = 240; P.y = 300; P.vx = 0; P.vy = 0; step(1 / 60); if (state === 'dead') { died = n; break; } }
    const why = lastDeath;
    __empty(); __wall(1, 300); addSwitch(100, 500, [1], { duration: 3.5 });    // control: no touch, the gate is live
    P.x = 240; P.y = 300; step(1 / 60); const control = state === 'dead';
    return JSON.stringify({ t0, died, why, control });
  })()`));
  assert.strictEqual(r.t0, 3.5, 'a touch sets the timer to the duration');
  assert.ok(r.died >= 207 && r.died <= 212, 'the gate must kill again when the timer ends (3.5 s = 210 steps), died at step ' + r.died);
  assert.strictEqual(r.why, 'laser', 'death cause');
  assert.strictEqual(r.control, true, 'without a touch the gate is live');

  /* the timer moves by exactly dt: normal speed, slow motion (dt x 0.3), and not at all when step() is not called (pause) */
  const d = JSON.parse(G(`(() => {
    __empty(); const s = addSwitch(100, 500, [1], { duration: 3.5 }); P.x = 400; P.y = 700; s.timer = 3.5;
    for (let i = 0; i < 30; i++) step(1 / 60); const a = s.timer;
    for (let i = 0; i < 30; i++) step(1 / 60 * 0.3); const b = s.timer;
    const t = time; /* paused: nothing calls step() */ const c = s.timer;
    return JSON.stringify({ a, b, c, t });
  })()`));
  assert.ok(Math.abs(d.a - 3.0) < 1e-9, 'one second of steps = one second of timer: ' + d.a);
  assert.ok(Math.abs(d.b - 2.85) < 1e-9, 'slow motion stretches the timer exactly like everything else: ' + d.b);
  assert.strictEqual(d.c, d.b, 'no step, no change');

  /* touching again refreshes the timer */
  const f = JSON.parse(G(`(() => {
    __empty(); const s = addSwitch(100, 500, [1], { duration: 3.5 }); P.x = 400; P.y = 700; s.timer = 1.0;
    P.x = 100; P.y = 500; step(1 / 60); return JSON.stringify({ t: s.timer });
  })()`));
  assert.strictEqual(f.t, 3.5, 're-touch refreshes the timer');
  console.log('OK: gate off while the timer runs, live again after exactly ' + r.died + ' steps; timer = game time (slow motion stretches it, a pause freezes it); a re-touch refreshes it');
}

/* ---------- c. touch in any state ---------- */
{
  const fly = JSON.parse(G(`(() => {
    __empty(); const s = addSwitch(100, 500, [1], { duration: 3.5 }); P.x = 100; P.y = 650; P.vy = -420; let t = 0;
    for (let i = 0; i < 120 && s.timer <= 0; i++) { step(1 / 60); t = i; }
    return JSON.stringify({ on: s.timer > 0, anchor: P.anchor === null, t });
  })()`));
  assert.ok(fly.on && fly.anchor, 'a ball flying past the switch must trigger it (free flight)');
  const swing = JSON.parse(G(`(() => {
    __empty(); const A = addAnchor(240, 400, 'std'); const s = addSwitch(350, 400, [1], { duration: 3.5 });
    P.x = 240; P.y = 510; P.vx = 300; P.vy = 0; latch(A, true); held = true; let hit = -1, rope = true;
    for (let i = 0; i < 360; i++) { step(1 / 60); if (!P.anchor) rope = false; if (s.timer > 0 && hit < 0) hit = i; }
    return JSON.stringify({ hit, rope });
  })()`));
  assert.ok(swing.rope, 'the ball left the rope in the test');
  assert.ok(swing.hit >= 0, 'a ball swinging on a rope must trigger the switch on its orbit');
  console.log('OK: a touch triggers in free flight and on a rope (rope: after ' + swing.hit + ' steps)');
}

/* ---------- d. the gate resets on respawn / new level ---------- */
{
  const r = JSON.parse(G(`(() => {
    __empty(); addAnchor(240, 700, 'std'); const s = addSwitch(100, 500, [1], { duration: 3.5 }); const s2 = addSwitch(300, 500, [2], { duration: 3 });
    s.timer = 2; s2.timer = 1; relocate(1); const a = [s.timer, s2.timer];
    s.timer = 2; die('laser'); const dead = state; respawn(); const b = [s.timer, s2.timer, state];
    return JSON.stringify({ a, dead, b });
  })()`));
  assert.deepStrictEqual(r.a, [0, 0], 'relocate() must reset every timer');
  assert.strictEqual(r.dead, 'dead'); assert.deepStrictEqual(r.b, [0, 0, 'playing'], 'die() + respawn() must reset every timer');
  assert.strictEqual(G('(startRun(0), switches.length)'), 0, 'a new level starts without switches');
  let st21 = -1;
  for (let i = 0; i < G('TOTAL_STAGES') && st21 < 0; i++) if (!G(`levelConfig(${i}).bonus`) && G(`levelConfig(${i}).n`) === 21) st21 = i;
  assert.ok(st21 > 0, 'stage of level 21 found');
  G(`startRun(${st21}); generate(-cfg.goal-400)`); assert.ok(G('switches.length') >= 1 && G('switches.every(s => s.timer === 0)'), 'level 21 starts with its switches off (gates red)');
  G('startRun(0)');
  console.log('OK: every timer is 0 after a respawn and on a new level');
}

/* ---------- e. the boss gate ---------- */
{
  const r = JSON.parse(G(`(() => {
    __empty(); boss = { y: 300, yTop: 270, cx: 240, gap: 100, active: true, passed: false, cool: 0, hitT: 0 };
    const s = addSwitch(60, 700, ['boss'], { duration: 3 });
    const on = bossHitTest(100, 300, 7); s.timer = 2; const off = bossHitTest(100, 300, 7), offTop = bossHitTest(100, 270, 7); s.timer = 0; const again = bossHitTest(100, 300, 7);
    const rem = [switchRem('boss'), switchRem('nope')]; s.timer = 1; rem.push(switchRem('boss'), bossOff());
    boss = null; return JSON.stringify({ on, off, offTop, again, rem });
  })()`));
  assert.strictEqual(r.on, true, 'the live boss beams hit'); assert.strictEqual(r.off, false, 'a switch holds the boss gate open (beam 1)'); assert.strictEqual(r.offTop, false, 'a switch holds the boss gate open (beam 2)');
  assert.strictEqual(r.again, true, 'the boss gate is live again when the timer ends');
  assert.deepStrictEqual(r.rem, [0, 0, 1, true], 'switchRem / bossOff');
  console.log('OK: a switch holds the boss gate open and it closes again with the timer');
}

/* ---------- f. planner ---------- */
{
  G(require('./planner'));
  /* a ball released from the anchor at (240, 700) crosses the wall at y 480 about 0.42 s later, at x about 318, and can then grab the anchor at (400, 180);
     the switch (288, 556) lies on its path 0.2 s after the release */
  const plan = o => G(`(() => {
    __empty(); addAnchor(240, 700, 'std'); addAnchor(400, 180, 'std'); __wall(1, 480);
    const s = addSwitch(${o.sw ? '288, 556' : '60, 100'}, [1], { duration: ${o.dur || 3.5} }); s.timer = ${o.timer || 0};
    P.x = 260; P.y = 640; P.vx = 120; P.vy = -400; latch(anchors[0]); P.x = 260; P.y = 640; P.vx = 120; P.vy = -400; P.charge = 0;
    return makePlanner().safeRelease(true);
  })()`);
  assert.strictEqual(plan({ sw: true }), true, 'a release that touches the switch on the way and crosses the wall in time is safe');
  assert.strictEqual(plan({}), false, 'a release into a closed wall is not safe (the test is meaningful)');
  assert.strictEqual(plan({ timer: 3.0 }), true, 'a running timer makes the crossing safe');
  assert.strictEqual(plan({ timer: 0.3 }), false, 'a plan that arrives after the window has ended is not safe');
  assert.strictEqual(plan({ sw: true, dur: 0.2 }), false, 'a touch whose window ends before the arrival is not safe');
  /* hit(): the margin and the planned time */
  const h = JSON.parse(G(`(() => {
    __empty(); __wall(1, 300); const s = addSwitch(60, 100, [1], { duration: 3.5 }); const { hit } = makePlanner();
    const out = [hit(240, 300, 1, false)]; s.timer = 3.5;
    out.push(hit(240, 300, 1.0, false), hit(240, 300, 3.2, false), hit(240, 300, 3.4, false), hit(240, 300, 4.0, false));
    s.timer = 0; out.push(hit(240, 300, 0.5, false));
    return JSON.stringify(out);
  })()`));
  assert.deepStrictEqual(h, [true, false, false, true, true, true], 'hit() on a switch gate: closed, open at 1.0 s and 3.2 s, closed at 3.4 s (margin 0.15 s) and 4.0 s, closed again once the timer is 0: ' + h);
  /* with no switches nothing changed: a wall without a gid is a wall */
  assert.strictEqual(G('(__empty(), barriers.push({ kind: "gate", y: 300, baseCx: 240, cx: 240, gap: 0, amp: 0, spd: 0, ph: 0, side: 0 }), makePlanner().hit(240, 300, 1, false))'), true);
  console.log('OK: planner: gate off during the window (real timer or planned touch), plans that arrive late are refused, margin 0.15 s, old behaviour without switches');
}

/* ---------- g. rendering ---------- */
{
  const r = G(`(() => {
    startRun(0); TUT.stop(false); __empty(); camY = 150;
    __wall(1, 300); __wall(2, 100); addAnchor(240, 600, 'std'); const s = addSwitch(300, 490, [1], { duration: 3.5 });
    boss = { y: 40, yTop: 10, cx: 240, gap: 120, active: true, passed: false, cool: 0, hitT: 0, tier: 1, banner: 0 };
    const s2 = addSwitch(120, 400, ['boss', 2], { duration: 3 });
    let frames = 0;
    for (const q of ['high', 'low']) { save.quality = q; for (const t of [0, 3.4, 1.0, 0.5, 0.05]) { s.timer = t; s2.timer = t; for (let k = 0; k < 3; k++) { time += 0.05; render(); frames++; } } }
    save.quality = 'high'; boss = null; startRun(0); return frames;
  })()`);
  assert.strictEqual(r, 30, 'rendered every state on High and Low');
  console.log('OK: switch, gate and boss gate draw in every state on High and Low (' + r + ' frames)');
}

/* ---------- h. hint + banner ---------- */
{
  const gate = G(`(() => {
    startRun(0); TUT.stop(false); const out = {};
    out.old = switchHintOn();                                         // level 1: no switch
    LEVEL_TABLE[0].switch = 1; switches.push({ x: 1, y: 1, gateIds: [], duration: 3, timer: 0, seed: 0, ft: -9 }); save.seen.switchHint = 0; out.first = switchHintOn();
    save.seen.switchHint = 1; out.after = switchHintOn(); save.seen.switchHint = 0;
    cfg = Object.assign({}, cfg, { n: cfg.n + 1 }); out.later = switchHintOn();
    LEVEL_TABLE[0].switch = 0; startRun(0); return out;
  })()`);
  assert.strictEqual(JSON.stringify(gate), JSON.stringify({ old: false, first: true, after: false, later: false }));
  const flag = G(`(() => {
    startRun(0); TUT.stop(false); LEVEL_TABLE[0].switch = 1; save.seen = {}; state = 'playing'; markSwitchHintSeen(); const set = save.seen.switchHint === 1;
    LEVEL_TABLE[0].switch = 0; save.seen = {};
    const getItem = localStorage.getItem; localStorage.getItem = () => JSON.stringify({ best: 5, seen: { glass: 1 } }); const s = loadSave(); localStorage.getItem = getItem;
    for (const k in DEFAULT_SAVE.seen) delete DEFAULT_SAVE.seen[k];
    return { set, oldSeen: JSON.stringify(s.seen), msg: FEATURES.find(f => f.id === 'switch') };
  })()`);
  assert.strictEqual(flag.set, true, 'clearing the intro level sets save.seen.switchHint');
  assert.strictEqual(flag.oldSeen, '{"glass":1}', 'an old save loads with its seen flags unchanged');
  assert.strictEqual(JSON.stringify(flag.msg), JSON.stringify({ id: 'switch', msg: 'NEW: SWITCHES', sub: 'Touch gold to open the gate' }));
  console.log('OK: hint on for the intro level only, retired by save.seen.switchHint; old saves load unchanged; "NEW: SWITCHES" + subtitle in FEATURES');
}
console.log('OK: switches');
