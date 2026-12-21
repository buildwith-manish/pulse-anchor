'use strict';
/* Laser motion (docs/progress/laser-motion.md). Unit checks of the motion core, the switch, the schedule, the real gates, then an inventory per level.
     node tools/test-motion.js [--levels 6-10]
   Release windows: tools/windows.js. "swaying" = gates that already move today (b.amp, the old +-32 px sine of 08b-chunks.js). */
const G = require('./harness').load();
const i = process.argv.indexOf('--levels');
const [lo, hi] = i < 0 ? [1, 50] : process.argv[i + 1].split('-').map(Number);
/* core unit checks (no level uses motion yet) */
const unit = JSON.parse(G(`(() => {
  const bad = [], ok = (c, m) => { if (!c && !bad.includes(m)) bad.push(m); };
  const mk = () => ({ kind: 'gate', y: -1000, cx: 240, baseCx: 240, gap: 190, amp: 32 });
  for (const type of ['s', 'h', 'o', 't']) for (let r = type === 'o' || type === 't' ? 2 : 1; r <= 3; r++) {
    const id = type + r, b = mk();
    ok(attachMotion(b, type, r, 12345, 8), id + ' attach');
    const mo = b.mo, dt = 1 / 240;
    const jumpMax = type === 't' ? Math.PI / 2 * 2 * mo.ax / MOTION.jump : MOTION.cap[r - 1];
    let stillX = 0, stillY = 0;
    for (let t = 0; t < 3 * mo.cycle; t += dt) {
      const p = motionPose(mo, t), q = motionPose(mo, t + dt), c = motionPose(mo, t + mo.cycle);
      const v = Math.hypot(q.cx - p.cx, q.y - p.y) / dt;
      if (Math.abs(q.cx - p.cx) < 1e-9) stillX += dt; if (Math.abs(q.y - p.y) < 1e-9) stillY += dt;
      ok(v <= jumpMax * 1.01, id + ' speed cap / continuity');
      ok(p.cx - b.gap / 2 >= MOTION.wall - 1e-6 && p.cx + b.gap / 2 <= W - MOTION.wall + 1e-6, id + ' bounds');
      ok(Math.abs(c.cx - p.cx) < 1e-6 && Math.abs(c.y - p.y) < 1e-6, id + ' periodic');
      if (type === 'o') ok(!(Math.abs(Math.abs(p.cx - mo.cx0) - mo.ax) < 1e-9 && Math.abs(Math.abs(p.y - mo.y0) - mo.ay) < 1e-9), id + ' far end of both at once');
    }
    ok((!mo.ax || stillX > 0) && (!mo.ay || stillY > 0), id + ' dwell');   // per axis: an ORBIT's two dwells are apart on purpose
    ok(b.gap === 190 && b.amp === 0, id + ' width kept, old sway replaced');
    updateGateMotion(b, dt, mo.y0 + MOTION.see + 1); ok(mo.t === -1, id + ' clock waits for first sight');
    const run = hz => { resetGateMotion(b); for (let i = 0; i <= 10 * hz; i++) updateGateMotion(b, 1 / hz, mo.y0 + 100); return [b.cx, b.y]; };
    const a = run(60), c = run(120);
    ok(Math.abs(a[0] - c[0]) < 1e-6 && Math.abs(a[1] - c[1]) < 1e-6, id + ' same at any frame rate');
  }
  const sw = Object.assign(mk(), { gid: 1 }), wall = Object.assign(mk(), { gap: 0 });
  ok(!attachMotion(sw, 's', 1, 1, 8) && !attachMotion(wall, 's', 1, 1, 8), 'switch gates and portal walls never move');
  ok(!attachMotion(mk(), 'h', 1, 1, 50), 'fog levels: slide only');
  const w = mk(); attachMotion(w, 's', 3, 1, 9); ok(w.mo.rating === 2, 'wind levels: rating capped at 2');
  return JSON.stringify(bad);
})()`));
if (unit.length) { console.error('motion core FAILED: ' + unit.join('; ')); console.log('::error title=motion core::' + unit.join('; ')); process.exit(1); }
console.log('motion core: all unit checks pass');

/* the switch: OFF by default; ON changes only laser gates and the listed scripts, never a level's goal or task */
const bad0 = JSON.parse(G(`(() => {
  const bad = [], was = MOTION_ON;
  for (let s = 0; s < TOTAL_STAGES; s++) {
    const see = on => { MOTION_ON = on; const c = levelConfig(s); if (c.bonus) return ''; Math.random = mulberry32(s + 1); startRun(s); generate(-cfg.goal - 400);
      return { c: JSON.stringify(levelConfig(s)) + cfg.goal, mo: barriers.filter(b => b.mo).length, n: c.n }; };
    const off = see(false), on = see(true); if (!off) continue;
    if (off.mo) bad.push('L' + off.n + ' moving gate with the switch off');
    if (off.c !== on.c) bad.push('L' + off.n + ' config differs with the switch on');
  }
  MOTION_ON = was; return JSON.stringify(bad);
})()`));
if (bad0.length) { console.error('switch FAILED: ' + bad0.join('; ')); console.log('::error title=switch::' + bad0.join('; ')); process.exit(1); }

/* placement and schedule of the real levels, switch on */
const sched = JSON.parse(G(`(() => {
  const bad = [], meet = {}, was = MOTION_ON, from = { s: 8, h: 18, o: 27, t: 42 };
  MOTION_ON = true;
  for (let s = 0; s < TOTAL_STAGES; s++) {
    const c = levelConfig(s); if (c.bonus) continue;
    Math.random = mulberry32(s + 1); startRun(s); generate(-cfg.goal - 400);
    const n = c.n, list = parseBeats(beatScript(n)), say = m => bad.push('L' + n + ' ' + m);
    list.forEach((b, i) => b.parts.forEach(p => {
      if (!p.mo) return;
      if (n < from[p.mo]) say(b.tok + ' before its unlock level');
      if (!meet[p.mo]) meet[p.mo] = n + ':' + b.tok;
      const m = beatMeta[i];
      if (!m || !barriers.slice(m.nb0, m.nb1).some(g => g.mo && g.mo.type === p.mo)) say(b.tok + ' built no moving gate');
    }));
    const v = list.filter(b => b.variant);
    if (v.length > 1) say('two variant meetings');
    for (const b of v) if (b.parts.length !== 1 || list[b.i - 1].tok !== 'R') say(b.tok + ' meeting not alone after R');
    if ([3, 4, 5, 6, 7, 11].includes(n) && barriers.some(b => b.mo)) say('must stay static');
    for (const g of barriers.filter(b => b.mo && b.mo.ay)) {
      const band = motionBand(g), inside = y => y > band.top + 1e-6 && y < band.bottom - 1e-6;
      if (anchors.some(a => inside(a.y)) || wells.some(w => inside(w.y)) || barriers.some(o => o !== g && inside(o.kind === 'glass' || o.kind === 'gate' ? o.y : o.cy)) || (boss && inside(boss.y))) say('something inside a shuttle band');
    }
  }
  const first = Object.keys(meet).map(k => k + '=' + meet[k]).sort().join(' ');
  if (first !== 'h=18:L1h^ o=27:L2o^ s=8:L1s^ t=42:L2t^') bad.push('first meetings are ' + first);
  MOTION_ON = was; return JSON.stringify(bad);
})()`));
if (sched.length) { console.error('schedule FAILED: ' + sched.join('; ')); console.log('::error title=schedule::' + sched.join('; ')); process.exit(1); }
console.log('switch, schedule and placement: all checks pass');

/* every moving gate the levels really build (switch on): speed cap over a whole cycle, lane bounds, rating caps; and the share of moving lasers.
   Release windows over the whole cycle (>= 150 ms, first meetings >= 300 ms) are the `windows` job (tools/windows.js). */
const real = JSON.parse(G(`(() => {
  const bad = [], share = [], was = MOTION_ON;
  MOTION_ON = true;
  for (let s = 0; s < TOTAL_STAGES; s++) {
    const c = levelConfig(s); if (c.bonus) continue;
    Math.random = mulberry32(s + 1); startRun(s); generate(-cfg.goal - 400);
    const n = c.n, lasers = barriers.filter(b => b.kind === 'gate' && b.gap && !b.safe && b.gid === undefined), moving = lasers.filter(b => b.mo);
    for (const g of moving) {
      const mo = g.mo, dt = 1 / 240, say = m => { const t = 'L' + n + ' ' + mo.type + mo.rating + ' ' + m; if (!bad.includes(t)) bad.push(t); };
      let peak = 0;
      for (let t = 0; t < mo.cycle; t += dt) {
        const p = motionPose(mo, t), q = motionPose(mo, t + dt);
        if (mo.type !== 't') peak = Math.max(peak, Math.hypot(q.cx - p.cx, q.y - p.y) / dt);
        if (p.cx - g.gap / 2 < MOTION.wall - 1e-6 || p.cx + g.gap / 2 > W - MOTION.wall + 1e-6) say('leaves the lane');
      }
      if (peak > MOTION.cap[mo.rating - 1] * 1.01) say('speed ' + Math.round(peak) + ' over the cap');
      if ((MOTION_WIND.includes(n) || MOTION_FOG.includes(n)) && mo.rating > 2) say('rating over 2 on a wind / fog level');
      if (MOTION_FOG.includes(n) && mo.type !== 's') say('only SLIDE on a fog level');
    }
    if (!lasers.length) continue;
    const max = n < 8 || n === 11 ? 0 : n <= 10 ? 1 / 3 : n < 40 ? 1 / 2 : 2 / 3;       // about 1/4 at level 8, 1/2 by 27, up to 2/3 from 40
    share.push('L' + n + '=' + moving.length + '/' + lasers.length);
    if (moving.length / lasers.length > max + 1e-9) bad.push('L' + n + ' has ' + moving.length + '/' + lasers.length + ' lasers moving, max ' + Math.round(max * 100) + '%');
  }
  MOTION_ON = was; return JSON.stringify({ bad, share });
})()`));
console.log('::notice title=moving share::' + real.share.join(' '));
if (real.bad.length) { console.error('real gates FAILED: ' + real.bad.join('; ')); console.log('::error title=real gates::' + real.bad.join('; ')); process.exit(1); }
console.log('speed cap, lane bounds, rating caps and share of moving gates: all checks pass');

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
