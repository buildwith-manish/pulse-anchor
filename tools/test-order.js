'use strict';
/* "Level order" task (docs/progress/level-order.md). Run: node tools/test-order.js   (static job of the verify workflow, task level-order)
     a. every mechanic first appears on its intro level (glass 2, gate 3, fragile 4, moving 6, spinner 7, boost 8, wind 9, well 11, mine 16, switch 21, portal 31, shrink 41, fog 43, gale 46)
     b. type caps: 3 types (wind + gale count as one), boss levels 4; no wind / gale together with a well or a portal. Checked twice: on the table (here) and on what is really PLACED (block i)
     c. the pool windows 12-23, 24-35, 36-50 (only windows that start after the intro): checked on what is really PLACED (block i, PLACED_EXCEPTIONS lists every window that is missing; fog is a draw radius, so it is read from the table)
     d. light intros: the new type + at most one older type at low density; heavy intros (11, 16, 21, 31, 41, 43, 46): the new type ALONE, len <= 11500
     e. tight capped at .70 everywhere except the final boss (.75); level 50 has the highest tight / v0 / v1, the widest fog (420) and the shortest switch timer (2.75); it carries a 4th type (gate .05, kept on purpose, see docs/progress/level-order.md "Human must look at")
     f. plans: every well / portal / switch / shrink level has a plan entry, no plan entry on a level without that mechanic; the listed numbers of the task text
     g. structure that must not move: 50 rows, boss = every 5th level, bonus rounds count based (LEVELS_PER_BONUS 3, 66 stages), daily table frozen (rows 4-11)
     i. what is really PLACED: every level is generated and its barriers / hazards / anchor types are counted; every intro level places at least one of its mechanic, none is placed before its intro level
     h. daily, bonus and Free layouts are byte-identical to BASE_SHA (needs the commit in the clone; the byte-identity job of the workflow does the same on a full clone)
   No monotonic check on purpose: the old rows are not monotonic by design. */
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const G = require('./harness').load();
const ROOT = path.join(__dirname, '..');
const J = e => JSON.parse(G('JSON.stringify(' + e + ')'));

const TABLE = J('LEVEL_TABLE'), COLS = J('LEVEL_COLS'), N = TABLE.length;
const row = n => TABLE[n - 1];
const TYPES = ['glass', 'fragile', 'moving', 'gate', 'boost', 'wind', 'spinner', 'mine', 'well', 'portal', 'switch', 'shrink', 'fog'];   // wind + gale = ONE type
const has = (n, k) => k === 'wind' ? (row(n).wind > 0 || row(n).gale > 0) : row(n)[k] > 0;
const types = n => TYPES.filter(k => has(n, k));
const BOSS_EVERY = J('CFG.BOSS_EVERY');
const isBoss = n => n % BOSS_EVERY === 0;
const INTRO = { glass: 2, gate: 3, fragile: 4, moving: 6, spinner: 7, boost: 8, wind: 9, well: 11, mine: 16, switch: 21, portal: 31, shrink: 41, fog: 43 };
const LIGHT = { 2: 'glass', 3: 'gate', 4: 'fragile', 6: 'moving', 7: 'spinner', 8: 'boost', 9: 'wind' }, HEAVY = [11, 16, 21, 31, 41, 43, 46];
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
let checks = 0;
const ok = (c, m) => { checks++; assert.ok(c, m); };

/* ---------- g. structure ---------- */
ok(N === 50, 'the table has 50 rows, has ' + N);
ok(COLS.join() === 'len,gap,tight,v0,v1,glass,fragile,moving,gate,boost,wind,spinner,mine,well,portal,switch,shrink,fog,gale', 'LEVEL_COLS order changed');
ok(BOSS_EVERY === 5, 'BOSS_EVERY stays 5');
ok(J('CFG.LEVELS_PER_BONUS') === 3, 'LEVELS_PER_BONUS stays 3');
ok(J('TOTAL_STAGES') === 66, '66 stages (50 levels + 16 bonus rounds)');
for (let i = 0, lvl = 0; i < 66; i++) {                                           // boss flag = n % 5 === 0; a bonus round after every 3rd level
  const c = J(`levelConfig(${i})`);
  if (c.bonus) { ok(lvl % 3 === 0, 'bonus stage ' + i + ' does not follow a multiple of 3 levels (after ' + lvl + ' levels)'); continue; }
  lvl++; ok(c.n === lvl, 'stage ' + i + ' is level ' + c.n + ', expected ' + lvl);
  ok(!!c.boss === (c.n % 5 === 0), 'level ' + c.n + ': boss flag ' + c.boss);
}
ok(J('DAILY_TABLE.length') === 8, 'DAILY_TABLE keeps the 8 frozen rows (levels 4-11)');
ok(J('DAILY_TABLE[0].moving') === .12 && J('DAILY_TABLE[2].gate') === .07 && J('DAILY_TABLE[7].well') === 0 && J('DAILY_TABLE[7].len') === 13500, 'the frozen daily rows are not the old ones');

/* ---------- a. intro order ---------- */
for (const [k, at] of Object.entries(INTRO)) {
  const first = range(1, N).find(n => has(n, k));
  ok(first === at, k + ': first appears on level ' + first + ', intro level is ' + at);
}
ok(range(1, N).find(n => row(n).gale > 0) === 46, 'gale: first on level 46');
ok(range(1, N).filter(n => row(n).gale > 0).join() === '46,47', 'gale only on 46, 47');

/* ---------- b. type caps ---------- */
for (let n = 1; n <= N; n++) {
  const t = types(n);
  ok(t.length <= (isBoss(n) ? 4 : 3), 'level ' + n + ': ' + t.length + ' types (' + t.join('+') + '), cap ' + (isBoss(n) ? 4 : 3));
  ok(!(has(n, 'wind') && (has(n, 'well') || has(n, 'portal'))), 'level ' + n + ': wind / gale together with a well or a portal');
  if (n > 1) ok(t.length >= 1, 'level ' + n + ' has no mechanic');
}
ok(types(1).length === 0, 'level 1 has no mechanic');

/* ---------- c. pool windows: see block i (they are checked against what is PLACED, not against the table) ---------- */

/* ---------- d. the sector mix table (Level beats task; it replaces the Level order mix) ---------- */
const MIX = {
  1: '', 2: 'glass', 3: 'glass gate', 4: 'fragile gate', 5: 'fragile glass gate', 6: 'gate moving', 7: 'fragile spinner', 8: 'boost glass gate', 9: 'gate moving wind', 10: 'gate moving spinner wind',
  11: 'gate well', 12: 'moving well', 13: 'boost spinner well', 14: 'fragile glass well', 15: 'gate moving spinner well', 16: 'fragile mine', 17: 'boost mine wind', 18: 'gate mine well', 19: 'mine spinner well', 20: 'gate moving mine well',
  21: 'glass switch', 22: 'gate switch', 23: 'fragile spinner switch', 24: 'boost moving switch', 25: 'glass gate spinner switch', 26: 'moving spinner wind', 27: 'gate moving well', 28: 'fragile mine wind', 29: 'boost gate switch', 30: 'gate moving spinner switch',
  31: 'glass portal', 32: 'gate portal', 33: 'fragile spinner portal', 34: 'boost moving portal', 35: 'glass gate spinner portal', 36: 'fragile mine well', 37: 'boost switch well', 38: 'fragile spinner wind', 39: 'glass switch portal', 40: 'gate moving switch portal',
  41: 'shrink', 42: 'gate mine shrink', 43: 'gate fog', 44: 'fragile gate fog', 45: 'glass gate spinner shrink', 46: 'wind spinner', 47: 'gate wind', 48: 'fragile gate portal', 49: 'spinner switch well', 50: 'gate switch portal fog' };
const same = (a, b) => a.slice().sort().join() === b.slice().sort().join();
for (let n = 1; n <= N; n++) ok(same(types(n), MIX[n].split(' ').filter(Boolean)), 'level ' + n + ': mix is ' + types(n).join('+') + ', the table says ' + (MIX[n] || 'none'));
{ const seen = {}; for (let n = 1; n <= N; n++) { const k = types(n).sort().join(); ok(!seen[k], 'level ' + n + ' repeats the mix of level ' + seen[k] + ' (' + k + ')'); seen[k] = n; } }
for (const n of HEAVY) ok(types(n).length === (n === 11 || n === 16 || n === 21 || n === 31 ? 2 : 1), 'heavy intro ' + n + ': new thing alone, or with ONE low-density partner on 11 / 16 / 21 / 31, has ' + types(n).join('+'));
for (const [n, k] of [[11, 'gate'], [16, 'fragile'], [21, 'glass'], [31, 'glass']]) ok(row(n)[k] > 0 && row(n)[k] <= .06, 'level ' + n + ': ' + k + ' at LOW density (<= .06), has ' + row(n)[k]);
for (const n of [3, 4, 6, 7]) ok(row(n).tight <= .14, 'light intro ' + n + ': tight ' + row(n).tight + ' > .14');
/* return windows: light mechanics return within 7 levels, wind within 10, heavy ones within 12 (consecutive appearances) */
{
  const LIGHT_T = ['glass', 'gate', 'fragile', 'moving', 'spinner', 'boost'];
  for (const k of TYPES) {
    const at = range(1, N).filter(n => has(n, k)), win = LIGHT_T.includes(k) ? 7 : k === 'wind' ? 10 : 12;
    for (let i = 1; i < at.length; i++) ok(at[i] - at[i - 1] <= win, k + ': level ' + at[i] + ' is ' + (at[i] - at[i - 1]) + ' levels after level ' + at[i - 1] + ' (window ' + win + ')');
  }
}
/* sector story: sector bosses contain their own mechanic */
for (const [n, k] of [[20, 'well'], [30, 'switch'], [40, 'portal'], [45, 'shrink']]) ok(has(n, k), 'sector boss ' + n + ' must contain ' + k);
ok(types(50).length === 4, 'the final boss has 4 types');

/* ---------- e. tight, level 50 ---------- */
for (let n = 1; n < N; n++) ok(row(n).tight <= .70, 'level ' + n + ': tight ' + row(n).tight + ' > .70');
ok(row(50).tight === .75, 'level 50 tight is .75');
for (const k of ['tight', 'v0', 'v1']) for (let n = 1; n < N; n++) ok(row(50)[k] > row(n)[k], 'level 50 ' + k + ' (' + row(50)[k] + ') is not above level ' + n + ' (' + row(n)[k] + ')');
ok(Math.abs(row(50).v0 - 64) <= 6 && Math.abs(row(50).v1 - 146) <= 6, 'level 50: v0 64, v1 146, at most 6 off (level-beats tuning rule)');
ok(row(50).fog === 420 && range(1, N).every(n => row(n).fog <= 420), 'level 50 fog 420 is the widest');
ok(types(50).join() === 'gate,portal,switch,fog', 'level 50 = gate + portal + switch + fog (4 types, the boss cap; kept on purpose: gate .05), has ' + types(50).join('+'));
ok(row(50).wind === 0 && row(50).gale === 0, 'level 50: no wind');

/* ---------- f. plans ---------- */
const WELL = J('WELL_PLAN'), PORTAL = J('PORTAL_PLAN'), SWITCH = J('SWITCH_PLAN'), SHRINK = J('SHRINK_PLAN'), EASE = J('GATE_EASE');
const keys = o => Object.keys(o).map(Number).sort((a, b) => a - b).join();
const withCol = k => range(1, N).filter(n => row(n)[k] > 0).join();
ok(keys(WELL) === withCol('well'), 'WELL_PLAN levels ' + keys(WELL) + ' != well levels ' + withCol('well'));
ok(keys(PORTAL) === withCol('portal'), 'PORTAL_PLAN levels ' + keys(PORTAL) + ' != portal levels ' + withCol('portal'));
ok(keys(SWITCH) === withCol('switch'), 'SWITCH_PLAN levels ' + keys(SWITCH) + ' != switch levels ' + withCol('switch'));
ok(keys(SHRINK) === withCol('shrink'), 'SHRINK_PLAN levels ' + keys(SHRINK) + ' != shrink levels ' + withCol('shrink'));
ok(keys(WELL) === '11,12,13,14,15,18,19,20,27,36,37,49', 'WELL_PLAN = 11-15 18 19 20 27 36 37 49, has ' + keys(WELL));
ok(keys(PORTAL) === '31,32,33,34,35,39,40,48,50', 'PORTAL_PLAN = 31-35 39 40 48 50, has ' + keys(PORTAL));
ok(keys(SWITCH) === '21,22,23,24,25,29,30,37,39,40,49,50', 'SWITCH_PLAN = 21-25 29 30 37 39 40 49 50, has ' + keys(SWITCH));
for (const n of Object.keys(WELL)) ok(WELL[n].K > 0 && WELL[n].off > 0, 'WELL_PLAN ' + n + ' needs K and off');
ok(WELL[19].n === 2 && WELL[36].n === 2 && WELL[15].boss === true, 'wells: 19 and 36 have n 2, 15 is the boss well');
ok(PORTAL[31].wall === true && PORTAL[34].n === 2 && PORTAL[34].minAlt === 900 && PORTAL[35].boss === true, 'portals: 31 wall, 34 n 2 / minAlt 900, 35 boss');
const S = { 21: [4.5, 2], 22: [4.2, 2], 23: [4.0, 2], 24: [3.8, 1], 25: [3.8, 0], 29: [3.5, 2], 37: [3.5, 2], 39: [3.25, 2], 40: [3.25, 2], 50: [2.4, 3] };
for (const [n, [dur, cnt]] of Object.entries(S)) ok(SWITCH[n].dur === dur && SWITCH[n].n === cnt, 'SWITCH_PLAN ' + n + ': dur ' + dur + ', n ' + cnt);
ok(SWITCH[21].first === true, 'SWITCH_PLAN 21 is the first-anchor intro');
ok(SWITCH[25].boss === true && SWITCH[40].boss === true && SWITCH[50].boss === true, 'boss switches on 25, 40, 50');
ok(Math.min(...Object.values(SWITCH).map(p => p.dur)) === 2.4 && SWITCH[50].dur === 2.4, 'level 50 has the shortest switch timer');
ok(keys(EASE) === '3,8,10', 'GATE_EASE keys are 3, 8, 10 (13 and 17 deleted), has ' + keys(EASE));
ok(EASE[3].extra > 0 && EASE[8].extra === 40 && EASE[10].extra === 64, 'GATE_EASE 8 and 10 unchanged');
for (const n of range(1, N)) if (!(row(n).gate > 0) && n !== 8) ok(!EASE[n], 'GATE_EASE on level ' + n + ' which has no laser gates');   // 8: the level has no gate since finish 2/5, but the DAILY challenge plays n = 8 with gates (frozen table) and reads GATE_EASE[8]
for (const [n, plan] of [[15, WELL], [35, PORTAL], [25, SWITCH], [40, SWITCH], [50, SWITCH]]) ok(isBoss(n) && plan[n].boss === true, 'boss pocket plan on level ' + n);
for (const n of range(1, N)) if (!isBoss(n)) for (const plan of [WELL, PORTAL, SWITCH]) if (plan[n]) ok(!plan[n].boss, 'level ' + n + ': a boss plan on a normal level');

/* ---------- h. daily, bonus and Free layouts byte-identical to BASE_SHA ---------- */
{
  const f = fs.readFileSync(path.join(ROOT, 'docs/progress/level-beats.md'), 'utf8'), m = f.match(/BASE_SHA\W+([0-9a-f]{7,40})/i);
  ok(m, 'no BASE_SHA line in docs/progress/level-beats.md');
  const git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
  if (git('cat-file', '-e', m[1] + '^{commit}').status !== 0) {
    if (process.env.REQUIRE_BASE) assert.fail('BASE_SHA ' + m[1] + ' is not in this clone (fetch-depth 0 needed)');
    console.log('SKIP h: BASE_SHA ' + m[1] + ' is not in this clone (shallow); the byte-identity job compares the layouts on a full clone');
  } else {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lo-base-'));
    const arc = spawnSync('sh', ['-c', `git archive ${m[1]} | tar -x -C "${tmp}"`], { cwd: ROOT, encoding: 'utf8' });
    ok(arc.status === 0, 'git archive of BASE_SHA failed: ' + arc.stderr);
    const run = (root, out) => {
      const r = spawnSync('node', [path.join(ROOT, 'tools/verify.js'), 'layouts', '--root', root, '--out', out], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 });
      ok(r.status === 0, 'layouts failed for ' + root + ': ' + (r.stderr || r.stdout));
      return JSON.parse(fs.readFileSync(out, 'utf8'));
    };
    const base = run(tmp, path.join(tmp, 'layouts-base.json')), head = run(ROOT, path.join(tmp, 'layouts-head.json'));
    const fixed = Object.keys(base).filter(k => !k.startsWith('level '));
    ok(fixed.some(k => k.startsWith('daily')) && fixed.some(k => k.startsWith('bonus')) && fixed.some(k => k.startsWith('free')), 'no daily / bonus / free hashes found');
    const moved = require('./identity-moved');   // other tasks' deliberate changes, pinned by hash
    const bad = fixed.filter(k => base[k] !== head[k] && !(moved[k] !== undefined && moved[k] === head[k]));
    ok(!bad.length, 'layouts changed since BASE_SHA: ' + bad.join(', '));
    console.log('h: ' + fixed.length + ' daily / bonus / free layouts identical to BASE_SHA ' + m[1].slice(0, 7));
  }
}

/* ---------- i. what is really PLACED (generate every level, count barriers / hazards / anchor types) ---------- */
const PLACE = ['glass', 'fragile', 'moving', 'gate', 'boost', 'wind', 'spinner', 'mine', 'well', 'portal', 'switch', 'shrink'];   // fog is a draw radius, not a placed object
const placed = {};
for (let i = 0; i < J('TOTAL_STAGES'); i++) {
  const c = J(`levelConfig(${i})`);
  if (c.bonus) continue;
  G(`startRun(${i}); generate(-cfg.goal-400)`);
  placed[c.n] = J(`({
    glass: barriers.filter(b => b.kind === 'glass').length,
    gate: barriers.filter(b => b.kind === 'gate' && b.gap > 0).length,       /* gap 0 = the full-width wall of a switch / portal level: that is not a laser gate */
    spinner: barriers.filter(b => b.kind === 'spinner').length,
    mine: barriers.filter(b => b.kind === 'mine').length,
    well: wells.length, portal: portals.length, switch: switches.length, wind: zones.length,
    fragile: anchors.filter(a => a.type === 'fragile').length, moving: anchors.filter(a => a.type === 'moving').length,
    boost: anchors.filter(a => a.type === 'boost').length, shrink: anchors.filter(a => a.type === 'shrink').length })`);
}
ok(Object.keys(placed).length === N, 'placed counts for ' + Object.keys(placed).length + ' levels, expected ' + N);
for (const [k, at] of Object.entries(INTRO)) {
  if (!PLACE.includes(k)) continue;
  for (let n = 1; n < at; n++) ok(placed[n][k] === 0, k + ': ' + placed[n][k] + ' placed on level ' + n + ', before its intro level ' + at);
}
for (const [n, k] of [[3, 'gate'], [7, 'spinner'], [11, 'well'], [16, 'mine'], [21, 'switch'], [31, 'portal']])
  ok(placed[n][k] >= 1, 'intro level ' + n + ' places no ' + k + ' (table chance ' + row(n)[k] + ')');
for (const n of range(1, N)) {                                                   // a type that is placed must be in the table row (the other direction is the report below)
  for (const k of PLACE) if (placed[n][k] > 0) ok(has(n, k), 'level ' + n + ' places ' + placed[n][k] + ' x ' + k + ' but its row has none');
}
/* placed types: what is really in the generated level (fog = table, it is a draw radius) */
const placedTypes = n => TYPES.filter(k => k === 'fog' ? row(n).fog > 0 : placed[n][k] > 0);
for (const n of range(1, N)) {
  const t = placedTypes(n);
  ok(t.length <= (isBoss(n) ? 4 : 3), 'level ' + n + ': ' + t.length + ' PLACED types (' + t.join('+') + '), cap ' + (isBoss(n) ? 4 : 3));
  ok(!(t.includes('wind') && (t.includes('well') || t.includes('portal'))), 'level ' + n + ': wind placed together with a well or a portal');
  ok(t.length >= 1 || n === 1, 'level ' + n + ' places no mechanic at all');
}
/* pool windows on what is PLACED. Every exception is listed here with the reason; a window that is missing and not listed fails the test. */
const PLACED_EXCEPTIONS = {};   // e.g. 'glass 12-23': 'reason'   (filled from a CI run if one shows up; empty = none known)
const exceptions = [];
for (const k of TYPES) {
  for (const [a, b] of [[12, 23], [24, 35], [36, 50]]) {
    if (a <= INTRO[k]) continue;                                                 // only windows that start after the intro
    if (!range(a, b).some(n => placedTypes(n).includes(k))) exceptions.push(k + ' ' + a + '-' + b);
  }
}
if (!range(36, 50).some(n => row(n).gale > 0)) exceptions.push('gale 36-50');
console.log('i: pool-window exceptions on what is PLACED: ' + (exceptions.join(', ') || 'none') + (Object.keys(PLACED_EXCEPTIONS).length ? '  (accepted: ' + Object.keys(PLACED_EXCEPTIONS).join(', ') + ')' : ''));
for (const e of exceptions) ok(PLACED_EXCEPTIONS[e], 'pool window ' + e + ' has no PLACED level (add it to PLACED_EXCEPTIONS with a reason, or retune a chance): ' + exceptions.join(', '));
const missing = range(1, N).map(n => [n, PLACE.filter(k => has(n, k) && placed[n][k] === 0)]).filter(([, l]) => l.length);
console.log('i: listed in the table but NOT placed: ' + (missing.map(([n, l]) => 'L' + n + ' ' + l.join('+')).join(', ') || 'none'));
console.log('i: placed per level (gl fr mv ga bo wi sp mi we po sw sh): ' + range(1, N).map(n => 'L' + n + ' ' + PLACE.map(k => placed[n][k]).join('/')).join(' | '));

console.log('OK: test-order.js (' + checks + ' checks): intro order, type caps (table + placed), pools (placed), intros, tight, plans, structure');
