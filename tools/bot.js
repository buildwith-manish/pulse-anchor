'use strict';
/* Plays the real game headlessly and reports how hard each level is.
     node tools/bot.js                 all levels
     node tools/bot.js --level 7       one level
     node tools/bot.js --chunks        each hand-made chunk on its own
     --runs 20      plays per level      --react 80   max reaction delay (ms); higher = weaker player
   The bot is not a human: compare levels with each other, not the raw percentages. */
const G = require('./harness').load();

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

  /* would the ball be touching a live hazard at (x, y), u seconds from now? */
  function hit(x, y, u, charged) {
    if (y + P.r > voidY) return true;
    for (const b of barriers) {
      if (b.safe) continue;
      if (b.kind === 'glass') { if (b.alive && !charged && circleRect(x, y, P.r + 2, b.x, b.y, b.w, b.h)) return true; }
      else if (b.kind === 'spinner') {
        if (Math.abs(y - b.cy) > b.len + 20) continue;
        const g = b.ph + b.w * (time + u), ca = Math.cos(g) * b.len, sa = Math.sin(g) * b.len;
        if (distSeg(x, y, b.cx - ca, b.cy - sa, b.cx + ca, b.cy + sa) < P.r + 5) return true;
      } else if (Math.abs(y - b.y) < P.r + 5) {
        const cx = b.amp ? b.baseCx + Math.sin((time + u) * b.spd + b.ph) * b.amp : b.cx;
        if (Math.abs(x - cx) > b.gap / 2 - P.r) return true;
      }
    }
    return false;
  }

  /* follow the rope around anchor a for dur seconds (same maths as latch + step) */
  function safeSwing(a, x, y, vx, vy, u0, dur, charge) {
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
      if (hit(x, y, u0 + u, charge + CHARGE_RATE * u >= OD_T)) return false;
    }
    return true;
  }

  /* would letting go now reach a higher anchor (or the finish) without touching anything? */
  function safeRelease(anyAnchor) {
    const a = P.anchor, charged = P.charge >= OD_T, h = 1 / 40;
    const m = charged ? 1.45 : 1.15;
    let vx = P.vx * m, vy = P.vy * m;
    if (a.type === 'moving') vx += a.vx * 0.8;
    if (a.type === 'boost') { vx *= CFG.BOOST_LAUNCH; vy *= CFG.BOOST_LAUNCH; }
    const k = Math.min(1, MAX_FLY / Math.hypot(vx, vy)); vx *= k; vy *= k;
    let x = P.x, y = P.y;
    for (let u = h; u < 1.4; u += h) {
      vy += G_FREE * h;
      for (const z of zones) if (y > z.y0 && y < z.y1) vx += z.dir * CFG.WIND_ACCEL * (z.k || 1) * h;
      x += vx * h; y += vy * h;
      if (x < P.r) { x = P.r; vx = Math.abs(vx) * 0.7; } else if (x > W - P.r) { x = W - P.r; vx = -Math.abs(vx) * 0.7; }
      if (hit(x, y, u, charged)) return false;
      if (-y >= cfg.goal) return true;
      for (const n of anchors)
        if (n !== a && !n.dead && (anyAnchor || n.y < a.y - 50) && y > n.y - 40 && Math.hypot(n.x - x, n.y - y) < MAX_TETHER * 0.95 &&
            safeSwing(n, x, y, vx, vy, u, 0.5, 0)) return true;
    }
    return false;
  }

  while (t < 420) {
    if (state === 'dead') { if (lives <= 0 || cfg.bonus) break; respawn(); releaseIn = pressIn = -1; bestAt = t; continue; }
    if (state !== 'playing') break;
    if (P.anchor) {
      held_ += dt; pressIn = -1;
      const urgent = P.anchor.type === 'fragile' && P.anchor.crack > FRAGILE_T - 0.2;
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
