'use strict';
/* ======================================================================
   4. QUALITY  (High / Low, auto-detected from device + frame time)
   ====================================================================== */
/* small or slow devices: short screen edge, low core count, no touch+narrow = phone-ish */
function smallOrSlowDevice() {
  const shortEdge = Math.min(window.innerWidth || 9999, window.innerHeight || 9999);
  const cores = navigator.hardwareConcurrency || 8;
  const mem = navigator.deviceMemory || 8;
  return shortEdge <= 620 || cores <= 4 || mem <= 2;
}
const Q = {
  /* q is the *effective* profile object every subsystem reads (counts + glow flag) */
  hi: { name: 'high', particleMul: 1, glow: true, maxParts: CFG.MAX_PARTS, burstMul: 1, shadowBlur: true },
  lo: { name: 'low', particleMul: 0.35, glow: false, maxParts: 200, burstMul: 0.5, shadowBlur: false },
  isLow() { return save.quality === 'low' || this._auto; },     // _auto: the automatic downgrade of this session (never saved)
  get profile() { return this.isLow() ? this.lo : this.hi; },
  glow: 1,        // 0..1 glow intensity (fades in when a slow device auto-drops to Low)
  /* device-pixel-ratio cap for the canvas backing store. High keeps 2 (unchanged). Low draws fewer pixels (about 1.25x per side):
     the CSS still stretches the canvas to the whole screen, so only the sharpness of the world changes, never the layout or the HUD. */
  dprCap() { return this.isLow() ? 1.25 : 2; },
  _accMs: 0, _accN: 0, _checked: false, _auto: false
};
/* Automatic downgrade: if the average frame time of 2 seconds of real play stays above 20 ms (under 50 fps), switch to the Low look once.
   One-way and for this session only: the saved quality setting is not touched, and there is no message. Not counted: menus, pause,
   a hidden tab. tools/perf-check.js freezes it (Q._checked / Q._frozen) so a run measures the quality it asked for. */
function qualityMeasure(dtMs) {
  if (Q._checked || Q._frozen || Q._auto || save.quality === 'low') return;
  if (state !== 'playing' || document.hidden) { Q._accMs = 0; Q._accN = 0; return; }
  Q._accMs += dtMs; Q._accN++;
  if (Q._accMs < 2000) return;
  if (Q._accMs / Q._accN > 20) { Q._auto = true; Q._checked = true; resize(); }    // resize(): Low draws a smaller canvas; Q.glow fades down by itself
  Q._accMs = 0; Q._accN = 0;
}
/* pick the default for a brand-new save: Low on small/slow devices (returning saves keep their choice) */
function applyQualityDefault() {
  if (!saveExistedAtBoot) {
    save.quality = smallOrSlowDevice() ? 'low' : 'high';
    resize();                   // the canvas was sized at load, before the default was known
    /* a returning player's old save without the field keeps the High default and can switch in Settings */
  }
}
