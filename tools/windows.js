'use strict';
/* How forgiving is each laser? For every gate / rotor, latch the anchor below it and ride the orbit frame by frame.
   At each frame ask: "if the player let go right now, would they clear the laser and reach a higher anchor?"
   A moving gate is also checked from the anchor ABOVE it, and its line must never reach a swing on either anchor.
   The longest unbroken run of "yes" frames is the safe release window, in milliseconds.
     node tools/windows.js                 worst lasers in every level + a one-line summary per level
     node tools/windows.js --level 16      every laser in one level
     --min 150                             flag lasers whose window is under this many ms (default 150)
     --first 300                           first meetings (beats marked * in BEAT_SCRIPTS) must have a window of at least this many ms (default 300 with the beat engine; 0 = off)
   A person's release timing wobbles by about +-60 ms, so windows under ~120 ms feel like luck, not skill. */
const G = require('./harness').load();
require('./lo-eval')(G);          // sweeps only: LO_EVAL overrides table numbers (no effect without the variable)
G(require('./planner'));

function setup() {
  for (const k in Snd) if (typeof Snd[k] === 'function') Snd[k] = () => {};
  Snd.sus = {};
  burst = ringFx = pop = () => {};
  Haptic.buzz = () => {};
}

/* runs inside the game: every gate / rotor of one level -> its safe release windows (ms) */
function measure(stage, phases, maxT, motion) {
  Math.random = mulberry32(stage + 1);
  startRun(stage); TUT.stop(false);
  generate(-cfg.goal - 400);
  const realDie = die; let died = false; die = () => { died = true; };
  const { safeRelease } = makePlanner();
  const out = [], dt = 1 / 60, saved = JSON.stringify(P);
  /* preview only (--motion s1): give every gate that may move this motion */
  if (motion) barriers.forEach((b, k) => { attachMotion(b, motion[0], Number(motion[1]), hashStr('preview:' + stage + ':' + k), cfg.n); });

  const lasers = barriers.filter(b => !b.safe && b.gid === undefined && !(b.kind === 'gate' && !b.gap) && (b.kind === 'gate' || b.kind === 'spinner'));   // a gate of width 0 is the wall of a portal: not a laser   // switch gates (gid) are a timing puzzle, not a window
  for (const b of lasers) {
    const by = b.kind === 'spinner' ? b.cy : b.mo ? b.mo.y0 : b.y;
    let lower = null, upper = null;                     // the anchor just below it (where the player swings from) and, for a moving gate, the one just above
    for (const n of anchors) if (!n.dead) { if (n.y > by) { if (!lower || n.y < lower.y) lower = n; } else if (b.mo && (!upper || n.y > upper.y)) upper = n; }
    for (const a of [lower, upper]) {
    if (!a) continue;
    const runs = [];                                    // one longest-window per (direction, phase)
    const moves = b.kind === 'spinner' || b.amp || b.mo;
    const np = b.mo ? 24 : phases;                      // a moving gate: its whole cycle        // otherwise the laser never changes, so one phase is enough
    for (const dir of [1, -1]) for (let k = 0; k < (moves ? np : 1); k++) {
      time = k * 6 / np;
      if (b.mo) { b.mo.t = k * b.mo.cycle / np; gateToPose(b, b.mo.t); }
      Object.assign(P, JSON.parse(saved));
      const px = a.x - dir * 100, py = a.y + 60;        // arrive from below, climbing, as a normal hop would
      P.x = px; P.y = py; P.vx = dir * 150; P.vy = -350; P.anchor = null; P.od = 0; P.buffer = 0; held = false;
      state = 'playing'; died = false; voidY = a.y + 9999; lastAnchor = null;
      latch(a, true);
      let best = 0, cur = 0, safeFrames = 0, n = 0, orbitHit = false, lineHit = false;
      for (let f = 0; f < (b.mo ? Math.max(maxT, b.mo.cycle + 1) : maxT) * 60 && P.anchor; f++) {
        step(dt);
        if (died) { orbitHit = true; if (b.mo && Math.abs(P.y - b.y) < P.r + 12) lineHit = true; break; }
        if (f % 2) continue;                            // 30 samples a second is plenty
        n++;
        if (safeRelease(false)) { cur++; safeFrames++; best = Math.max(best, cur); } else cur = 0;
      }
      runs.push({ win: Math.round(best * 2 * 1000 / 60), share: n ? safeFrames / n : 0, orbitHit, lineHit });
    }
    if (b.mo) resetGateMotion(b);
    const wins = runs.map(r => r.win).sort((x, y) => x - y);
    out.push({
      kind: b.kind, alt: Math.round(-by), size: b.kind === 'gate' ? Math.round(b.gap) : Math.round(b.len), moving: !!(b.amp || b.mo), motion: b.mo ? b.mo.type + b.mo.rating : '',
      worst: wins[0], median: wins[wins.length >> 1], zero: runs.filter(r => r.win === 0).length, of: runs.length,
      orbitHit: runs.filter(r => r.orbitHit).length, lineHit: runs.filter(r => r.lineHit).length, side: a === upper ? 'upper' : '', fragile: a.type === 'fragile',
      first: (() => { const k = barriers.indexOf(b); return typeof beatMeta !== 'undefined' && beatMeta.some(m => m.tok && m.tok.endsWith('*') && k >= m.nb0 && k < m.nb1); })()   // laser of a first-meeting beat
    });
    }
  }
  die = realDie;
  return out;
}

const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : Number(process.argv[i + 1]); };
const only = arg('--level', 0), MIN = arg('--min', 150), FIRST = arg('--first', 300), phases = arg('--phases', 6), maxT = arg('--secs', 2.6);
const mi = process.argv.indexOf('--motion'), motion = mi < 0 ? '' : process.argv[mi + 1];
G('(' + setup + ')')();
const run = G('(' + measure + ')');

const rows = [];
for (let i = 0; i < G('TOTAL_STAGES'); i++) {
  const c = JSON.parse(G(`JSON.stringify(levelConfig(${i}))`));
  if (c.bonus || (only && c.n !== only)) continue;
  const res = run(i, phases, maxT, motion);
  const lim = r => (r.first ? Math.max(MIN, FIRST) : MIN), val = r => (r.motion ? r.worst : r.median), bad = res.filter(r => val(r) < lim(r) || r.lineHit);   // moving gates: the worst phase counts
  rows.push({ n: c.n, boss: c.boss, res, bad });
  if (only) {
    console.log('level ' + c.n + ': ' + res.length + ' lasers');
    for (const r of res) console.log('  ' + r.kind.padEnd(8) + ('@' + r.alt).padEnd(8) + ('size ' + r.size).padEnd(9) + ('median ' + r.median + 'ms').padEnd(16) +
      ('worst ' + r.worst + 'ms').padEnd(14) + (r.zero ? r.zero + '/' + r.of + ' phases have NO window ' : '') + (r.orbitHit ? 'ORBIT HIT x' + r.orbitHit : '') + (r.first ? ' [first meeting]' : '') + (r.motion ? ' [' + r.motion + ']' : '') + (r.side ? ' (from the anchor above)' : '') + (r.lineHit ? ' LINE HITS THE SWING x' + r.lineHit : '') + (val(r) < lim(r) || r.lineHit ? '  <-- tight' : ''));
  } else {
    const med = res.map(r => r.median).sort((x, y) => x - y);
    const q = p => med.length ? med[Math.min(med.length - 1, Math.floor(p * med.length))] : '-';
    console.log(('level ' + c.n + (c.boss ? '*' : '')).padEnd(10) + String(res.length).padStart(3) + ' lasers   tightest ' + String(med[0] === undefined ? '-' : med[0]).padStart(4) + 'ms   median ' + String(q(0.5)).padStart(4) + 'ms   tight(<' + MIN + '): ' + bad.length +
      (bad.length ? '   ' + bad.slice(0, 3).map(r => r.kind[0] + '@' + r.alt + '=' + r.median + 'ms').join(' ') : ''));
  }
}
