'use strict';
/* Tuning sweeps (tooling only, task "Level order"): LO_EVAL is a JS snippet run inside the game sandbox right after it loads, so a sweep can try other numbers
   without touching the repo. Helpers in the snippet:  L(n, { tight: .5, gate: .06 })  sets columns of level n's row;  WELL_PLAN / PORTAL_PLAN / SWITCH_PLAN / GATE_EASE
   are the plan tables themselves (e.g. SWITCH_PLAN[25].dur = 4.5). Without LO_EVAL nothing happens. */
module.exports = G => {
  const code = process.env.LO_EVAL;
  if (!code) return;
  G('globalThis.L = (n, o) => Object.assign(LEVEL_TABLE[n - 1], o)');
  G(code);
};
