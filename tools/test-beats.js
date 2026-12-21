'use strict';
/* Level beats (docs/progress/level-beats.md): unit tests on the SCRIPTS (grammar a-g) and on what is really PLACED (fit, mix, first hazard, determinism,
   "replacing one beat changes only that beat"). Runs the game's own generator in the headless harness (no browser, no bots).
   Levels without a script yet (steps 2-4 of the task) are skipped and listed; once all 50 scripts exist the test demands them (ALL_SCRIPTS). */
const G = require('./harness').load();
const J = src => JSON.parse(G('JSON.stringify(' + src + ')'));
let checks = 0;
const fails = [];
const ok = (c, m) => { checks++; if (!c) fails.push(m); };
const TYPE_OF = { glass: 'glass', gate: 'gate', fragile: 'fragile', moving: 'moving', spinner: 'spinner', boost: 'boost', wind: 'wind', well: 'well', mine: 'mine', switch: 'switch', portal: 'portal', shrink: 'shrink', fog: 'fog', gale: 'wind' };
const COLS = ['glass', 'gate', 'fragile', 'moving', 'spinner', 'boost', 'wind', 'well', 'mine', 'switch', 'portal', 'shrink', 'fog'];
const seqOf = n => n - 1 + Math.floor((n - 1) / 3);
const have = J('Object.keys(BEAT_SCRIPTS).map(Number)').sort((a, b) => a - b);
const row = n => J('levelRow(' + n + ')');
const mix = n => { const r = row(n); return COLS.filter(k => r[k] > 0); };
const intro = n => J('introducedAt(' + n + ')');
const isBoss = n => n % 5 === 0;
const ALL_SCRIPTS = process.env.ALL_SCRIPTS === '1' || have.length === 50;
if (ALL_SCRIPTS) ok(have.length === 50, 'all 50 levels need a script, have ' + have.length);
console.log('scripts for levels: ' + have.join(' ') + (have.length < 50 ? '   (levels ' + [...Array(50).keys()].map(i => i + 1).filter(n => !have.includes(n)).join(' ') + ' still use the old generator)' : ''));

/* ---------- grammar ---------- */
const TARGET_N = [0, 4, 5, 9, 9, 9, 9, 10, 11, 11, 13, 10, 13, 13, 13, 14, 9, 13, 13, 12, 14, 10, 14, 13, 13, 13, 14, 14, 12, 13, 13, 10, 13, 12, 13, 14, 13, 13, 13, 13, 13, 10, 14, 10, 13, 13, 10, 13, 14, 12, 13];   // round(1.3 x measured time / 7 s), capped; level 1-2: 6-8
const parse = n => J('parseBeats(beatScript(' + n + '))');
for (const n of have) {
  const L = parse(n), N = L.length, last = L[N - 1], boss = isBoss(n), tag = 'L' + n + ': ';
  /* a */
  ok(L[0].tok === 'R', tag + 'must start with R');
  if (boss) { ok(last.tok === 'BOSS', tag + 'boss level must end with BOSS'); ok(L[N - 2].rating === 3, tag + 'the beat before BOSS must be rating 3'); }
  else ok(last.tok === 'FIN', tag + 'must end with FIN');
  ok(L.filter(b => b.tok === 'FIN' || b.tok === 'BOSS').length === 1, tag + 'exactly one FIN / BOSS');
  ok(boss === (last.tok === 'BOSS'), tag + 'BOSS only on every 5th level');
  /* b: first meetings */
  const stars = L.filter(b => b.first), ins = intro(n);
  if (ins.length) {
    ok(stars.length === 1, tag + 'intro level needs exactly one first meeting, has ' + stars.length);
    const b = stars[0], idx = b.i + 1;
    ok(b.parts.length === 1 && b.parts[0].r === 1, tag + 'a first meeting is one part at rating 1');
    ok(TYPE_OF[ins[0]] === b.parts[0].type && (ins[0] !== 'gale' || b.parts[0].m === 'Ga'), tag + 'first meeting must be the intro mechanic ' + ins[0]);
    ok(idx >= 3 && idx <= 6, tag + 'first meeting at beat 3-6, is ' + idx);
    ok(L[b.i - 1].tok === 'R', tag + 'first meeting must follow an R');
    ok(!L.slice(0, b.i).some(x => x.set.includes(b.parts[0].type)), tag + 'the new mechanic appears before its first meeting');
  } else ok(stars.length === 0, tag + 'no first meeting on a level without an intro');
  /* c: rating-3 rhythm */
  for (let k = 0; k < N; k++) {
    if (L[k].rating !== 3) continue;
    let run = 1; while (k + run < N && L[k + run].rating === 3) run++;
    const tail = boss && k + run === N - 1;
    ok(run <= 2 || (boss && run <= 3 && tail), tag + 'more than 2 rating-3 beats in a row at beat ' + (k + 1));
    if (k + run < N - (tail ? 0 : 0) && !(boss && k + run === N - 1)) ok(L[k + run].rating <= 1, tag + 'a rating-3 beat needs a breather after it (beat ' + (k + 1) + ')');
    k += run - 1;
  }
  /* d: ratings rise, a calm first third */
  const avg = a => a.reduce((s, b) => s + b.rating, 0) / a.length, h = Math.floor(N / 2);
  if (n >= 4) ok(avg(L.slice(h)) - avg(L.slice(0, h)) >= 0.4 - 1e-9, tag + 'second half must average >= 0.4 above the first half (' + avg(L.slice(0, h)).toFixed(2) + ' -> ' + avg(L.slice(h)).toFixed(2) + ')');
  const third = L.slice(0, Math.ceil(N / 3));
  ok(third.every(b => b.rating <= (n <= 20 ? 1 : 2)), tag + 'the first third must stay at rating <= ' + (n <= 20 ? 1 : 2));
  /* e: mix */
  const m = mix(n), want = new Set(m);
  for (const b of L) for (const t of b.set) ok(want.has(t), tag + 'beat ' + b.tok + ' uses ' + t + ', not in the level mix ' + m.join('+'));
  for (const t of m) {
    const c = L.filter(b => b.set.includes(t)).length;
    if (t === 'fog') continue;                                   // fog is level-wide: it is in the table and in the Fg beats
    ok(c >= (t === 'wind' ? 1 : 2), tag + 'mechanic ' + t + ' appears in ' + c + ' beat(s)');
  }
  if (m.includes('fog')) ok(L.filter(b => b.parts.some(p => p.m === 'Fg')).length >= 2, tag + 'fog needs 2 Fg beats');
  /* f: variety */
  for (let k = 2; k < N; k++) if (L[k].set.length) ok(!(L[k].set.join() === L[k - 1].set.join() && L[k].set.join() === L[k - 2].set.join()), tag + 'three beats in a row with the same mechanic set at beat ' + (k + 1));
  if (n >= 12) {
    for (const b of L) if (b.set.length > 1) for (const t of b.set) {
      const alone = L.slice(0, b.i).some(x => x.set.length === 1 && x.set[0] === t);
      ok(alone, tag + 'beat ' + b.tok + ' pairs ' + t + ' before it appeared alone');
    }
  }
  /* g: beat count */
  if (n >= 3) ok(N >= 8 && N === TARGET_N[n], tag + 'beats = round(target time / 7 s) = ' + TARGET_N[n] + ' (time plan in docs/progress/level-beats.md), has ' + N); else ok(N >= 6 && N <= 8, tag + 'levels 1-2: 6-8 beats, has ' + N);
}

/* ---------- placed ---------- */
const snap = n => { G('startRun(' + seqOf(n) + '); generate(-cfg.goal-400)'); return J('({ goal: cfg.goal, meta: beatMeta, B: beatSt && beatSt.B, anchors: anchors.map(a => [a.x, a.y, a.type]), barriers, gems, zones, wells, portals, switches })'); };
const levels = {};
for (const n of have) {
  const S = levels[n] = snap(n), tag = 'L' + n + ': ';
  ok(S.meta.length === parse(n).length, tag + 'built ' + S.meta.length + ' cells for ' + parse(n).length + ' beats');
  for (const m of S.meta) {
    ok(!m.miss.length, tag + 'beat ' + (m.i + 1) + ' ' + m.tok + ': builder failed for ' + m.miss.join('+'));
    ok(!m.over, tag + 'beat ' + (m.i + 1) + ' ' + m.tok + ' overflows its cell');
    ok(!m.note, tag + 'beat ' + (m.i + 1) + ' ' + m.tok + ' had to be adapted: ' + m.note + ' (cost ' + m.cost + ' of ' + m.budget + ')');
  }
  if (n >= 3) ok(Math.abs(S.B - 1456) <= 12, tag + 'cell height ' + Math.round(S.B) + ' px is not the 7 s grid (1456 px): run node tools/beat-len.js --write');
  ok(S.B >= (n <= 2 ? 900 : 1150) && S.B <= 1750, tag + 'cell height ' + Math.round(S.B) + ' px out of range (set len in the table from the beat count)');
  /* placed types are inside the mix, boss levels keep the old boss gate */
  const placed = new Set();
  for (const b of S.barriers) if (!(b.kind === 'gate' && b.gap === 0)) placed.add(b.kind);          // a gate of width 0 is the wall of a switch / portal, not a laser gate
  for (const a of S.anchors) if (a[2] !== 'std') placed.add(a[2]);
  if (S.zones.length) placed.add('wind'); if (S.wells.length) placed.add('well'); if (S.portals.length) placed.add('portal'); if (S.switches.length) placed.add('switch');
  for (const t of placed) ok(mix(n).includes(t), tag + 'places ' + t + ' which is not in the mix ' + mix(n).join('+'));
  for (const t of mix(n)) if (t !== 'fog') ok(placed.has(t), tag + 'mix says ' + t + ' but none is placed');
  /* the first lethal hazard is not before 8% of the length */
  const first = Math.min(...[...S.barriers.map(b => -(b.kind === 'gate' ? b.y : b.y + (b.h || 0) / 2) ), ...S.wells.map(w => -w.y)].concat([1e9]));
  ok(first >= 0.08 * S.goal, tag + 'first lethal hazard at ' + Math.round(first) + ' px, before 8% of ' + S.goal);
  /* determinism */
  ok(JSON.stringify(snap(n)) === JSON.stringify(S), tag + 'two builds of the level differ');
}

/* ---------- replacing one beat changes only that beat ---------- */
const cellOf = (S, k) => {                                      // everything built by beat k, relative to the cell start (the two gap anchors depend on where the pad ended)
  const m = S.meta[k], dy = m.cellStart, rel = (x, y) => [Math.round(x), Math.round(y - dy)];
  const a = S.anchors.slice(m.na0, Math.max(m.na0, m.na1 - 2)).map(t => [...rel(t[0], t[1]), t[2]]);
  return JSON.stringify([a, S.barriers.slice(m.nb0, m.nb1).map(b => [b.kind, ...rel(b.cx !== undefined ? b.cx : b.x, b.y !== undefined ? b.y : b.cy), b.gap, b.w, b.len]), S.wells.slice(m.nw0, m.nw1).map(w => rel(w.x, w.y)), S.portals.slice(m.np0, m.np1).map(p => [...rel(p.a.x, p.a.y), ...rel(p.b.x, p.b.y)])]);
};
for (const n of have.filter(n => !isBoss(n) && n % 3 === 0 || n === 7).slice(0, 6)) {
  const base = levels[n], L = parse(n), k = L.findIndex((b, i) => b.kind === 'beat' && !b.first && i > 2 && i < L.length - 2);
  if (k < 0) continue;
  const toks = L.map(b => b.tok), swapped = toks.slice(); swapped[k] = L[k].parts.length === 1 ? L[k].parts[0].m + (L[k].parts[0].r === 1 ? 2 : 1) : L[k].parts[0].m + '1';
  const orig = G('beatScript(' + n + ')'), table = G('MOTION_ON && MOTION_SCRIPTS[' + n + ']') ? 'MOTION_SCRIPTS' : 'BEAT_SCRIPTS';
  G(table + '[' + n + '] = ' + JSON.stringify(swapped.join(', ')));
  const alt = snap(n);
  G(table + '[' + n + '] = ' + JSON.stringify(orig));
  ok(alt.meta.length === base.meta.length, 'L' + n + ': replacing a beat changed the cell count');
  let diffOther = 0;
  for (let c = 0; c < base.meta.length; c++) if (c !== k && cellOf(base, c) !== cellOf(alt, c)) diffOther++;
  ok(diffOther === 0, 'L' + n + ': replacing beat ' + (k + 1) + ' changed ' + diffOther + ' other cell(s)');
  ok(cellOf(base, k) !== cellOf(alt, k), 'L' + n + ': replacing beat ' + (k + 1) + ' changed nothing');
}
/* ---------- shard-goal reachability (Open item 3a: shard lines) ---------- */
const shardLevel = n => (n - 1) % 6 === 1;             // levelTask()'s 'shards' goal (08-world.js TASK_ORDER), never falls back
for (const n of have.filter(shardLevel)) {
  const S = levels[n], tag = 'L' + n + ': ', target = J('levelTask(' + n + ').target');
  const risky = S.meta.reduce((s, m) => s + (m.shard || 0), 0), safe = S.gems.length - risky;
  const reach = safe + Math.floor(risky / 2);
  ok(reach >= target, tag + 'shard goal ' + target + ' not reachable (safe ' + safe + ' + half of ' + risky + ' risky gem(s) = ' + reach + ')');
  ok(risky >= 0 && safe >= 0, tag + 'shard-line accounting is negative (safe ' + safe + ', risky ' + risky + ')');
}

/* ---------- C. sector story, slot roles, return windows, no repeated mix (docs/progress/level-beats.md, step 6) ---------- */
{
  const R = require('./level-rules-beats'), sets = n => [...new Set(parse(n).flatMap(b => b.set))].sort(), load = n => R.load(n);
  const avg = a => a.reduce((s, x) => s + x, 0) / a.length;
  /* no repeated mix: the set of mechanics PLACED by a script is different on every level */
  { const seen = {}; for (const n of have) { const k = sets(n).join('+'); ok(!seen[k], 'L' + n + ' repeats the placed mix of level ' + seen[k] + ' (' + (k || 'none') + ')'); seen[k] = n; } }
  /* sector story: every boss contains its sector's / block's mechanic (script, not only the table) */
  for (const [n, k] of [[10, 'spinner'], [15, 'well'], [20, 'well'], [25, 'switch'], [30, 'switch'], [35, 'portal'], [40, 'portal'], [45, 'shrink']]) if (have.includes(n)) ok(sets(n).includes(k), 'boss ' + n + ' must contain its mechanic ' + k + ' in the script, has ' + sets(n).join('+'));
  if (have.includes(10)) ok(sets(10).length >= 3, 'boss 10 combines at least 3 mechanics');
  if (have.includes(50)) ok(sets(50).length === 4, 'the final boss places 4 types, has ' + sets(50).join('+'));
  /* slot roles. Breather (6 16 26 36, the level after a sector's mid / closing boss): at most one rating-3 beat and a hazard load not above the next three levels' + 2.
     Pressure (9 19 29 39 49, the level before a boss): load not below the other non-boss levels of its block by more than 2 D points (= 2 / 0.35 load points, rule d).
     The boss gate is not part of the script load, so "breather easier than the boss before it" is the D rule c of the CI report, not a script rule. */
  for (const n of [6, 16, 26, 36]) if (have.includes(n) && have.includes(n + 3)) {
    const L = parse(n), r3 = L.filter(b => b.rating === 3).length, next = avg([n + 1, n + 2, n + 3].map(load));
    ok(r3 <= 1, 'breather ' + n + ' has ' + r3 + ' rating-3 beats (max 1)');
    ok(load(n) <= next + 2, 'breather ' + n + ' (load ' + load(n) + ') is harder than the next three levels (' + next.toFixed(1) + ' + 2)');
    ok(!isBoss(n) && isBoss(n - 1), 'breather ' + n + ' follows a boss');
  }
  for (const n of [9, 19, 29, 39, 49]) if (have.includes(n)) {
    const blockStart = n - ((n - 1) % 5), others = [0, 1, 2, 3, 4].map(i => blockStart + i).filter(m => m !== n && !isBoss(m)), base = avg(others.map(load));
    ok(load(n) >= base - 2 / 0.35, 'pressure level ' + n + ' (load ' + load(n) + ') is easier than the other non-boss levels of its block (' + base.toFixed(1) + ') by more than 2 D points');
    ok(isBoss(n + 1), 'pressure level ' + n + ' is the level before a boss');
  }
  /* return windows: a light mechanic comes back within 7 levels, wind within 10, a heavy one within 12 (consecutive levels that PLACE it) */
  const LIGHT_T = ['glass', 'gate', 'fragile', 'moving', 'spinner', 'boost'];
  for (const k of ['glass', 'gate', 'fragile', 'moving', 'spinner', 'boost', 'wind', 'mine', 'well', 'switch', 'portal', 'shrink', 'fog']) {
    const at = have.filter(n => sets(n).includes(k)), win = LIGHT_T.includes(k) ? 7 : k === 'wind' ? 10 : 12;
    for (let i = 1; i < at.length; i++) ok(at[i] - at[i - 1] <= win, k + ': level ' + at[i] + ' is ' + (at[i] - at[i - 1]) + ' levels after level ' + at[i - 1] + ' (window ' + win + ')');
  }
}

/* ---------- D. owner decision (docs/progress/level-beats.md "Owner decision"): rules a, d, e, f are INFORMATIONAL ONLY
   (never in `failures`, only in `informational`); rules b, c and the new rules 6 (replaces "level 50 is the lowest") and
   7 (sector safety net) stay ENFORCED. Synthetic data, independent of the harness / real bot runs, so this is checked
   even when no CI bot report exists. ---------- */
{
  const R = require('./level-rules-beats');
  const mk = pct => ({ rates: { 30: pct, 80: pct, 250: pct } });
  const hasRule = (list, rule) => list.some(f => f.rule === rule);

  // A: block/sector rules a, d, e(both halves) all violated by flat data, plus a deliberate boss-lowest and pre-boss case in block 3 (11-15).
  const dataA = {}; for (let n = 1; n <= 50; n++) dataA[n] = mk(n % 5 === 0 ? 60 : (n <= 9 ? 95 : 60));
  dataA[12] = mk(40);   // lower rate than its boss (15) => boss (15) is not the lowest rate of its block => 'boss-lowest'
  dataA[14] = mk(90);   // pre-boss of block 3, much easier than its siblings => 'pre-boss'
  const evA = R.evaluate(dataA, () => 0);   // flat load: D = botScore only
  for (const r of ['block-rise', 'block-rate', 'boss-lowest', 'pre-boss', 'sector-rise']) {
    ok(!hasRule(evA.failures, r), 'owner decision: rule ' + r + ' (a/d/e/f) must never be in `failures`, found a violation there');
    ok(hasRule(evA.informational, r), 'owner decision: synthetic data A should trigger rule ' + r + ' in `informational` but did not (test data is not representative any more)');
  }
  ok(hasRule(evA.failures, 'boss-gap'), 'owner decision: rule b (boss-gap) should stay enforced and this flat data should trigger it');

  // B: level 50 much easier (low D, high clear rate) than the rest => rule 6 ('final-d' and 'final-rate') must be ENFORCED.
  const dataB = {}; for (let n = 1; n <= 50; n++) dataB[n] = mk(50);
  dataB[50] = mk(80);   // easier clear rate AND (with flat load) a much lower D than everything else
  const evB = R.evaluate(dataB, () => 0);
  ok(hasRule(evB.failures, 'final-d'), 'owner decision: rule 6 (level 50 D near the highest) must be enforced; a level 50 that is far easier than the rest should fail it');
  ok(hasRule(evB.failures, 'final-rate'), 'owner decision: rule 6 (level 50 clear rate <= 55% and within 8 of the lowest) must be enforced');
  ok(!hasRule(evB.failures, 'final'), 'owner decision: the OLD rule 5 ("level 50 is the lowest rate") must be removed from level-beats, not just relabelled');

  // C: sector 2 (11-20) much easier than sector 1 (1-10) => rule 7 ('sector-safety') ENFORCED, rule f ('sector-rise') informational, same data.
  const dataC = {}; for (let n = 1; n <= 50; n++) dataC[n] = mk(n <= 10 ? 20 : (n <= 20 ? 80 : 50));
  const evC = R.evaluate(dataC, () => 0);
  ok(hasRule(evC.failures, 'sector-safety'), 'owner decision: rule 7 (sector safety net, max 4-point drop) must be enforced; a 60-point sector drop should fail it');
  ok(hasRule(evC.informational, 'sector-rise'), 'owner decision: rule f (sector rise) should still be reported, as informational, on the same data');
  ok(!hasRule(evC.failures, 'sector-rise'), 'owner decision: rule f must never appear in `failures`');
}

if (fails.length) { console.error(fails.length + ' FAILED:\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('OK: test-beats.js (' + checks + ' checks): grammar a-g, placed mix, fit, first hazard 8%, determinism, one-beat replacement, shard-goal reachability, sector story / roles / return windows / no repeated mix, owner-decision enforced/informational split (' + have.length + ' levels)');
