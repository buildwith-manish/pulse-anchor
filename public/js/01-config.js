'use strict';


/* ======================================================================
   PULSE ANCHOR  -  single-file HTML5 canvas arcade game
   ----------------------------------------------------------------------
   This script is split into clearly-commented sections:
     1.  CONFIG        - every tunable number + static tables (skins, themes, achievements)
     2.  UTILITIES     - DOM/math/number helpers
     3.  SAVE          - localStorage persistence (safe, wrapped, defaults for new fields)
     4.  QUALITY       - High/Low quality detection & settings
     5.  DEBUG         - hidden ?debug=1 tools (off unless the URL asks for them)
     6.  HAPTICS       - navigator.vibrate wrapper
     7.  AUDIO         - procedural WebAudio SFX, music, jingles
     8.  WORLD / STATE - level config, world generation, particles
     9.  SIMULATION    - input, mechanics, collisions, boss gate, level rules
     10. RENDERING     - canvas drawing
     11. UI            - HUD, menus, settings, achievements, map, tutorial
     12. FLOW          - game flow, main loop, input wiring, boot
   ====================================================================== */

/* ======================================================================
   1. CONFIG
   ====================================================================== */
const CFG = {
  /* --- world / physics --- */
  W: 480,                  // logical lane width
  MAX_TETHER: 260,         // anchor targeting radius
  NEAR_RATIO: 1.5,         // a higher anchor can beat the nearest one only if it is within this many times the nearest distance (and the ball moves toward it)
  G_FREE: 380,             // gravity in free flight (px/s^2)
  G_SWING: 520,            // gravity while tethered
  BUFFER_T: 0.12,          // legacy input buffer (s). Holding now keeps searching for an anchor for as long as you hold
  OD_T: 0.75,              // charge needed for Overdrive
  CHARGE_RATE: 1.0,        // charge per second while orbiting
  OD_TIME: 2.6,            // overdrive duration after release (s)
  FRAGILE_T: 1.2,          // amber anchor fuse (s)
  MIN_ORBIT: 230,
  MAX_ORBIT: 640,
  MAX_FLY: 900,
  ORBIT_BOOST: 1.008,      // per 1/60s tangential acceleration
  HITSTOP: 0.035,          // 35 ms freeze on glass smash
  MAX_PARTS: 520,          // hard particle cap

  /* --- lives / levels --- */
  ASCENT2_FROM: 41,        // the first level of "Ascent 2" (levels 41-50: one twist each; see docs/progress/remix.md)
  MAX_LIVES: 3,            // lives per level attempt
  LEVELS_PER_BONUS: 3,     // a bonus round after every N levels
  TOTAL_STAGES: 66,        // stages on the map (50 levels + 16 bonus rounds; Ascent 2 = levels 41-50, with bonus rounds after 42, 45 and 48)
  BONUS_TIME: 25,          // bonus round length (s)
  LEVEL_HUES: [235, 210, 265, 185, 285, 330, 160],
  EST_PXS: 208,            // typical climb speed (px/s) for the "about N sec / min" estimate: measured with the bots (level 50: 15000 px in 72 s); it was 130, which overstated every level by 60%
  STAR_CLEAR: 40,          // score objective per level star

  /* --- hazards --- */
  HAZ_FIRST_ALT: 450,      // altitude before gates/glass can spawn

  /* --- gravity wells (new levels only; a level without wells never touches these) --- */
  WELL_R: 150,             // reach: the pull acts inside this distance (px)
  WELL_CORE: 16,           // deadly core radius (the ball dies when its centre is closer than core + ball radius)
  WELL_K: 1400,            // pull strength: acceleration = K * (1 - d / R)^2 toward the centre (px/s^2)

  /* --- portals (new levels only; a level without portals never touches these) --- */
  PORTAL_R: 38,            // drawn ring radius (px)
  PORTAL_CATCH: 1.18,      // the entry zone is this much larger than the drawn ring (the player's side: a near miss still counts)
  PORTAL_CD: 0.25,         // seconds after a jump during which no ring takes the ball (so it cannot bounce straight back)

  /* --- switches (new levels only; a level without switches never touches these) --- */
  SWITCH_R: 17,            // drawn half-size of the gold diamond (px)
  SWITCH_TOUCH: 28,        // touch zone: a switch is touched when the ball centre is closer than this + the ball radius (px), swinging or flying
  SWITCH_T: 3.5,           // default time the linked gate stays off after a touch (s of GAME time: pause and slow motion safe)
  SWITCH_WARN: 0.7,        // the gate flashes amber for the last this-many seconds of the timer (s)

  /* --- Ascent 2 twists (new levels only; a level without them never touches these) --- */
  SHRINK_T: 2.4,           // shrinking anchor: seconds the ball can hold it before it has shrunk away (SHRINK_PLAN in 08a-levels.js sets it per level)
  SHRINK_MIN: 0.2,         // smallest size (share of the full size) just before it vanishes (drawing only)
  FOG_MIN: 320,            // smallest fog radius allowed (px): an anchor the ball can grab is at most MAX_TETHER (260) away, so it is always inside the visible circle
  GALE_K: 2,               // doubled wind: the multiplier on WIND_ACCEL

  /* --- void --- */
  VOID_GAP: 950,           // max distance below best height
  VOID_START: 850,
  VOID_BONUS_SPEED: 14,    // slow rise during bonus rounds
  VOID_RESPAWN_GAP: 650,

  /* --- boss gate (every 5th level, just before the finish) --- */
  BOSS_EVERY: 5,
  BOSS_OFFSET: 1500,       // distance of boss gate below the finish line (world px)
  BOSS_WARN: 420,          // activation distance below the boss line
  BOSS_AMP: 112,           // horizontal travel of the emitter
  BOSS_AMP_STEP: 12,       // + per boss tier
  BOSS_FREQ: 1.05,         // primary sweep speed (rad/s)
  BOSS_FREQ_STEP: 0.12,
  BOSS_GAP_MIN: 144,       // gap width (px)
  BOSS_GAP_STEP: 6,
  BOSS_GAP_MAX: 190,
  BOSS_BEAM_H: 10,         // half-height of the beam hitbox
  BOSS_SPLIT: 0.42,        // second beam (from the other end) when the blob is in the outer 42% of the lane
  BOSS_COOL: 0.22,         // seconds after a pass before it can hit again
  BOSS_DMG: 3,             // shards per pass

  /* --- particles (quality scaled) --- */
  GLASS_BITS: 20,
  BURST_DEATH_A: 40,
  BURST_DEATH_B: 18,

  /* --- tutorial / juice --- */
  TUT_DUR: 20,             // guided tutorial may take this long before it is skipped (s)
  TUT_LATCH_WAIT: 2.6,     // seconds to wait for the first latch before the ghost finger shows a demo latch
  TUT_AUTO_RELEASE: 1.7,   // seconds after full charge before the ghost finger auto-releases (demo Overdrive)
  SHAKE_MAX: 16,
  TRAIL_LEN: 0.42,

  /* --- near misses (skim a laser / escape the Void) --- */
  SKIM_CLEAR: 15,          // a safe pass this close (px) to a laser edge counts as a skim
  SKIM_PTS: 300,           // x combo multiplier
  VOID_SCARE: 70,          // distance to the Void that counts as "in danger"
  VOID_ESCAPE: 230,        // distance you must regain to count as an escape
  VOID_ESC_PTS: 500,       // x combo multiplier
  SLOWMO_T: 0.55,          // real seconds the slow motion lasts
  SLOWMO_SCALE: 0.3,       // simulation speed during the slow motion
  NEAR_GAP: 2.5,           // min seconds between two near-miss rewards

  /* --- level goals / daily challenge / surprises --- */
  GOAL_SHARDS: 8,          // shards for completing a level goal for the first time
  GOAL_PTS: 1500,
  WIND_ACCEL: 480,         // sideways push in a wind zone (px/s^2)
  BOOST_CHARGE: 2.4,       // boost anchors charge this much faster
  BOOST_SAFE: 900,        // a green anchor with a hazard within this many px above it becomes a normal anchor (its strength is unchanged); grew with the faster boost
  BOOST_LAUNCH: 1.3,       // and add this much launch speed
  BOOST_ACCEL: 1.5,        // and its swing builds up this many times as fast
  BOOST_FLY: 1.55,         // after a boost release the ball may fly up to MAX_FLY * this (every other flight is capped at MAX_FLY * 1.15)
  BOOST_MIN: 1.5,          // the slowest swing on a green anchor is this much faster than the slowest swing on any other anchor (fast from the first moment)
  BOOST_ORBIT: 1.3,        // on a green anchor the ball swings this much faster (higher floor and ceiling, quicker build-up); a boost release may reach MAX_FLY * 1.15
  SPIN_LEN: 66,            // half length of a rotating laser
  MINE_R: 15,              // drifting mine radius (level 16+)
  LASER_ARM_DIST: 800,     // a laser wakes up (starts its warning) when the player is this close, vertically
  LASER_WARN_T: 0.8,       // warning glow before a laser turns dangerous (s); it cannot hurt during this time
  DAILY_CH_FIRST: 15,      // shards the first time you reach the finish of the daily challenge each day
  ATTEMPTS_MAX: 2000,      // level attempts kept in the local play log (the hidden Level stats screen)

  /* --- economy --- */
  DAILY_BASE: 5,           // shards on day 1
  DAILY_STEP: 2,
  DAILY_MAX: 25,
  DAILY_GAP_MS: 36 * 3600 * 1000   // gaps longer than this reset the streak
};

/* "new mechanic" messages (which level introduces each one comes from the level table: introducedAt() in 08a-levels.js).
   Level order task: glass 2, gate 3, fragile 4, moving 6, spinner 7 (laser fan), boost 8, wind 9, well 11, mine 16, switch 21, portal 31, shrink 41, fog 43, gale 46. */
const FEATURES = [
  { id: 'fragile', msg: 'NEW: AMBER ANCHORS EXPLODE' },
  { id: 'glass',   t: 1.3, msg: 'NEW: GLASS WALLS', sub: 'Release above 75% charge: Overdrive smashes them' },
  { id: 'moving',  t: 2.2, msg: 'NEW: PURPLE SLIDING ANCHORS' },
  { id: 'gate',    t: 3.2, msg: 'NEW: LASER GATES', sub: 'Red lasers never break: thread the gap' },
  { id: 'boost',   t: 5.3, msg: 'NEW: GREEN BOOST ANCHORS' },
  { id: 'wind',    t: 8.3, msg: 'NEW: WIND ZONES PUSH YOU SIDEWAYS' },
  { id: 'spinner', msg: 'NEW: LASER FAN', sub: 'A rotating red laser: swing past it between the blades' },
  { id: 'mine',    msg: 'NEW: MINES', sub: 'Drifting mines: Overdrive destroys them' },
  { id: 'well',    msg: 'NEW: GRAVITY WELL', sub: 'Fly past, never touch the core' },
  { id: 'portal',  msg: 'NEW: PORTALS', sub: 'Enter one ring, leave the other' },
  { id: 'switch',  msg: 'NEW: SWITCHES', sub: 'Touch gold to open the gate' },
  /* Ascent 2 twists (twist: true = the banner says NEW TWIST). Each is introduced on an ease-off level, never a boss; the level comes from the table (introducedAt). */
  { id: 'shrink',  twist: true, msg: 'NEW: SHRINKING ANCHORS', sub: 'Pink anchors melt away while you hold them' },
  { id: 'fog',     twist: true, msg: 'NEW: FOG', sub: 'You only see a circle around you' },
  { id: 'gale',    twist: true, msg: 'NEW: GALE', sub: 'Zones marked x2 push twice as hard' }
];

/* skins: unlock by shard cost OR total-star requirement (whichever the player meets) */
const SKINS = [
  { id: 'core', name: 'PULSE CORE', cost: 0, stars: 0, c1: '#22e6ff', c2: '#ffffff', rarity: 'common' },
  { id: 'ice', name: 'FROST LINE', cost: 30, stars: 5, c1: '#8fb8ff', c2: '#e8f1ff', rarity: 'common' },
  { id: 'mint', name: 'MINT DRIFT', cost: 45, stars: 8, c1: '#4fe3c1', c2: '#eafff8', rarity: 'common' },
  { id: 'solar', name: 'SOLAR FLARE', cost: 60, stars: 10, c1: '#ff7f50', c2: '#fff1dc', rarity: 'rare' },
  { id: 'void', name: 'VOID LIGHTNING', cost: 150, stars: 25, c1: '#6f8cff', c2: '#e9f4ff', rarity: 'rare' },
  { id: 'rose', name: 'ROSE COMET', cost: 200, stars: 35, c1: '#ff6fb5', c2: '#ffe3f1', rarity: 'rare' },
  { id: 'emerald', name: 'EMERALD PULSE', cost: 250, stars: 45, c1: '#00d6b7', c2: '#d9fff8', rarity: 'legendary' },
  { id: 'nova', name: 'CRIMSON NOVA', cost: 400, stars: 60, c1: '#ff3d6e', c2: '#ffd24a', rarity: 'legendary' },
  { id: 'gold', name: 'ROYAL GOLD', cost: 500, stars: 65, c1: '#fff06a', c2: '#fffde8', rarity: 'legendary' },
  { id: 'prism', name: 'PRISM SHIFT', cost: 650, stars: 70, c1: '#ff5cf0', c2: '#ffffff', rarity: 'legendary' }
];

/* level themes, tied to the level number (after every bonus round the theme steps back one,
   so every cycle of 4 stages shows 3 different themes) */
const THEMES = [
  { name: 'NEON DEPTHS',   hue: 235, sky1: 'hsl(250,58%,7%)',  sky2: 'hsl(235,55%,13%)', rail: '120,150,255', accent: '#7ff0ff', motif: 'planet' },
  { name: 'SOLAR DRIFT',   hue: 22,  sky1: 'hsl(14,42%,8%)',   sky2: 'hsl(26,52%,14%)',  rail: '255,160,100', accent: '#ffd0a0', motif: 'sun' },
  { name: 'VOID GARDEN',   hue: 288, sky1: 'hsl(292,55%,7%)',  sky2: 'hsl(282,55%,13%)', rail: '200,120,255', accent: '#e9b8ff', motif: 'spores' },
  { name: 'ION STORM',     hue: 194, sky1: 'hsl(214,58%,5%)',  sky2: 'hsl(204,54%,10%)', rail: '100,210,255', accent: '#a8ecff', motif: 'rain' },
  { name: 'EMBER CORE',    hue: 272, sky1: 'hsl(258,46%,7%)',  sky2: 'hsl(296,40%,13%)', rail: '255,190,225', accent: '#ffb8cc', motif: 'embers' },
  { name: 'AURORA RIFT',   hue: 150, sky1: 'hsl(162,55%,6%)',  sky2: 'hsl(140,52%,11%)', rail: '110,255,180', accent: '#b4ffd8', motif: 'ribbons' }
];
const BONUS_THEME = { name: 'BONUS ROUND', hue: 40, sky1: 'hsl(30,58%,8%)', sky2: 'hsl(42,62%,14%)', rail: '255,200,100', accent: '#ffe27a', motif: 'beams' };

/* achievements (8-10 simple ones). check() runs after progress-changing events. */
const ACHIEVEMENTS = [
  { id: 'first_clear',  name: 'FIRST LIGHT',        desc: 'Clear your first level',              ico: 'rocket', check: () => totalCleared() >= 1 },
  { id: 'three_stars',  name: 'PERFECT ORBIT',      desc: 'Earn 3 stars on a level',             ico: 'star',      check: () => Object.keys(save.stars).some(k => !levelConfig(+k).bonus && save.stars[k] >= 3) },
  { id: 'combo_10',     name: 'CHAIN REACTION',     desc: 'Reach a 10x combo',                   ico: 'bolt',      check: () => (save.peakCombo || 1) >= 10 },
  { id: 'shards_100',   name: 'SHARD HOARDER',      desc: 'Hold 100 shards at once',             ico: 'shard',      check: () => save.shards >= 100 },
  { id: 'bonus_done',   name: 'BONUS RUNNER',       desc: 'Finish a bonus round',                ico: 'spark',      check: () => totalBonuses() >= 1 },
  { id: 'no_hit',       name: 'UNTOUCHABLE',        desc: 'Clear a level without taking a hit',  ico: 'shield', check: () => (save.ach._stats && save.ach._stats.noHit > 0) },
  { id: 'boss_down',    name: 'GATE CRASHER',       desc: 'Get past a boss gate',                ico: 'flame', check: () => (save.ach._stats && save.ach._stats.boss > 0) },
  { id: 'glass_5',      name: 'GLASS CANNON',       desc: 'Smash 5 glass walls',                 ico: 'burst', check: () => (save.ach._stats && save.ach._stats.glass >= 5) },
  { id: 'shards_500',   name: 'SHARD MAGNATE',      desc: 'Collect 500 shards in total',         ico: 'gem', check: () => (save.ach._stats ? save.ach._stats.shards : save.shards) >= 500 },
  { id: 'perfect_chain',name: 'ORBIT MASTER',       desc: 'Clear a level with 3 stars and no hits', ico: 'trophy', check: () => (save.ach._stats && save.ach._stats.perfect > 0) },
  { id: 'skimmer',      name: 'CLOSE SHAVE',        desc: 'Pull off 10 near misses',             ico: 'eye', check: () => (save.ach._stats && save.ach._stats.skims >= 10) },
  { id: 'goal_5',       name: 'GOAL GETTER',        desc: 'Complete 5 level goals',              ico: 'target', check: () => Object.keys(save.goals || {}).length >= 5 }
];

const SAVE_KEY = 'pulseAnchor_v1';   // keep this key & every existing field name stable
