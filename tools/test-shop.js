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

/* ---- 7. save migration: no save at all, an old save (section 2), bad data ---- */
const DEF_EQ = { ball: 'b_game', trail: 't_game', rope: 'r_game', fx: 'f_game', theme: 'th_auto' };
const sane = (sh, tag) => {
  assert.ok(sh && typeof sh === 'object' && !Array.isArray(sh), tag + ': shop block is an object');
  assert.strictEqual(sh.v, 1, tag + ': version'); assert.ok(Array.isArray(sh.owned) && new Set(sh.owned).size === sh.owned.length, tag + ': owned is a list without duplicates');
  for (const id of Object.values(DEF_EQ)) assert.ok(sh.owned.includes(id), tag + ': starter ' + id + ' is always owned');
  for (const id of sh.owned) assert.ok(J('!!SHOP_BY_ID[\"' + id + '\"]'), tag + ': unknown id ' + id + ' kept');
  for (const [slot, id] of Object.entries(sh.equipped)) { assert.ok(sh.owned.includes(id), tag + ': equipped ' + id + ' is not owned'); assert.strictEqual(J('SHOP_BY_ID[\"' + id + '\"].slot'), slot, tag + ': ' + id + ' sits in the wrong slot'); }
  assert.deepStrictEqual(Object.keys(sh.equipped).sort(), Object.keys(DEF_EQ).sort(), tag + ': every slot has an item');
  assert.ok(Number.isInteger(sh.gems) && sh.gems >= 0, tag + ': gems is a whole number >= 0 (' + sh.gems + ')');
  assert.ok(['off', 'soft', 'full'].includes(sh.glowLevel), tag + ': glow level'); assert.strictEqual(typeof sh.hitbox, 'boolean', tag + ': hitbox flag');
  for (const k of ['lv', 'tiers', 'seenNew']) assert.strictEqual(typeof sh[k], 'object', tag + ': ' + k + ' is an object');
};
G('localStorage.getItem = () => null');                                      // no save at all
{ const sh = J('loadSave().shop'); sane(sh, 'no save'); assert.deepStrictEqual(sh.equipped, DEF_EQ, 'no save: the game\'s own look'); assert.strictEqual(sh.gems, 0, 'no save: 0 gems'); }
sane(J('shopMigrate(null)'), 'null'); sane(J('shopMigrate(undefined)'), 'undefined');
for (const bad of ['not json{', '', '"a string"', '[1,2,3]', 'null', '12', 'true', '{"shop":"x"}', '{"shop":[]}', '{"shop":5}',
  '{"shop":{"owned":"b_neon","equipped":[],"gems":"9","glowLevel":5,"hitbox":"yes","lv":null,"tiers":3,"seenNew":"x"}}',
  '{"shop":{"owned":[null,1,{},"b_neon","b_neon"],"equipped":{"ball":"t_comet","trail":"b_neon","rope":null,"fx":{}},"gems":1e999}}',
  '{"shop":{"gems":-40,"glowLevel":"blinding","dailyDone":-1,"dailyPaid":7}}',
  '{"shop":{"owned":["b_plasma"],"equipped":{"ball":"b_plasma"},"gems":12.9}}']) {
  G('localStorage.getItem = () => ' + JSON.stringify(bad));
  let sh; try { sh = J('loadSave().shop'); } catch (e) { assert.fail('loadSave threw on ' + JSON.stringify(bad) + ': ' + e.message); }
  sane(sh, 'bad data ' + JSON.stringify(bad).slice(0, 40));
}
G('localStorage.getItem = () => ' + JSON.stringify('{"shop":{"owned":["b_plasma"],"equipped":{"ball":"b_plasma"},"gems":12.9}}'));
assert.deepStrictEqual([J('loadSave().shop.equipped.ball'), J('loadSave().shop.gems')], ['b_plasma', 12], 'good data survives (gems floored)');
G('localStorage.getItem = () => null');

/* ---- 8. pressing a button twice never charges twice (the real buttons: shopDoBuy, a bundle, shopAct) ---- */
G('save.shop = shopMigrate(null); save.shop.gems = 5000; shopOpenFlag = true; shopTab = "ball"');
for (const id of ['b_plasma', 't_ribbon', 'f_confetti', 'bd_starter']) {
  const price = J('shopPriceOf(SHOP_BY_ID["' + id + '"])'), g0 = G('save.shop.gems');
  G('shopSel = "' + id + '"; shopDoBuy(SHOP_BY_ID["' + id + '"], ' + price + '); shopDoBuy(SHOP_BY_ID["' + id + '"], ' + price + ')');
  assert.strictEqual(G('save.shop.gems'), g0 - price, id + ': two presses charged ' + (g0 - G('save.shop.gems')) + ', expected one price (' + price + ')');
  assert.strictEqual(J('shopCanBuy("' + id + '", ' + price + ').reason'), 'owned', id + ': after buying it reads as owned');
}
{ const g0 = G('save.shop.gems'); for (let i = 0; i < 5; i++) J('shopBuy("b_neon", 100)'); assert.strictEqual(G('save.shop.gems'), g0 - 100, 'five direct buys of one item charge once'); }

/* ---- 9. the daily shelf: same date -> same shelf, own RNG ---- */
const shelfFor = d => { G('localDateKey = () => ' + JSON.stringify(d) + '; shelfCache = null'); return J('shopShelf()'); };
G('save.shop = shopMigrate(null)');
{
  const dates = Array.from({ length: 40 }, (_, i) => '2026-' + String(1 + Math.floor(i / 28)).padStart(2, '0') + '-' + String(1 + (i % 28)).padStart(2, '0'));
  G('globalThis.__gen = 0; globalThis.__rnd = 0; globalThis.__g0 = genRng; globalThis.__m0 = Math.random; genRng = () => { __gen++; return __g0(); }; Math.random = () => { __rnd++; return __m0(); }');
  const seen = new Set();
  for (const d of dates) {
    const a = shelfFor(d), b = shelfFor(d), c = shelfFor(d);
    assert.deepStrictEqual(a, b, d + ': the shelf of one date changed between two builds'); assert.deepStrictEqual(a, c, d + ': third build differs');
    assert.strictEqual(a.length, 3, d + ': 3 items'); assert.strictEqual(new Set(a).size, 3, d + ': no duplicates');
    for (const id of a) { const it = SHOP_ITEM(id); assert.ok(!it.starter && it.slot !== 'bundle' && it.unlock === 'shop', d + ': ' + id + ' may not be on a shelf'); }
    seen.add(a.join());
  }
  assert.ok(seen.size >= 5, 'the shelf changes from day to day (' + seen.size + ' different shelves in ' + dates.length + ' days)');
  G('shelfCache = null; localDateKey = () => "2026-03-01"; shopShelf(); shopShelf(); shopPriceOf(SHOP_BY_ID.b_glass)');
  assert.strictEqual(G('__gen'), 0, 'the shelf never draws from the game\'s generation RNG (genRng)');
  assert.strictEqual(G('__rnd'), 0, 'the shelf never calls Math.random');
  G('genRng = __g0; Math.random = __m0');
  const key = '2026-03-01'; G('localDateKey = () => ' + JSON.stringify(key) + '; shelfCache = null');
  const exp = J('(() => { const rng = mulberry32(hashStr("pulse-anchor-shelf:" + "' + key + '")); const pool = SHOP_ITEMS.filter(i => !i.starter && i.unlock === "shop" && i.slot !== "bundle"); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = pool[i]; pool[i] = pool[j]; pool[j] = t; } const out = [], sl = {}; for (const it of pool) { if (out.length >= SHOP_ECON.shelfCount) break; if (!sl[it.slot]) { sl[it.slot] = 1; out.push(it.id); } } for (const it of pool) { if (out.length >= SHOP_ECON.shelfCount) break; if (!out.includes(it.id)) out.push(it.id); } return out; })()');
  assert.deepStrictEqual(J('shopShelf()'), exp, 'the shelf is exactly mulberry32(hashStr("pulse-anchor-shelf:" + date))');
}
{ /* shop code does not move a level: the same level before and after buying, equipping, drawing effects and rolling shelves */
  const layout = () => { G('startRun(4); generate(-cfg.goal-400)'); return G('JSON.stringify([anchors.map(a => [a.x, a.y, a.type]), barriers, gems, zones])'); };
  const before = layout();
  G('save.shop = shopMigrate(null); save.shop.gems = 3000; shopBuy("b_plasma", 250); shopEquip("b_plasma"); for (let d = 1; d < 20; d++) { localDateKey = () => "2026-05-" + (10 + d); shelfCache = null; shopShelf(); } skSpawnFx("f_confetti", "death", 10, 10, 0)');
  assert.strictEqual(layout(), before, 'level 5 is the same after shop activity');
  G('skFxClear()');
}

/* ---- 10. effects stay under the particle cap; 6 live effects at most ---- */
const STUB = '(function mk() { const store = {}; return new Proxy(function () {}, { get(_, k) { if (k in store) return store[k]; if (k === Symbol.toPrimitive) return () => 0; if (k === "then" || typeof k === "symbol") return undefined; return (store[k] = mk()); }, set(_, k, v) { store[k] = v; return true; }, apply() { return mk(); }, construct() { return mk(); } }); })()';
G('globalThis.__sc = ' + STUB);
{
  const fxIds = J('Object.keys(SK_FXSPEC)'), cap = G('SK_FX_CAP'), max = G('SK_FX_MAX'); assert.ok(fxIds.length >= 5, 'all effect specs found');
  G('globalThis.__n = 0; globalThis.__one = skDrawFxOne; skDrawFxOne = (c, id, kind, age, x, y, u, seed, n) => { __n += n; return __one(c, id, kind, age, x, y, u, seed, n); }');
  let worst = 0;
  for (const id of fxIds) for (const kind of ['death', 'release']) {
    G('skFxClear(); for (let k = 0; k < 12; k++) skSpawnFx("' + id + '", "' + kind + '", 200 + k, 300, 0)');
    assert.ok(G('skFx.length') <= max, id + ' ' + kind + ': ' + G('skFx.length') + ' live effects, max ' + max);
    G('__n = 0; skDrawFx(__sc, 0.05, 1, -1e6, 1e6)'); const n = G('__n'); worst = Math.max(worst, n);
    /* skDrawFx gives every effect at least one particle once the budget is used up, so the hard ceiling is cap + (effects - 1) */
    assert.ok(n <= cap + max - 1, id + ' ' + kind + ': ' + n + ' particles in one frame, cap ' + cap);
  }
  G('skFxClear(); for (const id of Object.keys(SK_FXSPEC)) skSpawnFx(id, "death", 200, 300, 0); skSpawnFx("f_confetti", "death", 200, 300, 0)');
  G('__n = 0; skDrawFx(__sc, 0.05, 1, -1e6, 1e6)'); assert.ok(G('__n') <= cap + max - 1, 'mixed effects: ' + G('__n') + ' particles, cap ' + cap);
  G('skDrawFxOne = __one; skFxClear()');
  console.log('test-shop: heaviest frame of effects = ' + worst + ' particles (cap ' + cap + ', max ' + max + ' live effects)');
}

/* ---- 11. frame time with the heaviest trail + effect equipped (JS cost only: a recording canvas that does nothing) ---- */
{
  G('save.shop = shopMigrate(null); globalThis.__pts = Array.from({ length: 120 }, (_, i) => ({ x: 100 + Math.sin(i * 0.1) * 80, y: 300 + i * 3, id: i, sp: 300 }))');
  const timeIt = (expr, n) => { G('for (let i = 0; i < 30; i++) { ' + expr + ' }'); const t0 = process.hrtime.bigint(); G('for (let i = 0; i < ' + n + '; i++) { ' + expr + ' }'); return Number(process.hrtime.bigint() - t0) / 1e6 / n; };
  const trails = J('SHOP_ITEMS.filter(i => i.slot === "trail" && !i.starter).map(i => i.id)'), fxs = J('Object.keys(SK_FXSPEC)');
  const tt = trails.map(id => [id, timeIt('skDrawTrail(__sc, "' + id + '", __pts, 11, i * 0.016)', 200)]).sort((a, b) => b[1] - a[1]);
  const ft = fxs.map(id => [id, timeIt('skFxClear(); for (let k = 0; k < 6; k++) skSpawnFx("' + id + '", "death", 200 + k * 10, 300, 0); skDrawFx(__sc, 0.2, 1, -1e6, 1e6)', 200)]).sort((a, b) => b[1] - a[1]);
  const heavyT = tt[0][0], heavyF = ft[0][0];
  const frame = timeIt('skDrawTrail(__sc, "' + heavyT + '", __pts, 11, i * 0.016); skDrawRope(__sc, "r_chain", 240, 200, 300, 420, i * 0.016, 11, 0, false); skDrawBall(__sc, "b_plasma", 300, 420, 11, i * 0.016, 1, 0, 1); skFxClear(); for (let k = 0; k < 6; k++) skSpawnFx("' + heavyF + '", "death", 200 + k * 10, 300, 0); skDrawFx(__sc, 0.2, 1, -1e6, 1e6)', 300);
  G('skFxClear()');
  console.log('test-shop: heaviest trail ' + heavyT + ' ' + tt[0][1].toFixed(3) + ' ms, heaviest effect ' + heavyF + ' ' + ft[0][1].toFixed(3) + ' ms, whole frame (trail + rope + ball + 6 effects) ' + frame.toFixed(3) + ' ms');
  assert.ok(frame < 8, 'one frame of the heaviest trail + effect costs ' + frame.toFixed(2) + ' ms of JS (limit 8 ms of a 16.7 ms frame)');
}

/* ---- 12. the starter cards draw the game's own look (colour skin, glow sprite, outline), not a copy with fixed colours ---- */
{
  G('globalThis.__log = []; globalThis.__rc = new Proxy({}, { get: (t, k) => k in t ? t[k] : (...a) => { __log.push([String(k), ...a]); return String(k).startsWith("create") ? { addColorStop() {} } : undefined; }, set: (t, k, v) => { __log.push(["=" + String(k), v]); t[k] = v; return true; } })');
  const log = () => J('__log'), has = (l, name, v) => l.some(e => e[0] === name && (v === undefined || e[1] === v));
  G('save.skin = "rose"; save.quality = "high"; __log.length = 0; smBall(__rc, "b_game", 50, 50, 11, 1.4, 1, 0, 1)');
  let l = log(); assert.ok(has(l, '=fillStyle', '#fff') && has(l, '=strokeStyle', 'rgba(8,4,20,.9)'), 'default ball card: the game\'s white disc with its dark outline'); assert.ok(l.some(e => e[0] === 'arc' && e[3] === 11), 'default ball card: radius is r');
  assert.ok(l.some(e => e[0] === 'drawImage'), 'default ball card: the game\'s glow sprite (glowSprite) is drawn on high quality');
  G('__log.length = 0; smTrail(__rc, "t_game", __pts, 11, 1.4)'); l = log(); assert.ok(has(l, '=strokeStyle', '#ff6fb5'), 'default trail card follows the colour skin (rose = #ff6fb5)');
  G('__log.length = 0; smRope(__rc, "r_game", 50, 20, 90, 70, 1.4, 11)'); l = log(); assert.ok(has(l, '=strokeStyle', '#7ff0ff') && has(l, '=strokeStyle', '#fff'), 'default rope card: the game\'s cyan rope with a white core');
  G('save.quality = "low"; __log.length = 0; smBall(__rc, "b_game", 50, 50, 11, 1.4, 1, 0, 1)'); l = log();
  assert.ok(!l.some(e => e[0] === 'drawImage'), 'LOW quality: the card draws no glow sprite');
  G('__log.length = 0; smAnchor(__rc, 50, 50, "#22e6ff", 1); smLaser(__rc, 10, 90, 20, 1, 1, 0, 1)'); l = log(); assert.ok(!l.some(e => e[0] === 'createRadialGradient' || e[0] === 'createLinearGradient'), 'LOW quality: no anchor glow and no laser glow band on the cards');
  G('save.quality = "high"; save.skin = "core"');
}

/* ---- 13. no canvas.sMini is ever position:fixed (the static half; tools/shop-browser.js checks the computed style in a real browser) ---- */
{
  const fs = require('fs'), path = require('path'), css = fs.readFileSync(path.join(__dirname, '..', 'src', 'style.css'), 'utf8');
  let rules = 0;
  for (const m of css.matchAll(/([^{}]*sMini[^{}]*)\{([^}]*)\}/g)) { rules++; assert.ok(!/position\s*:\s*fixed/i.test(m[2]), 'a .sMini rule sets position:fixed: ' + m[1].trim().slice(-60)); }
  assert.ok(rules >= 2, 'the .sMini rules are in src/style.css');
  const base = css.match(/(?:^|[}\s])canvas\.sMini\s*\{([^}]*)\}/);
  assert.ok(base && /position\s*:\s*(static|absolute)/i.test(base[1]) && /touch-action\s*:\s*auto/i.test(base[1]), 'canvas.sMini must be position static / absolute with touch-action:auto (the game has canvas{position:fixed} for the main canvas)');
  assert.ok(/#shop\s+\.sTh\s+canvas\.sMini[^{]*\{[^}]*position\s*:\s*absolute/i.test(css) || /\.sTh\s+\.tile\s+canvas\.sMini[^{]*\{[^}]*position\s*:\s*absolute/i.test(css), 'the card canvas is absolute inside its tile');
}

console.log('test-shop: all checks passed');
