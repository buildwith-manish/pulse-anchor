'use strict';
/* ======================================================================
   BEATS  -  levels 1-50 are short scripts of named beats (the "Level beats" task, docs/progress/level-beats.md).
   What the script says is exactly what the player sees: no dice decide WHICH mechanic comes.
   Daily challenge, bonus rounds and Free mode never enter this file (beatsOn() is false for them: their generator is untouched).

   Script language, one line per level in BEAT_SCRIPTS, tokens separated by commas:
     R          calm run: plain anchors only
     <M><1-3>   a beat of one mechanic at rating 1 (easy) / 2 (medium) / 3 (hard):  G glass  L laser gate  F fragile  M moving  S spinner (laser fan)
                B boost  W wind  Ga gale  Wl well  Mi mine  Sw switch  P portal  Sh shrink  Fg fog        e.g. S1, L2, Wl1, Sw2, P2, Ga1
     A+B        two mechanics in one beat (the beat's rating is the higher number), e.g. F2+S1
     *          after a token: the FIRST MEETING of a new mechanic (alone, rating 1, widest window, preceded by an R beat)
     BOSS       the existing boss gate + pocket logic (last beat of every 5th level; the beat before it is the level's signature mechanic at rating 3)
     FIN        the clean finish lane: no hazard, finish line visible
   Geometry: the level is a grid of cells. Cell i (a beat) is B px tall, B = (goal - START - lastCell) / (beats - 1), the last cell (FIN 1000 px, BOSS 2450 px) ends at the finish.
   A cell = [calm lead-in hops] + [the beat's moves] + [plain hops] + [two gap anchors]. The gap anchors have a fixed height and an x from their own seed, so the
   next beat always starts from the same anchor: replacing one beat changes only that cell (and the x of the two gap anchors after it).
   Seeds: beat i = hash(level, i, token), gap i = hash(level, i). Wells / portals / switches / shrink use sub-seeds of the same beat.
   ====================================================================== */
const BEAT_SCRIPTS = {
  1: 'R, R, R, R, R, FIN',
  2: 'R, R, G1*, R, G1, G1, FIN',
  3: 'R, G1, R, L1*, R, L1, G1, L2, FIN',
  4: 'R, L1, R, F1*, F1, L2, R, F2+L1, FIN',
  5: 'R, G1, R, L1, F1, R, F2+G1, L3, BOSS',
  6: 'R, L1, R, M1*, M1, L1, M2, L1+M2, FIN',
  7: 'R, F1, R, S1*, S1, F1+S1, S2, F2, S2, FIN',
  8: 'R, G1, R, B1*, R, B1, L1, G1+B2, L2, B2+L1, FIN',
  9: 'R, M1, R, W1*, R, W1, L1, M2, W2+L1, L1+M2, FIN',
  10: 'R, M1, R, L1, S1, R, W1, L1+M2, S2, W2+M1, L3, S3, BOSS',
  11: 'R, L1, R, Wl1*, R, Wl1, L1, Wl2, L1+Wl2, FIN',
  12: 'R, M1, R, Wl1, M1, R, Wl2, M2, R, M2+Wl2, Wl3, R, FIN',
  13: 'R, B1, R, S1, Wl1, R, S1+Wl1, B1+Wl2, R, S2+Wl2, B2+S1, Wl3, FIN',
  14: 'R, F1, R, G1, Wl1, R, F1+Wl1, G1+Wl2, R, F2+Wl2, G2+Wl1, Wl3, FIN',
  15: 'R, L1, R, M1, S1, Wl1, R, L1+Wl1, M2+Wl1, S2+Wl2, R, L2, Wl3, BOSS',
  16: 'R, F1, R, Mi1*, R, Mi2, F2, F1+Mi1, FIN',
  17: 'R, B1, R, Mi1, W1, R, B1+W1, Mi2, R, Mi1+W2, B2+Mi1, W3, FIN',
  18: 'R, L1, R, Mi1, Wl1, R, L1+Wl1, Mi2, R, L2+Wl2, Mi2+Wl2, Wl3, FIN',
  19: 'R, S1, R, Mi1, Wl1, R, S2+Wl2, Mi1+Wl3, R, S3+Wl2, Mi2+Wl3, FIN',
  20: 'R, L1, R, M1, Mi1, Wl1, R, M2+Wl1, L2+Wl2, R, Mi2+Wl2, Mi3, Wl3, BOSS',
  21: 'R, G1, R, Sw1*, R, Sw1, Sw2, G1+Sw2, G2, FIN',
  22: 'R, L1, R, Sw1, L1, R, L1+Sw1, Sw2, L2, R, L1+Sw2, Sw3, R, FIN',
  23: 'R, F1, R, S1, Sw1, R, F1+Sw1, S2, R, F2, Sw3, F1+S1, FIN',
  24: 'R, B1, R, M1, Sw1, R, B1+Sw1, M1+Sw1, R, M2, B2+M1, Sw3, FIN',
  25: 'R, G1, R, L1, S1, R, Sw1, G1+Sw2, S2, R, L2, Sw3, BOSS'
};
const BEAT_MECH = { G: 'glass', L: 'gate', F: 'fragile', M: 'moving', S: 'spinner', B: 'boost', W: 'wind', Ga: 'wind', Wl: 'well', Mi: 'mine', Sw: 'switch', P: 'portal', Sh: 'shrink', Fg: 'fog' };
const BEAT_RE = /^(G|L|F|M|S|B|Wl|W|Mi|Sw|P|Sh|Fg|Ga)([123])$/;
const BEAT_START = 380, BEAT_FIN_LEN = 1000, BEAT_BOSS_LEN = 2450;   // start anchors / FIN cell / BOSS cell (from the start of the boss approach to the finish)
const BEAT_GAP = 200, BEAT_MINHOP = 150;                              // the two gap anchors take the top 200 px of a cell; the last plain hop before them is at least 150 px
const BEAT_COST = { hop: 259, glass: 320, gate: 305, spin: 390, mine: 330, gust: 259, sw: 520, portal: 600 };   // worst-case height of one move (px)

/* parse a script line -> [{ tok, i, kind: 'R'|'FIN'|'BOSS'|'beat', parts: [{ m, r, type }], rating, first, set }]  (throws on a bad token) */
function parseBeats(str) {
  return str.split(',').map(s => s.trim()).filter(Boolean).map((tok, i) => {
    if (tok === 'R' || tok === 'FIN' || tok === 'BOSS') return { tok, i, kind: tok, parts: [], rating: tok === 'BOSS' ? 1 : 0, first: false, set: [] };
    const first = tok.endsWith('*'), body = first ? tok.slice(0, -1) : tok;
    const parts = body.split('+').map(p => { const m = BEAT_RE.exec(p); if (!m) throw new Error('bad beat token "' + tok + '"'); return { m: m[1], r: +m[2], type: BEAT_MECH[m[1]] }; });
    return { tok, i, kind: 'beat', parts, rating: Math.max(...parts.map(p => p.r)), first, set: [...new Set(parts.map(p => p.type))].sort() };
  });
}
const beatsOn = () => !cfg.bonus && !cfg.daily && !cfg.free && cfg.n >= 1 && cfg.n <= 50 && !!BEAT_SCRIPTS[cfg.n];
let beatSt = null, beatMeta = [];

/* the moves of one mechanic at rating r (hazard moves only; the engine adds calm hops before and after). Move format = 08b-chunks.js: [move, dx, anchorType?].
   ['sw'] / ['portal'] are the switch and portal sections of 08-world.js; a well ('Wl') is put beside a hop of the beat afterwards. */
const BH = (dx, t) => ['hop', dx, t || 'std'];
const BEAT_UNITS = {
  G:  [[['glass', 100]], [['glass', 100], BH(-90), ['glass', 110]], [['glass', 110], ['glass', -90], ['glass', 100]]],
  L:  [[['gate', 40]], [['gate', 70], BH(-100), ['gate', 90]], [['gate', 100], ['gate', -100], ['gate', 80]]],
  F:  [[BH(120, 'fragile'), BH(-90)], [BH(130, 'fragile'), BH(-100, 'fragile'), BH(90)], [BH(140, 'fragile'), BH(-110, 'fragile'), BH(120, 'fragile'), BH(-80)]],
  M:  [[BH(100, 'moving'), BH(-80)], [BH(110, 'moving'), BH(-100, 'moving'), BH(90)], [BH(130, 'moving'), BH(-120, 'moving'), BH(100, 'moving'), BH(-80)]],
  S:  [[['spin', 110]], [['spin', 120], BH(-100), ['spin', 110]], [['spin', 130], ['spin', -100], BH(90)]],
  B:  [[BH(110, 'boost'), BH(-90)], [BH(110, 'boost'), BH(-130)], [BH(110, 'boost'), BH(-130), BH(110, 'boost'), BH(-90)]],
  W:  [[['gust', 110]], [['gust', 120], ['gust', -90]], [['gust', 140], ['gust', -120], ['gust', 110]]],
  Mi: [[['mine', 100]], [['mine', 100], BH(-100), ['mine', -110]], [['mine', 120], ['mine', -100], ['mine', 110]]],
  Sh: [[BH(120), BH(-90), BH(110)], [BH(120), BH(-100), BH(110), BH(-90)], [BH(130), BH(-110), BH(100), BH(-120)]],
  Fg: [[BH(100), BH(-90), BH(110)], [BH(140), BH(-90), BH(140), BH(-90)], [BH(160), BH(-120), BH(100), BH(160)]],
  Wl: [[BH(110), BH(-90), BH(110)], [BH(110), BH(-90), BH(110)], [BH(120), BH(-100), BH(110), BH(-90)]],
  Sw: [[['sw']], [['sw'], BH(90)], [['sw'], BH(90)]],
  P:  [[['portal']], [['portal'], BH(90)], [['portal'], BH(90)]]
};
BEAT_UNITS.Ga = BEAT_UNITS.W;
const moveCost = m => m[0] === 'hop' ? BEAT_COST.hop : (BEAT_COST[m[0]] || BEAT_COST.hop);
/* the moves of a beat: its parts one after the other, one calm hop between them. A part that is only a well ('Wl') adds no hops when another part gives it hops to sit beside. */
function beatUnits(parts, sep) {
  const out = [];
  parts.forEach((p, k) => {
    if (k && sep) out.push({ mv: BH(90), r: 1, p: null });
    let u = BEAT_UNITS[p.m][p.r - 1];
    if (p.m === 'Wl' && parts.length > 1) u = [];
    for (const mv of u) out.push({ mv, r: p.r, p });
  });
  return out;
}
const beatCost = us => us.reduce((s, u) => s + moveCost(u.mv), 0);

/* the table row a move is built with: the level's own row (gap, tight, gale) with every chance zeroed (the SCRIPT decides what comes), tight scaled by the rating */
function beatRow(r, first, shrink) {
  const base = levelRow(cfg.n);
  return Object.assign({}, base, {
    tight: first ? 0.02 : clamp(base.tight * [0.6, 1, 1.35][r - 1], 0.05, 0.8),
    glass: 0, fragile: 0, moving: 0, gate: 0, boost: 0, wind: 0, spinner: 0, mine: 0, shrink: shrink || 0,
    gateExtra: first ? 55 : 0, spinMul: first ? 0.75 : 1
  });
}
const beatSeed = (i, id) => hashStr('pulse-anchor:beat:' + cfg.n + ':' + i + ':' + id);
function beatSeeds(i, id) {                                 // every random stream of the builders restarts from this beat's own seed
  genRng = mulberry32(beatSeed(i, id)); wellRng = mulberry32(beatSeed(i, id + ':w')); portalRng = mulberry32(beatSeed(i, id + ':p'));
  switchRng = mulberry32(beatSeed(i, id + ':s')); twistRng = mulberry32(beatSeed(i, id + ':t'));
}
function beatInit() {
  beatSt = null; beatMeta = [];
  if (!beatsOn()) return;
  const list = parseBeats(BEAT_SCRIPTS[cfg.n]), N = list.length, last = list[N - 1];
  const lastLen = last.kind === 'BOSS' ? BEAT_BOSS_LEN : BEAT_FIN_LEN;
  beatSt = { list, N, i: 0, legacy: false, lastLen, B: (cfg.goal - BEAT_START - lastLen) / (N - 1) };
  wellSt.placed = portalSt.placed = switchSt.placed = 99;   // the old section rolls (wellSection / portalSection / switchSection) must never add a hazard of their own
}
const beatCellStart = i => -(BEAT_START + i * beatSt.B);

/* plain anchors up to y = gapTop (hops of 170-250 px; the last one keeps at least 150 px for the final hop); a gem on some hops */
function beatPad(gapTop, gemP) {
  let rem = genY - gapTop;
  while (rem > 260) {
    const h = rem > 420 ? 170 + gr() * 80 : rem / 2, x = pickX(lastGenX), y = genY - h;
    if (gr() < gemP) addGem((lastGenX + x) / 2 + grand(-30, 30), (genY + y) / 2);
    addAnchor(x, y, 'std'); genY = y; lastGenX = x; rem = genY - gapTop;
  }
  return rem;
}
/* one cell of the level */
function beatBuild(b) {
  const S = beatSt, i = S.i - 1, cellStart = beatCellStart(i), cellTop = cellStart - S.B, gapTop = cellTop + BEAT_GAP;
  beatSeeds(i, b.tok);
  const meta = { i, tok: b.tok, kind: b.kind, cellStart, cellTop, y0: genY, na0: anchors.length, nb0: barriers.length, ng0: gems.length, nz0: zones.length,
                 nw0: wells.length, np0: portals.length, ns0: switches.length, miss: [], note: '' };
  const parts = b.parts.map(p => Object.assign({}, p));
  let us = beatUnits(parts, true);
  const budget = cellStart - gapTop - BEAT_MINHOP;                                   // height the moves may use
  if (beatCost(us) > budget) us = beatUnits(parts, false);                          // no calm hop between the parts when the cell is full (not an error)
  while (beatCost(us) > budget && parts.some(p => p.r > 1)) {                        // still too tall: lower the highest rating by one
    const top = Math.max(...parts.map(p => p.r)); parts.find(p => p.r === top).r--; us = beatUnits(parts, false); meta.note = 'rating lowered';
  }
  while (beatCost(us) > budget && parts.length > 1) { meta.miss.push(parts.pop().m); us = beatUnits(parts, false); meta.note = 'part dropped'; }
  meta.cost = beatCost(us); meta.budget = budget; meta.parts = parts.map(p => p.m + p.r);
  const hasWell = parts.some(p => p.m === 'Wl'), slack = budget - meta.cost, lead = b.kind === 'beat' ? clamp(Math.floor(slack / (hasWell ? 200 : 300)), 0, 2) : 0;
  const i0 = anchors.length - 1;                                                       // the anchor the beat starts from: a well may sit beside any hop from here on
  for (let k = 0; k < lead; k++) { const x = pickX(lastGenX), y = genY - (170 + gr() * 70); addAnchor(x, y, 'std'); genY = y; lastGenX = x; }
  for (const u of us) {
    const p = u.p, first = !!(b.first && p);
    const row = beatRow(u.r, first, p && p.m === 'Sh' ? [0.2, 0.3, 0.4][u.r - 1] : 0);
    if (u.mv[0] === 'sw') {
      const base = SWITCH_PLAN[cfg.n] || { n: 1 };
      if (!trySwitch({ n: 1, dur: (base.dur || CFG.SWITCH_T) * (first ? 1.2 : [1.15, 1, 0.85][u.r - 1]) })) { meta.miss.push('Sw'); const x = pickX(lastGenX), y = genY - 200; addAnchor(x, y, 'std'); genY = y; lastGenX = x; }
    } else if (u.mv[0] === 'portal') {
      const base = PORTAL_PLAN[cfg.n] || { n: 1 };
      if (!tryPortal({ n: 1, wall: !!(first && base.wall), rise: u.r === 3 ? 330 : (base.rise || 280), minAlt: 0 })) { meta.miss.push('P'); const x = pickX(lastGenX), y = genY - 200; addAnchor(x, y, 'std'); genY = y; lastGenX = x; }
    } else playMove(u.mv, row);
  }
  for (const p of parts) if (p.m === 'Wl') {                                          // the well sits beside one hop of this beat
    const base = WELL_PLAN[cfg.n] || { n: 1 }, f = b.first ? 0.9 : [0.85, 1, 1.12][p.r - 1];
    const plan = { n: 1, K: Math.round((base.K || CFG.WELL_K) * f), off: (base.off || 95) + (b.first ? 10 : [8, 0, -6][p.r - 1]) };
    let placedW = false;                                                              // a crowded beat may need a weaker spot: retry with the well a little further from the path
    for (const extra of [0, 20, 40, 60]) if (!placedW) placedW = tryWell(Object.assign({}, plan, { off: plan.off + extra }), i0, anchors.length - 1, false);
    if (!placedW) meta.miss.push('Wl');
  }
  const rem = beatPad(gapTop, b.kind === 'R' ? 0.55 : 0.3);
  /* the gap: two plain anchors, the second at the top of the cell (x from the gap seed, so the next beat always starts in the same place) */
  const gk = mulberry32(hashStr('pulse-anchor:gap:' + cfg.n + ':' + i)), xEnd = 185 + gk() * 110, keep = genRng;
  genRng = gk;
  const x1 = clamp(lastGenX + clamp(xEnd - lastGenX, -150, 150), 85, W - 85), y1 = rem >= 110 ? gapTop : genY - 180, y2 = y1 - BEAT_GAP;
  addAnchor(x1, y1, 'std'); addGem((x1 + xEnd) / 2, (y1 + y2) / 2); addAnchor(xEnd, y2, 'std');
  genRng = keep; genY = y2; lastGenX = xEnd;
  meta.over = rem < 110; meta.y1 = genY; meta.na1 = anchors.length; meta.nb1 = barriers.length; meta.ng1 = gems.length; meta.nz1 = zones.length;
  meta.nw1 = wells.length; meta.np1 = portals.length; meta.ns1 = switches.length;
  beatMeta.push(meta);
}
/* FIN: plain anchors with a gem trail until the finish line (and the 350 px beyond it that the generator builds) */
function beatFinish(b) {
  beatSeeds(b.i, b.tok);
  const meta = { i: b.i, tok: 'FIN', kind: 'FIN', cellStart: beatCellStart(b.i), cellTop: -cfg.goal, y0: genY, na0: anchors.length, nb0: barriers.length, ng0: gems.length, nz0: zones.length, nw0: wells.length, np0: portals.length, ns0: switches.length, miss: [], note: '' };
  while (-genY < cfg.goal + 350) {
    const y = genY - (175 + gr() * 35), x = pickX(lastGenX);
    for (let k = 1; k <= 3; k++) { const t = k / 4; addGem(lastGenX + (x - lastGenX) * t + Math.sin(t * Math.PI) * 38 * (k % 2 ? 1 : -1), genY + (y - genY) * t); }
    addAnchor(x, y, 'std'); genY = y; lastGenX = x;
  }
  meta.na1 = anchors.length; meta.nb1 = barriers.length; meta.ng1 = gems.length; meta.nz1 = zones.length; meta.nw1 = wells.length; meta.np1 = portals.length; meta.ns1 = switches.length;
  beatMeta.push(meta);
}
/* called by genSegment() on levels whose script exists: builds ONE cell per call */
function beatSegment() {
  const S = beatSt, b = S.list[S.i];
  if (!b) { const y = genY - 190, x = pickX(lastGenX); addAnchor(x, y, 'std'); genY = y; lastGenX = x; return; }
  S.i++;
  if (b.kind === 'FIN') { beatFinish(b); return; }
  if (b.kind === 'BOSS') {                                       // the old boss approach: portalBoss / switchBoss / wellBoss, the pocket, the gate; plain hops only (genSegment picks CHUNKS[0] on beat levels)
    beatSeeds(b.i, 'BOSS'); S.legacy = true;
    beatMeta.push({ i: b.i, tok: 'BOSS', kind: 'BOSS', cellStart: beatCellStart(b.i), cellTop: -cfg.goal, y0: genY, miss: [], note: '' });
    genSegment(); return;
  }
  beatBuild(b);
}
