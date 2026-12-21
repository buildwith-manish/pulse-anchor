'use strict';
/* Temporary (Laser motion 3/6): which anchor spacing / travel keeps a moving gate fair. One gate between two anchors, the narrowest real gap,
   the opening under the upper anchor (as playMove builds it). Both anchors are tested, worst of 24 phases; a line that reaches a swing fails.
     node tools/motion-sweep.js h 2 */
const G = require('./harness').load();
G(require('./planner'));
const run = G('(' + function (below, above, type, r, dx) {
  for (const k in Snd) if (typeof Snd[k] === 'function') Snd[k] = () => {};
  Snd.sus = {}; burst = ringFx = pop = () => {}; Haptic.buzz = () => {}; die = () => { globalThis.__died = true; };
  Math.random = mulberry32(7); startRun(0); TUT.stop(false); cfg.goal = 1e9;
  anchors = []; barriers = []; gems = []; zones = []; wells = []; portals = []; switches = []; boss = null;
  const x = 240 - dx / 2, gy = -2000 - below;
  addAnchor(x, -2000, 'std'); addAnchor(x + dx, gy - above, 'std'); addAnchor(x + dx / 2, gy - above - 200, 'std');
  const b = { kind: 'gate', y: gy, baseCx: x + dx, cx: x + dx, gap: 149, amp: 0, side: 0, armT: 9 };
  barriers.push(b);
  if (type !== '-') attachMotion(b, type, r, 0, 8);
  const { safeRelease } = makePlanner(), saved = JSON.stringify(P), dt = 1 / 60;
  const low = [1e9, 1e9], hits = [0, 0];                       // [from the lower anchor, from the upper]
  for (const a of [anchors[0], anchors[1]]) for (const dir of [1, -1]) for (let k = 0; k < (b.mo ? 24 : 1); k++) {
    if (b.mo) { b.mo.t = k * b.mo.cycle / 24; gateToPose(b, b.mo.t); }
    Object.assign(P, JSON.parse(saved));
    P.x = a.x - dir * 100; P.y = a.y + 60; P.vx = dir * 150; P.vy = -350; P.anchor = null; P.od = 0; P.buffer = 0; held = false;
    state = 'playing'; globalThis.__died = false; voidY = a.y + 9999; lastAnchor = null; latch(a, true);
    let best = 0, cur = 0;
    const secs = b.mo ? Math.max(2.6, b.mo.cycle + 1) : 2.6;
    for (let f = 0; f < secs * 60 && P.anchor; f++) {
      step(dt);
      if (globalThis.__died) { if (Math.abs(P.y - b.y) < P.r + 12) hits[a === anchors[0] ? 0 : 1]++; break; }
      if (f % 2) continue;
      if (safeRelease(false)) best = Math.max(best, ++cur); else cur = 0;
    }
    const i = a === anchors[0] ? 0 : 1;
    low[i] = Math.min(low[i], Math.round(best * 2 * 1000 / 60));
  }
  return [low[0], low[1], hits[0], hits[1]];
} + ')');
const [type, r] = [process.argv[2], +process.argv[3]];
const M = G('MOTION');
/* [travel, below, above]: travel = the half-range wanted (px; the speed cap may shorten it) */
const grid = [];
const geo = [[180, 125], [180, 155], [170, 165], [190, 150], [200, 140]];
const travel = { '-': [0], s: [112, 80], t: [80, 45], h: [15, 25, 35, 50, 70], o: [15, 25, 35, 50, 70] }[type];
for (const t of travel) for (const [bl, ab] of geo) grid.push([t, bl, ab]);
const out = [];
for (const [t, bl, ab] of grid) {
  if (type === 's') M.slide[r - 1] = t; if (type === 't') M.stepAmp = t; if (type === 'h' || type === 'o') M.shuttle[r - 1] = t;
  const w = [1e9, 1e9, 0, 0];
  for (const dx of [-100, -40, 40, 100]) { const q = run(bl, ab, type, r, dx); w[0] = Math.min(w[0], q[0]); w[1] = Math.min(w[1], q[1]); w[2] += q[2]; w[3] += q[3]; }
  const s = 't' + t + ':' + bl + '/' + ab + '=' + w[0] + ',' + w[1] + (w[2] || w[3] ? ' h' + w[2] + ',' + w[3] : '');
  out.push(s); console.log(type + r + ' ' + s);
}
console.log('::notice title=sweep ' + type + r + '::' + out.join(' ; '));
