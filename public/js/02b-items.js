'use strict';
/* ======================================================================
   2b. SHOP ITEMS  (one table, cosmetics only: nothing here changes physics, hitbox, reach, timing or levels)
   PRICES is the ONE place to change prices. Rarity default + optional per-item override.
   ====================================================================== */
const SHOP_PRICES = {
  byRarity: { common: 100, rare: 200, epic: 350, legendary: 500 },   // Common 100, Rare 150-250, Epic 300-400, Legendary 500
  override: { b_glass: 150, b_plasma: 250, t_ribbon: 150, t_electric: 250, t_speed: 250, r_chain: 200, f_confetti: 150, f_pixel: 200,
              b_planet: 300, b_face: 300, t_rainbow: 350, f_glitch: 400, th_ember: 400, th_ion: 150, th_void: 150, bd_starter: 250, bd_storm: 500 }
};
/* ECONOMY (gems). One place for every reward and shop rule. */
const SHOP_ECON = {
  clear: 15,        // first clear of a level
  replay: 3,        // clearing a level you already cleared (kept small so replaying is never the best way to earn)
  noHit: 10,        // first no-hit clear of a level (on top of the clear)
  bonus: 5,         // first clear of each bonus round
  dailyFirst: 40,   // finishing the daily challenge, first time each day
  dailyAgain: 5,    // finishing it again the same day
  tier: 50,         // first clear of a level that has gravity wells / switches / portals (once per mechanic; they come in that order: levels 11, 21, 31)
  confirmAt: 300,   // a confirm sheet is shown only when the price is this or more
  shelfCount: 3, shelfOff: 0.2   // daily shelf: 3 items, 20% off, picked from a date-seeded RNG of its own
};
const SHOP_TIER_NAME = { well: 'gravity wells', portal: 'portals', 'switch': 'switches' };
const SHOP_RARITY = {
  common:    { name: 'Common',    col: '#9DB0D6' },
  rare:      { name: 'Rare',      col: '#3DDC97' },
  epic:      { name: 'Epic',      col: '#A68BFF' },
  legendary: { name: 'Legendary', col: '#FF6BD6' }
};
const SHOP_SLOTS = ['ball', 'trail', 'rope', 'fx', 'theme', 'bundle'];
/* equip slots (bundles are not equipped, they hand over their items) */
const SHOP_EQUIP_SLOTS = ['ball', 'trail', 'rope', 'fx', 'theme'];
/* defaults = TODAY'S look. b_game/t_game/r_game/f_game call the game's own drawing; th_auto = the level-driven theme. */
const SHOP_DEFAULTS = { ball: 'b_game', trail: 't_game', rope: 'r_game', fx: 'f_game', theme: 'th_auto' };

/* unlock: 'shop' (buy with gems) | 'achievement' (needs req, then buy) | 'daily' (needs req, then buy) | 'bundle' (only via bundle)
   req: { kind, goal, hint } kinds are read by shopProgress() in 03-save.js: cleared | noHit | stars | boss | dailyDone | firstTiers
   themeIx: index into THEMES for theme items. items: bundle contents. */
const _I = (id, slot, name, rarity, unlock, desc, extra) => Object.assign({ id, slot, name, rarity, unlock, desc, price: 0 }, extra || {});
const SHOP_ITEMS = [
  /* balls */
  _I('b_game',   'ball', 'Pulse core',     'common',    'shop',        'Your classic glowing ball, exactly as it is today.', { starter: 1 }),
  _I('b_neon',   'ball', 'Neon',           'common',    'shop',        'A bright ring with a hot white heart.'),
  _I('b_glass',  'ball', 'Glass',          'rare',      'shop',        'A clear bubble with a bright rim and a glint.'),
  _I('b_plasma', 'ball', 'Plasma',         'rare',      'shop',        'A swirling energy ball that never sits still.', { isNew: 1 }),
  _I('b_pixel',  'ball', 'Pixel',          'common',    'shop',        'A chunky retro block-ball.'),
  _I('b_planet', 'ball', 'Planet',         'epic',      'achievement', 'A tiny ringed planet.', { req: { kind: 'cleared', goal: 10, hint: 'Clear 10 levels' } }),
  _I('b_face',   'ball', 'Face',           'epic',      'shop',        'A little buddy that blinks as you swing.', { isNew: 1 }),
  _I('b_core',   'ball', 'Animated core',  'legendary', 'achievement', 'A living core that pulses with your speed.', { req: { kind: 'noHit', goal: 5, hint: 'Clear 5 levels without a hit' } }),
  /* trails */
  _I('t_game',    'trail', 'Skin glow',    'common',    'shop',        'Your classic trail, exactly as it is today.', { starter: 1 }),
  _I('t_comet',   'trail', 'Comet',        'common',    'shop',        'A smooth, tapering comet tail.'),
  _I('t_sparks',  'trail', 'Sparks',       'common',    'shop',        'Tiny sparks fly off behind you.'),
  _I('t_ribbon',  'trail', 'Ribbon',       'rare',      'shop',        'A wavy ribbon that follows your path.'),
  _I('t_rainbow', 'trail', 'Rainbow',      'epic',      'shop',        'Every colour, one after another.'),
  _I('t_electric','trail', 'Electric',     'rare',      'shop',        'A crackling bolt that jitters as you fly.'),
  _I('t_stardust','trail', 'Stardust',     'legendary', 'shop',        'Drifting stars that twinkle out.', { isNew: 1 }),
  _I('t_speed',   'trail', 'Speed colour', 'rare',      'achievement', 'The trail changes colour with your speed.', { req: { kind: 'stars', goal: 30, hint: 'Earn 30 stars' } }),
  /* ropes */
  _I('r_game',   'rope', 'Pulse beam',     'common',    'shop',        'Your classic rope, exactly as it is today.', { starter: 1 }),
  _I('r_beam',   'rope', 'Thin beam',      'common',    'shop',        'A slim, clean beam.'),
  _I('r_dotted', 'rope', 'Dotted',         'common',    'shop',        'A line of glowing dots.'),
  _I('r_chain',  'rope', 'Chain',          'rare',      'shop',        'Little links, like a real chain.'),
  _I('r_whip',   'rope', 'Energy whip',    'legendary', 'shop',        'A wavy ribbon of pure energy.'),
  /* effects (release and crash) */
  _I('f_game',    'fx', 'Pulse burst',     'common',    'shop',        'Your classic release and crash effects, exactly as today.', { starter: 1 }),
  _I('f_shatter', 'fx', 'Shatter',         'common',    'shop',        'Sharp shards fly out.'),
  _I('f_confetti','fx', 'Confetti',        'rare',      'shop',        'A burst of party colours.'),
  _I('f_ripple',  'fx', 'Ripple',          'common',    'shop',        'Soft rings spread outward.'),
  _I('f_glitch',  'fx', 'Glitch',          'epic',      'achievement', 'Flickering digital slices.', { req: { kind: 'boss', goal: 3, hint: 'Get past 3 boss gates' } }),
  _I('f_pixel',   'fx', 'Pixel burst',     'rare',      'daily',       'Square pixels pop out.', { isNew: 1, req: { kind: 'dailyDone', goal: 5, hint: 'Finish the daily challenge 5 times' } }),
  /* themes: only the game's EXISTING themes (THEMES[themeIx]). Default is the level-driven one. */
  _I('th_auto',   'theme', 'Level themes', 'common',    'shop',        'The sky changes by level, exactly as today.', { starter: 1 }),
  _I('th_depths', 'theme', 'Neon Depths',  'common',    'shop',        'Always Neon Depths.', { themeIx: 0 }),
  _I('th_solar',  'theme', 'Solar Drift',  'common',    'shop',        'Always Solar Drift.', { themeIx: 1 }),
  _I('th_void',   'theme', 'Void Garden',  'rare',      'shop',        'Always Void Garden.', { themeIx: 2 }),
  _I('th_ion',    'theme', 'Ion Storm',    'rare',      'shop',        'Always Ion Storm.', { themeIx: 3 }),
  _I('th_ember',  'theme', 'Ember Core',   'epic',      'shop',        'Always Ember Core.', { themeIx: 4 }),
  _I('th_aurora', 'theme', 'Aurora Rift',  'legendary', 'shop',        'Always Aurora Rift.', { themeIx: 5, isNew: 1 }),
  /* one starter bundle */
  _I('bd_starter','bundle', 'Starter pack','rare',      'bundle',      'Glass ball, Sparks trail, Dotted rope and Ripple effect in one go.', { items: ['b_glass', 't_sparks', 'r_dotted', 'f_ripple'] })
];
for (const it of SHOP_ITEMS) if (!it.starter) it.price = SHOP_PRICES.override[it.id] != null ? SHOP_PRICES.override[it.id] : SHOP_PRICES.byRarity[it.rarity];
const SHOP_BY_ID = Object.fromEntries(SHOP_ITEMS.map(i => [i.id, i]));
const shopItem = id => SHOP_BY_ID[id] || null;
