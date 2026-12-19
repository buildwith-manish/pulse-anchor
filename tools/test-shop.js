'use strict';
/* Shop (cosmetics only) safety checks. Rules under test:
     - an old save (no shop block) loads with the shop defaults and keeps its other fields
     - equipping an item you do not own is rejected and changes nothing
     - buy-and-equip leaves gems = old gems - price (shelf price or full price) and equips the item
     - prices, SHOP_ECON, item ids and the shop save fields are unchanged
     - the "Show hitbox" ring is the ball's real radius P.r for every ball skin, and drawing a skin never changes P.r
     - the default item ids route to the game's own drawing (the sk* functions decline them)
   Run: node tools/test-shop.js   (also picked up by Verify task=all) */
const assert = require('assert'), load = require('./harness').load;
const G = load();
G('document.querySelectorAll = () => []');
const J = src => JSON.parse(G('JSON.stringify(' + src + ')'));

/* ---- 1. prices, economy, ids, defaults and save fields are exactly what they were ---- */
const PRICES = { b_game: 0, b_neon: 100, b_glass: 150, b_plasma: 250, b_pixel: 100, b_planet: 300, b_face: 300, b_core: 500,
  t_game: 0, t_comet: 100, t_sparks: 100, t_ribbon: 150, t_rainbow: 350, t_electric: 250, t_stardust: 500, t_speed: 250,
  r_game: 0, r_beam: 100, r_dotted: 100, r_chain: 200, r_whip: 500,
  f_game: 0, f_shatter: 100, f_confetti: 150, f_ripple: 100, f_glitch: 400, f_pixel: 200,
  th_auto: 0, th_depths: 100, th_solar: 100, th_void: 150, th_ion: 150, th_ember: 400, th_aurora: 500, bd_starter: 250 };
assert.deepStrictEqual(J('SHOP_ITEMS.map(i => i.id)'), Object.keys(PRICES), 'item ids and their order are unchanged');
assert.deepStrictEqual(J('Object.fromEntries(SHOP_ITEMS.map(i => [i.id, i.price]))'), PRICES, 'every item price is unchanged');
assert.deepStrictEqual(J('SHOP_PRICES'), {
  byRarity: { common: 100, rare: 200, epic: 350, legendary: 500 },
  override: { b_glass: 150, b_plasma: 250, t_ribbon: 150, t_electric: 250, t_speed: 250, r_chain: 200, f_confetti: 150, f_pixel: 200,
    b_planet: 300, b_face: 300, t_rainbow: 350, f_glitch: 400, th_ember: 400, th_ion: 150, th_void: 150, bd_starter: 250, bd_storm: 500 } }, 'SHOP_PRICES unchanged');
assert.deepStrictEqual(J('SHOP_ECON'), { clear: 15, replay: 3, noHit: 10, bonus: 5, dailyFirst: 40, dailyAgain: 5, tier: 50, confirmAt: 300, shelfCount: 3, shelfOff: 0.2 }, 'SHOP_ECON unchanged');
assert.deepStrictEqual(J('SHOP_DEFAULTS'), { ball: 'b_game', trail: 't_game', rope: 'r_game', fx: 'f_game', theme: 'th_auto' }, 'default ids unchanged');
assert.deepStrictEqual(J('Object.keys(shopMigrate(null))'), ['v', 'owned', 'equipped', 'gems', 'glowLevel', 'hitbox', 'dailyDone', 'dailyPaid', 'lv', 'tiers', 'seenNew'], 'shop save fields unchanged');
assert.strictEqual(G('SHOP_SAVE_VERSION'), 1, 'shop save version unchanged');

/* ---- 2. an old save (written before the shop existed) loads with the shop defaults and its own data intact ---- */
const old = { shards: 123, owned: ['core'], skin: 'core', unlocked: 7, stars: { 0: 3 }, best: 4000, tutDone: true };
G('localStorage.getItem = () => ' + JSON.stringify(JSON.stringify(old)));
G('globalThis.__old = loadSave()');
let s = J('__old');
assert.strictEqual(s.shards, 123, 'old shards kept'); assert.strictEqual(s.unlocked, 7, 'old progress kept'); assert.strictEqual(s.best, 4000, 'old best kept'); assert.deepStrictEqual(s.stars, { 0: 3 }, 'old stars kept');
assert.deepStrictEqual(s.shop.equipped, { ball: 'b_game', trail: 't_game', rope: 'r_game', fx: 'f_game', theme: 'th_auto' }, 'old save equips the game\'s own look');
assert.deepStrictEqual([s.shop.v, s.shop.gems, s.shop.glowLevel, s.shop.hitbox], [1, 0, 'soft', false], 'old save gets the shop defaults');
assert.deepStrictEqual(s.shop.owned.sort(), ['b_game', 'f_game', 'r_game', 't_game', 'th_auto'], 'only the starter items are owned');
G('localStorage.getItem = () => null');
s = J('shopMigrate({ owned: ["b_neon", "nope"], equipped: { ball: "b_glass", trail: "t_comet" }, gems: -5, glowLevel: "bright" })');
assert.strictEqual(s.equipped.ball, 'b_game', 'an equipped item that is not owned falls back to the default');
assert.strictEqual(s.equipped.trail, 't_game', 'same for trails'); assert.strictEqual(s.gems, 0, 'negative gems are dropped'); assert.strictEqual(s.glowLevel, 'soft', 'unknown glow falls back'); assert.ok(!s.owned.includes('nope'), 'unknown ids are dropped');

/* ---- 3. equipping an unowned item is rejected and changes nothing ---- */
G('save.shop = shopMigrate(null); save.shop.gems = 1000');
const eq0 = J('save.shop.equipped');
for (const id of ['b_neon', 't_rainbow', 'r_whip', 'f_glitch', 'th_aurora']) {
  const r = J('shopEquip("' + id + '")'); assert.deepStrictEqual([r.ok, r.reason], [false, 'not-owned'], id + ' cannot be equipped before it is owned');
}
assert.deepStrictEqual(J('shopEquip("bd_starter")').ok, false, 'a bundle is never equipped');
assert.deepStrictEqual(J('shopEquip("nope").ok'), false, 'unknown id rejected');
assert.deepStrictEqual(J('save.shop.equipped'), eq0, 'nothing changed');
assert.strictEqual(J('shopEquip("b_game").ok'), true, 'an owned starter equips');

/* ---- 4. buy and equip: gems = old gems - price; buying twice never charges twice ---- */
for (const id of ['b_neon', 'b_glass', 't_rainbow', 'r_chain', 'f_ripple', 'th_void']) {
  G('save.shop = shopMigrate(null); save.shop.gems = 1000');
  const it = SHOP_ITEM(id), price = J('shopPriceOf(SHOP_BY_ID["' + id + '"])');
  assert.ok(price <= it.price && price > 0, id + ' shelf price is never above the list price');
  assert.strictEqual(J('shopBuy("' + id + '", ' + price + ').ok'), true, id + ' buys');
  assert.strictEqual(G('save.shop.gems'), 1000 - price, id + ': gems = old gems - price');
  assert.strictEqual(J('shopEquip("' + id + '").ok'), true, id + ' equips after buying');
  assert.strictEqual(G('save.shop.equipped["' + it.slot + '"]'), id, id + ' is equipped');
  assert.strictEqual(J('shopBuy("' + id + '", ' + price + ').ok'), false, id + ' cannot be bought twice'); assert.strictEqual(G('save.shop.gems'), 1000 - price, 'second buy charged nothing');
}
function SHOP_ITEM(id) { return J('SHOP_BY_ID["' + id + '"]'); }
G('save.shop = shopMigrate(null); save.shop.gems = 1000');                    // the real button flow (shopDoBuy: buy, then equip, one tap)
{
  const price = J('shopPriceOf(SHOP_BY_ID.b_neon)');
  G('shopOpenFlag = true; shopTab = "ball"; shopSel = "b_neon"; shopDoBuy(SHOP_BY_ID.b_neon, ' + price + ')');
  assert.strictEqual(G('save.shop.gems'), 1000 - price, 'shopDoBuy: gems = old gems - price');
  assert.strictEqual(G('save.shop.equipped.ball'), 'b_neon', 'shopDoBuy equips what it bought');
}
G('save.shop = shopMigrate(null); save.shop.gems = 10');
assert.deepStrictEqual([J('shopBuy("b_neon", 100).ok'), J('shopBuy("b_neon", 100).reason')], [false, 'gems'], 'too few gems: rejected');
assert.strictEqual(G('save.shop.gems'), 10, 'nothing charged when short');
assert.strictEqual(G('save.shop.owned.includes("b_neon")'), false, 'nothing granted when short');

/* ---- 5. the hitbox ring is P.r for every ball skin; drawing a skin never changes P.r ---- */
const balls = J('SHOP_ITEMS.filter(i => i.slot === "ball").map(i => i.id)'); assert.ok(balls.length >= 8, 'all ball skins found');
G('globalThis.__arcs = []; ctx.arc = (x, y, r) => __arcs.push(r)');
const rec = 'new Proxy({}, { get: (t, k) => k === "createRadialGradient" ? () => ({ addColorStop() {} }) : (k in t ? t[k] : () => {}), set: (t, k, v) => (t[k] = v, true) })';
const radii = new Set();
for (const id of balls) {
  G('P.r = 11; SK_PREVIEW = { ball: "' + id + '" }; __arcs.length = 0; skHitbox()');
  const r = J('__arcs'); assert.strictEqual(r.length, 1, 'one hitbox arc for ' + id); radii.add(r[0]);
  G('skDrawBall(' + rec + ', "' + id + '", 50, 50, P.r, 1.4, 1, 0, 1)');
  assert.strictEqual(G('P.r'), 11, 'drawing ' + id + ' leaves P.r alone');
}
assert.strictEqual(radii.size, 1, 'the hitbox radius is the same for every ball skin'); assert.strictEqual([...radii][0], 11, 'and it is P.r');
G('SK_PREVIEW = null');

/* ---- 6. the default ids use the game's own drawing ---- */
const t = (src) => G(src);
assert.strictEqual(t('skDrawBall(ctx, "b_game", 0, 0, 11, 0, 1, 0, 1)'), false, 'default ball: the game draws it');
assert.strictEqual(t('skDrawTrail(ctx, "t_game", [], 11, 0)'), false, 'default trail: the game draws it');
assert.strictEqual(t('skDrawRope(ctx, "r_game", 0, 0, 1, 1, 0, 11, 0, false)'), false, 'default rope: the game draws it');
assert.strictEqual(t('skIsFx("f_game")'), false, 'default effect: the game\'s own bursts');
G('save.shop = shopMigrate(null); SK_PREVIEW = null');
assert.strictEqual(t('skReleaseFx()'), false, 'default effect does not take over the release burst');
assert.strictEqual(t('skDeathFx()'), false, 'default effect does not take over the crash burst');
assert.strictEqual(t('skThemeOverride()'), null, 'default theme: the level decides the sky');
G('SK_PREVIEW = { theme: "th_solar" }'); assert.ok(t('skThemeOverride()') !== null, 'a theme item does override the sky (in the preview)'); G('SK_PREVIEW = null');

console.log('test-shop: all checks passed');
