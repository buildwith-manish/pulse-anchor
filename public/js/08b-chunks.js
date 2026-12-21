'use strict';
/* ======================================================================
   HAND-MADE CHUNKS  -  the generator picks these using the level table.
   A chunk is a list of moves; every move ends on an anchor, so any chunk joins any other.
     [move, dx, anchorType?]
       move  'hop' | 'glass' | 'gate' | 'spin' | 'gust' (hop with wind)
       dx    sideways distance, + toward the middle of the lane, - toward the near wall
       type  omit to let the table's anchor chances decide
   Check a new chunk with:  node tools/bot.js --chunks
   ====================================================================== */
const TIERS = ['easy', 'medium', 'hard'];
const C = (id, kind, tier, ...moves) => ({ id, kind, tier: TIERS.indexOf(tier), moves });
const CHUNKS = [
  C('single hop',            'plain',   'easy',   ['hop', 130]),
  C('zigzag',                'plain',   'medium', ['hop', 140], ['hop', -90]),
  C('long zigzag',           'plain',   'hard',   ['hop', 160], ['hop', -120], ['hop', 100]),

  C('glass door',            'glass',   'easy',   ['glass', 100]),
  C('two anchors then glass','glass',   'medium', ['hop', 120], ['hop', -80], ['glass', 110]),
  C('double glass',          'glass',   'hard',   ['glass', 110], ['glass', -90]),

  C('open gate',             'gate',    'easy',   ['gate', 40]),
  C('swing-wide gate',       'gate',    'medium', ['hop', -100], ['gate', 110]),
  C('gate switchback',       'gate',    'hard',   ['gate', 100], ['gate', -100]),

  C('far-side gate',           'gate',    'easy',   ['gate', -40]),
  C('hop then gate',           'gate',    'medium', ['hop', 100], ['gate', -110]),
  C('gate, rest, gate',        'gate',    'hard',   ['gate', 70], ['hop', -100], ['gate', 90]),

  C('lone rotor',            'spinner', 'easy',   ['spin', 110]),
  C('hop into rotor',        'spinner', 'medium', ['hop', 110], ['spin', 120]),
  C('twin rotors',           'spinner', 'hard',   ['spin', 130], ['spin', -100]),

  C('one amber',             'fragile', 'easy',   ['hop', 120, 'fragile'], ['hop', -90, 'std']),
  C('amber pair',            'fragile', 'medium', ['hop', 130, 'fragile'], ['hop', -100, 'fragile'], ['hop', 90, 'std']),
  C('amber ladder',          'fragile', 'hard',   ['hop', 140, 'fragile'], ['hop', -110, 'fragile'], ['hop', 120, 'fragile'], ['hop', -80, 'std']),

  C('one slider',            'moving',  'easy',   ['hop', 100, 'moving'], ['hop', -80, 'std']),
  C('slider pair',           'moving',  'medium', ['hop', 110, 'moving'], ['hop', -100, 'moving']),
  C('slider ladder',         'moving',  'hard',   ['hop', 130, 'moving'], ['hop', -120, 'moving'], ['hop', 100, 'moving']),

  C('boost step',            'boost',   'easy',   ['hop', 110, 'boost']),
  C('boost and leap',        'boost',   'medium', ['hop', 110, 'boost'], ['hop', -130, 'std']),

  C('light gust',            'wind',    'easy',   ['gust', 110]),
  C('gust pair',             'wind',    'medium', ['gust', 120], ['gust', -90]),
  C('crosswinds',            'wind',    'hard',   ['gust', 140], ['gust', -120], ['gust', 110]),

  C('lone mine',             'mine',    'easy',   ['mine', 100]),
  C('hop into mine',         'mine',    'medium', ['hop', 110], ['mine', -110]),
  C('mine pair',             'mine',    'hard',   ['mine', 120], ['mine', -100])
];
const MOVE_H = { glass: 320, gate: 305, gateM: 335, spin: 390, mine: 330 };      // hop height comes from the table (row.gap)
let forceChunk = null;                                    // testing only (tools/bot.js --chunks)
const chunkHeight = (c, row) => c.moves.reduce((h, m) => h + (MOVE_H[m[0]] || row.gap + 45), 0);

/* roll the table's chances to decide what kind of chunk comes next, then how hard a one */
function pickChunk(row, allowHazard) {
  let kind = 'plain';
  if (allowHazard) {
    const r = gr(), r2 = gr();
    if (r < row.gate) kind = 'gate'; else if (r < row.gate + row.glass) kind = 'glass'; else if (r < row.gate + row.glass + row.spinner) kind = 'spinner';
    else if (r2 < row.fragile) kind = 'fragile'; else if (r2 < row.fragile + row.moving) kind = 'moving';
    else if (r2 < row.fragile + row.moving + row.wind) kind = 'wind'; else if (r2 < row.fragile + row.moving + row.wind + row.boost) kind = 'boost';
    else if (r2 < row.fragile + row.moving + row.wind + row.boost + row.mine) kind = 'mine';
  }
  const u = gr(), hard = Math.max(0, row.tight - 0.25) * 0.8, med = 0.1 + row.tight * 0.6;
  let tier = u < hard ? 2 : u < hard + med ? 1 : 0;
  const intro = introFor(cfg);                         // the daily keeps the intro levels of the old table (DAILY_INTRO), so its layouts never change
  if (intro.includes(kind) || (kind === 'wind' && intro.includes('gale'))) tier = 0;        // the level that introduces a hazard uses easy chunks (doubled wind: easy gusts)
  const same = CHUNKS.filter(c => c.kind === kind);
  const fits = same.filter(c => c.tier === tier);          // variants take turns by height: same level, same layout
  return fits.length ? fits[Math.floor(Math.abs(genY) / 100) % fits.length] : same[same.length - 1];
}

function playMove([move, dx, type], row) {
  const dir = lastGenX < W / 2 ? 1 : -1, x = clamp(lastGenX + dir * dx, 85, W - 85);
  const y = genY - (MOVE_H[move] || row.gap + gr() * 45), mid = (lastGenX + x) / 2;
  const tr = gr(), tb = gr(), alt = -genY;
  if (move !== 'hop' && move !== 'gust') { const bl = anchors[anchors.length - 1]; if (bl && bl.type === 'shrink') bl.type = 'std'; }   // a hazard right above: the anchor below it never melts (Ascent 2 only: no old level has a shrinking anchor)
  if (!type) type = alt > 300 && tr < row.fragile ? 'fragile' : alt > 600 && tr >= row.fragile && tr < row.fragile + row.moving ? 'moving' : alt > 400 && tb < row.boost ? 'boost' : 'std';
  if (move === 'glass') {
    const w = 120 + gr() * 50, cx = clamp(mid, w / 2 + 16, W - w / 2 - 16);
    barriers.push({ kind: 'glass', x: cx - w / 2, y: genY - 173, w, h: 16, alive: true });
    addGem(cx, genY - 165);
    if (featAlt.glass === undefined) featAlt.glass = alt;
  } else if (move === 'spin') {
    const below = anchors[anchors.length - 1];          // the player swings from here while the rotor passes: an amber fuse (1.2 s) leaves no time to wait for a gap
    if (below && below.type === 'fragile') below.type = 'std';
    const len = (CFG.SPIN_LEN + row.tight * 14) * (row.spinScale || 1), cy = genY - 210, cx = clamp(mid, len + 24, W - len - 24);
    barriers.push({ kind: 'spinner', cx, cy, y: cy, h: 0, len, w: (gr() < 0.5 ? -1 : 1) * (1.0 + row.tight * 0.8) * (row.spinMul || 1), ph: grand(0, TAU), ang: 0, minD: 1e9, armT: -1 });
    addGem(cx + (cx < W / 2 ? 1 : -1) * (len + 26), cy - 30);
    if (featAlt.spinner === undefined) featAlt.spinner = alt;
  } else if (move === 'mine') {
    /* a spiked orb that drifts sideways across the middle of the hop; there is always room to go around it */
    const amp = 52 + row.tight * 34, cy = genY - 165, cx = clamp(mid, amp + 40, W - amp - 40);
    const mspd = 1.1 + row.tight * 0.6, mph = grand(0, TAU);
    barriers.push({ kind: 'mine', cx: cx + Math.sin(time * mspd + mph) * amp, baseCx: cx, cy, y: cy, h: 0, r: CFG.MINE_R, amp, spd: mspd, ph: mph, alive: true });
    addGem(cx + (gr() < 0.5 ? -1 : 1) * (amp + 34), cy - 20);
    if (featAlt.mine === undefined) featAlt.mine = alt;
  } else if (move === 'gate' || move === 'gateM') {                  // gateM: the move of a moving gate (170 below the line, 165 above)
    const gy = genY - (move === 'gateM' ? 170 : 180), gap = Math.max(125, 175 - row.tight * 45) + gateEase(cfg.n, alt) + (row.gateExtra || 0);
    /* Free mode only (row.gateWall, row.gateAnchor): a gap edge that would sit just inside a wall is pushed out to the wall (the gap only gets wider on that side),
       so the ball can never be pinched between a wall and a laser while swinging round a wall-side anchor */
    const amp = row.tight > 0.35 ? 32 : 0;
    let gx = x, gw = gap;
    if (row.gateWall) {
      let L = Math.min(x - gap / 2, lastGenX - row.gateAnchor - amp), R = Math.max(x + gap / 2, lastGenX + row.gateAnchor + amp);   // the anchor the ball swings from stays well inside the gap (its swing tops out at the gate line)
      const nearL = L < row.gateWall, nearR = R > W - row.gateWall;        // both near: only the nearer wall opens up, so a gate always keeps a laser
      if (nearL && (!nearR || L <= W - R)) L = -10 - amp; else if (nearR) R = W + 10 + amp;
      gx = (L + R) / 2; gw = R - L;
    }
    barriers.push({ kind: 'gate', y: gy, baseCx: gx, cx: gx, gap: gw, amp, spd: 1.2, ph: grand(0, TAU), side: 0, armT: -1 });
    addGem(gx, gy); type = 'std';
    if (featAlt.gate === undefined) featAlt.gate = alt;
  } else {
    if (move === 'gust') {
      const z = { y0: y - 40, y1: genY + 10, dir: gr() < 0.5 ? -1 : 1, seed: gr() * 10 };
      if (row.gale > 0 && twistOn()) z.k = row.gale;                 // Ascent 2, doubled wind: flightStep() and the planner already read z.k (no old zone has the field)
      zones.push(z);
      if (featAlt.wind === undefined) featAlt.wind = alt;
      if (z.k > 1 && featAlt.gale === undefined && introducedAt(cfg.n).includes('gale')) featAlt.gale = alt;     // the NEW banner: the intro level only
    }
    if (gr() < 0.65) addGem(mid + grand(-35, 35), (genY + y) / 2);
  }
  type = twistAnchorType(type, move, row, alt);          // Ascent 2: some plain anchors are shrinking ones (own RNG; a no-op on every other level)
  addAnchor(x, y, type);
  if (type !== 'std' && featAlt[type] === undefined) featAlt[type] = alt;
  genY = y; lastGenX = x;
}
