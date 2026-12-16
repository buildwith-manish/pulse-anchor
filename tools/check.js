'use strict';
/* Smoke test: build and fully generate every stage, then draw one frame of each. */
const G = require('./harness').load();
const n = G('TOTAL_STAGES');
for (let i = 0; i < n; i++) {
  G(`seq=${i}; startRun(${i}); generate(-cfg.goal-400); render();`);
}
G('startRun(-1); generate(-cfg.goal-400); render();');
console.log('OK: ' + n + ' stages + daily challenge build and render');
