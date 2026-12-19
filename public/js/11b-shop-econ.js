'use strict';
/* ======================================================================
   11b. SHOP ECONOMY + FLOW  (cosmetics only; every number lives in SHOP_ECON / SHOP_PRICES in 02b-items.js)
   Gem rewards touch ONLY save.shop. The daily shelf uses its OWN date-seeded RNG (never the level RNG), so levels stay byte-identical.
   ====================================================================== */
const SHOP_EARN_TEXT = 'Earn gems: clear levels (+' + SHOP_ECON.clear + '), clear with no hits (+' + SHOP_ECON.noHit + '), finish the daily challenge (+' + SHOP_ECON.dailyFirst +
  '), and your first clear of a level with gravity wells, portals or switches (+' + SHOP_ECON.tier + ' each).';

/* ---------- earning ---------- */
function shopGemLine(res) {                                    // one line on the clear screen: "+25 gems" and why
  let el = $('lcGems');
  if (!el) { el = document.createElement('div'); el.id = 'lcGems'; const ref = $('lcNoHit'); if (ref && ref.parentNode) ref.parentNode.insertBefore(el, ref.nextSibling); else return; }
  if (!res || !res.gems) { el.classList.add('hide'); el.textContent = ''; return; }
  el.classList.remove('hide');
  el.innerHTML = ico('gem', 'in') + '<b>+' + res.gems + ' gems</b> <span>' + res.notes.join(' \u00B7 ') + '</span>';
}
function shopClearRewards(o) {                                 // o: { seq, n, bonus, noHit }
  try {
    const s = save.shop, notes = []; let gems = 0;
    const bits = s.lv[o.seq] | 0;
    if (o.bonus) {
      if (!(bits & 4)) { gems += SHOP_ECON.bonus; notes.push('bonus round'); s.lv[o.seq] = bits | 4; }
    } else {
      if (!(bits & 1)) { gems += SHOP_ECON.clear; notes.push('level clear'); } else { gems += SHOP_ECON.replay; notes.push('replay'); }
      if (o.noHit && !(bits & 2)) { gems += SHOP_ECON.noHit; notes.push('no-hit'); }
      s.lv[o.seq] = bits | 1 | (o.noHit ? 2 : 0);
      const row = levelRow(o.n);
      for (const k of ['well', 'portal', 'switch']) {
        if (row && row[k] > 0 && !s.tiers[k]) { s.tiers[k] = 1; gems += SHOP_ECON.tier; notes.push('first ' + SHOP_TIER_NAME[k] + ' clear'); }
      }
    }
    if (gems) shopAddGems(gems); else persist();
    const res = { gems, notes }; shopGemLine(res); return res;
  } catch (e) { return { gems: 0, notes: [] }; }
}
function shopDailyRewards(first) {                             // finishing the daily challenge layout
  try {
    const s = save.shop, key = localDateKey(new Date()); let gems, note;
    if (s.dailyPaid !== key) { s.dailyPaid = key; s.dailyDone = (s.dailyDone || 0) + 1; gems = SHOP_ECON.dailyFirst; note = 'daily challenge'; }
    else { gems = SHOP_ECON.dailyAgain; note = 'daily replay'; }
    shopAddGems(gems);
    const res = { gems, notes: [note] }; shopGemLine(res); return res;
  } catch (e) { return { gems: 0, notes: [] }; }
}

/* ---------- daily shelf (3 items, date-seeded RNG of its own) ---------- */
let shelfCache = null;
function shopShelf() {
  const key = localDateKey(new Date());
  if (shelfCache && shelfCache.key === key) return shelfCache.items;
  const rng = mulberry32(hashStr('pulse-anchor-shelf:' + key));      // its own RNG: never the level / game RNG
  const pool = SHOP_ITEMS.filter(i => !i.starter && i.unlock === 'shop' && i.slot !== 'bundle');
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
  const out = [], slots = {};
  for (const it of pool) { if (out.length >= SHOP_ECON.shelfCount) break; if (!slots[it.slot]) { slots[it.slot] = 1; out.push(it.id); } }
  for (const it of pool) { if (out.length >= SHOP_ECON.shelfCount) break; if (!out.includes(it.id)) out.push(it.id); }
  shelfCache = { key, items: out }; return out;
}
function shopShelfPrice(it) { return Math.max(5, Math.round(it.price * (1 - SHOP_ECON.shelfOff) / 5) * 5); }
function shopPriceOf(it) { return (it && !it.starter && shopShelf().includes(it.id) && !shopOwns(it.id)) ? shopShelfPrice(it) : (it ? it.price : 0); }
function shopTimeLeft() {
  const n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1), mins = Math.max(1, Math.ceil((m - n) / 60000));
  return Math.floor(mins / 60) + 'h ' + (mins % 60) + 'm';
}
/* ---------- confirm sheet (only for prices at or above SHOP_ECON.confirmAt) ---------- */
let sheetOpenAt = 0, sheetItem = null, sheetPrice = 0;
function shopSheetEnsure() {
  if ($('shopSheet')) return;
  const d = document.createElement('div'); d.id = 'shopSheet'; d.className = 'hide'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'shopSheetT');
  d.innerHTML = '<div class="box"><h3 id="shopSheetT"></h3><p id="shopSheetP"></p><div class="row"><button id="btnSheetNo" class="btn" type="button">CANCEL</button><button id="btnSheetYes" class="btn primary" type="button"></button></div></div>';
  $('shop').appendChild(d);
  $('btnSheetNo').addEventListener('click', shopSheetClose);
  $('btnSheetYes').addEventListener('click', () => { if (performance.now() - sheetOpenAt < 350) return; const it = sheetItem, pr = sheetPrice; shopSheetClose(); if (it) shopDoBuy(it, pr); });
  d.addEventListener('click', e => { if (e.target === d) shopSheetClose(); });
  d.addEventListener('keydown', e => {                                  // keep Tab inside the sheet
    if (e.key !== 'Tab') return; const a = $('btnSheetNo'), b = $('btnSheetYes');
    if (e.shiftKey && document.activeElement === a) { b.focus(); e.preventDefault(); } else if (!e.shiftKey && document.activeElement === b) { a.focus(); e.preventDefault(); }
  });
}
function shopSheetOpen(it, price) {
  shopSheetEnsure(); sheetItem = it; sheetPrice = price; sheetOpenAt = performance.now();
  $('shopSheetT').textContent = 'Buy ' + it.name + '?';
  $('shopSheetP').innerHTML = SHOP_RARITY[it.rarity].name + ' ' + SHOP_SLOT_ONE[it.slot] + ' \u00B7 ' + ico('gem', 'in') + price + ' gems. You will have ' + (save.shop.gems - price) + ' left.' + (it.slot === 'bundle' ? '' : ' It is equipped right away.') + (it.slot === 'bundle' ? ' Includes: ' + it.items.map(id => SHOP_BY_ID[id].name).join(', ') + '.' : '');
  $('btnSheetYes').innerHTML = (it.slot === 'bundle' ? 'BUY' : 'BUY & EQUIP') + ' \u00B7 ' + price + ' ' + ico('gem', 'in');
  $('btnSheetYes').setAttribute('aria-label', 'Buy ' + (it.slot === 'bundle' ? '' : 'and equip ') + it.name + ' for ' + price + ' gems');
  $('shopSheet').classList.remove('hide'); $('btnSheetYes').focus();
}
function shopSheetClose() { const d = $('shopSheet'); if (d && !d.classList.contains('hide')) { d.classList.add('hide'); const b = $('btnShopAct'); if (b) b.focus(); } sheetItem = null; }
const shopSheetIsOpen = () => { const d = $('shopSheet'); return !!d && !d.classList.contains('hide'); };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && shopSheetIsOpen()) { e.stopImmediatePropagation(); e.preventDefault(); shopSheetClose(); } }, true);

/* ---------- buy / equip with a short animation and a sound ---------- */
function shopAnim(slot) {                                       // class-based pulse; CSS switches it off for prefers-reduced-motion
  const els = [$('btnShopAct'), document.querySelector('#shopRow .sTh.sel'), document.querySelector('#shopTabs [data-tab="' + slot + '"]')];
  for (const el of els) if (el) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); setTimeout(() => el.classList.remove('pop'), 650); }
}
function shopDoBuy(it, price) {
  const r = shopBuy(it.id, price);
  if (!r.ok) { Snd.deny(); shopSay(r.reason === 'gems' ? 'Not enough gems.' : 'Cannot buy that.'); shopRender(); return; }
  Snd.starEarn(); Haptic.buzz('star');
  if (it.slot === 'bundle') { shopSel = it.items[0]; shopTab = SHOP_BY_ID[it.items[0]].slot; shopSay(it.name + ' bought. Its items are yours. Tap Equip to wear one.'); }
  else { shopEquip(it.id); shopSay(it.name + ' bought and equipped.'); }              // one tap: buying also equips (the item is yours to swap back any time)
  shopRender(); shopAnim(it.slot); shopCelebrate(it); shopToast(it.slot === 'bundle' ? it.name + ' is yours' : it.name + ' equipped', 'buy');
  const ab = $('btnShopAct'); ab.classList.remove('bought'); void ab.offsetWidth; ab.classList.add('bought'); setTimeout(() => ab.classList.remove('bought'), 1100);
}
function shopDoEquip(it) {
  const r = shopEquip(it.id);
  if (!r.ok) { Snd.deny(); return; }
  Snd.ready(); Haptic.buzz('latch'); shopSay(it.name + ' equipped.'); shopRender(); shopAnim(it.slot); shopToast(it.name + ' equipped', 'eq');
}
function shopNeedMsg(it) {
  const need = shopPriceOf(it) - save.shop.gems;
  return 'You need ' + need + ' more gems for ' + it.name + '. ' + SHOP_EARN_TEXT;
}
function shopAct() {                                            // the one bottom button: Buy & equip / Equip (two taps: select, then this)
  const it = shopSelItem(); if (!it) return;
  const st = shopStatus(it);
  if (st.kind === 'owned' && it.slot !== 'bundle') { shopDoEquip(it); return; }
  if (st.kind !== 'price') return;
  const price = shopPriceOf(it), c = shopCanBuy(it.id, price);
  if (!c.ok) {
    if (c.reason === 'gems') { Snd.deny(); Haptic.buzz('warn'); const gc = $('shopGems').parentNode; gc.classList.remove('shake'); void gc.offsetWidth; gc.classList.add('shake'); setTimeout(() => gc.classList.remove('shake'), 500); shopSay(shopNeedMsg(it)); const n = document.querySelector('#shopInfo .need'); if (n) { n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); } }
    return;
  }
  if (price >= SHOP_ECON.confirmAt) shopSheetOpen(it, price); else shopDoBuy(it, price);
}

/* ---------- Try: replays the little scene with the selected item and everything equipped. Never equips. ---------- */
function shopTry() {
  const it = shopSelItem(); if (!it) return;
  shopPreviewSync(); shopDemoReset(); Snd.ui(); shopSay('Trying ' + it.name + '. Not equipped.');
}
