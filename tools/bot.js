'use strict';
/* Plays the real game headlessly and reports how hard each level is.
     node tools/bot.js                 all levels
     node tools/bot.js --level 7       one level
     node tools/bot.js --chunks        each hand-made chunk on its own
     --runs 20      plays per level      --react 80   max reaction delay (ms); higher = weaker player
   The bot is not a human: compare levels with each other, not the raw percentages. */
const G = require('./harness').load();
G(require('./planner'));

function setup() {                       // runs inside the game: silence effects, which only cost time
  for (const k in Snd) if (typeof Snd[k] === 'function') Snd[k] = () => {};
  Snd.sus = {};
  burst = ringFx = pop = () => {};
  Haptic.buzz = () => {};
}

function play(stage, run, react, chunk) { // runs inside the game
  let s = 1 + run * 7919 + stage * 104729;
  const rnd = mulberry32(s);
  Math.random = mulberry32(s + 1);       // the sandbox's own Math, so every report is repeatable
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
}

const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : Number(process.argv[i + 1]); };
const runs = arg('--runs', 20), react = arg('--react', 80) / 1000, only = arg('--level', 0);
G('(' + setup + ')')();
const run = G('(' + play + ')');

function report(label, stage, chunk) {
  let clears = 0, total = 0, time = 0; const where = {};
  for (let i = 0; i < runs; i++) {
    const r = run(stage, i, react, chunk);
    clears += r.clear; total += r.deaths.length; time += r.time;
    for (const [c, pct] of r.deaths) { const key = c + ' at ' + pct + '%'; where[key] = (where[key] || 0) + 1; }
  }
  const worst = Object.entries(where).sort((a, b) => b[1] - a[1]).slice(0, 2).map(e => e[0] + ' x' + e[1]).join(', ');
  const rate = Math.round(100 * clears / runs);
  console.log(label.padEnd(34) + (rate + '%').padStart(5) + (total / runs).toFixed(1).padStart(8) + (time / runs).toFixed(0).padStart(6) + 's  ' + worst);
  return rate;
}

console.log(''.padEnd(34) + 'clear  deaths  time  most deaths');
if (process.argv.includes('--chunks')) {
  const stage = 17;                      // a late row, so every mechanic and a brisk Void are in play
  G('CHUNKS.map(c => c.id + " (" + TIERS[c.tier] + ")")').forEach((name, i) => report(name, stage, i));
} else {
  let prev = null;
  for (let i = 0; i < G('TOTAL_STAGES'); i++) {
    const c = JSON.parse(G(`JSON.stringify(levelConfig(${i}))`));
    if (c.bonus || (only && c.n !== only)) continue;
    const rate = report('level ' + c.n + (c.boss ? ' (boss)' : ''), i, -1);
    if (prev !== null && prev - rate >= 30) console.log('  ^ SPIKE: ' + (prev - rate) + ' points harder than the level before');
    prev = rate;
  }
}
