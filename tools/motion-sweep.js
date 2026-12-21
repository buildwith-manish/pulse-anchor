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
  addAnchor(x, -2000, 'std'); addAnchor(x + dx, gy - above, 'std'); addAnchor(x + dx / 2, gy - above - 220, 'std');
  const b = { kind: 'gate', y: gy, baseCx: x + dx, cx: x + dx, gap: 149, amp: 0, side: 0, armT: 9 };
  barriers.push(b);
  if (type !== '-') attachMotion(b, type, r, 0, 8);
  const { safeRelease } = makePlanner(), saved = JSON.stringify(P), dt = 1 / 60;
  let worst = 1e9;
  for (const a of [anchors[0], anchors[1]]) for (const dir of [1, -1]) for (let k = 0; k < (b.mo ? 24 : 1); k++) {
    if (b.mo) { b.mo.t = k * b.mo.cycle / 24; gateToPose(b, b.mo.t); }
    Object.assign(P, JSON.parse(saved));
    P.x = a.x - dir * 100; P.y = a.y + 60; P.vx = dir * 150; P.vy = -350; P.anchor = null; P.od = 0; P.buffer = 0; held = false;
    state = 'playing'; globalThis.__died = false; voidY = a.y + 9999; lastAnchor = null; latch(a, true);
    let best = 0, cur = 0;
    const secs = b.mo ? Math.max(2.6, b.mo.cycle + 1) : 2.6;
    for (let f = 0; f < secs * 60 && P.anchor; f++) {
      step(dt);
      if (globalThis.__died) { if (Math.abs(P.y - b.y) < P.r + 12) return -1; break; }      // the line reached the swing
      if (f % 2) continue;
      if (safeRelease(false)) best = Math.max(best, ++cur); else cur = 0;
    }
    worst = Math.min(worst, Math.round(best * 2 * 1000 / 60));
    if (worst < 150) return worst;
  }
  return worst;
} + ')');
const [type, r] = [process.argv[2], +process.argv[3]];
const M = G('MOTION');
/* [travel, below, above]: travel = the half-range wanted (px; the speed cap may shorten it) */
const grid = [];
if (type === '-') grid.push([0, 180, 125], [0, 180, 155], [0, 200, 160]);
else if (type === 's') for (const t of [112, 80, 55]) for (const [bl, ab] of [[180, 155], [200, 165], [220, 180]]) grid.push([t, bl, ab]);
else if (type === 't') for (const t of [80, 60, 45]) for (const [bl, ab] of [[180, 155], [200, 165], [220, 180]]) grid.push([t, bl, ab]);
else for (const t of [30, 45, 65, 90]) for (const pad of [155, 170, 190]) grid.push([t, Math.max(180, t + pad), t + pad]);
const out = [];
for (const [t, bl, ab] of grid) {
  if (type === 's') M.slide[r - 1] = t; if (type === 't') M.stepAmp = t; if (type === 'h' || type === 'o') M.shuttle[r - 1] = t;
  let w = 1e9;
  for (const dx of [-100, -40, 40, 100]) { w = Math.min(w, run(bl, ab, type, r, dx)); if (w < 150) break; }
  const s = 't' + t + ':' + bl + '/' + ab + '=' + (w < 0 ? 'HIT' : w);
  out.push(s); console.log(type + r + ' ' + s);
}
console.log('::notice title=sweep ' + type + r + '::' + out.join(' '));
