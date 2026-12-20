'use strict';
/* ======================================================================
   8. WORLD / STATE  (canvas sizing, sprites, level config, generation, particles)
   ====================================================================== */
const W = CFG.W;
const MAX_TETHER = CFG.MAX_TETHER, G_FREE = CFG.G_FREE, G_SWING = CFG.G_SWING;
const BUFFER_T = CFG.BUFFER_T, OD_T = CFG.OD_T, CHARGE_RATE = CFG.CHARGE_RATE, OD_TIME = CFG.OD_TIME;
const FRAGILE_T = CFG.FRAGILE_T, MIN_ORBIT = CFG.MIN_ORBIT, MAX_ORBIT = CFG.MAX_ORBIT, MAX_FLY = CFG.MAX_FLY;
const ORBIT_BOOST = CFG.ORBIT_BOOST, HITSTOP = CFG.HITSTOP;
const MAX_LIVES = CFG.MAX_LIVES, BONUS_TIME = CFG.BONUS_TIME, LEVELS_PER_BONUS = CFG.LEVELS_PER_BONUS, TOTAL_STAGES = CFG.TOTAL_STAGES;
const EST_PXS = CFG.EST_PXS;

/* ---------- Canvas sizing (safe-area aware: the canvas glues to the real viewport) ---------- */
let VW = 0, VH = 0, dpr = 1, baseScale = 1;
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, Q.dprCap());   // High 2, Low 1.25 (see 04-quality.js)
  VW = window.innerWidth; VH = window.innerHeight;
  canvas.width = Math.round(VW * dpr); canvas.height = Math.round(VH * dpr);
  baseScale = Math.min(VW / W, VH / 800);
  /* wide frames (desktop, portal iframe): tell the CSS where the lane is so the HUD can sit over it and side panels can use the spare room.
     Presentation only: baseScale, the lane width and the visible height above are untouched. */
  const laneW = W * baseScale, side = (VW - laneW) / 2, wide = laneW >= 340 && side >= 24;
  document.documentElement.style.setProperty('--lx', (wide ? Math.round(side) : 0) + 'px');
  document.documentElement.style.setProperty('--ps', clamp(VH / 720, 1, 1.5).toFixed(2));   // side panels grow on big screens
  document.body.classList.toggle('sides', wide && side >= 190);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 120));
resize();

/* ---------- Glow sprites ---------- */
const hexA = (h, a) => { const n = parseInt(h.slice(1), 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; };
const glowCache = {};
function glowSprite(color) {
  if (glowCache[color]) return glowCache[color];
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, hexA(color, 1)); gr.addColorStop(0.22, hexA(color, 0.55));
  gr.addColorStop(0.55, hexA(color, 0.14)); gr.addColorStop(1, hexA(color, 0));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return glowCache[color] = c;
}
/* glow respects the quality setting: Low = softer, low quality (fewer pixels per glow) */
function glow(color, x, y, r, a) {
  const gk = Q.profile.glow ? 1 : 0.55;
  ctx.globalAlpha = (a === undefined ? 1 : a) * Q.glow * gk;
  ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
}

/* anchor colours by type (green boost anchors arrive at level 6) */
const ANCHOR_COL = { std: '#22e6ff', fragile: '#ffb020', moving: '#b45cff', boost: '#3dff9a', shrink: '#ff7ad9' };   // shrink (pink): Ascent 2 only
const anchorCol = a => ANCHOR_COL[a.type] || ANCHOR_COL.std;

/* ---------- Game state ---------- */
let lastDeath = "";
let state = 'menu';            // menu | playing | dead | paused | finish | clear | map
let time = 0, shake = 0, hitStop = 0, flash = 0, flashCol = '255,40,70', wallFlash = 0, deadT = 0, gameOverShown = false;
let anchors = [], barriers = [], gems = [], parts = [], pops = [];
/* Particles, rings and floating texts live in pools: parts[0..partN) and pops[0..popN) are the live ones, anything after that is a spare
   object waiting for reuse. Nothing is allocated per particle once the pool has grown to its peak (maxParts + a few rings).
   The live order is exactly what the old push / swap-remove arrays gave (draw order is unchanged). Reset = partN = popN = 0. */
let partN = 0, popN = 0;
function newPart() {
  if (partN < parts.length) return parts[partN++];
  const p = { x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 0, size: 0, color: '#fff', kind: 'spark', rot: 0, vr: 0, g: 0 };
  parts.push(p); partN++; return p;
}
function newPop() {
  if (popN < pops.length) return pops[popN++];
  const p = { x: 0, y: 0, text: '', color: '#fff', size: 0, life: 0, max: 0, aux: false };
  pops.push(p); popN++; return p;
}
/* order-preserving removal (the texts overlap in order, like the old splice) */
function dropPop(i) { const o = pops[i]; for (let j = i; j < popN - 1; j++) pops[j] = pops[j + 1]; pops[popN - 1] = o; popN--; o.text = ''; }
let genY = 0, lastGenX = W / 2, voidY = 800, camY = 0, zoom = 1;
let score = 0, combo = 0, peakMult = 1, runShards = 0, revived = false, held = false;
let awaitPress = false;     // resumed while on an anchor: the world waits (frozen) for the player's next fresh press
let lastAnchor = null, lastAnchorT = -9, lastTs = performance.now();
let deathsThisLevel = 0, laserHits = 0;          // no-hit star tracking (reset in startRun)
let boss = null;                                 // boss gate object for the current level (null if none)
let warnPulse = 0;                               // boss warning glow timer
let zones = [];                                  // wind zones (free-flight sideways push)
let wells = [];                                  // gravity wells { x, y, R, core, K, seed }: pull the ball in free flight only; the core kills (new levels only, empty = old behaviour)
let portals = [];                                // portal pairs { a:{x,y}, b:{x,y}, R, seed }: free flight only, in one ring and out of the other with the same velocity (new levels only, empty = old behaviour)
let switches = [];                               // switches { x, y, gateIds, duration, timer, seed, ft }: touch (swinging or flying) turns the linked gate(s) off for `duration` s of game time (new levels only, empty = old behaviour)
let lv = { peak: 1, shards: 0, glass: 0, od: 0, voidEsc: 0, skim: 0, done: false };   // per-level goal tracking
let slowT = 0, nearT = 99, voidScare = false;    // near-miss slow motion / cooldown / "the Void got close" flag
let refBest = 0, heightPassed = false;           // best height from earlier runs (glowing line) + "passed it" flag

const mult = () => Math.min(10, 1 + combo);

/* ---------- Levels / lives / bonus rounds / themes ---------- */
/* ---------- Small per-level goals (a reason to replay cleared levels) ---------- */
const TASK_ORDER = ['combo', 'shards', 'glass', 'od', 'void', 'skim'];
function levelTask(n) {
  let type = TASK_ORDER[(n - 1) % TASK_ORDER.length];
  const row = levelRow(n);                              // never ask for a hazard the level doesn't have
  if (type === 'glass' && !row.glass) type = 'combo';
  if (type === 'skim' && !(row.gate || row.spinner || n % CFG.BOSS_EVERY === 0)) type = 'od';
  const walls = typeof beatGlassWalls === 'function' ? beatGlassWalls(n) : null;                       // levels with a beat script: the glass goal can only ask for as many walls as the script places
  if (type === 'glass' && walls !== null && walls < 3) type = 'combo';
  const k = Math.floor((n - 1) / 6);
  switch (type) {
    case 'combo':  { const t = Math.min(8, 3 + Math.floor((n - 1) / 3)); return { type, target: t, text: 'Reach x' + t + ' combo' }; }
    case 'shards': { const t = Math.min(40, Math.round(Math.min(30, 8 + 2 * n) * lenScale(n)));  /* scales with the level length (Level beats task) */ return { type, target: t, text: 'Collect ' + t + ' shards' }; }
    case 'glass':  { const t = Math.min(5, 3 + k, walls === null ? 9 : walls); return { type, target: t, text: 'Smash ' + t + ' glass walls' }; }
    case 'od':     { const t = Math.min(10, 4 + Math.floor(n / 2)); return { type, target: t, text: 'Land ' + t + ' Overdrive launches' }; }
    case 'void':   { const t = n < 12 ? 2 : 3; return { type, target: t, text: 'Escape the Void ' + t + ' times' }; }
    default:       { const t = Math.min(4, 2 + Math.floor(k / 1)); return { type, target: t, text: 'Skim ' + t + ' lasers' }; }
  }
}
function taskProgress(t) {
  if (!t) return 0;
  switch (t.type) {
    case 'combo': return lv.peak; case 'shards': return lv.shards; case 'glass': return lv.glass;
    case 'od': return lv.od; case 'void': return lv.voidEsc; default: return lv.skim;
  }
}

/* ---------- Daily challenge: one fixed layout per local day ---------- */
function dailyConfig() {
  const key = localDateKey(new Date()), h = hashStr('pulse-anchor:' + key);
  const n = 4 + (h % 8), theme = THEMES[(h >>> 8) % THEMES.length];     // level feel 4..11: hazards + the odd surprise
  return {
    seq: -1, daily: true, dailyKey: key, seed: h, bonus: false, n, goal: 7500 + ((h >>> 16) % 5) * 500,
    hue: theme.hue, theme, boss: n % CFG.BOSS_EVERY === 0, task: null
  };
}

function levelConfig(seq) {
  const bonus = (seq + 1) % (LEVELS_PER_BONUS + 1) === 0;
  const n = seq + 1 - Math.floor((seq + 1) / (LEVELS_PER_BONUS + 1));   // levels so far (bonus rounds excluded)
  if (bonus) return { seq, bonus: true, n, time: BONUS_TIME, hue: BONUS_THEME.hue, goal: 0, theme: BONUS_THEME, boss: false };
  const themeIdx = (n - 1) % THEMES.length;   // level 1..6 -> theme 0..5, then repeats
  return {
    seq, bonus: false, n, goal: levelRow(n).len,
    hue: THEMES[themeIdx].hue, theme: THEMES[themeIdx], boss: n % CFG.BOSS_EVERY === 0, task: levelTask(n)
  };
}
let seq = 0, cfg = levelConfig(0), lives = MAX_LIVES, bonusLeft = 0, banked = 0, levelShards0 = 0, pendingClear = false;
let featAlt = {}, featShown = {}, segCount = 0, mode = 'normal', modeLeft = 0, selSeq = 0;

const P = { x: W / 2, y: 0, vx: 0, vy: 0, r: 9, anchor: null, R: 0, Rt: 0, dir: 1, charge: 0, od: 0, buffer: 0,
            bestY: 0, target: null, pinged: false, pcd: 0, hop: 0, pin: 0 };   // pcd: portal cooldown (s), hop: set by flightStep() when the ball just used a portal (1 + 2 * pair + entered side), cleared by step()

const stars = [];
for (let i = 0; i < 110; i++) stars.push({ x: Math.random(), y: Math.random(), z: 0.1 + Math.random() * 0.6, s: 1 + Math.random() * 1.6, a: 0.3 + Math.random() * 0.7, tw: 1 + Math.random() * 3 });

const viewH = () => VH / (baseScale * zoom);

/* ---------- World generation ---------- */
function addAnchor(x, y, type) {
  const a = { x, y, baseX: x, type, r: 13, phase: gr() * TAU, amp: 0, spd: 0, vx: 0, dx: 0, dead: false, crack: 0, latched: false, seed: gr() * 10 };
  if (type === 'moving') {
    a.amp = 55 + gr() * 40; a.spd = 0.9 + gr() * 0.7;
    a.baseX = clamp(x, a.amp + 50, W - a.amp - 50); a.x = a.baseX + Math.sin(a.phase) * a.amp;
  }
  if (type === 'shrink') { a.fuse = shrinkFuse(); a.sk = 0; }   // fuse: seconds the ball can hold it; sk: how far it has shrunk, 0..1 (drawing only). Ascent 2 only: no other anchor gets these fields
  anchors.push(a); return a;
}
/* ---------- Ascent 2 twists (levels whose table row has shrink / fog / gale > 0; never bonus, daily or Free mode) ----------
   shrink: some plain hop anchors are shrinking anchors (type 'shrink'): while the ball holds one it shrinks, and when `fuse` seconds are up it has
           vanished (dead) and the ball is let go. Latching again starts a new count, like the amber anchor, so grab / hold / release rules are untouched.
   fog:    render only (drawFog), nothing in the simulation. gale: doubled wind (z.k), set where the wind zones are made (08b-chunks.js).
   They use their own seeded RNG (twistRng), never gr(): the generation order of every other layout is untouched. */
let twistRng = () => 0.5;
function twistInit() { twistRng = mulberry32(hashStr('pulse-anchor:twist:' + cfg.n)); }
const twistOn = () => !(cfg.bonus || cfg.daily || cfg.free);
const shrinkFuse = () => { const p = typeof SHRINK_PLAN !== 'undefined' && SHRINK_PLAN[cfg.n]; return (p && p.t) || CFG.SHRINK_T; };
/* the type for the anchor a plain hop is about to make: sometimes 'shrink'. One twistRng roll per candidate hop, whatever the map looks like.
   Never two in a row (a normal anchor always follows), only the plain anchors of a hop / gust move (never under a hazard move: see playMove). */
function twistAnchorType(type, move, row, alt) {
  if (!(row.shrink > 0) || !twistOn() || type !== 'std' || (move !== 'hop' && move !== 'gust')) return type;
  const roll = twistRng(), prev = anchors[anchors.length - 1];
  if (alt < 300 || (prev && prev.type === 'shrink') || roll >= row.shrink) return type;
  return 'shrink';
}
/* a fog radius (px) for this level, 0 = clear. Never below CFG.FOG_MIN. */
const fogRadius = () => (!twistOn() || !(levelRow(cfg.n).fog > 0)) ? 0 : Math.max(CFG.FOG_MIN, levelRow(cfg.n).fog);
/* ---------- Gravity well placement (levels whose table row has well > 0; never bonus, daily or Free mode) ----------
   Uses its own seeded RNG (wellRng), never gr(): the generation order of every other layout is untouched.
   A well sits BESIDE a hop (sideways of the line between two anchors), never on an anchor, a barrier or another well. */
let wellRng = () => 0.5, wellSt = { placed: 0, sec: null, bossDone: false };
function wellInit() { wellRng = mulberry32(hashStr('pulse-anchor:wells:' + cfg.n)); wellSt = { placed: 0, sec: null, bossDone: false }; }
const wellPlan = () => (cfg.bonus || cfg.daily || cfg.free || !(levelRow(cfg.n).well > 0)) ? null : (WELL_PLAN[cfg.n] || { n: 1 });
/* is (x, y) a fair place for a well core? */
function wellClear(x, y, plan) {
  if (x < 70 || x > W - 70) return false;
  for (const a of anchors) {                                                  // moving anchors: distance to the whole slide range
    const dx = Math.max(0, Math.abs(x - a.baseX) - a.amp);
    if (Math.hypot(dx, a.y - y) < 115) return false;
  }
  for (const b of barriers) {
    if (b.kind === 'gate') { if (Math.abs(b.y - y) < 80) return false; }
    else if (b.kind === 'spinner') { if (Math.hypot(b.cx - x, b.cy - y) < b.len + 70) return false; }
    else if (b.kind === 'mine') { if (Math.hypot(Math.max(0, Math.abs(x - b.baseCx) - b.amp), b.cy - y) < 110) return false; }
    else if (b.kind === 'glass') { if (Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h)) < 75) return false; }
  }
  for (const w of wells) if (Math.hypot(w.x - x, w.y - y) < 500) return false;
  for (const p of portals) { if (Math.hypot(p.a.x - x, p.a.y - y) < CFG.WELL_R + 90 || Math.hypot(p.b.x - x, p.b.y - y) < CFG.WELL_R + 90) return false; }   // never in a ring's way (portal levels only)
  for (const sw of switches) if (Math.hypot(sw.x - x, sw.y - y) < 90) return false;                                                   // never on a switch (switch levels only)
  if (boss && (plan.boss ? y > boss.y - 380 && y < boss.y + 380 : Math.abs(y - boss.y) < 430 + 150)) return false;   // the pocket around the gate stays free of wells
  return true;
}
/* put a well beside one hop of anchors[i0..i1] (random order, or last hop first); true when placed */
function tryWell(plan, i0, i1, lastFirst) {
  const hops = [];
  for (let i = i0; i < i1; i++) hops.push(i);
  if (lastFirst) hops.reverse();
  else for (let k = hops.length - 1; k > 0; k--) { const j = Math.floor(wellRng() * (k + 1)); const t = hops[k]; hops[k] = hops[j]; hops[j] = t; }
  const off = plan.off || 95;
  for (const i of hops) {
    const A = anchors[i], B = anchors[i + 1], mx = (A.baseX + B.baseX) / 2, my = (A.y + B.y) / 2, s = wellRng() < 0.5 ? -1 : 1;
    for (const side of [s, -s]) {
      const x = mx + side * off;
      if (!wellClear(x, my, plan)) continue;
      addWell(x, my, { K: plan.K });
      if (featAlt.well === undefined && introducedAt(cfg.n).includes('well')) featAlt.well = -my;     // the NEW banner: the intro level only
      return true;
    }
  }
  return false;
}
/* called after every normal section: roll the table's chance once per eligible section (wells still to place, altitude window, not crowded); a late section forces the rest */
function wellSection(row, i0, crowded) {
  const plan = wellPlan();
  if (!plan) return;
  if (plan.boss) { if (!crowded) wellSt.sec = { i0, i1: anchors.length - 1 }; return; }     // boss level: placed by wellBoss() before the gate pocket
  const alt = -genY;
  if (wellSt.placed >= plan.n || alt < 700 || alt > cfg.goal - 1100 || crowded || inBossZone(genY)) return;
  const roll = wellRng();
  if (roll < row.well || alt > cfg.goal * (0.32 + 0.26 * wellSt.placed)) { if (tryWell(plan, i0, anchors.length - 1, false)) wellSt.placed++; }
}
/* boss level: one well beside the last hop of the last normal section before the boss gate pocket */
function wellBoss() {
  const plan = wellPlan();
  if (!plan || !plan.boss || wellSt.bossDone || !wellSt.sec) return;
  wellSt.bossDone = true;
  if (tryWell(plan, wellSt.sec.i0, wellSt.sec.i1, true)) wellSt.placed++;
}
/* A gravity well. Static. Uses no random numbers (generation order of every existing level is untouched); `seed` only de-syncs the look. */
function addWell(x, y, o) {
  o = o || {};
  const w = { x, y, R: o.R || CFG.WELL_R, core: o.core || CFG.WELL_CORE, K: o.K || CFG.WELL_K, seed: wells.length * 1.7 + 0.3 };
  wells.push(w); return w;
}
/* ---------- Portals ----------
   Their own seeded RNG (portalRng), never gr(): the generation order of every other layout is untouched. portalInit() re-seeds it per level. */
let portalRng = mulberry32(hashStr('pulse-anchor:portals:0')), portalSt = { placed: 0, bossDone: false };
function portalInit() { portalRng = mulberry32(hashStr('pulse-anchor:portals:' + cfg.n)); portalSt = { placed: 0, bossDone: false }; }
/* A portal pair. Static. `seed` (from the portal RNG) only de-syncs the shimmer / pulse of this pair from the others. */
function addPortal(ax, ay, bx, by, o) {
  o = o || {};
  const p = { a: { x: ax, y: ay }, b: { x: bx, y: by }, R: o.R || CFG.PORTAL_R, seed: portalRng() * TAU, ft: -9, fs: 0 };   // ft / fs: when and from which side the ball last used this pair (effects only)
  portals.push(p); return p;
}
/* Placement (levels whose table row has portal > 0; never bonus, daily or Free mode). A pair is built as ONE section on top of the last
   anchor L: the entry ring E where the next anchor would normally be (about 160 px up, to one side), the exit ring X some 280 px higher
   and mirrored sideways (so the jump is obvious and X is on screen while L is held: the viewport shows at least 520 px above the ball),
   and a CATCH ANCHOR C just above X, well inside grab reach (MAX_TETHER 260) of the exit. No other anchor lies between E and X, so the
   rings are the way up. plan.wall: a full-width laser wall just above E, so the rings are the only way (the intro). plan.lateral: the
   boss twist, the rings are side by side (the exit is on the far side of the gate approach). All numbers come from portalRng; the
   anchors are made with addAnchor() but with portalRng swapped in for gr(), so the shared generation stream is never touched. */
const portalPlan = () => (cfg.bonus || cfg.daily || cfg.free || !(levelRow(cfg.n).portal > 0)) ? null : (PORTAL_PLAN[cfg.n] || { n: 1 });
/* is (x, y) a fair spot for something of radius rad (a ring or the catch anchor)? */
function portalClear(x, y, rad) {
  if (x < rad + 40 || x > W - rad - 40) return false;
  for (const a of anchors) { const dx = Math.max(0, Math.abs(x - a.baseX) - a.amp); if (Math.hypot(dx, a.y - y) < rad + 60) return false; }
  for (const b of barriers) {
    if (b.kind === 'gate') { if (Math.abs(b.y - y) < rad + 70) return false; }
    else if (b.kind === 'spinner') { if (Math.hypot(b.cx - x, b.cy - y) < b.len + rad + 40) return false; }
    else if (b.kind === 'mine') { if (Math.hypot(Math.max(0, Math.abs(x - b.baseCx) - b.amp), b.cy - y) < rad + 80) return false; }
    else if (b.kind === 'glass') { if (Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h)) < rad + 50) return false; }
  }
  for (const w of wells) if (Math.hypot(w.x - x, w.y - y) < w.R + rad + 30) return false;      // never inside a well's pull
  for (const p of portals) { if (Math.hypot(p.a.x - x, p.a.y - y) < 220 || Math.hypot(p.b.x - x, p.b.y - y) < 220) return false; }
  for (const sw of switches) if (Math.hypot(sw.x - x, sw.y - y) < rad + 70) return false;      // switch levels only
  return true;
}
function tryPortal(plan) {
  const R = CFG.PORTAL_R, y0 = genY, x0 = lastGenX, s0 = portalRng() < 0.5 ? -1 : 1;
  for (let k = 0; k < 6; k++) {
    const side = k % 2 ? -s0 : s0;
    const ey = y0 - (plan.entryDy || 160) - portalRng() * 20;
    let ex = clamp(x0 + side * (65 + portalRng() * 70), 100, W - 100);
    if (Math.abs(ex - x0) < 50) ex = clamp(x0 - side * 90, 100, W - 100);
    const rise = (plan.rise || 280) + portalRng() * 20;
    const lat = plan.lateral || plan.boss, xy = ey - (lat ? 40 + portalRng() * 30 : rise);
    let xx = lat ? (ex < W / 2 ? W - 105 - portalRng() * 25 : 105 + portalRng() * 25) : clamp(W - ex + (portalRng() - 0.5) * 70, 100, W - 100);
    if (Math.abs(xx - ex) < (lat ? 200 : 110)) xx = ex < W / 2 ? Math.min(W - 100, ex + 150) : Math.max(100, ex - 150);
    const dirx = xx >= ex ? 1 : -1, cx = clamp(xx + dirx * (30 + portalRng() * 40), 95, W - 95), cy = xy - 95 - portalRng() * 25;
    const wy = (y0 + cy) / 2;                    // the wall: midway between L and C, so more than 260 px from both (relocate() clears hazards within 260 px of a respawn point: the wall must survive a death)
    if (!portalClear(ex, ey, R) || !portalClear(xx, xy, R) || !portalClear(cx, cy, 30)) continue;
    if (boss && cy < boss.y + 340) continue;      // the catch anchor never sits near the boss beams
    if (plan.wall && (Math.abs(wy - y0) < 265 || Math.abs(wy - cy) < 265 || barriers.some(b => b.kind === 'gate' && Math.abs(b.y - wy) < 150))) continue;
    addPortal(ex, ey, xx, xy);
    if (plan.wall) barriers.push({ kind: 'gate', y: wy, baseCx: W / 2, cx: W / 2, gap: 0, amp: 0, spd: 0, ph: 0, side: 0, armT: -1 });   // full-width laser wall: no gap, no motion
    const keep = genRng; genRng = portalRng;
    addAnchor(cx, cy, 'std');
    genRng = keep;
    if (featAlt.portal === undefined && introducedAt(cfg.n).includes('portal')) featAlt.portal = -ey;   // the NEW banner: the intro level only
    genY = cy; lastGenX = cx;
    return true;
  }
  return false;
}
/* called after every normal section (like wellSection): roll the table's chance once per eligible section; a late section forces the pair */
function portalSection(row, crowded) {
  const plan = portalPlan();
  if (!plan || plan.boss) return;
  const alt = -genY;
  if (portalSt.placed >= plan.n || alt < (plan.minAlt || 600) || alt > cfg.goal - 1500 || crowded || inBossZone(genY)) return;
  const roll = portalRng();
  if (roll < row.portal || alt > cfg.goal * (0.30 + 0.28 * portalSt.placed)) { if (tryPortal(plan)) portalSt.placed++; }
}
/* boss level: one lateral pair in the approach to the boss gate pocket. Returns true when it built the section (genSegment then stops). */
function portalBoss() {
  const plan = portalPlan();
  if (!plan || !plan.boss || portalSt.bossDone) return false;
  portalSt.bossDone = true;
  if (tryPortal(plan)) { portalSt.placed++; return true; }
  return false;
}
const addGem = (x, y) => gems.push({ x: clamp(x, 30, W - 30), y, got: false, ph: gr() * TAU });
/* ---------- Switches ----------
   Their own seeded RNG (switchRng), never gr(): the generation order of every other layout is untouched. switchInit() re-seeds it per level.
   A switch is a touch pickup. While its `timer` is above 0 every gate listed in `gateIds` is OFF (cannot hurt). The gates are barriers of
   kind 'gate' that carry a `gid`; the boss gate has the id 'boss'. The timer is counted down by step() in game time and is reset by relocate(). */
let switchRng = mulberry32(hashStr('pulse-anchor:switches:0')), switchSt = { placed: 0, bossDone: false, gid: 1 };
function switchInit() { switchRng = mulberry32(hashStr('pulse-anchor:switches:' + cfg.n)); switchSt = { placed: 0, bossDone: false, gid: 1 }; }
/* A switch. Static. `seed` (from the switch RNG) only de-syncs its pulse from the others; `ft` is when it was last touched (effects only). */
function addSwitch(x, y, gateIds, o) {
  o = o || {};
  const s = { x, y, gateIds: gateIds || [], duration: o.duration || CFG.SWITCH_T, timer: 0, seed: switchRng() * TAU, ft: -9 };
  switches.push(s); return s;
}
/* Placement (levels whose table row has switch > 0; never bonus, daily or Free mode). The puzzle is TIMING, not searching: the switch always sits
   on the orbit of an anchor the player grabs first anyway, and the gate it opens is the very next thing above that anchor.
   A normal section is built on top of the last anchor L as ONE piece: a standard anchor S (about 185 px above L, to one side), the switch
   on S's orbit, a FULL-WIDTH laser wall 185 px above S (gap 0, no motion), and a catch anchor C about 300 px above S on the far side (so a
   release from the orbit goes through the wall and lands on C). plan.first (the intro): the same on the level's FIRST anchor. plan.boss:
   the switch on a new anchor just before the boss approach pocket; it opens the boss gate. All numbers come from switchRng; the anchors
   are made with addAnchor() but with switchRng swapped in for gr(), so the shared generation stream is never touched. */
const switchPlan = () => (cfg.bonus || cfg.daily || cfg.free || !(levelRow(cfg.n).switch > 0)) ? null : (SWITCH_PLAN[cfg.n] || { n: 1 });
/* the spot on the orbit of anchor A: 110 px from it (an orbit has radius 85..135, see latch(): the touch zone covers all of them), down and a little away from the side the next anchor is on, so the touch comes early in the turn and the release point is about half a turn later */
function switchSpot(A, towardX) {
  const ang = Math.PI / 2 + (towardX > A.x ? 0.55 : -0.55);
  return [clamp(A.x + Math.cos(ang) * 110, 40, W - 40), A.y + Math.sin(ang) * 110];
}
function switchWall(gid, y) {
  barriers.push({ kind: 'gate', y, baseCx: W / 2, cx: W / 2, gap: 0, amp: 0, spd: 0, ph: 0, side: 0, armT: -1, gid });
}
function trySwitch(plan) {
  const y0 = genY, x0 = lastGenX, s0 = switchRng() < 0.5 ? -1 : 1;
  for (let k = 0; k < 6; k++) {
    const side = k % 2 ? -s0 : s0;
    const sy = y0 - 185 - switchRng() * 25, sx = clamp(x0 + side * (60 + switchRng() * 90), 100, W - 100);
    let cx = clamp(sx - side * (50 + switchRng() * 100), 100, W - 100);
    if (Math.abs(cx - sx) < 45) cx = clamp(sx + side * 90, 100, W - 100);
    const cy = sy - 300 - switchRng() * 18, wy = sy - 185;
    if (!portalClear(sx, sy, 30) || !portalClear(cx, cy, 30)) continue;
    if (boss && (cy < boss.y + 340 || inBossZone(wy))) continue;      // never near the boss beams
    const gid = switchSt.gid++;
    switchWall(gid, wy);
    const keep = genRng; genRng = switchRng;
    const S = addAnchor(sx, sy, 'std');
    addAnchor(cx, cy, 'std');
    addGem((sx + cx) / 2, wy - 70);
    genRng = keep;
    const sp = switchSpot(S, cx);
    addSwitch(sp[0], sp[1], [gid], { duration: plan.dur });
    if (featAlt.switch === undefined && introducedAt(cfg.n).includes('switch')) featAlt.switch = -sy;   // the NEW banner: the intro level only
    genY = cy; lastGenX = cx;
    return true;
  }
  return false;
}
/* called after every normal section (like portalSection): roll the table's chance once per eligible section; a late section forces the switch */
function switchSection(row, crowded) {
  const plan = switchPlan();
  if (!plan) return;
  const alt = -genY;
  if (switchSt.placed >= (plan.n || 0) || alt < (plan.minAlt || 600) || alt > cfg.goal - 1700 || crowded || inBossZone(genY - 520)) return;
  const roll = switchRng();
  if (roll < row.switch || alt > cfg.goal * (0.26 + 0.22 * switchSt.placed)) { if (trySwitch(plan)) switchSt.placed++; }
}
/* boss level: a new anchor just before the approach pocket, the switch on its orbit, linked to the BOSS gate. Returns true when it built the section. */
function switchBoss() {
  const plan = switchPlan();
  if (!plan || !plan.boss || switchSt.bossDone) return false;
  switchSt.bossDone = true;
  const y0 = genY, x0 = lastGenX, s0 = switchRng() < 0.5 ? -1 : 1;
  for (let k = 0; k < 6; k++) {
    const side = k % 2 ? -s0 : s0;
    const sy = y0 - 185 - switchRng() * 25, sx = clamp(x0 + side * (60 + switchRng() * 90), 100, W - 100);
    if (k < 5 && !portalClear(sx, sy, 30)) continue;
    const keep = genRng; genRng = switchRng;
    const S = addAnchor(sx, sy, 'std');
    genRng = keep;
    const sp = switchSpot(S, W / 2);
    addSwitch(sp[0], sp[1], ['boss'], { duration: plan.dur });
    genY = sy; lastGenX = sx;
    return true;
  }
  return false;
}
/* the intro: the switch on the orbit of the level's FIRST anchor, the wall above it, the second anchor moved up behind the wall. Called by buildLevel() after the two start anchors exist. */
function switchFirst(plan) {
  const A = anchors[0], B = anchors[1];
  B.y = -480; B.x = B.baseX = W / 2 - 90;
  if (gems.length) { gems[0].x = W / 2 - 40; gems[0].y = -425; }
  const gid = switchSt.gid++;
  switchWall(gid, -365);
  const sp = switchSpot(A, B.x);
  addSwitch(sp[0], sp[1], [gid], { duration: plan.dur });
  if (introducedAt(cfg.n).includes('switch')) featAlt.switch = 365;   // the NEW banner shows at once
  genY = B.y; lastGenX = B.x;
}
function pickX(last) {
  let x = last + (gr() * 2 - 1) * 170;
  if (Math.abs(x - last) < 60) x = last + (x >= last ? 60 : -60);
  return clamp(x, 85, W - 85);
}
/* the boss gate lives in a safe pocket just below the finish line: no other hazards there */
const inBossZone = y => !!(boss && Math.abs(y - boss.y) < 430);

/* Teaching stretch: a new mechanic appears twice in a form that cannot kill, before it counts. */
let teachQ = [];
function genTeach(id) {
  const y = genY - (id === 'glass' || id === 'spinner' || id === 'gate' || id === 'mine' ? 320 : 180);
  const x = clamp(lastGenX < W / 2 ? lastGenX + 110 : lastGenX - 110, 110, W - 110), mid = (lastGenX + x) / 2, my = (genY + y) / 2;
  if (id === 'glass') barriers.push({ kind: 'glass', x: mid - 65, y: my, w: 130, h: 16, alive: true });
  else if (id === 'spinner') barriers.push({ kind: 'spinner', cx: mid, cy: my, y: my, h: 0, len: CFG.SPIN_LEN, w: 1, ph: 0, ang: 0, minD: 1e9 });
  else if (id === 'gate') barriers.push({ kind: 'gate', y: my, baseCx: mid, cx: mid, gap: 180, amp: 0, spd: 0, ph: 0, side: 0 });
  else if (id === 'mine') barriers.push({ kind: 'mine', cx: mid, baseCx: mid, cy: my, y: my, h: 0, r: CFG.MINE_R, amp: 46, spd: 1, ph: 0, alive: true });
  else if (id === 'wind') zones.push({ y0: y - 40, y1: genY + 10, dir: x > lastGenX ? 1 : -1, k: 1, seed: 1 });
  addAnchor(x, y, id === 'fragile' || id === 'moving' || id === 'boost' || id === 'shrink' ? id : 'std');
  addGem(mid, my);
  if (featAlt[id] === undefined) featAlt[id] = -genY;
  genY = y; lastGenX = x;
}

function genSegment() {
  if (cfg.bonus) {   // bonus round: safe anchors, lots of shards
    const y = genY - (170 + gr() * 35), x = pickX(lastGenX);
    addAnchor(x, y, 'std');
    for (let k = 1; k <= 3; k++) { const t = k / 4; addGem(lastGenX + (x - lastGenX) * t + Math.sin(t * Math.PI) * 42 * (k % 2 ? 1 : -1), genY + (y - genY) * t); }
    genY = y; lastGenX = x; return;
  }
  if (teachQ.length) { genTeach(teachQ.shift()); return; }
  if (beatsOn() && beatSt && !beatSt.legacy) { beatSegment(); return; }     // levels 1-50 with a script (08b-beats.js): one beat cell per call. Daily, bonus and Free never get here
  const alt = -genY, row = cfg.free ? freeRow(alt) : rowFor(cfg), diff = row.tight, r = gr();
  segCount++;
  if (cfg.boss && row.portal > 0 && !portalSt.bossDone && inBossZone(genY - 520) && portalBoss()) return;   // the boss twist: the rings ARE this section
  if (cfg.boss && row.switch > 0 && !switchSt.bossDone && inBossZone(genY - 220) && switchBoss()) return;   // the boss switch: a new anchor + the switch, the pocket follows
  if (cfg.boss && row.well > 0 && inBossZone(genY - 220)) wellBoss();
  if (alt > cfg.goal - 650) { mode = 'gemrun'; modeLeft = 1; }          // final stretch: no hazards, gem trail to the finish line
  else if (inBossZone(genY - 220)) mode = 'gemrun';                    // boss approach pocket: breather anchors only
  else if (modeLeft > 0) modeLeft--;
  else { mode = 'normal'; if (segCount > 14 && gr() < 0.07) { mode = gr() < 0.5 ? 'sprint' : 'gemrun'; modeLeft = 6 + Math.floor(gr() * 3); } }
  if (mode !== 'normal') {               // breather sections: no hazards, close anchors / gem trails
    const dy = mode === 'sprint' ? 150 + gr() * 25 : 175 + gr() * 35, y = genY - dy, x = pickX(lastGenX), k = mode === 'sprint' ? 1 : 3;
    addAnchor(x, y, 'std');
    for (let i = 1; i <= k; i++) { const tt = i / (k + 1); addGem(lastGenX + (x - lastGenX) * tt + Math.sin(tt * Math.PI) * 38 * (i % 2 ? 1 : -1), genY + (y - genY) * tt); }
    genY = y; lastGenX = x; return;
  }
  /* everything else is built from hand-made chunks (see 08b-chunks.js) */
  let chunk = forceChunk || (cfg.free ? pickFreeChunk(alt) : beatsOn() ? CHUNKS[0] : pickChunk(row, alt > CFG.HAZ_FIRST_ALT));     // beat levels: only the BOSS cell reaches this line, plain hops
  const top = genY - chunkHeight(chunk, row);
  const crowded = -top > cfg.goal - 500 || (boss && top < boss.y + 430 && genY > boss.y - 430);   // keep the finish and boss pockets clear
  if (crowded) { chunk = CHUNKS[0]; if (cfg.boss) wellBoss(); }
  const y0 = genY, nb = barriers.length, na = anchors.length - 1;     // na: the anchor this section starts from
  for (const m of chunk.moves) playMove(m, row);
  if (cfg.free) freeNote(chunk, y0, genY, nb);
  else {
    if (row.well > 0) wellSection(row, na, crowded);
    if (row.portal > 0) portalSection(row, crowded);
    if (row.switch > 0) switchSection(row, crowded);
  }
}
/* A green anchor is a reward, so it must never fling the player into a hazard: once the world above it is built,
   any boost anchor with a laser, rotor, mine, glass wall or boss within reach above it turns into a normal anchor.
   Uses no random numbers, so every layout stays the same apart from that colour. */
function safeBoost() {
  for (const a of anchors) {
    if (a.type !== 'boost' || a.boostChecked || a.latched || genY > a.y - CFG.BOOST_SAFE) continue;
    a.boostChecked = true;
    const hit = y => y < a.y - 20 && y > a.y - CFG.BOOST_SAFE;
    if (barriers.some(b => b.alive !== false && hit(b.y)) || (boss && hit(boss.y))) a.type = 'std';
  }
}
function generate(topY) { let n = 0; while (genY > topY && n++ < 40 && (cfg.bonus || -genY < cfg.goal + 350)) genSegment(); safeBoost(); }

/* ---------- Boss gate (every 5th level, just below the finish line) ---------- */
function spawnBoss() {
  boss = null;
  if (!cfg.boss) return;
  const tier = Math.floor(cfg.n / CFG.BOSS_EVERY);            // 1, 2, 3...
  boss = {
    y: -(cfg.goal - CFG.BOSS_OFFSET),                          // world y of the gate line
    cx: W / 2 + 80, gap: CFG.BOSS_GAP_MAX,
    amp: Math.min(150, CFG.BOSS_AMP + (tier - 1) * CFG.BOSS_AMP_STEP),
    freq: CFG.BOSS_FREQ + (tier - 1) * CFG.BOSS_FREQ_STEP + (cfg.n === 50 ? 0.5 : (cfg.n === 10 || cfg.n === 40) ? -0.15 : 0),          // level-beats: the final boss is the hardest gate (rule: level 50 has the lowest clear rate)
    gapMin: CFG.BOSS_GAP_MIN + (cfg.n === 50 ? 6 : tier - 1) * CFG.BOSS_GAP_STEP, gapMax: CFG.BOSS_GAP_MAX + (cfg.n === 50 ? 6 : tier - 1) * CFG.BOSS_GAP_STEP,
    tier, active: false, passed: false, cool: 0, hitT: 0, banner: 0
  };
  boss.yTop = boss.y - 30;    // second (offset) beam line, makes it a double "wall"
  /* clear any hazard that generation may have put near the boss line */
  barriers = barriers.filter(b => Math.abs((b.kind === 'gate' ? b.y : b.y + b.h / 2) - boss.y) > 330);
}
function updateBoss(dt) {
  if (!boss) return;
  const b = boss;
  b.cool = Math.max(0, b.cool - dt); b.hitT = Math.max(0, b.hitT - dt);
  /* activate when the player gets close, stay active until passed or after a respawn below it */
  const dy = P.y - b.y;                                    // > 0 while the player is below the gate
  if (!b.passed) {
    if (dy < CFG.BOSS_WARN && dy > -80) { if (!b.active) { b.active = true; Snd.bossWarn(); Snd.whoosh(); Haptic.buzz('warn'); } }
    else if (dy > CFG.BOSS_WARN + 260) b.active = false;   // respawned far below -> re-arm
    if (dy < -90 && !b.passed) {                           // crossed safely
      b.passed = true; b.active = false;
      save.ach._stats.boss = (save.ach._stats.boss || 0) + 1;
      Snd.bossPass();
      pop(P.x, P.y - 56, 'GATE CLEARED!', '#9dffb0', 20);
      burst(P.x, P.y, 20, '#9dffb0', 320, 0.6, 8);
      checkAchievements();
      persist();
    }
  }
  if (b.active) {
    const t = time;
    b.cx = W / 2 + Math.sin(t * b.freq + 0.7) * b.amp;
    /* pattern: the gap breathes between min and max; it is tightest when the emitter is near the rails */
    const outer = Math.abs(b.cx - W / 2) / b.amp;          // 0 center .. 1 edge
    const targetGap = b.gapMax - (b.gapMax - b.gapMin) * clamp((outer - 0.58) / CFG.BOSS_SPLIT, 0, 1);
    b.gap += (targetGap - b.gap) * Math.min(1, 5 * dt);
    b.cx = clamp(b.cx, b.gap / 2 + 26, W - b.gap / 2 - 26);
  } else {
    b.cx += (W / 2 - b.cx) * Math.min(1, 2 * dt);
    b.gap += (b.gapMax - b.gap) * Math.min(1, 3 * dt);
  }
  b.banner = (dy < CFG.BOSS_WARN + 120 && dy > -40 && !b.passed) ? Math.min(1, b.banner + dt * 4) : Math.max(0, b.banner - dt * 3);
}
/* does the ball hit either beam line? Returns true if hit */
function bossHitTest(px, py, pr) {
  if (!boss || boss.passed || !boss.active) return false;
  if (switches.length && bossOff()) return false;          // a switch holds the boss gate open
  const L = boss.cx - boss.gap / 2, R = boss.cx + boss.gap / 2, H = CFG.BOSS_BEAM_H;
  for (const y of [boss.y, boss.yTop]) {
    if (circleRect(px, py, pr, -3000, y - H, L + 3000, H * 2)) return true;
    if (circleRect(px, py, pr, R, y - H, W + 3000 - R, H * 2)) return true;
  }
  return false;
}

/* ---------- Particles & popups (all counts are quality-scaled) ---------- */
const pm = () => Q.profile.particleMul;
function burst(x, y, n, color, speed, life, size, kind, g) {
  n = Math.max(1, Math.round(n * pm()));
  for (let i = 0; i < n; i++) {
    if (partN > Q.profile.maxParts) break;
    const a = Math.random() * TAU, sp = speed * (0.3 + Math.random() * 0.7), l = life * (0.6 + Math.random() * 0.4);
    const p = newPart();                                       // same order of Math.random() calls as the old object literal
    p.x = x; p.y = y; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.life = l; p.max = l; p.size = size * (0.6 + Math.random() * 0.7);
    p.color = color; p.kind = kind || 'spark'; p.rot = Math.random() * TAU; p.vr = rand(-10, 10); p.g = g || 0;
  }
}
function ringFx(x, y, color, radius, life) {
  const p = newPart(), l = life || 0.45;
  p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.life = l; p.max = l; p.size = radius; p.color = color; p.kind = 'ring'; p.rot = 0; p.vr = 0; p.g = 0;
}
/* Floating text. One main message at a time: a new main message fades the old one out fast, and a smaller one
   never cuts off a bigger message that is still fresh. aux = true for score/shard numbers and level-intro lines,
   which sit on their own lines and may coexist. */
/* One shared message slot. Priority: hazard banner, then tutorial caption, then floating text.
   A lower-priority message is dropped (not stacked) while a higher one is up. aux pops (score / shard numbers, level intro) are exempt. */
function msgSlotBusy() { return (typeof hazOn !== 'undefined' && hazOn) || (TUT.active && state === 'playing'); }
function pop(x, y, text, color, size, aux) {
  size = size || 18;
  if (!aux && msgSlotBusy()) return;
  if (!aux) {
    for (let i = 0; i < popN; i++) { const o = pops[i]; if (!o.aux && o.size > size && o.life > o.max * 0.55) return; }
    for (let i = 0; i < popN; i++) { const o = pops[i]; if (!o.aux) o.life = Math.min(o.life, 0.12); }
  }
  const o = newPop();
  o.x = x; o.y = y; o.text = text; o.color = color; o.size = size; o.life = 1.1; o.max = 1.1; o.aux = !!aux;
}
