'use strict';
/* ======================================================================
   FREE MODE  -  one endless climb, no level screens.
   The course is generated while you climb, from the same hand-made chunks as the levels (08b-chunks.js), and every run
   gets its own random seed. Nothing here touches the level table, so normal levels, bonus rounds and the daily challenge
   keep their layouts (tools/layouts.js checks that).

   Difficulty by height (metres = world px / 10):
        0 - 1000   basics: plain hops only
     1000 - 1500   laser gates       (new hazard, alone: only gates + plain hops)
     1500 - 2000   rotors            (alone)
     2000 - 2500   wind              (alone)
     2500 - 3000   glass             (alone)
     3000 - 3500   mines             (alone)
     3500 +        all five mixed, difficulty still ramping up to about 5800 m, then capped
   - the first chunk of every new hazard is an easy one, and a new hazard stays on easy/medium chunks for its own stretch
   - after 3 or 4 HARD chunks (not counting easier ones in between) the next chunk is an easy plain hop
   - caps keep late play possible: Void speed <= FREE.VOID_MAX, laser tightness <= FREE.TIGHT_MAX, hard chunks <= 40%
   - everything is generated 700+ px above the top of the screen, so a hazard is always on screen before it can be reached
   Check with:  node tools/bot-free.js   (bot at 30 / 80 / 250 ms reaction delay)
   ====================================================================== */
const FREE = {
  SEQ: -2,                                    // seq value of a Free mode run (daily = -1, levels >= 0)
  BASIC_M: 1000, STEP_M: 500,
  ORDER: ['gate', 'spinner', 'wind', 'glass', 'mine'],
  RAMP_FROM_M: 300, RAMP_TO_M: 5800,          // difficulty ramps between these heights, flat afterwards
  VOID0: 38, VOID_MAX: 100, VOID_RAMP_M: 6000,// Void speed (px/s) at the start, its cap, and the height where the cap is reached
  GAP0: 188, GAP1: 206, TIGHT_MAX: 0.55,
  GATE_EXTRA_MAX: 90, GATE_EXTRA_MIN: 30, GATE_WALL: 60, GATE_ANCHOR: 85,     // extra gate width (px): generous when gates are new, never below the minimum
  GATE_EASE_M: 2500,                          // metres over which the extra width shrinks from its maximum to its minimum
  SPIN_SLOW: 0.15, SPIN_FULL: 0.75, SPIN_EASE_M: 2500,   // rotor speed factor when rotors are new, and later (never full speed)
  SPIN_SHORT: 0.4, SPIN_LONG: 0.75,                     // rotor blade length factor, same idea
  HARD_ROTOR_M: 5000,                         // hard rotor chunks (twin rotors) only appear above this height
  HARD_MAX: 0.4, MED_MAX: 0.5,                // share of hard / medium chunks, capped
  THEME_M: 1000                               // the sky changes every 1000 m
};
let freeHard = 0, freeHardGoal = 3, freeIntro = {}, freeLog = [], freeBand = 0;
let lastLatched = null;                       // the last anchor the ball held: where a revive puts it back

const freeVoid = alt => FREE.VOID0 + (FREE.VOID_MAX - FREE.VOID0) * clamp(alt / 10 / FREE.VOID_RAMP_M, 0, 1);
const freeK = alt => clamp((alt / 10 - FREE.RAMP_FROM_M) / (FREE.RAMP_TO_M - FREE.RAMP_FROM_M), 0, 1);
/* a row shaped like a level-table row, so playMove() and the Void code can use it as they are */
function freeRow(alt) {
  const k = freeK(alt), v = freeVoid(alt);
  const m = alt / 10;
  return { len: 0, gap: FREE.GAP0 + (FREE.GAP1 - FREE.GAP0) * k, tight: FREE.TIGHT_MAX * k, v0: v, v1: v,
    gateWall: FREE.GATE_WALL, gateAnchor: FREE.GATE_ANCHOR,
    gateExtra: FREE.GATE_EXTRA_MIN + (FREE.GATE_EXTRA_MAX - FREE.GATE_EXTRA_MIN) * clamp(1 - (m - FREE.BASIC_M) / FREE.GATE_EASE_M, 0, 1),
    spinMul: FREE.SPIN_SLOW + (FREE.SPIN_FULL - FREE.SPIN_SLOW) * clamp((m - FREE.BASIC_M - FREE.STEP_M) / FREE.SPIN_EASE_M, 0, 1),
    spinScale: FREE.SPIN_SHORT + (FREE.SPIN_LONG - FREE.SPIN_SHORT) * clamp((m - FREE.BASIC_M - FREE.STEP_M) / FREE.SPIN_EASE_M, 0, 1),
    glass: 0, fragile: 0, moving: 0, gate: 0, boost: 0, wind: 0, spinner: 0, mine: 0 };
}
/* which hazards may appear at this height; intro = the hazard being introduced alone, local = how far into its stretch (0..1) */
function freePhase(alt) {
  const m = alt / 10;
  if (m < FREE.BASIC_M) return { idx: -1, kinds: [], intro: null, local: 0 };
  const i = Math.floor((m - FREE.BASIC_M) / FREE.STEP_M);
  if (i < FREE.ORDER.length) return { idx: i, kinds: [FREE.ORDER[i]], intro: FREE.ORDER[i], local: ((m - FREE.BASIC_M) - i * FREE.STEP_M) / FREE.STEP_M };
  return { idx: FREE.ORDER.length, kinds: FREE.ORDER, intro: null, local: 1 };
}
function freeConfig() {
  const th = THEMES[0];
  return { seq: FREE.SEQ, free: true, bonus: false, daily: false, n: 1, goal: 1e9, seed: (Math.random() * 4294967296) >>> 0,
    hue: th.hue, theme: th, boss: false, task: null };
}
function freeReset() { freeHard = 0; freeHardGoal = 3; freeIntro = {}; freeLog = []; freeBand = 0; lastLatched = null; }

function pickFreeChunk(alt) {
  const m = alt / 10, ph = freePhase(alt);
  const of = (kind, tier) => { const l = CHUNKS.filter(c => c.kind === kind && c.tier === tier); return l[Math.floor(gr() * l.length)]; };
  let kind = 'plain', tier = 0;
  if (freeHard < freeHardGoal) {                         // otherwise: breather, an easy plain hop
    const intro = ph.intro; let forced = false;
    if (ph.kinds.length) {
      if (intro && !freeIntro[intro]) { kind = intro; forced = true; }                      // first one of a new hazard: always easy
      else if (gr() < (intro ? 0.5 : 0.6)) kind = ph.kinds[Math.floor(gr() * ph.kinds.length)];
    }
    if (kind !== 'plain') freeIntro[kind] = true;
    const easyOnly = m < 250 || forced || (!!intro && ph.local < 0.4);
    const hardP = intro ? 0 : ph.idx < 0 ? (m > 700 ? 0.1 : 0) : FREE.HARD_MAX * clamp((m - 1500) / 4500, 0, 1);
    const medP = easyOnly ? 0 : intro ? 0.35 : Math.min(FREE.MED_MAX, 0.15 + 0.35 * clamp(m / 5000, 0, 1));
    const u = gr();
    tier = easyOnly ? 0 : u < hardP ? 2 : u < hardP + medP ? 1 : 0;
    if (kind === 'spinner' && tier === 2 && m < FREE.HARD_ROTOR_M) tier = 1;      // twin rotors are the sharpest chunk: only late
  }
  if (tier === 2) freeHard++; else if (tier === 0) { freeHard = 0; freeHardGoal = 3 + (gr() < 0.5 ? 1 : 0); }
  return of(kind, tier);
}
/* remember where each chunk sits, so a test can say which chunk a run ended in */
function freeNote(chunk, y0, y1, nb) {
  for (let i = nb; i < barriers.length; i++) barriers[i].chunk = chunk.id;
  freeLog.push({ id: chunk.id, kind: chunk.kind, tier: chunk.tier, y0, y1 });
  if (freeLog.length > 120) freeLog.shift();
}
/* every 1000 m: new sky and a milestone */
function freeTick() {
  const band = Math.floor(-P.bestY / 10 / FREE.THEME_M);
  if (band === freeBand) return;
  freeBand = band;
  if (band <= 0) return;
  cfg.theme = THEMES[band % THEMES.length]; cfg.hue = cfg.theme.hue;
  flash = Math.max(flash, 0.22); flashCol = '255,255,255';
  pop(W / 2, P.y - 110, (band * FREE.THEME_M).toLocaleString() + ' M', '#ffe27a', 24, true);
  Snd.starEarn(); updateSide();
}
