'use strict';
/* Moving laser gates (docs/progress/laser-motion.md). Logic only: a barrier of kind 'gate' with `mo` data gets its cx / y from a pure function of its
   own clock; hit test and drawing read those live values. A gate without `mo` behaves as before.
   Types: s = SLIDE, h = SHUTTLE, o = ORBIT, t = STEP. Ratings 1-3 (o and t: 2-3). */
const MOTION = {
  see: 520,                      // the gate's clock starts when the ball is this close below it (the shortest view: 0.65 x 800)
  wall: 8,                       // the opening keeps this far from the lane edges
  band: 8,                       // margin of a SHUTTLE's reserved band (gateM: anchors 220 below, 130 above)
  orbitY: 0.5,                   // share of the front-back travel an ORBIT keeps (measured: more leaves no window)
  per: { s: [6.0, 4.0, 2.8], h: [5.0, 3.8, 3.0] }, dwell: [0.8, 0.5, 0.3],
  slide: [112, 115, 112],        // wanted half-range (px); the speed cap below may shorten it
  shuttle: [90, 140, 180],       // wanted A (px); the speed cap below may shorten it
  cap: [160, 240, 320],          // fastest opening speed (px/s), STEP jumps excluded
  hold: [1.2, 1.2, 0.9], jump: 0.3, stepAmp: 80
};
const MOTION_FROM = { s: 8, h: 18, o: 27, t: 42 };            // the first level of each type (its first meeting, marked ^)
const MOTION_WIND = [9, 10, 17, 26, 28, 38, 46, 47], MOTION_FOG = [43, 44, 50];

/* -1 .. 1 .. -1 with a dwell of d seconds at both ends and a cosine ease between them; period per */
function motionWave(t, per, d) {
  const half = per / 2, tt = ((t % per) + per) % per, k = tt >= half ? 1 : 0, x = tt - k * half;
  const u = x < d ? -1 : -Math.cos(Math.PI * (x - d) / (half - d));
  return k ? -u : u;
}
const motionPeak = (cap, per, d) => cap * (per / 2 - d) / Math.PI;       // largest half-range that stays under the cap

/* the opening centre and the line height t seconds after first sight */
function motionPose(mo, t) {
  const tt = t + mo.ph;
  if (mo.type === 't') {
    const slots = mo.slots, len = 2 * slots - 2, seg = mo.hold + MOTION.jump;
    const u = tt % seg, k = Math.floor(tt / seg) % len;
    const at = i => -1 + 2 * (i < slots ? i : len - i) / (slots - 1);
    const a = at(k), b = at((k + 1) % len);
    const w = u < mo.hold ? a : a + (b - a) * (1 - Math.cos(Math.PI * (u - mo.hold) / MOTION.jump)) / 2;
    return { cx: mo.cx0 + mo.ax * w, y: mo.y0 };
  }
  return {
    cx: mo.ax ? mo.cx0 + mo.ax * motionWave(tt, mo.per, mo.dwell) : mo.cx0,
    y: mo.ay ? mo.y0 + mo.ay * motionWave(tt - mo.offY, mo.perY, mo.dwellY) : mo.y0
  };
}

/* give gate b a motion; returns false (and leaves b alone) when this gate must not move. n = level number, seed = hash(level, beat, gate) */
function attachMotion(b, type, rating, seed, n) {
  if (b.kind !== 'gate' || !b.gap || b.gid !== undefined || b.safe) return false;      // portal walls, switch gates, practice
  if (MOTION_FOG.includes(n) && type !== 's') return false;
  if ((type === 'o' || type === 't') && rating < 2) return false;
  const r = Math.min(rating, MOTION_WIND.includes(n) || MOTION_FOG.includes(n) ? 2 : 3) - 1;
  const lo = b.gap / 2 + MOTION.wall, hi = W - lo, room = Math.max(0, (hi - lo) / 2);
  const cap = MOTION.cap[r], d = MOTION.dwell[r];
  const mo = { type, rating: r + 1, y0: b.y, ax: 0, ay: 0, per: 0, perY: 0, dwell: d, dwellY: d, offY: 0, slots: 0, hold: 0, t: -1 };
  if (type === 's') { mo.per = MOTION.per.s[r]; mo.ax = Math.min(room, MOTION.slide[r], motionPeak(cap, mo.per, d)); mo.cycle = mo.per; }
  else if (type === 'h') { mo.perY = MOTION.per.h[r]; mo.ay = Math.min(MOTION.shuttle[r], motionPeak(cap, mo.perY, d)); mo.cycle = mo.perY; }
  else if (type === 'o') {                                 // 2:3 periods; the eighth-period offset keeps the two end dwells apart
    mo.per = MOTION.per.s[r]; mo.perY = 1.5 * mo.per; mo.dwellY = 0.8 * d; mo.offY = d / 2 + mo.per / 8 - mo.dwellY / 2;
    mo.ax = Math.min(room, MOTION.slide[r], motionPeak(cap, mo.per, d) / Math.SQRT2);
    mo.ay = MOTION.orbitY * Math.min(MOTION.shuttle[r], motionPeak(cap, mo.perY, mo.dwellY) / Math.SQRT2);
    mo.cycle = 3 * mo.per;
  } else if (type === 't') {
    mo.slots = r + 1; mo.hold = MOTION.hold[r]; mo.ax = Math.min(room, MOTION.stepAmp);
    mo.cycle = (2 * mo.slots - 2) * (mo.hold + MOTION.jump);
  } else return false;
  mo.cx0 = clamp(b.cx, lo + mo.ax, hi - mo.ax);
  mo.ph = (seed >>> 0) / 4294967296 * mo.cycle;
  b.amp = 0; b.mo = mo;
  gateToPose(b, 0);
  return true;
}
function gateToPose(b, t) { const p = motionPose(b.mo, t); b.cx = p.cx; b.baseCx = b.mo.cx0; b.y = p.y; }
/* one simulation step of a moving gate */
function updateGateMotion(b, dt, ballY) {
  const mo = b.mo;
  if (mo.t < 0) { if (ballY - mo.y0 >= MOTION.see) return; mo.t = 0; } else mo.t += dt;
  gateToPose(b, mo.t);
}
function resetGateMotion(b) { b.mo.t = -1; gateToPose(b, 0); }
/* the strip a moving gate's line can ever touch, with the margin: nothing else belongs inside a SHUTTLE's strip */
const motionBand = b => ({ top: b.mo.y0 - b.mo.ay - MOTION.band, bottom: b.mo.y0 + b.mo.ay + MOTION.band });
