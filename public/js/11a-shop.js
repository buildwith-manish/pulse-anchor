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
let shopOpenFlag = false, shopTab = 'ball', shopSel = null, SK_HITBOX = false;
const shopIsOpen = () => shopOpenFlag;

/* ---------- live preview scene ---------- */
const SD = { ph: 'swing', t: 0, ang: -7.2, top: 0, h: 300, laser: null, vx: 0, vy: 0, fxDone: false };
function shopStageRect() {
  const r = $('shopStage').getBoundingClientRect(); SD.top = r.top; SD.h = Math.max(120, r.height);
}
function shopDemoReset() {
  SD.ph = 'swing'; SD.t = 0; SD.ang = -7.2; SD.fxDone = false; trailClear(); P.od = 0; P.charge = 0; P.vx = 0; P.vy = 0;
}
function shopDemoInit() {
  shopStageRect();
  SD.laser = { kind: 'gate', y: 0, baseCx: W / 2, cx: W / 2, gap: 0, amp: 0, spd: 0, ph: 0, side: 0, armT: -1 };   // a real full-width laser wall
  barriers = [SD.laser]; anchors = [demoA]; gems = []; partN = 0; popN = 0; skFxClear(); shopDemoReset();
}
function shopDemo(dt) {
  const s = baseScale * zoom, y0 = SD.top / s, hS = SD.h / s;
  time += dt; camY = 0; zoom = 1; boss = null;
  demoA.x = W * 0.36; demoA.y = y0 + hS * 0.30; SD.laser.y = y0 + hS * 0.86;
  const R = Math.min(105, hS * 0.27), w = 3.0;
  SD.t += dt;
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
      if (!skDeathFx()) { burst(P.x, P.y, CFG.BURST_DEATH_A, '#dff7ff', 480, 0.9, 10); burst(P.x, P.y, CFG.BURST_DEATH_B, '#ffffff', 320, 0.7, 8); }
      ringFx(P.x, P.y, '#ff4a6a', 120, 0.6);
      SD.dx = P.x; SD.dy = P.y; trailClear(); P.x = -9999; P.y = -9999; P.anchor = null;   // the ball is gone for a moment (the real game hides it too)
    }
  } else {
    if (SD.t > 1.5) shopDemoReset();
  }
  updateParts(dt);
}

/* ---------- mini previews (static, drawn with the same art functions) ---------- */
function shopMiniItem(c, it, t) {
  const id = it.id;
  c.save(); c.beginPath(); c.rect(0, 0, 72, 72); c.clip();
  if (it.slot === 'ball') {
    if (!skDrawBall(c, id, 36, 36, 13, t, 1, 0.2, 1)) {          // b_game: the classic look, approximated
      const g = c.createRadialGradient(36, 36, 2, 36, 36, 30); g.addColorStop(0, 'rgba(34,230,255,.75)'); g.addColorStop(1, 'rgba(34,230,255,0)');
      c.fillStyle = g; c.beginPath(); c.arc(36, 36, 30, 0, TAU); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(36, 36, 11, 0, TAU); c.fill(); c.strokeStyle = 'rgba(8,4,20,.9)'; c.lineWidth = 2.5; c.stroke();
    }
  } else if (it.slot === 'trail') {
    const pts = []; for (let i = 0; i < 24; i++) pts.push({ x: 62 - i * 2.2, y: 38 + Math.sin(i * 0.3) * 7 - i * 0.3, id: i + 5, sp: 200 + i * 14 });
    if (!skDrawTrail(c, id, pts, 8, t)) {                        // t_game: a tapering cyan streak
      c.lineCap = 'round'; c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 23; i++) { const k = 1 - i / 24; c.strokeStyle = 'rgba(34,230,255,' + (k * 0.8) + ')'; c.lineWidth = 2 + 9 * k;
        c.beginPath(); c.moveTo(pts[i + 1].x, pts[i + 1].y); c.lineTo(pts[i].x, pts[i].y); c.stroke(); }
    }
    c.fillStyle = '#fff'; c.beginPath(); c.arc(62, 38, 5, 0, TAU); c.fill();
  } else if (it.slot === 'rope') {
    if (!skDrawRope(c, id, 10, 58, 60, 18, t, 9, 0, false)) {    // r_game: the classic beam
      c.lineCap = 'round'; c.strokeStyle = 'rgba(127,240,255,.25)'; c.lineWidth = 9; c.beginPath(); c.moveTo(10, 58); c.lineTo(60, 18); c.stroke();
      c.strokeStyle = '#7ff0ff'; c.lineWidth = 2.5; c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 1; c.stroke();
    }
    c.fillStyle = '#fff'; c.beginPath(); c.arc(60, 18, 5, 0, TAU); c.fill();
  } else if (it.slot === 'fx') {
    if (skIsFx(id)) skDrawFxOne(c, id, 'death', skFxDur(id, 'death') * 0.42, 36, 36, 0.75, 11, Math.min(18, SK_FXSPEC[id][0]));
    else { c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 14; i++) { const a = i * 0.45, d = 8 + (i % 4) * 5; c.fillStyle = i % 2 ? '#dff7ff' : '#fff';
      c.globalAlpha = 0.8; c.beginPath(); c.arc(36 + Math.cos(a) * d * 1.6, 36 + Math.sin(a) * d * 1.6, 2.2, 0, TAU); c.fill(); } }
  } else if (it.slot === 'theme') {
    const list = it.themeIx != null ? [THEMES[it.themeIx]] : [THEMES[0], THEMES[1], THEMES[2]];
    const w = 72 / list.length;
    list.forEach((th, i) => { const g = c.createLinearGradient(0, 0, 0, 72); g.addColorStop(0, th.sky1); g.addColorStop(1, th.sky2); c.fillStyle = g; c.fillRect(i * w, 0, w + 1, 72);
      c.fillStyle = 'rgba(' + th.rail + ',.9)'; c.fillRect(i * w + w * 0.12, 0, 2, 72); c.fillRect(i * w + w * 0.88 - 2, 0, 2, 72);
      c.fillStyle = th.accent; c.beginPath(); c.arc(i * w + w / 2, 30, 5, 0, TAU); c.fill(); });
  }
  c.restore();
}
function shopMiniCanvas(it) {
  const cv = document.createElement('canvas'); cv.width = 144; cv.height = 144; cv.className = 'sMini'; cv.setAttribute('aria-hidden', 'true');
  const c = cv.getContext('2d'); c.scale(2, 2);
  const g = c.createLinearGradient(0, 0, 0, 72); g.addColorStop(0, '#0d1236'); g.addColorStop(1, '#070a22'); c.fillStyle = g; c.fillRect(0, 0, 72, 72);
  if (it.slot === 'bundle') {
    it.items.slice(0, 4).forEach((id, i) => { const sub = SHOP_BY_ID[id]; if (!sub) return; c.save(); c.translate((i % 2) * 36, Math.floor(i / 2) * 36); c.scale(0.5, 0.5); shopMiniItem(c, sub, 1.3); c.restore(); });
  } else shopMiniItem(c, it, 1.3);
  return cv;
}

/* ---------- state helpers ---------- */
const shopSelItem = () => SHOP_BY_ID[shopSel] || null;
function shopPreviewSync() {                       // "Try": show the item being looked at with everything already equipped. Never equips.
  const pv = Object.assign({}, save.shop.equipped), it = shopSelItem();
  if (it) { if (it.slot === 'bundle') for (const id of it.items) { const s = SHOP_BY_ID[id]; if (s) pv[s.slot] = id; } else if (pv[it.slot] !== undefined) pv[it.slot] = it.id; }
  SK_PREVIEW = pv;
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
function shopRenderTop() {
  $('shopGems').textContent = save.shop.gems;
  const glow = save.shop.glowLevel, gb = $('btnShopGlow');
  gb.innerHTML = ico('spark', 'sm') + '<span>Glow: ' + SHOP_GLOW_LABEL[glow] + '</span>';
  gb.setAttribute('aria-label', 'Glow: ' + SHOP_GLOW_LABEL[glow] + '. Tap to change');
  const hb = $('btnShopHit'); hb.setAttribute('aria-checked', SK_HITBOX ? 'true' : 'false'); hb.classList.toggle('on', SK_HITBOX);
  const lo = $('shopLoadout'); lo.innerHTML = '';
  for (const slot of SHOP_EQUIP_SLOTS) {
    const it = SHOP_BY_ID[save.shop.equipped[slot]], b = document.createElement('button');
    b.className = 'lo'; b.dataset.slot = slot; b.type = 'button'; b.setAttribute('aria-label', SHOP_TAB_LABEL[slot] + ' equipped: ' + it.name + '. Tap to see');
    b.innerHTML = '<i>' + SHOP_TAB_LABEL[slot] + '</i><b>' + it.name + '</b>';
    b.addEventListener('click', () => { shopTab = slot; shopSel = it.id; shopRender(); });
    lo.appendChild(b);
  }
  document.querySelectorAll('#shopTabs [role=tab]').forEach(t => { const on = t.dataset.tab === shopTab; t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1; t.classList.toggle('on', on); });
}
function shopRenderGrid() {
  const box = $('shopGrid'); box.innerHTML = '';
  box.setAttribute('aria-label', SHOP_TAB_LABEL[shopTab]);
  const list = SHOP_ITEMS.filter(i => i.slot === shopTab);
  for (const it of list) {
    const st = shopStatus(it), b = document.createElement('button'), rar = SHOP_RARITY[it.rarity];
    b.type = 'button'; b.className = 'sItem ' + it.rarity + (it.id === shopSel ? ' sel' : '') + ' st-' + st.kind; b.dataset.id = it.id; b.style.setProperty('--rar', rar.col);
    const pr = shopProgress(it);
    let line;
    if (st.kind === 'price') line = ico('gem', 'in') + '<b>' + st.text + '</b>' + (shopPriceOf(it) < it.price ? ' <s>' + it.price + '</s>' : '');
    else if (st.kind === 'equipped') line = ico('check', 'in') + 'Equipped';
    else if (st.kind === 'locked') line = ico('lock', 'in') + 'Locked';
    else line = st.text;
    b.setAttribute('aria-pressed', it.id === shopSel ? 'true' : 'false');
    b.setAttribute('aria-label', it.name + ', ' + rar.name + ' ' + SHOP_SLOT_ONE[it.slot] + ', ' + (st.kind === 'price' ? shopPriceOf(it) + ' gems' + (shopPriceOf(it) < it.price ? ', on today\'s shelf, was ' + it.price : '') : st.kind === 'locked' ? 'locked: ' + it.req.hint : st.text));
    b.appendChild(shopMiniCanvas(it));
    const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = it.name; b.appendChild(nm);
    const rr = document.createElement('span'); rr.className = 'rr'; rr.textContent = rar.name + (it.isNew ? ' \u00B7 NEW' : ''); b.appendChild(rr);
    const sl = document.createElement('span'); sl.className = 'stl'; sl.innerHTML = line; b.appendChild(sl);
    if (st.kind === 'locked') {
      const bar = document.createElement('span'); bar.className = 'pgBar sBar'; bar.innerHTML = '<i style="width:' + Math.round(pr.have / pr.goal * 100) + '%"></i>'; b.appendChild(bar);
      const h = document.createElement('span'); h.className = 'hint'; h.textContent = it.req.hint + ' (' + pr.have + '/' + pr.goal + ')'; b.appendChild(h);
    }
    b.addEventListener('click', () => shopSelect(it.id));
    box.appendChild(b);
  }
}
function shopRenderFoot() {
  const it = shopSelItem(), btn = $('btnShopAct'), info = $('shopInfo'), tryB = $('btnShopTry');
  btn.removeAttribute('aria-disabled');
  if (!it) { btn.disabled = true; btn.textContent = 'Pick an item'; info.textContent = ''; if (tryB) tryB.disabled = true; return; }
  if (tryB) { tryB.disabled = false; tryB.setAttribute('aria-label', 'Try ' + it.name + ' in the preview. Does not equip it'); }
  const rar = SHOP_RARITY[it.rarity], st = shopStatus(it), pr = shopProgress(it), price = shopPriceOf(it), sale = price < it.price;
  let extra = '';
  if (it.slot === 'bundle') extra = ' Includes: ' + it.items.map(id => SHOP_BY_ID[id].name).join(', ') + '.';
  const priceTxt = it.price ? ico('gem', 'in') + (sale ? '<s>' + it.price + '</s> <b>' + price + '</b> on today\u2019s shelf' : it.price) : 'Free';
  let html = '<b>' + it.name + '</b> \u00B7 <span style="color:' + rar.col + '">' + rar.name + '</span> ' + SHOP_SLOT_ONE[it.slot] + ' \u00B7 ' + priceTxt + '<br>' + it.desc + extra;
  if (st.kind === 'locked') html += '<br><b>' + it.req.hint + '</b>: ' + pr.have + ' of ' + pr.goal + ' <span class="pgBar sBar" role="img" aria-label="' + pr.have + ' of ' + pr.goal + '"><i style="width:' + Math.round(pr.have / pr.goal * 100) + '%"></i></span>';
  let label, dis = false;
  if (st.kind === 'equipped') { label = 'EQUIPPED'; dis = true; }
  else if (st.kind === 'owned') { if (it.slot === 'bundle') { label = 'OWNED'; dis = true; } else label = 'EQUIP'; }
  else if (st.kind === 'locked') { label = 'LOCKED \u00B7 ' + it.req.hint.toUpperCase(); dis = true; }
  else if (st.kind === 'bundle') { label = 'ONLY IN A BUNDLE'; dis = true; }
  else {
    const c = shopCanBuy(it.id, price);
    if (c.reason === 'gems') {                                          // stays tappable so the message (and how to earn) can be heard / seen
      label = 'NEED ' + (price - save.shop.gems) + ' MORE GEMS'; btn.setAttribute('aria-disabled', 'true');
      html += '<br><span class="need" tabindex="-1">' + (price - save.shop.gems) + ' more gems needed. ' + SHOP_EARN_TEXT + '</span>';
    } else label = 'BUY \u00B7 ' + price + ' GEMS';
  }
  info.innerHTML = html;
  btn.disabled = dis; btn.className = 'btn primary' + (btn.getAttribute('aria-disabled') ? ' dim' : ''); btn.innerHTML = label.replace('GEMS', ico('gem', 'in'));
  btn.setAttribute('aria-label', label.replace(/\u00B7/g, ''));
}
function shopRender() { shopPreviewSync(); shopRenderTop(); shopRenderShelf(); shopRenderGrid(); shopRenderFoot(); }
function shopSelect(id) {
  shopSel = id; shopPreviewSync();
  document.querySelectorAll('#shopGrid .sItem').forEach(b => { const on = b.dataset.id === id; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  shopRenderFoot(); shopDemoReset();                                  // restart the little scene so the new look is seen from the swing
  const it = shopSelItem(); if (it) shopSay('Previewing ' + it.name + '. Not equipped.');
}
/* ---------- open / close ---------- */
function openShop() {
  if (shopOpenFlag) return; Snd.init(); shopOpenFlag = true;
  shopTab = 'ball'; shopSel = save.shop.equipped.ball;
  $('menu').classList.add('hide');                        // the menu would cover the live preview window
  $('shop').classList.remove('hide'); shopRender(); shopStageRect(); shopDemoInit();
  $('shopBody').scrollTop = 0;
}
function closeShop() {
  if (!shopOpenFlag) return; if (typeof shopSheetClose === 'function') shopSheetClose(); shopOpenFlag = false; SK_PREVIEW = null; SK_HITBOX = false;
  $('shop').classList.add('hide'); $('menu').classList.remove('hide'); skFxClear(); initMenuDemo(); refreshMenu();
}
$('btnShop').addEventListener('click', e => { e.currentTarget.blur(); if (onScreen('menu')) openShop(); });
$('btnShopClose').addEventListener('click', e => { e.currentTarget.blur(); closeShop(); });
$('btnShopAct').addEventListener('click', e => { Snd.init(); shopAct(); });
$('btnShopTry').addEventListener('click', () => { Snd.init(); shopTry(); });
$('btnShopGlow').addEventListener('click', () => { const i = SHOP_GLOW_LEVELS.indexOf(save.shop.glowLevel); shopSetGlow(SHOP_GLOW_LEVELS[(i + 1) % SHOP_GLOW_LEVELS.length]); shopRenderTop(); shopRenderGrid(); shopSay('Glow ' + SHOP_GLOW_LABEL[save.shop.glowLevel]); });
$('btnShopHit').addEventListener('click', () => { SK_HITBOX = !SK_HITBOX; shopRenderTop(); shopSay('Hitbox ' + (SK_HITBOX ? 'shown' : 'hidden')); });
$('shopTabs').addEventListener('click', e => { const t = e.target.closest('[role=tab]'); if (!t) return; shopTab = t.dataset.tab; const first = SHOP_ITEMS.find(i => i.slot === shopTab && i.id === shopEquippedId(shopTab)) || SHOP_ITEMS.find(i => i.slot === shopTab); shopSel = first ? first.id : null; shopRender(); });
$('shopTabs').addEventListener('keydown', e => {                       // arrow keys move between tabs
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const tabs = [...document.querySelectorAll('#shopTabs [role=tab]')], i = tabs.findIndex(t => t.dataset.tab === shopTab);
  const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]; n.click(); n.focus(); e.preventDefault();
});
window.addEventListener('resize', () => { if (shopOpenFlag) shopStageRect(); });
