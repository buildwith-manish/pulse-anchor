'use strict';
/* ======================================================================
   6. HAPTICS  (navigator.vibrate, fully wrapped)
   ====================================================================== */
const Haptic = {
  /* kinds: latch | overdrive | smash | death | star | buffered via save.vibrate */
  patterns: { latch: [10], overdrive: [16, 28, 18], smash: [28, 22, 28], death: [70, 36, 95], star: [12, 30, 12], warn: [14, 40, 14, 40, 20], finish: [20, 40, 20, 40, 20, 40, 70] },
  buzz(kind) {
    if (!save.vibrate) return;
    try { const p = this.patterns[kind]; if (p && navigator.vibrate) navigator.vibrate(p); } catch (e) {}
  }
};
