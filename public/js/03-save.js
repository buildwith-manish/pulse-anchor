'use strict';
/* ======================================================================
   3. SAVE  (every localStorage access is wrapped; works without storage)
   ====================================================================== */
const DEFAULT_SAVE = {
  best: 0, freeBest: 0, shards: 0, owned: ['core'], skin: 'core', muted: false, bestLevel: 1, unlocked: 0, stars: {}, seen: {},
  /* --- fields added by this version (old saves get these defaults via Object.assign) --- */
  sound: true,       // SFX on/off
  music: true,       // background music on/off
  vibrate: true,     // haptic feedback on/off
  quality: 'high',   // 'high' | 'low'
  tutDone: false,    // first-play tutorial finished/skipped
  totalCleared: 0,   // non-bonus levels cleared (lifetime)
  totalBonus: 0,     // bonus rounds finished (lifetime)
  daily: { last: '', streak: 0 },   // local-date daily reward
  ach: {},           // { id: 1 } unlocked achievements + _stats counters
  peakCombo: 1,      // best combo multiplier reached (lifetime)
  noHit: {},         // { seq: 1 } levels cleared without a scratch (bonus star record)
  newStage: -1,      // stage index of the newest unlocked stage ("NEW" badge), -1 = none
  finishedGame: false, // the finish screen after level 50 has been shown (missing = false)
  goals: {},         // { seq: 1 } levels whose small goal has been completed
  heights: {},       // { seq: px } best height reached per level (drawn as the glowing line)
  dailyCh: { date: '', best: 0, plays: 0, height: 0, done: false },  // today's daily challenge record
  shop: null,        // cosmetic shop: { v, owned[], equipped{}, gems, glowLevel, ... } (normalized in loadSave by shopMigrate)
  attempts: [],      // latest level attempts { lv, ok, cause, h, s } (lv 0 = daily); local only, capped at CFG.ATTEMPTS_MAX
  motion: 'auto',    // reduced motion: 'auto' (follow the phone) | 'on' | 'off'  (a missing key = auto)
  hcHazards: false   // "High contrast hazards": bold white outlines on lasers and mines (a missing key = off)
};

function loadSave() {
  let loaded = null;
  try { const raw = localStorage.getItem(SAVE_KEY); if (raw) { loaded = JSON.parse(raw); saveExistedAtBoot = true; } } catch (e) { loaded = null; }
  const s = Object.assign({}, DEFAULT_SAVE, (loaded && typeof loaded === 'object') ? loaded : {});
  /* normalize nested/new fields so malformed or old saves still work */
  if (!Array.isArray(s.owned) || !s.owned.length) s.owned = ['core'];
  if (!s.stars || typeof s.stars !== 'object') s.stars = {};
  if (!s.seen || typeof s.seen !== 'object') s.seen = {};
  if (!s.noHit || typeof s.noHit !== 'object') s.noHit = {};
  if (typeof s.newStage !== 'number') s.newStage = -1;
  s.finishedGame = s.finishedGame === true;
  if (!s.daily || typeof s.daily !== 'object') s.daily = { last: '', streak: 0 };
  if (!s.ach || typeof s.ach !== 'object') s.ach = {};
  if (!s.ach._stats || typeof s.ach._stats !== 'object') s.ach._stats = { noHit: 0, boss: 0, glass: 0, shards: 0, perfect: 0, skims: 0 };
  if (!s.goals || typeof s.goals !== 'object') s.goals = {};
  if (!s.heights || typeof s.heights !== 'object') s.heights = {};
  if (!s.dailyCh || typeof s.dailyCh !== 'object') s.dailyCh = { date: '', best: 0, plays: 0, height: 0, done: false };
  if (!Array.isArray(s.attempts)) s.attempts = [];       // per-attempt play log (latest CFG.ATTEMPTS_MAX)
  if (typeof s.freeBest !== 'number' || !(s.freeBest >= 0)) s.freeBest = 0;   // Free mode's own best score (starts at 0, separate from the old 'best')
  if (s.quality !== 'low') s.quality = 'high';
  if (s.motion !== 'on' && s.motion !== 'off') s.motion = 'auto';
  s.hcHazards = s.hcHazards === true;
  if (!SKINS.some(k => k.id === s.skin)) s.skin = 'core';
  s.shop = shopMigrate(s.shop);
  /* one currency: gems from older saves move into shards (the number on the home screen) */
  s.shards = (Number(s.shards) || 0) + s.shop.gems; s.shop.gems = 0;
  return s;
}

/* ---------- Shop save (version 1). Unknown or missing anything falls back to the defaults. ---------- */
const SHOP_SAVE_VERSION = 1, SHOP_GLOW_LEVELS = ['off', 'soft', 'full'];
function shopMigrate(raw) {
  const r = (raw && typeof raw === 'object') ? raw : {};
  const owned = [];
  for (const id of (Array.isArray(r.owned) ? r.owned : [])) if (typeof id === 'string' && SHOP_BY_ID[id] && !owned.includes(id)) owned.push(id);
  for (const slot of SHOP_EQUIP_SLOTS) { const d = SHOP_DEFAULTS[slot]; if (!owned.includes(d)) owned.push(d); }     // starters are always owned
  const equipped = {}, eq = (r.equipped && typeof r.equipped === 'object') ? r.equipped : {};
  for (const slot of SHOP_EQUIP_SLOTS) {
    const it = SHOP_BY_ID[eq[slot]];
    equipped[slot] = (it && it.slot === slot && owned.includes(it.id)) ? it.id : SHOP_DEFAULTS[slot];
  }
  const num = (v, d) => (typeof v === 'number' && isFinite(v) && v >= 0) ? Math.floor(v) : d;
  return {
    v: SHOP_SAVE_VERSION, owned, equipped,
    gems: num(r.gems, 0),
    glowLevel: SHOP_GLOW_LEVELS.includes(r.glowLevel) ? r.glowLevel : 'soft',
    hitbox: r.hitbox === true,                                 // "Show hitbox" toggle
    dailyDone: num(r.dailyDone, 0),
    dailyPaid: typeof r.dailyPaid === 'string' ? r.dailyPaid : '',   // date key of the last daily gem reward
    lv: (r.lv && typeof r.lv === 'object') ? r.lv : {},           // level -> bit 1 cleared (paid), bit 2 no-hit (paid), bit 4 bonus paid                            // days the daily challenge was finished
    tiers: (r.tiers && typeof r.tiers === 'object') ? r.tiers : {},   // first clear of each mechanic tier -> 1
    seenNew: (r.seenNew && typeof r.seenNew === 'object') ? r.seenNew : {}
  };
}
const shopOwns = id => !!save.shop && save.shop.owned.includes(id);
const shopEquippedId = slot => (save.shop && save.shop.equipped[slot]) || SHOP_DEFAULTS[slot];

/* progress for locked items: { have, goal, ok } */
function shopProgress(it) {
  if (!it || !it.req) return { have: 0, goal: 0, ok: true };
  const r = it.req, st = (save.ach && save.ach._stats) || {};
  let have = 0;
  if (r.kind === 'cleared') have = totalCleared();
  else if (r.kind === 'noHit') have = st.noHit || 0;
  else if (r.kind === 'stars') have = totalStars();
  else if (r.kind === 'boss') have = st.boss || 0;
  else if (r.kind === 'dailyDone') have = save.shop.dailyDone || 0;
  return { have: Math.min(have, r.goal), goal: r.goal, ok: have >= r.goal };
}
/* can this item be bought right now? -> { ok, reason } reason: owned | bundle-only | locked | gems | unknown */
function shopCanBuy(id, price) {
  const it = SHOP_BY_ID[id]; if (!it) return { ok: false, reason: 'unknown' };
  if (it.slot === 'bundle') { if (it.items.every(shopOwns)) return { ok: false, reason: 'owned' }; }
  else if (shopOwns(id)) return { ok: false, reason: 'owned' };
  if (it.unlock === 'bundle' && it.slot !== 'bundle') return { ok: false, reason: 'bundle-only' };   // a bundle is bought itself; only items sold in a bundle are bundle-only
  if ((it.unlock === 'achievement' || it.unlock === 'daily') && !shopProgress(it).ok) return { ok: false, reason: 'locked' };
  if (save.shards < ((typeof price === 'number' && price >= 0 && price <= it.price) ? price : it.price)) return { ok: false, reason: 'gems' };
  return { ok: true, reason: '' };
}
/* buying twice never charges twice: the owned check comes first and the charge + grant happen together */
function shopBuy(id, price) {
  const c = shopCanBuy(id, price); if (!c.ok) return c;
  const it = SHOP_BY_ID[id], cost = (typeof price === 'number' && price >= 0 && price <= it.price) ? price : it.price;   // price may only be lower (daily shelf)
  if (save.shards < cost) return { ok: false, reason: 'gems' };
  save.shards -= cost;
  for (const g of (it.slot === 'bundle' ? it.items.concat([id]) : [id])) if (!save.shop.owned.includes(g)) save.shop.owned.push(g);
  persist();
  return { ok: true, reason: '' };
}
/* equipping an unowned item is rejected */
function shopEquip(id) {
  const it = SHOP_BY_ID[id];
  if (!it || !SHOP_EQUIP_SLOTS.includes(it.slot)) return { ok: false, reason: 'unknown' };
  if (!shopOwns(id)) return { ok: false, reason: 'not-owned' };
  if (save.shop.equipped[it.slot] === id) return { ok: true, reason: 'already' };
  save.shop.equipped[it.slot] = id; persist();
  return { ok: true, reason: '' };
}
function shopAddGems(n) { n = Math.floor(n); if (!(n > 0)) return 0; save.shards += n; persist(); return n; }
function shopSetGlow(level) { if (!SHOP_GLOW_LEVELS.includes(level)) return; save.shop.glowLevel = level; persist(); }
let save = loadSave();
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} };
/* Reduced motion: the setting overrides the phone's value everywhere the game checks it. JS reads prefersReducedMotion; CSS reads the classes
   html.rm (reduced) and html.rm-no (full motion), which replace the old @media (prefers-reduced-motion) blocks. */
function applyMotion() {
  prefersReducedMotion = save.motion === 'on' ? true : save.motion === 'off' ? false : !!(OS_REDUCED_MQ && OS_REDUCED_MQ.matches);
  const h = document.documentElement; h.classList.toggle('rm', prefersReducedMotion); h.classList.toggle('rm-no', !prefersReducedMotion);
}
applyMotion();
if (OS_REDUCED_MQ) { const onOs = () => { if (save.motion === 'auto') applyMotion(); }; if (OS_REDUCED_MQ.addEventListener) OS_REDUCED_MQ.addEventListener('change', onOs); else if (OS_REDUCED_MQ.addListener) OS_REDUCED_MQ.addListener(onOs); }
const curSkin = () => SKINS.find(s => s.id === save.skin) || SKINS[0];

/* stats helpers (ach._stats also tracks lifetime shards for the 500-shard achievement) */
const stats = () => save.ach._stats;
const totalStars = () => { let t = 0; for (const k in save.stars) if (!levelConfig(+k).bonus) t += save.stars[k] || 0; return t; };
const totalCleared = () => save.totalCleared || 0;
const totalBonuses = () => save.totalBonus || 0;
