'use strict';
/* Temporary (Laser motion 3/6): which anchor spacing lets a SHUTTLE gate keep a release window? One gate between two anchors, worst of 24 phases. */
const G = require('./harness').load();
G(require('./planner'));
const run = G('(' + function (below, above, A, gap, dx) {
  for (const k in Snd) if (typeof Snd[k] === 'function') Snd[k] = () => {};
  Snd.sus = {}; burst = ringFx = pop = () => {}; Haptic.buzz = () => {}; die = () => { globalThis.__died = true; };
  Math.random = mulberry32(7); startRun(0); TUT.stop(false); cfg.goal = 1e9;
  anchors = []; barriers = []; gems = []; zones = []; wells = []; portals = []; switches = []; boss = null;
  const x = 240 - dx / 2, gy = -2000 - below;
  addAnchor(x, -2000, 'std'); addAnchor(x + dx, gy - above, 'std');
  const a = anchors[0], b = { kind: 'gate', y: gy, baseCx: x + dx / 2, cx: x + dx / 2, gap, amp: 0, side: 0, armT: 9 };
  barriers.push(b);
  if (A) { attachMotion(b, 'h', 1, 0, 8); b.mo.ay = A; }
  const { safeRelease } = makePlanner(), saved = JSON.stringify(P), dt = 1 / 60, wins = [], n = A ? 24 : 1;
  for (const dir of [1, -1]) for (let k = 0; k < n; k++) {
    if (A) { b.mo.t = k * b.mo.cycle / n; gateToPose(b, b.mo.t); }
    Object.assign(P, JSON.parse(saved));
    P.x = a.x - dir * 100; P.y = a.y + 60; P.vx = dir * 150; P.vy = -350; P.anchor = null; P.od = 0; P.buffer = 0; held = false;
    state = 'playing'; globalThis.__died = false; voidY = a.y + 9999; lastAnchor = null; latch(a, true);
    let best = 0, cur = 0;
    for (let f = 0; f < 6 * 60 && P.anchor; f++) { step(dt); if (globalThis.__died) break; if (f % 2) continue; if (safeRelease(false)) best = Math.max(best, ++cur); else cur = 0; }
    wins.push(Math.round(best * 2 * 1000 / 60));
  }
  return Math.min(...wins);
} + ')');
const out = [];
for (const A of [0, 30, 60, 87]) for (const below of [180, 220, 250]) for (const above of [125, 180, 230]) {
  const w = Math.max(...[40, 100].map(dx => run(below, above, A, 200, dx)));
  out.push(A + ':' + below + '+' + above + '=' + w);
}
console.log('::notice title=shuttle sweep::' + out.join(' '));
// run 2
