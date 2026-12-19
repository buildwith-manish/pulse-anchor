'use strict';
/* Level-row layout lottery search: row edits re-roll a level's whole course from the same
   seed, so the difficulty of a specific row is a lottery draw. This sweeps the 'gap' column
   (the most neutral knob) and reports each roll's bot clear rates at 30/80/250 ms, so a row
   can be tuned to its intended spot in the curve. Found levels 37 and 40 (task 4).
     node tools/gap-search.js 37            (level number; 40 runs x 3 reacts per candidate) */
const G = require('./harness').load();
G(require('./planner'));

/* silence effects, exactly like tools/bot.js setup() */
G(`(function(){ for (const k in Snd) if (typeof Snd[k] === 'function') Snd[k] = () => {}; Snd.sus = {};
  burst = ringFx = pop = () => {}; Haptic.buzz = () => {}; })`)();

/* the play() from tools/bot.js, verbatim */
const playSrc = `
function play(stage, run, react, chunk) {
  let s = 1 + run * 7919 + stage * 104729;
  const rnd = mulberry32(s);
  Math.random = mulberry32(s + 1);
  forceChunk = chunk >= 0 ? CHUNKS[chunk] : null;
  startRun(stage);
  if (chunk >= 0) { cfg.goal = 4000; cfg.boss = false; cfg.task = null; buildLevel(); }
  TUT.stop(false);
  const dt = 1 / 60;
  let releaseIn = -1, pressIn = -1, held_ = 0, last = null, best = 0, bestAt = 0, t = 0;
  const deaths = [];
  let cause = '';
  const realDie = die;
  die = r => { cause = r; deaths.push([r, Math.floor(clamp(-P.bestY / cfg.goal, 0, 0.99) * 10) * 10]); realDie(r); };
  const { hit, safeSwing, safeRelease } = makePlanner();
  while (t < 420) {
    if (state === 'dead') { if (lives <= 0 || cfg.bonus) break; respawn(); releaseIn = pressIn = -1; bestAt = t; continue; }
    if (state !== 'playing') break;
    if (P.anchor) {
      held_ += dt; pressIn = -1;
      const urgent = anchorFuse(P.anchor) > 0 && P.anchor.crack > anchorFuse(P.anchor) - 0.2;   // amber or shrinking anchor: let go before it goes
      if (releaseIn < 0) {
        const danger = !safeSwing(P.anchor, P.x, P.y, P.vx, P.vy, 0, 0.22, P.charge);
        if (danger && safeRelease(true)) releaseIn = 0;
        const ready = P.charge >= OD_T || urgent || held_ > 2.5;
        if (releaseIn < 0 && ((ready && safeRelease(held_ > 3.5)) || held_ > 7)) releaseIn = rnd() * react;
      } else releaseIn -= dt;
      if (releaseIn >= 0 && releaseIn < dt) { last = P.anchor; releaseInput(); releaseIn = -1; }
    } else {
      held_ = 0; releaseIn = -1;
      const n = findAnchor();
      const want = n && (!last || n.y < last.y - 40 || P.vy > 250) && (safeSwing(n, P.x, P.y, P.vx, P.vy, 0, 0.5, 0) || P.y > voidY - 90);
      if (want && !held) {
        if (pressIn < 0) pressIn = rnd() * react;
        pressIn -= dt;
        if (pressIn <= 0) { pressInput(); pressIn = -1; }
      } else if (!want) held = false;
    }
    step(dt); t += dt;
    if (state === 'playing') updateFx(dt);
    updateCamera(dt, false);
    if (-P.bestY > best + 20) { best = -P.bestY; bestAt = t; }
    if (t - bestAt > 45) { cause = 'stuck'; deaths.push(['stuck', Math.floor(clamp(best / cfg.goal, 0, 0.99) * 10) * 10]); break; }
  }
  die = realDie;
  return { clear: state === 'finish', deaths, time: t };
}`;
const run = G('(' + playSrc + ')');

const STAGE = { 37: 48, 40: 52 };                     // stage index of levels 37 and 40
function testLevel(n, gap, runs) {
  G(`LEVEL_TABLE[${n - 1}].gap = ${gap}`);
  const rates = {}; const where = {};
  for (const react of [30, 80, 250]) {
    let clears = 0;
    for (let i = 0; i < runs; i++) {
      const r = run(STAGE[n], i, react / 1000, -1);
      clears += r.clear;
      for (const [c, pct] of r.deaths) { const k = c + ' at ' + pct + '%'; where[k] = (where[k] || 0) + 1; }
    }
    rates[react] = Math.round(100 * clears / runs);
  }
  const score = Math.round(100 - (0.25 * rates[30] + 0.45 * rates[80] + 0.30 * rates[250]));
  const worst = Object.entries(where).sort((a, b) => b[1] - a[1]).slice(0, 2).map(e => e[0] + ' x' + e[1]).join(', ');
  return { n, gap, rates, score, worst };
}

const runs = parseInt(process.argv[3] || '40', 10);
const which = process.argv[2];
if (!which || !STAGE[which]) { console.log('usage: node tools/gap-search.js <37|40> [runs]'); process.exit(2); }
const row = JSON.parse(G(`JSON.stringify(LEVEL_TABLE[${which - 1}])`));
console.log(`level ${which} base row:`, JSON.stringify(row));
const gaps = which === '37' ? [202, 204, 206, 208, 210, 212] : [208, 210, 212, 214, 216, 218];
for (const gap of gaps) {
  const r = testLevel(+which, gap, runs);
  console.log(`gap ${gap}: 30/80/250 = ${r.rates[30]}/${r.rates[80]}/${r.rates[250]}%  score ${r.score}  deaths: ${r.worst}`);
}
