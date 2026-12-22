'use strict';
/* ======================================================================
   11a. SHOP SCREEN  (cosmetics only; see 02b-items.js for the item table and 03-save.js for buy / equip)
   The big preview on top is the game's REAL renderer: this screen runs the menu demo loop with a scripted scene
   (a real anchor, the real ball swinging, released and crashing into a real laser) and leaves a transparent window in the shop screen
   through which the game canvas shows. The scene is scripted for show only: it never runs the game's physics or touches any level.
   ====================================================================== */
const SHOP_TAB_LABEL = { ball: 'Ball', trail: 'Trail', rope: 'Rope', fx: 'Effects', theme: 'Themes', bundle: 'Bundles' };
const SHOP_SLOT_ONE = { ball: 'ball', trail: 'trail', rope: 'rope', fx: 'effect', theme: 'theme', bundle: 'bundle' };
const SHOP_GLOW_LABEL = { off: 'Off', soft: 'Soft', full: 'Full' };
let shopOpenFlag = false, shopTab = 'ball', shopSel = null, SK_HITBOX = false, shopCompare = false;
const shopIsOpen = () => shopOpenFlag;

/* ---------- live preview scene ---------- */
const SD = { ph: 'swing', t: 0, ang: -7.2, top: 0, h: 300, laser: null, vx: 0, vy: 0, fxDone: false, cam: '', clock: 0, frozen: false, still: false };
function shopStageRect() {
  const r = $('shopStage').getBoundingClientRect(); SD.top = r.top; SD.h = Math.max(120, r.height);
}
/* Per-tab camera. Show-only: its own tiny motion, never the game's step(). The camera is just zoom + a scripted ball path:
   ball / bundle: close-up (zoom 3, slow pulse), trail: figure-eight path, rope: wide close swing, effects: release + crash loop (zoom 1.6),
   themes: wide view with a small swing. prefers-reduced-motion: the scene is run once to a fixed moment and then shown as a still frame. */
const SHOP_CAM_Z = { ball: 1, trail: 1, rope: 1, fx: 1, theme: 1 };           // the game's own zoom (1) everywhere, so the anchor, ball and rope are the same size as in play
const SHOP_STILL_T = { ball: 0.9, trail: 1.7, rope: 0.7, theme: 0.8 };       // fx runs until just after the crash instead
const shopCamKey = () => shopTab === 'bundle' ? 'ball' : shopTab;               // bundles use the Ball close-up
function shopDemoReset() {
  const k = shopCamKey();
  SD.cam = k; SD.ph = 'swing'; SD.t = 0; SD.ang = -7.2; SD.fxDone = false; SD.clock = 0; SD.frozen = false; SD.still = prefersReducedMotion;
  trailClear(); P.od = 0; P.charge = 0; P.vx = 0; P.vy = 0;
  anchors = k === 'trail' ? [] : [demoA]; barriers = (k === 'fx' && SD.laser) ? [SD.laser] : [];
  zoom = SHOP_CAM_Z[k]; skFxClear(); partN = 0; popN = 0;
}
function shopDemoInit() {
  shopStageRect();
  SD.laser = { kind: 'gate', y: 0, baseCx: W / 2, cx: W / 2, gap: 0, amp: 0, spd: 0, ph: 0, side: 0, armT: -1 };   // a real full-width laser wall
  gems = []; shopDemoReset();
}
function shopSwingTo(a, R, ang, w) {            // ball hangs on the anchor at angle ang; w = angular speed (for the velocity the skins read)
  P.anchor = demoA; P.R = R; P.charge = 0;
  P.x = a.x + Math.cos(ang) * R; P.y = a.y + Math.sin(ang) * R;
  P.vx = -Math.sin(ang) * R * w; P.vy = Math.cos(ang) * R * w;
}
function shopSceneStep(dt) {
  const k = SD.cam; SD.clock += dt; SD.t += dt;
  zoom = SHOP_CAM_Z[k];                                 // no zoom pulse: same scale as the game
  const s = baseScale * zoom, y0 = SD.top / s, hS = SD.h / s, hw = VW / (2 * s), c = SD.clock;
  time += dt; camY = 0; boss = null;
  if (k === 'ball') {                                   // close-up: the ball hangs near the middle of the stage and sways a little
    demoA.x = W / 2; demoA.y = y0 + hS * 0.5; const R = Math.min(hS * 0.26, hw * 0.7);   // anchor in the exact middle of the stage; the ball and its orbit stay inside it (phone, laptop)
    shopSwingTo(demoA, R, Math.PI / 2 + 0.38 * Math.sin(c * 1.1), -0.42 * Math.cos(c * 1.1)); pushTrail();
  } else if (k === 'trail') {                           // figure-eight so the trail is long and easy to read; no anchor in view
    const A = hw * 0.68, B = hS * 0.26, w = 2.2, u = c * w;
    P.anchor = null; P.x = W / 2 + A * Math.sin(u); P.y = y0 + hS * 0.47 + B * Math.sin(2 * u);
    P.vx = A * w * Math.cos(u); P.vy = 2 * B * w * Math.cos(2 * u); pushTrail();
  } else if (k === 'rope') {                            // wide swing close to the anchor: the rope fills the stage
    demoA.x = W / 2; demoA.y = y0 + hS * 0.5; const R = Math.min(hS * 0.38, hw * 0.95 / 0.91);   // anchor in the middle; the widest swing (1.15 rad) still fits the width
    shopSwingTo(demoA, R, Math.PI / 2 + 1.15 * Math.sin(c * 1.9), 1.15 * 1.9 * Math.cos(c * 1.9)); pushTrail();
  } else if (k === 'theme') {                           // the sky and rails are the picture; the ball swings small in the middle
    demoA.x = W / 2; demoA.y = y0 + hS * 0.3; const R = hS * 0.2;
    shopSwingTo(demoA, R, Math.PI / 2 + 0.55 * Math.sin(c * 1.5), 0.55 * 1.5 * Math.cos(c * 1.5)); pushTrail();
  } else {                                              // fx: release and crash on a loop (the existing scene, larger)
    demoA.x = W * 0.36; demoA.y = y0 + hS * 0.30; SD.laser.y = y0 + hS * 0.86;
    const R = Math.min(105, hS * 0.27), w = 3.0;
    if (SD.ph === 'swing') {
      SD.ang += w * dt; P.anchor = demoA; P.R = R; P.charge = 0;
      P.x = demoA.x + Math.cos(SD.ang) * R; P.y = demoA.y + Math.sin(SD.ang) * R;
      P.vx = -Math.sin(SD.ang) * R * w; P.vy = Math.cos(SD.ang) * R * w;
      pushTrail();
      if (SD.t > 1.9 && Math.cos(SD.ang) > 0.8 && Math.sin(SD.ang) < -0.45) {       // let go on the upper right: the ball flies right and down
        SD.ph = 'fly'; SD.t = 0; P.anchor = null;
        if (!skReleaseFx()) burst(P.x, P.y, 6, '#7ff0ff', 200, 0.3, 6);
      }
    } else if (SD.ph === 'fly') {
      P.vy += 380 * dt; P.x += P.vx * dt; P.y += P.vy * dt; pushTrail();
      if (P.y >= SD.laser.y - P.r - 2 || SD.t > 2.2) {                                  // crash into the laser
        SD.ph = 'dead'; SD.t = 0;
        if (!skDeathFx()) { burst(P.x, P.y, CFG.BURST_DEATH_A, '#dff7ff', 430, 0.8, 5, 'chip', 380); burst(P.x, P.y, CFG.BURST_DEATH_B, '#ffffff', 300, 0.6, 4, 'chip', 380); }
        ringFx(P.x, P.y, '#ff4a6a', 120, 0.6);
        SD.dx = P.x; SD.dy = P.y; trailClear(); P.x = -9999; P.y = -9999; P.anchor = null;   // the ball is gone for a moment (the real game hides it too)
      }
    } else if (SD.t > 1.5 && !SD.still) shopDemoReset();
  }
  updateParts(dt);
}
function shopDemo(dt) {
  shopMinisTick();                                      // keeps the visible item cards alive (every other frame; nothing in reduced motion)
  if (SD.cam !== shopCamKey()) shopDemoReset();
  if (SD.still) {                                       // reduced motion: run the scene once to a fixed moment, then draw that frame
    if (!SD.frozen) {
      SD.frozen = true; const k = SD.cam;
      if (k === 'fx') { for (let i = 0; i < 700 && !(SD.ph === 'dead' && SD.t > 0.15); i++) shopSceneStep(1 / 60); }
      else for (let t = 0; t < SHOP_STILL_T[k]; t += 1 / 60) shopSceneStep(1 / 60);
    }
    return;
  }
  shopSceneStep(Math.min(dt, 0.05));
}

/* 11c-shop-minis.js is no longer used for browsing (no animated cards); its art helpers are reused for static thumbnails in step 3 */

/* ---------- state helpers ---------- */
const shopSelItem = () => SHOP_BY_ID[shopSel] || null;
function shopPreviewSync() {                       // "Try": show the item being looked at with everything already equipped. Never equips.
  const pv = Object.assign({}, save.shop.equipped), it = shopSelItem();
  if (it) { if (it.slot === 'bundle') for (const id of it.items) { const s = SHOP_BY_ID[id]; if (s) pv[s.slot] = id; } else if (pv[it.slot] !== undefined) pv[it.slot] = it.id; }
  SK_PREVIEW = shopCompare ? Object.assign({}, save.shop.equipped) : pv;       // while comparing, show exactly what is equipped
}
function shopStatus(it) {                          // -> { kind, text, canBuy }
  if (it.slot === 'bundle') { if (it.items.every(shopOwns)) return { kind: 'owned', text: 'Owned' }; }
  else if (shopOwns(it.id)) return save.shop.equipped[it.slot] === it.id ? { kind: 'equipped', text: 'Equipped' } : { kind: 'owned', text: 'Owned' };
  const c = shopCanBuy(it.id);
  if (c.reason === 'locked') return { kind: 'locked', text: 'Locked' };
  if (c.reason === 'bundle-only') return { kind: 'bundle', text: 'In a bundle' };
  return { kind: 'price', text: String(shopPriceOf(it)) };
}
function shopSay(msg) { const l = $('shopLive'); if (l) l.textContent = msg; }

/* ---------- render ---------- */
let shopLastGems = -1, shopGemRaf = 0;
function shopGemTween(from, to) {          // the balance counts down / up instead of jumping (instant in reduced motion or on first draw)
  const el = $('shopGems'); cancelAnimationFrame(shopGemRaf);
  if (from < 0 || from === to || prefersReducedMotion) { el.textContent = to; return; }
  const t0 = performance.now(), dur = Math.min(700, 250 + Math.abs(to - from) * 2);
  const tick = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(from + (to - from) * e); if (k < 1) shopGemRaf = requestAnimationFrame(tick); };
  shopGemRaf = requestAnimationFrame(tick);
}
function shopToast(msg, kind) {            // a short line on the stage: "Plasma is yours"
  const el = $('shopToast'); if (!el) return; el.textContent = msg; el.className = kind || '';
  void el.offsetWidth; el.classList.add('show'); clearTimeout(shopToast.t); shopToast.t = setTimeout(() => el.classList.remove('show'), 1700);
}
function shopCelebrate(it) {               // confetti ring on the live stage. Show-only: particles for the preview scene, never the game's step().
  if (prefersReducedMotion || SD.still || !shopOpenFlag) return;
  const x = P.x > -9000 ? P.x : W / 2, y = P.y > -9000 ? P.y : SD.top / (baseScale * zoom) + (SD.h / (baseScale * zoom)) * 0.4;
  const col = SHOP_RARITY[it.rarity].col;
  try { burst(x, y, 26, col, 340, 0.9, 7); burst(x, y, 14, '#ffffff', 220, 0.7, 5); ringFx(x, y, col, 150, 0.7); } catch (e) { /* decoration only */ }
}
function shopRenderTop() {
  const g = save.shards, chip = $('shopGems').parentNode;
  shopGemTween(shopLastGems, g);
  if (shopLastGems >= 0 && g !== shopLastGems) { chip.classList.remove('pop'); void chip.offsetWidth; chip.classList.add('pop'); setTimeout(() => chip.classList.remove('pop'), 650); }
  shopLastGems = g;
  const it = shopSelItem();
  if (it) {
    const st = shopStatus(it), rar = SHOP_RARITY[it.rarity], eq = st.kind === 'equipped';
    $('shopNowName').textContent = shopCompare ? 'Equipped' : it.name; $('shopNow').style.setProperty('--rar', rar.col);
    $('shopNowState').textContent = shopCompare ? 'Your current look. Let go to go back.' : eq ? 'Equipped' : st.kind === 'owned' ? 'Owned, previewing' : st.kind === 'price' ? 'Previewing, not yours yet \u00B7 ' + shopPriceOf(it) + ' shards' : 'Previewing, not yours yet';
    $('shopNow').classList.toggle('eq', eq || shopCompare);
  }
  document.querySelectorAll('#shopTabs [role=tab]').forEach(t => {
    const slot = t.dataset.tab, on = slot === shopTab, list = SHOP_ITEMS.filter(i => i.slot === slot);
    const have = list.filter(i => (slot === 'bundle' ? i.items.every(shopOwns) : shopOwns(i.id))).length;
    t.querySelector('.tc').textContent = have + '/' + list.length;
    t.setAttribute('aria-label', SHOP_TAB_LABEL[slot] + ', ' + have + ' of ' + list.length + ' owned');
    const ready = list.some(i => { if (i.slot === 'bundle' ? i.items.every(shopOwns) : shopOwns(i.id)) return false; const c = shopCanBuy(i.id, shopPriceOf(i)); return !!c.ok; });
    t.classList.toggle('ready', ready && !on);            // a dot: something in this tab is unlocked and you can afford it right now
    if (ready && !on) t.setAttribute('aria-label', t.getAttribute('aria-label') + ', something you can afford');
    t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1; t.classList.toggle('on', on);
  });
  shopPillMove();
}
function shopPillMove() {                  // the cyan pill under the active tab slides instead of jumping
  const box = $('shopTabs'), on = box.querySelector('[role=tab].on'); if (!on) return;
  let pill = $('shopPill'); if (!pill) { pill = document.createElement('i'); pill.id = 'shopPill'; pill.setAttribute('aria-hidden', 'true'); box.insertBefore(pill, box.firstChild); }
  pill.style.width = on.offsetWidth + 'px'; pill.style.transform = 'translateX(' + on.offsetLeft + 'px)'; pill.classList.toggle('inst', !pill.dataset.ready); pill.dataset.ready = '1';
  box.classList.add('hasPill');
}
function shopThumbCanvas(it, w, h) {      // first paint = one drawing of the item with the sk* art functions; shopRegisterMinis (11c) then keeps the visible cards moving.
  const cv = document.createElement('canvas'); cv.className = 'sMini'; cv.dataset.id = it.id; cv.setAttribute('aria-hidden', 'true');
  const dpr = Math.min(window.devicePixelRatio || 1, 2); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  try { shopMiniDraw({ ctx: cv.getContext('2d'), w, h, dpr, item: it }, 1.4); } catch (e) { /* art is decoration only */ }
  return cv;
}
function shopRenderRow() {                // ONE horizontally scrolling row of thumbnails for the current tab. Tapping selects only; it never buys or equips.
  const box = $('shopRow'); box.innerHTML = '';
  box.setAttribute('aria-label', SHOP_TAB_LABEL[shopTab]);
  const off = '-' + Math.round(SHOP_ECON.shelfOff * 100) + '%';
  for (const it of SHOP_ITEMS.filter(i => i.slot === shopTab)) {
    const st = shopStatus(it), b = document.createElement('button'), rar = SHOP_RARITY[it.rarity], price = shopPriceOf(it), sale = price < it.price;
    b.type = 'button'; b.className = 'sTh ' + it.rarity + (it.id === shopSel ? ' sel' : '') + ' st-' + st.kind + (it.slot === 'bundle' ? ' bundle' : ''); b.dataset.id = it.id; b.dataset.r = it.rarity; b.style.setProperty('--rar', rar.col);
    b.setAttribute('aria-pressed', it.id === shopSel ? 'true' : 'false');
    b.setAttribute('aria-label', it.name + ', ' + rar.name + ' ' + SHOP_SLOT_ONE[it.slot] + ', ' + (st.kind === 'price' ? price + ' shards' + (sale ? ', ' + off.slice(1) + ' off on today\u2019s shelf, was ' + it.price : '') : st.kind === 'locked' ? 'locked: ' + it.req.hint : st.text));
    const tile = document.createElement('span'); tile.className = 'tile';
    if (st.kind === 'locked') tile.classList.add('locked');
    tile.appendChild(shopThumbCanvas(it, it.slot === 'bundle' ? 168 : 112, 84));      // 4:3 tile (bundles 16:8); the real size is read again when the card is registered
    if (st.kind === 'price' && sale) { const d = document.createElement('span'); d.className = 'tag sv'; d.textContent = off; tile.appendChild(d); }
    else if (it.isNew && !save.shop.seenNew[it.id] && !shopOwns(it.id)) { const d = document.createElement('span'); d.className = 'tag nw'; d.textContent = 'NEW'; tile.appendChild(d); }
    if (st.kind === 'locked') { const m = document.createElement('span'); m.className = 'tag lk'; m.innerHTML = ico('lock', 'in') + 'Locked'; tile.appendChild(m); }
    b.appendChild(tile);
    const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = it.name; b.appendChild(nm);
    const pp = document.createElement('span'); pp.className = 'pp' + (st.kind === 'price' && save.shards < price ? ' short' : '');   // state / price UNDER the name, like the reference
    pp.innerHTML = st.kind === 'price' ? ico('gem', 'in') + '<b>' + price + '</b>' + (sale ? '<s>' + it.price + '</s>' : '')
      : st.kind === 'locked' ? ico('lock', 'in') + '<b>' + shopProgress(it).have + ' / ' + shopProgress(it).goal + '</b>' : st.kind === 'bundle' ? '<b>In a bundle</b>'
      : st.kind === 'equipped' ? ico('check', 'in') + '<b>Equipped</b>' : ico('check', 'in') + '<b>Owned</b>';
    b.appendChild(pp);
    b.addEventListener('click', () => {         // tap = select; tap the selected, owned card again = equip it (a fast second tap, no need to reach for the button)
      if (it.id === shopSel && shopStatus(it).kind === 'owned' && it.slot !== 'bundle') shopDoEquip(it); else shopSelect(it.id);
    });
    box.appendChild(b);
  }
  shopCenterSel(false); shopRenderPos();
  try { shopRegisterMinis(); } catch (e) { /* cards stay as the still first paint */ }
}
function shopRenderFoot() {                // the bottom bar: name, rarity, one description line, price, one big button
  const it = shopSelItem(), btn = $('btnShopAct'), info = $('shopInfo'), tryB = $('btnShopTry');
  btn.removeAttribute('aria-disabled');
  if (!it) { btn.disabled = true; btn.textContent = 'Pick an item'; info.textContent = ''; if (tryB) tryB.disabled = true; return; }
  if (tryB) { tryB.disabled = false; tryB.setAttribute('aria-label', 'Try ' + it.name + ' in the preview. Does not equip it'); }
  const rar = SHOP_RARITY[it.rarity], st = shopStatus(it), pr = shopProgress(it), price = shopPriceOf(it), sale = price < it.price;
  const line = it.slot === 'bundle' ? 'Includes ' + it.items.map(id => SHOP_BY_ID[id].name).join(', ') + '.' : it.desc;
  let html = '<span class="iHead"><b>' + it.name + '</b><span style="color:' + rar.col + '">' + rar.name + ' ' + SHOP_SLOT_ONE[it.slot] + '</span>' +
    (st.kind === 'price' && sale ? '<span class="iPrice"><s>' + it.price + '</s></span>' : '') + '</span>' +
    '<span class="iDesc one" title="' + line.replace(/"/g, '&quot;') + '">' + line + '</span>';
  if (sale && st.kind === 'price') html += '<span class="iDesc">Today\u2019s shelf, ' + Math.round(SHOP_ECON.shelfOff * 100) + '% off. New shelf in ' + shopTimeLeft() + ' (midnight, your local time).</span>';
  btn.style.removeProperty('--fill');
  let label, dis = false, cls = 'btn primary', aria = null, buyPrice = 0;
  if (st.kind === 'equipped') { label = 'EQUIPPED'; dis = true; }
  else if (st.kind === 'owned') { if (it.slot === 'bundle') { label = 'OWNED'; dis = true; } else label = 'EQUIP'; }
  else if (st.kind === 'locked') {                                       // locked: the button shows how far along you are
    label = 'LOCKED \u00B7 ' + it.req.hint.toUpperCase() + ' ' + pr.have + '/' + pr.goal; dis = true; cls += ' meter lk';
    btn.style.setProperty('--fill', Math.max(4, Math.round(pr.have / pr.goal * 100)) + '%'); aria = 'Locked. ' + it.req.hint + ': ' + pr.have + ' of ' + pr.goal;
  }
  else if (st.kind === 'bundle') { label = 'ONLY IN A BUNDLE'; dis = true; }
  else {
    const c = shopCanBuy(it.id, price);
    if (c.reason === 'gems') {                                          // stays tappable so the message (and how to earn) can be heard / seen
      label = 'NEED ' + (price - save.shards) + ' MORE SHARDS'; btn.setAttribute('aria-disabled', 'true'); cls += ' dim meter';
      btn.style.setProperty('--fill', Math.max(4, Math.round(save.shards / price * 100)) + '%');          // how close you are, as a fill behind the label
    } else { buyPrice = price; label = it.slot === 'bundle' ? 'BUY BUNDLE' : 'BUY & EQUIP'; aria = (it.slot === 'bundle' ? 'Buy bundle ' : 'Buy and equip ') + it.name + ' for ' + price + ' shards'; }
  }
  info.innerHTML = html;
  btn.disabled = dis; btn.className = cls;
  if (buyPrice) btn.innerHTML = label + ' \u00B7 ' + buyPrice + ' ' + ico('gem', 'in'); else btn.textContent = label;     // the price sits in the button, like the reference
  btn.setAttribute('aria-label', aria || label);
}
function shopRender() { shopPreviewSync(); shopRenderTop(); shopRenderRow(); shopRenderFoot(); }
function shopSelect(id) {
  shopSel = id; if (save.shop.seenNew && SHOP_BY_ID[id] && SHOP_BY_ID[id].isNew && !save.shop.seenNew[id]) { save.shop.seenNew[id] = 1; persist(); } shopPreviewSync();
  document.querySelectorAll('#shopRow .sTh').forEach(b => { const on = b.dataset.id === id; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  shopRenderTop(); shopRenderFoot(); shopDemoReset();                  // restart the little scene so the new look is seen from the swing
  shopCenterSel(true); shopRenderPos();
  const it = shopSelItem(); if (it) shopSay('Previewing ' + it.name + '. Not equipped.');
}
/* ---------- browse: swipe the stage, the row snaps and follows, a small counter shows where you are ---------- */
const shopTabItems = () => SHOP_ITEMS.filter(i => i.slot === shopTab);
function shopCenterSel(smooth) {
  const box = $('shopRow'), sel = box && box.querySelector('.sel'); if (!sel) return;
  box.scrollTo({ left: Math.max(0, sel.offsetLeft - (box.clientWidth - sel.offsetWidth) / 2), behavior: smooth && !prefersReducedMotion ? 'smooth' : 'auto' });
}
function shopRenderPos() {
  const el = $('shopPos'); if (!el) return;
  const list = shopTabItems(), i = list.findIndex(x => x.id === shopSel);
  el.textContent = i < 0 ? '' : (i + 1) + ' / ' + list.length;
  el.classList.toggle('hide', i < 0 || list.length < 2);
}
function shopStep(dir) {                 // dir: +1 next, -1 previous. Stops at the ends (a small nudge says so).
  const list = shopTabItems(), i = list.findIndex(x => x.id === shopSel), n = i + dir;
  if (i < 0 || list.length < 2) return;
  if (n < 0 || n >= list.length) { const w = $('shopStageWrap'); w.classList.remove('nudgeL', 'nudgeR'); void w.offsetWidth; w.classList.add(dir > 0 ? 'nudgeL' : 'nudgeR'); return; }
  shopSelect(list[n].id); Snd.ui(); Haptic.buzz('latch');
}
/* ---------- open / close ---------- */
function openShop() {
  if (shopOpenFlag) return; Snd.init(); shopOpenFlag = true;
  shopTab = 'ball'; shopSel = save.shop.equipped.ball; shopCompare = false; shopHintRefresh();
  $('menu').classList.add('hide');                        // the menu would cover the live preview window
  $('shop').classList.remove('hide'); { const p = $('shopPill'); if (p) p.dataset.ready = ''; } shopRender(); shopStageRect(); shopDemoInit();
  $('shopRow').scrollLeft = 0;
}
function closeShop() {
  if (!shopOpenFlag) return; if (typeof shopSheetClose === 'function') shopSheetClose(); shopOptHide(); shopCompare = false; shopOpenFlag = false; SK_PREVIEW = null; SK_HITBOX = false;
  $('shop').classList.add('hide'); $('menu').classList.remove('hide'); skFxClear(); initMenuDemo(); refreshMenu();
}
$('btnShop').addEventListener('click', e => { e.currentTarget.blur(); if (onScreen('menu')) openShop(); });
$('btnShopClose').addEventListener('click', e => { e.currentTarget.blur(); closeShop(); });
$('btnShopAct').addEventListener('click', e => { Snd.init(); shopAct(); });
$('shopTabs').addEventListener('click', e => { const t = e.target.closest('[role=tab]'); if (!t) return; shopTab = t.dataset.tab; const first = SHOP_ITEMS.find(i => i.slot === shopTab && i.id === shopEquippedId(shopTab)) || SHOP_ITEMS.find(i => i.slot === shopTab); shopSel = first ? first.id : null; shopRender(); });
$('shopTabs').addEventListener('keydown', e => {                       // arrow keys move between tabs
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const tabs = [...document.querySelectorAll('#shopTabs [role=tab]')], i = tabs.findIndex(t => t.dataset.tab === shopTab);
  const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]; n.click(); n.focus(); e.preventDefault();
});
window.addEventListener('resize', () => { if (shopOpenFlag) { shopStageRect(); const p = $('shopPill'); if (p) p.dataset.ready = ''; shopPillMove(); } });

/* ---------- compare: hold on the stage (or toggle the Compare button) to see what is equipped ---------- */
const SHOP_HINT_KEY = 'pulse-anchor-shop-hint';         // its own key: the save format is not touched
const shopHintSeen = () => { try { return localStorage.getItem(SHOP_HINT_KEY) === '1'; } catch (e) { return false; } };
function shopHintRefresh() { const h = $('shopHint'); if (h) h.classList.toggle('hide', shopHintSeen()); }
function shopCompareSet(on) {
  if (on === shopCompare || !shopOpenFlag) return; shopCompare = on;
  shopPreviewSync();
  if (SD.still || shopCamKey() === 'fx') shopDemoReset();    // the still frame / the effect must be redrawn with the other loadout
  const b = $('btnShopCmp'); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.classList.toggle('on', on);
  $('shopNow').classList.toggle('cmp', on);
  if (on) { try { localStorage.setItem(SHOP_HINT_KEY, '1'); } catch (e) { /* no storage: the hint just shows again */ } shopHintRefresh(); }
  shopRenderTop();
  const it = shopSelItem(); shopSay(on ? 'Showing your equipped look.' : it ? 'Back to ' + it.name + '. Not equipped.' : 'Back to the preview.');
}
{
  const wrap = $('shopStageWrap');
  let dn = null, holdT = 0;                              // dn: where the finger went down. Hold still = compare; drag sideways = next / previous item.
  const holdOff = () => { clearTimeout(holdT); holdT = 0; };
  wrap.addEventListener('pointerdown', e => {
    if (e.target.closest('#shopBar') || e.button > 0) return;
    try { wrap.setPointerCapture(e.pointerId); } catch (_) { /* fine */ }
    dn = { x: e.clientX, y: e.clientY, swiped: false }; holdOff(); holdT = setTimeout(() => { holdT = 0; if (dn && !dn.swiped) shopCompareSet(true); }, 170);
  });
  wrap.addEventListener('pointermove', e => {
    if (!dn || dn.swiped) return; const dx = e.clientX - dn.x, dy = e.clientY - dn.y;
    if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.2) { dn.swiped = true; holdOff(); shopCompareSet(false); }
  });
  const up = e => {
    if (e.target.closest && e.target.closest('#shopBar')) return;
    const d = dn; dn = null; holdOff();
    if (d && d.swiped && e.type === 'pointerup') { const dx = e.clientX - d.x; if (Math.abs(dx) > 40) shopStep(dx < 0 ? 1 : -1); }
    shopCompareSet(false);
  };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => wrap.addEventListener(n, up));
  wrap.addEventListener('keydown', e => {                // arrow keys on the stage area / row also browse
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { if (e.target.closest('#shopTabs,#shopOpt')) return; shopStep(e.key === 'ArrowRight' ? 1 : -1); e.preventDefault(); }
  });
  wrap.addEventListener('contextmenu', e => e.preventDefault());
  $('btnShopCmp').addEventListener('click', () => shopCompareSet(!shopCompare));
}

/* ---------- Preview options sheet: Show hitbox (switch), Glow (Off / Soft / Full), Replay ---------- */
function shopOptEnsure() {
  if ($('shopOpt')) return;
  const d = document.createElement('div'); d.id = 'shopOpt'; d.className = 'hide'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'shopOptT');
  d.innerHTML = '<div class="box"><h3 id="shopOptT">Preview options</h3>' +
    '<div class="optRow"><span id="optHitL">Show hitbox</span><button id="optHit" type="button" class="optSw" role="switch" aria-checked="false" aria-labelledby="optHitL"><i></i></button></div>' +
    '<div class="optRow"><span id="optGlowL">Glow</span><div class="seg" role="radiogroup" aria-labelledby="optGlowL">' + SHOP_GLOW_LEVELS.map(l => '<button type="button" role="radio" data-glow="' + l + '">' + SHOP_GLOW_LABEL[l] + '</button>').join('') + '</div></div>' +
    '<div class="optRow"><span id="optRepL">Replay the scene</span><button id="optReplay" type="button" class="btn" aria-labelledby="optRepL">Replay</button></div>' +
    '<button id="optDone" type="button" class="btn primary">Done</button></div>';
  $('shop').appendChild(d);
  $('optHit').addEventListener('click', () => { SK_HITBOX = !SK_HITBOX; shopOptSync(); shopRenderRow(); shopSay('Hitbox ' + (SK_HITBOX ? 'shown' : 'hidden')); });
  d.querySelectorAll('[role=radio]').forEach(r => r.addEventListener('click', () => { shopSetGlow(r.dataset.glow); shopOptSync(); shopRenderRow(); shopSay('Glow ' + SHOP_GLOW_LABEL[save.shop.glowLevel]); }));
  $('optReplay').addEventListener('click', () => { shopOptClose(); Snd.init(); shopTry(); });
  $('optDone').addEventListener('click', shopOptClose);
  d.addEventListener('click', e => { if (e.target === d) shopOptClose(); });
  d.addEventListener('keydown', e => {
    const f = [...d.querySelectorAll('button')].filter(x => x.tabIndex >= 0);
    if (e.key === 'Tab' && f.length) {                                    // keep Tab inside the sheet
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { f[f.length - 1].focus(); e.preventDefault(); } else if (!e.shiftKey && i === f.length - 1) { f[0].focus(); e.preventDefault(); }
    } else if (/^Arrow(Left|Right|Up|Down)$/.test(e.key) && document.activeElement && document.activeElement.getAttribute('role') === 'radio') {
      const rs = [...d.querySelectorAll('[role=radio]')], i = rs.indexOf(document.activeElement), n = rs[(i + (/Right|Down/.test(e.key) ? 1 : rs.length - 1)) % rs.length];
      n.click(); n.focus(); e.preventDefault();
    }
  });
}
function shopOptSync() {
  $('optHit').setAttribute('aria-checked', SK_HITBOX ? 'true' : 'false');
  $('shopOpt').querySelectorAll('[role=radio]').forEach(r => { const on = r.dataset.glow === save.shop.glowLevel; r.setAttribute('aria-checked', on ? 'true' : 'false'); r.tabIndex = on ? 0 : -1; });
}
function shopOptOpen() { shopOptEnsure(); shopOptSync(); $('shopOpt').classList.remove('hide'); $('optHit').focus(); }
function shopOptHide() { const d = $('shopOpt'); if (d) d.classList.add('hide'); }
function shopOptClose() { const d = $('shopOpt'); if (d && !d.classList.contains('hide')) { d.classList.add('hide'); const b = $('btnShopOpt'); if (b && shopOpenFlag) b.focus(); } }
const shopOptIsOpen = () => { const d = $('shopOpt'); return !!d && !d.classList.contains('hide'); };
$('btnShopOpt').addEventListener('click', shopOptOpen);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && shopOptIsOpen()) { e.stopImmediatePropagation(); e.preventDefault(); shopOptClose(); return; }
  // The game closes the shop on Space. Inside the shop a focused button must be pressed with Space like any button, so let it through.
  if (e.code === 'Space' && shopOpenFlag && e.target.closest && e.target.closest('#shop button')) e.stopPropagation();
}, true);
document.addEventListener('keyup', e => { if (e.code === 'Space' && shopOpenFlag && e.target.closest && e.target.closest('#shop button')) e.stopPropagation(); }, true);
