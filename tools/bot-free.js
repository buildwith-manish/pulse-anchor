'use strict';
/* Plays Free mode headlessly with the same bot as tools/bot.js and reports where runs end.
     node tools/bot-free.js                      30, 80 and 250 ms reaction delay, 40 runs each
     node tools/bot-free.js --react 80 --runs 20 --cap 900
     --react N      max reaction delay in ms (the bot waits a random 0..N ms before every press and release)
     --runs N       runs per delay      --cap S   stop a run that is still alive after S simulated seconds
   Reports: height where runs end, what killed them, the chunks deaths cluster in, and how long each hazard was on screen
   before the ball reached it ("lead"; a hazard that was already on screen when it was generated counts as a pop-in). */
const G = require('./harness').load();
G(require('./planner'));
function setup() { for (const k in Snd) if (typeof Snd[k] === 'function') Snd[k] = () => {}; Snd.sus = {}; burst = ringFx = pop = () => {}; Haptic.buzz = () => {}; }

function playFree(run, react, cap, chunkIdx) {                       // runs inside the game
  const s = 1 + run * 7919 + 4242, rnd = mulberry32(s);
  Math.random = mulberry32(s + 1);
  forceChunk = chunkIdx >= 0 ? CHUNKS[chunkIdx] : null; startRun(FREE.SEQ); TUT.stop(false);
  const dt = 1 / 60, { safeSwing, safeRelease } = makePlanner();
  let releaseIn = -1, pressIn = -1, held_ = 0, last = null, best = 0, bestAt = 0, t = 0, stuck = false, popins = 0;
  const leads = [];
  while (t < cap && state === 'playing') {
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
      if (want && !held) { if (pressIn < 0) pressIn = rnd() * react; pressIn -= dt; if (pressIn <= 0) { pressInput(); pressIn = -1; } }
      else if (!want) held = false;
    }
    step(dt); t += dt;
    if (state === 'playing') updateFx(dt);
    updateCamera(dt, false);
    for (const b of barriers) {                             // how early was each hazard on screen?
      const y = (b.kind === 'spinner' || b.kind === 'mine') ? b.cy : b.y;
      if (!b._seen) { b._seen = 1; if (y > camY + 60) popins++; }
      if (b._vis === undefined && y > camY) b._vis = time;
      if (!b._done && Math.abs(P.y - y) < 50) { b._done = 1; if (b._vis !== undefined) leads.push([+(time - b._vis).toFixed(2), b.kind]); }
    }
    if (-P.bestY > best + 20) { best = -P.bestY; bestAt = t; }
    if (t - bestAt > 45) { stuck = true; break; }
  }
  const dead = state === 'dead', ref = lastDeath === 'void' ? P.bestY : P.y;
  let ch = null; for (let i = freeLog.length - 1; i >= 0; i--) if (ref >= freeLog[i].y1 - 60 && ref <= freeLog[i].y0 + 60) { ch = freeLog[i]; break; }
  return { m: Math.floor(-P.bestY / 10), cause: dead ? lastDeath : stuck ? 'stuck' : 'alive', chunk: ch ? ch.id + ' (' + TIERS[ch.tier] + ')' : '-', kind: ch ? ch.kind : '-', t, leads, popins,
    seen: freeLog.filter(c => P.bestY <= c.y0).map(c => [c.id, Math.floor(-c.y0 / 10)]), deathM: Math.floor(-P.bestY / 10) };         // chunks the ball reached (exposure, to turn death counts into rates)
}

const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : Number(process.argv[i + 1]); };
const runs = arg('--runs', 40), cap = arg('--cap', 600), only = arg('--react', 0);
G('(' + setup + ')')();
const run = G('(' + playFree + ')');
const pct = (a, p) => a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : 0;
const tally = (rows, f) => { const o = {}; rows.forEach(r => { const k = f(r); o[k] = (o[k] || 0) + 1; }); return Object.entries(o).sort((a, b) => b[1] - a[1]); };
const out = [];
if (process.argv.includes('--stress')) {
  /* every chunk on its own, repeated for the whole climb with the Free mode rows: deaths per 100 plays by height band */
  const bands = [[0, 3000], [3000, 6000], [6000, 1e9]], reacts = only ? [only] : [30, 80];
  const names = G('CHUNKS.map(c => c.id + " (" + TIERS[c.tier] + ")")'), kinds = G('CHUNKS.map(c => c.kind)');
  console.log('deaths per 100 plays of one chunk repeated all climb (bands: ' + bands.map(b => b[0] + '-' + (b[1] > 1e8 ? '' : b[1]) + ' m').join(' | ') + ')');
  names.forEach((name, ci) => {
    if (!['gate', 'spinner', 'wind', 'glass', 'mine'].includes(kinds[ci])) return;
    const cells = reacts.map(react => {
      const plays = bands.map(() => 0), deaths = bands.map(() => 0);
      for (let i = 0; i < runs; i++) {
        const r = run(i, react / 1000, cap, ci), bi = m => bands.findIndex(b => m >= b[0] && m < b[1]);
        r.seen.forEach(([, m]) => plays[bi(m)]++);
        if (r.cause !== 'alive' && r.cause !== 'stuck') deaths[bi(r.deathM)]++;
      }
      return react + 'ms: ' + bands.map((b, k) => plays[k] ? (100 * deaths[k] / plays[k]).toFixed(0).padStart(3) + '%/' + String(plays[k]).padStart(3) : '   -   ').join(' ');
    });
    console.log(name.padEnd(32) + cells.join('   '));
  });
  process.exit(0);
}
for (const react of only ? [only] : [30, 80, 250]) {
  const rs = []; for (let i = 0; i < runs; i++) rs.push(run(i, react / 1000, cap));
  const ms = rs.map(r => r.m).sort((a, b) => a - b), dead = rs.filter(r => r.cause !== 'alive');
  console.log('\n=== reaction delay up to ' + react + ' ms · ' + runs + ' runs · cap ' + cap + ' s ===');
  console.log('height (m): min ' + ms[0] + ' · p25 ' + pct(ms, 0.25) + ' · median ' + pct(ms, 0.5) + ' · p75 ' + pct(ms, 0.75) + ' · max ' + ms[ms.length - 1] + '   alive at the cap: ' + (rs.length - dead.length) + '/' + runs);
  const bands = tally(dead, r => Math.floor(r.m / 500) * 500).sort((a, b) => a[0] - b[0]);
  console.log('runs ended per 500 m band: ' + (bands.map(([b, n]) => b + '+:' + n).join('  ') || 'none'));
  console.log('cause: ' + (tally(dead, r => r.cause).map(([k, n]) => k + ' x' + n).join(', ') || 'none'));
  console.log('chunks deaths happened in: ' + (tally(dead, r => r.chunk).slice(0, 6).map(([k, n]) => k + ' x' + n).join(' | ') || 'none'));
  const exp = {}, dth = {}; rs.forEach(r => r.seen.forEach(([id]) => exp[id] = (exp[id] || 0) + 1));
  dead.forEach(r => { const id = r.chunk.replace(/ \(.*/, ''); dth[id] = (dth[id] || 0) + 1; });
  const rate = Object.keys(exp).filter(id => exp[id] >= 25).map(id => [id, (dth[id] || 0) / exp[id] * 100, exp[id]]).sort((a, b) => b[1] - a[1]);
  console.log('deaths per 100 plays (chunks played >= 25x): ' + rate.slice(0, 5).map(([id, r, n]) => id + ' ' + r.toFixed(1) + '% (n=' + n + ')').join(' | '));
  const leads = {}; let pop = 0; rs.forEach(r => { pop += r.popins; r.leads.forEach(([v, k]) => (leads[k] = leads[k] || []).push(v)); });
  console.log('hazard lead time on screen (s), min / p5 / median: ' + (Object.keys(leads).map(k => { const a = leads[k].sort((x, y) => x - y); return k + ' ' + a[0].toFixed(2) + '/' + pct(a, 0.05).toFixed(2) + '/' + pct(a, 0.5).toFixed(2) + ' (n=' + a.length + ')'; }).join('  ') || 'none') + '   pop-ins: ' + pop);
  out.push({ react, ms, dead, rs });
}
module.exports = out;
