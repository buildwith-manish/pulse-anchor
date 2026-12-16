'use strict';
/* ======================================================================
   3. SAVE  (every localStorage access is wrapped; works without storage)
   ====================================================================== */
const DEFAULT_SAVE = {
  best: 0, shards: 0, owned: ['core'], skin: 'core', muted: false, bestLevel: 1, unlocked: 0, stars: {}, seen: {},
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
  newStage: -1       // stage index of the newest unlocked stage ("NEW" badge), -1 = none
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
  if (!s.daily || typeof s.daily !== 'object') s.daily = { last: '', streak: 0 };
  if (!s.ach || typeof s.ach !== 'object') s.ach = {};
  if (!s.ach._stats || typeof s.ach._stats !== 'object') s.ach._stats = { noHit: 0, boss: 0, glass: 0, shards: 0, perfect: 0 };
  if (s.quality !== 'low') s.quality = 'high';
  if (!SKINS.some(k => k.id === s.skin)) s.skin = 'core';
  return s;
}
let save = loadSave();
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} };
const curSkin = () => SKINS.find(s => s.id === save.skin) || SKINS[0];

/* stats helpers (ach._stats also tracks lifetime shards for the 500-shard achievement) */
const stats = () => save.ach._stats;
const totalStars = () => { let t = 0; for (const k in save.stars) if (!levelConfig(+k).bonus) t += save.stars[k] || 0; return t; };
const totalCleared = () => save.totalCleared || 0;
const totalBonuses = () => save.totalBonus || 0;
