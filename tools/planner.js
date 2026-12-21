'use strict';
/* The bot's look-ahead, shared by bot.js and windows.js. Exported as source text: it is evaluated inside the game,
   where it can see the player, barriers, anchors and physics constants. Calling makePlanner() inside the game gives
     hit(x, y, u, charged)       would the ball touch a live hazard at (x, y), u seconds from now?
     safeSwing(a, ...)           can it ride the rope around anchor a for a while without touching anything?
     safeRelease(anyAnchor)      would letting go now reach a higher anchor (or the finish) safely? */
module.exports = `
globalThis.makePlanner = function () {
  /* Switches. A gate with a gid is OFF while a switch that lists it has time left. Two ways it can be off u seconds from now:
     the real timer is still running (s.timer - SW_MARGIN > u), or the path being planned touches the switch first (trig[i] = the
     planned time of the latest planned touch; the gate is then off for the next duration - SW_MARGIN seconds). The margin keeps a
     plan from arriving in the very last instant. A path that arrives after the window has ended is NOT safe. No switches: nothing here runs. */
  const SW_MARGIN = 0.15;
  let trig = {}, depth = 0;
  function touch(x, y, u) {
    const rr = CFG.SWITCH_TOUCH + P.r;
    for (let i = 0; i < switches.length; i++) { const dx = x - switches[i].x, dy = y - switches[i].y; if (dx * dx + dy * dy < rr * rr) trig[i] = u; }
  }
  function gateOffAt(gid, u) {
    for (let i = 0; i < switches.length; i++) {
      const s = switches[i];
      if (s.gateIds.indexOf(gid) < 0) continue;
      if (s.timer - SW_MARGIN > u) return true;
      const tu = trig[i];
      if (tu !== undefined && u >= tu && u - tu < s.duration - SW_MARGIN) return true;
    }
    return false;
  }

  /* would the ball be touching a live hazard at (x, y), u seconds from now? */
  function hit(x, y, u, charged) {
    if (y + P.r > voidY) return true;
    for (const w of wells) if (Math.hypot(x - w.x, y - w.y) < w.core + P.r + 3) return true;     // gravity well core (static)
    for (const b of barriers) {
      if (b.safe) continue;
      if (b.kind === 'glass') { if (b.alive && !charged && circleRect(x, y, P.r + 2, b.x, b.y, b.w, b.h)) return true; }
      else if (b.kind === 'mine') {
        if (b.alive === false || charged || Math.abs(y - b.cy) > b.r + P.r + 12) continue;
        const mx = b.baseCx + Math.sin((time + u) * b.spd + b.ph) * b.amp;
        if (Math.hypot(x - mx, y - b.cy) < P.r + b.r + 3) return true;
      } else if (b.kind === 'spinner') {
        if (Math.abs(y - b.cy) > b.len + 20) continue;
        const g = b.ph + b.w * (time + u), ca = Math.cos(g) * b.len, sa = Math.sin(g) * b.len;
        if (distSeg(x, y, b.cx - ca, b.cy - sa, b.cx + ca, b.cy + sa) < P.r + 5) return true;
      } else {
        const q = b.mo ? motionPose(b.mo, b.mo.t < 0 ? 0 : b.mo.t + u) : null;     // moving gate: where it will be u seconds from now
        if (Math.abs(y - (q ? q.y : b.y)) >= P.r + 5) continue;
        if (b.gid !== undefined && gateOffAt(b.gid, u)) continue;        // a switch gate that is off at that moment
        const cx = q ? q.cx : b.amp ? b.baseCx + Math.sin((time + u) * b.spd + b.ph) * b.amp : b.cx;
        if (Math.abs(x - cx) > b.gap / 2 - P.r) return true;
      }
    }
    return false;
  }

  /* follow the rope around anchor a for dur seconds (same maths as latch + step) */
  function swingBody(a, x, y, vx, vy, u0, dur, charge) {
    const h = 1 / 60, d = Math.max(Math.hypot(x - a.x, y - a.y), 30), Rt = clamp(d, 85, 135);
    const cross = (x - a.x) * vy - (y - a.y) * vx;
    const dir = Math.abs(cross) < 1 ? (x < a.x ? 1 : -1) : Math.sign(cross);
    let tx = -(y - a.y) / d * dir, ty = (x - a.x) / d * dir, R = d;
    let v = clamp(Math.max(Math.abs(vx * tx + vy * ty), Math.hypot(vx, vy) * 0.75, 260), 0, MAX_ORBIT);
    vx = tx * v; vy = ty * v;
    for (let u = h; u < dur; u += h) {
      vy += G_SWING * h; x += vx * h; y += vy * h;
      R += (Rt - R) * Math.min(1, 6 * h);
      const len = Math.hypot(x - a.x, y - a.y) || 1, nx = (x - a.x) / len, ny = (y - a.y) / len;
      x = a.x + nx * R; y = a.y + ny * R;
      v = -vx * ny + vy * nx;
      const sg = v < 0 ? -1 : 1, sp = clamp(Math.abs(v) * Math.pow(ORBIT_BOOST, 60 * h), MIN_ORBIT, MAX_ORBIT);
      vx = -ny * sp * sg; vy = nx * sp * sg;
      if (switches.length) touch(x, y, u0 + u);
      if (hit(x, y, u0 + u, charge + CHARGE_RATE * u >= OD_T)) return false;
    }
    return true;
  }

  /* would letting go now reach a higher anchor (or the finish) without touching anything? */
  function releaseBody(anyAnchor) {
    const a = P.anchor, charged = P.charge >= OD_T, h = 1 / 40;
    const m = charged ? 1.45 : 1.15;
    let vx = P.vx * m, vy = P.vy * m;
    if (a.type === 'moving') vx += a.vx * 0.8;
    if (a.type === 'boost') { vx *= CFG.BOOST_LAUNCH; vy *= CFG.BOOST_LAUNCH; }
    const k = Math.min(1, MAX_FLY / Math.hypot(vx, vy)); vx *= k; vy *= k;
    let x = P.x, y = P.y;
    const fb = { x: 0, y: 0, vx: 0, vy: 0, pcd: 0, hop: 0, pin: 0 };      // scratch ball so the pull / the jump below are the game's own wellPull() / portalHop()
    let pcd = P.pcd || 0;                                          // portal cooldown (0 on a rope: latch() resets it)
    for (let u = h; u < 1.4; u += h) {
      vy += G_FREE * h;
      for (const z of zones) if (y > z.y0 && y < z.y1) vx += z.dir * CFG.WIND_ACCEL * (z.k || 1) * h;
      if (wells.length) { fb.x = x; fb.y = y; fb.vx = vx; fb.vy = vy; for (const w of wells) wellPull(fb, w, h); vx = fb.vx; vy = fb.vy; }   // gravity wells: same pull as flightStep()
      x += vx * h; y += vy * h;
      if (portals.length) { if (pcd > 0) pcd -= h; else { fb.x = x; fb.y = y; fb.pcd = 0; portalHop(fb); if (fb.pcd > 0) { x = fb.x; y = fb.y; pcd = fb.pcd; } } }   // portals: the game's own jump (same speed and direction), so a release through a ring is predicted
      if (x < P.r) { x = P.r; vx = Math.abs(vx) * 0.7; } else if (x > W - P.r) { x = W - P.r; vx = -Math.abs(vx) * 0.7; }
      if (switches.length) touch(x, y, u);
      if (hit(x, y, u, charged)) return false;
      if (-y >= cfg.goal) return true;
      for (const n of anchors)
        if (n !== a && !n.dead && (anyAnchor || n.y < a.y - 50) && y > n.y - 40 && Math.hypot(n.x - x, n.y - y) < MAX_TETHER * 0.95 &&
            safeSwing(n, x, y, vx, vy, u, 0.5, 0)) return true;
    }
    return false;
  }
  /* With switches, the touches of one plan are remembered in trig: a release plan keeps them for the whole flight, and a swing tried from
     inside it works on a copy (put back afterwards), so one tried anchor cannot leak its touches into another. Without switches: the old bodies, untouched. */
  function safeSwing(a, x, y, vx, vy, u0, dur, charge) {
    if (!switches.length) return swingBody(a, x, y, vx, vy, u0, dur, charge);
    const outer = depth > 0, saved = outer ? Object.assign({}, trig) : null;
    if (!outer) trig = {};
    depth++;
    const r = swingBody(a, x, y, vx, vy, u0, dur, charge);
    depth--;
    if (outer) trig = saved;
    return r;
  }
  function safeRelease(anyAnchor) {
    if (!switches.length) return releaseBody(anyAnchor);
    trig = {}; depth++;
    const r = releaseBody(anyAnchor);
    depth--; trig = {};
    return r;
  }
  return { hit, safeSwing, safeRelease };
};
`;
