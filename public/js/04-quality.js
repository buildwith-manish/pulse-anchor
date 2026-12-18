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
  get profile() { return save.quality === 'low' ? this.lo : this.hi; },
  glow: 1,        // 0..1 glow intensity (fades in when a slow device auto-drops to Low)
  /* device-pixel-ratio cap for the canvas backing store. High keeps 2 (unchanged). Low draws fewer pixels (about 1.25x per side):
     the CSS still stretches the canvas to the whole screen, so only the sharpness of the world changes, never the layout or the HUD. */
  dprCap() { return save.quality === 'low' ? 1.25 : 2; },
  _ema: 16.7, _slowFrames: 0, _checked: false
};
/* frame-time measurement: if the first ~90 rendered frames average slower than ~40 fps, drop to Low once */
function qualityMeasure(dtMs) {
  if (Q._checked) return;
  Q._ema += (dtMs - Q._ema) * 0.08;
  if (Q._ema > 25) Q._slowFrames++;
  if (Q._slowFrames >= 45) {
    Q._checked = true;
    if (save.quality !== 'low') { save.quality = 'low'; persist(); resize(); toast('Quality lowered to LOW for smoother play'); }
  }
}
/* pick the default for a brand-new save: Low on small/slow devices (returning saves keep their choice) */
function applyQualityDefault() {
  if (!saveExistedAtBoot) {
    save.quality = smallOrSlowDevice() ? 'low' : 'high';
    resize();                   // the canvas was sized at load, before the default was known
    /* a returning player's old save without the field keeps the High default and can switch in Settings */
  }
}
