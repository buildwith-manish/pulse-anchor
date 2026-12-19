'use strict';
/* ======================================================================
   11c. SHOP CARD PREVIEWS  (ported from the reference shop's drawMini / bg / drawAnchor / drawLaser)
   Every card is a small animated scene: balls bob and turn, trails follow a path, ropes swing, effects play against a laser,
   themes and bundles show a swinging ball on that sky. Drawn only while the card is on screen (IntersectionObserver),
   every other frame, from the game's own menu loop (shopDemo calls shopMinisTick). prefers-reduced-motion: one still frame.
   Pure thumbnails: nothing here touches the game's physics, levels or the real renderer.
   ====================================================================== */
const shopMinis = []; let shopMiniIO = null, shopMiniFrame = 0;
const SM_TAU = Math.PI * 2, SM_DEF = { ball: 'b_neon', trail: 't_comet', rope: 'r_beam', fx: 'f_shatter' };
/* Shop item cards use a clean background: one soft gradient, no light beams, glow, stars (dots), floor shadow, rails or laser. */
const SM_CLEAN = true;
const smClamp = (v, a, b) => v < a ? a : v > b ? b : v;
const SM_STARS = Array.from({ length: 16 }, (_, i) => ({ x: skRnd(i * 3 + 1), y: skRnd(i * 3 + 2), z: skRnd(i * 3 + 3) }));

/* ---------- art helpers (reference bg / drawAnchor / drawLaser / ring) ---------- */
function smTheme(it) {                                  // game theme for a theme item; the level-driven default looks like Neon Depths
  const ix = (it && it.themeIx != null) ? it.themeIx : 0; return { th: THEMES[ix], ix };
}
function smBg(c, w, h, t, ix, mv) {
  if (SM_CLEAN) {
    const cg = c.createLinearGradient(0, 0, 0, h); cg.addColorStop(0, '#16224a'); cg.addColorStop(1, '#0b1233');
    c.fillStyle = cg; c.fillRect(0, 0, w, h); return;
  }
  const th = THEMES[ix];
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, th.sky2); g.addColorStop(.55, th.sky1); g.addColorStop(1, th.sky1);
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  if (ix === 0) {                                       // Neon Depths: soft light beams + a glow from below
    c.fillStyle = 'rgba(34,230,255,.045)';
    for (let i = 0; i < 3; i++) { const x = w * (.2 + i * .3) + Math.sin(t * .3 * mv + i * 2) * w * .04;
      c.beginPath(); c.moveTo(x - w * .03, 0); c.lineTo(x + w * .03, 0); c.lineTo(x + w * .16, h); c.lineTo(x - w * .12, h); c.fill(); }
    const rg = c.createRadialGradient(w / 2, h * 1.05, 0, w / 2, h * 1.05, h * .8); rg.addColorStop(0, 'rgba(34,230,255,.16)'); rg.addColorStop(1, 'rgba(34,230,255,0)');
    c.fillStyle = rg; c.fillRect(0, 0, w, h);
  } else if (ix === 3) {                                // Ion Storm: pulsing storm clouds + rain
    for (let i = 0; i < 3; i++) { const cx = w * (.2 + .3 * i) + Math.sin(t * .2 * mv + i * 2) * w * .08, cy = h * (.18 + .12 * i);
      const rg = c.createRadialGradient(cx, cy, 0, cx, cy, w * .5), pu = .26 + .06 * Math.sin(t * .8 * mv + i * 1.7);
      rg.addColorStop(0, 'rgba(100,170,255,' + pu + ')'); rg.addColorStop(1, 'rgba(100,170,255,0)'); c.fillStyle = rg; c.fillRect(0, 0, w, h); }
    c.strokeStyle = 'rgba(170,220,255,.16)'; c.lineWidth = 1; c.beginPath();
    for (let i = 0; i < 12; i++) { const x = skRnd(i * 5 + 9) * w * 1.3, y = ((skRnd(i * 5 + 10) + t * (.5 + skRnd(i) * .4) * mv) % 1) * h; c.moveTo(x, y); c.lineTo(x - 7, y + 16); }
    c.stroke();
  } else if (ix === 5) {                                // Aurora Rift: drifting ribbons
    c.globalCompositeOperation = 'screen'; const cols = ['60,255,200', '90,160,255', '170,120,255'];
    for (let b = 0; b < 3; b++) { c.beginPath(); const y0 = h * (.2 + .11 * b), amp = h * .05; c.moveTo(0, h);
      for (let x = 0; x <= w + 22; x += 22) c.lineTo(x, y0 + Math.sin(x * .012 + t * .45 * mv + b * 2.1) * amp);
      c.lineTo(w + 22, h); const gg = c.createLinearGradient(0, y0 - amp, 0, y0 + h * .4); gg.addColorStop(0, 'rgba(' + cols[b] + ',.30)'); gg.addColorStop(1, 'rgba(' + cols[b] + ',0)');
      c.fillStyle = gg; c.fill(); }
    c.globalCompositeOperation = 'source-over';
  } else {                                              // Solar Drift / Void Garden / Ember Core: a soft glow in the theme's accent colour
    const rg = c.createRadialGradient(w / 2, h * 1.05, 0, w / 2, h * 1.05, h * .85); rg.addColorStop(0, 'rgba(' + th.rail + ',.20)'); rg.addColorStop(1, 'rgba(' + th.rail + ',0)');
    c.fillStyle = rg; c.fillRect(0, 0, w, h);
  }
  c.fillStyle = th.accent;
  for (let i = 0; i < SM_STARS.length; i++) { const s = SM_STARS[i], y = ((s.y + t * (.005 + .01 * s.z) * mv) % 1) * h;
    c.globalAlpha = .2 + .55 * s.z * (.65 + .35 * Math.sin(t * 1.4 * mv + i)); c.beginPath(); c.arc(s.x * w, y, (.5 + s.z * 1.2) * .8, 0, SM_TAU); c.fill(); }
  c.globalAlpha = 1;
}
function smAnchor(c, x, y, col, k) {                    // thumbnail anchor only (the real game's anchors are never restyled)
  c.save(); c.translate(x, y);
  const gr = c.createRadialGradient(0, 0, 0, 0, 0, 22 * k); gr.addColorStop(0, col + '88'); gr.addColorStop(1, col + '00');
  c.fillStyle = gr; c.beginPath(); c.arc(0, 0, 22 * k, 0, SM_TAU); c.fill();
  c.strokeStyle = col; c.lineWidth = 1.8 * k; c.beginPath(); c.arc(0, 0, 7 * k, 0, SM_TAU); c.stroke();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 2.6 * k, 0, SM_TAU); c.fill(); c.restore();
}
function smLaser(c, x0, x1, y, t, k, flash, mv) {
  c.save(); const th = 4 * k, g = c.createLinearGradient(0, y - 15 * k, 0, y + 15 * k);
  g.addColorStop(0, 'rgba(255,51,85,0)'); g.addColorStop(.5, 'rgba(255,51,85,' + (.42 + .4 * flash) + ')'); g.addColorStop(1, 'rgba(255,51,85,0)');
  c.fillStyle = g; c.fillRect(x0, y - 15 * k, x1 - x0, 30 * k);
  c.fillStyle = '#FF3355'; c.fillRect(x0, y - th / 2, x1 - x0, th);
  c.fillStyle = 'rgba(255,228,233,.95)'; c.fillRect(x0, y - th * .17, x1 - x0, th * .34);
  c.fillStyle = 'rgba(95,0,28,.5)'; const off = mv ? (t * 26) % 16 : 0;
  for (let x = x0 + off * k; x < x1; x += 16 * k) c.fillRect(x, y - th / 2, 4 * k, th);
  for (const ex of [x0, x1]) { c.beginPath(); c.moveTo(ex, y - 8 * k); c.lineTo(ex + 6 * k, y); c.lineTo(ex, y + 8 * k); c.lineTo(ex - 6 * k, y); c.closePath();
    c.fillStyle = '#FF3355'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.2 * k; c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(ex, y, 1.6 * k, 0, SM_TAU); c.fill(); }
  c.restore();
}
function smRing(c, x, y, r) {
  c.save(); c.setLineDash([3, 3]); c.lineWidth = Math.max(1, r * .12); c.strokeStyle = '#fff'; c.fillStyle = 'rgba(255,255,255,.1)';
  c.beginPath(); c.arc(x, y, r, 0, SM_TAU); c.fill(); c.stroke(); c.restore();
}

/* ---------- starter items (the game's classic look) approximated for thumbnails; the real game uses its own drawing ---------- */
function smBall(c, id, x, y, r, t, dx, dy, a) {
  if (a === undefined) a = 1;
  if (skDrawBall(c, id, x, y, r, t, dx, dy, a)) return;
  c.save(); c.globalAlpha = a; const g = c.createRadialGradient(x, y, r * .2, x, y, r * 2.4); g.addColorStop(0, 'rgba(34,230,255,.7)'); g.addColorStop(1, 'rgba(34,230,255,0)');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 2.4, 0, SM_TAU); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, r, 0, SM_TAU); c.fill(); c.strokeStyle = 'rgba(8,4,20,.9)'; c.lineWidth = Math.max(1, r * .22); c.stroke(); c.restore();
}
function smTrail(c, id, pts, r, t) {
  if (skDrawTrail(c, id, pts, r, t)) return;
  c.save(); c.lineCap = 'round'; c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < pts.length - 1; i++) { const k = 1 - i / pts.length; c.strokeStyle = 'rgba(34,230,255,' + (k * .8) + ')'; c.lineWidth = r * (.4 + 1.3 * k);
    c.beginPath(); c.moveTo(pts[i + 1].x, pts[i + 1].y); c.lineTo(pts[i].x, pts[i].y); c.stroke(); }
  c.restore();
}
function smRope(c, id, ax, ay, bx, by, t, r) {
  if (skDrawRope(c, id, ax, ay, bx, by, t, r, 0, false)) return;
  c.save(); c.lineCap = 'round'; c.strokeStyle = 'rgba(127,240,255,.25)'; c.lineWidth = r * .9; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
  c.strokeStyle = '#7ff0ff'; c.lineWidth = r * .26; c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = Math.max(1, r * .1); c.stroke(); c.restore();
}
function smFx(c, id, kind, age, x, y, u, seed, q) {
  const dur = kind === 'death' ? .85 : .55; if (age < 0 || age > dur) return;
  if (skIsFx(id)) { skDrawFxOne(c, id, kind, age, x, y, u, seed, Math.max(4, Math.round(Math.min(18, SK_FXSPEC[id][0]) * q))); return; }
  const p = age / dur; c.save(); c.globalCompositeOperation = 'lighter';
  if (kind === 'death') { c.globalAlpha = (1 - p) * .8; c.strokeStyle = '#ff4a6a'; c.lineWidth = 2 * u; c.beginPath(); c.arc(x, y, (4 + 60 * p) * u, 0, SM_TAU); c.stroke(); }
  const n = Math.round(14 * q); c.fillStyle = kind === 'death' ? '#dff7ff' : '#7ff0ff';
  for (let i = 0; i < n; i++) { const a = i * 2.399 + seed, d = (6 + 50 * p) * u * (.5 + skRnd(i + seed) * .8); c.globalAlpha = (1 - p) * .9;
    c.beginPath(); c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * (kind === 'death' ? 1 : .7), Math.max(.8, 2.2 * u * (1 - p * .6)), 0, SM_TAU); c.fill(); }
  c.restore();
}
function smPts(f, t, n) { const p = []; for (let k = 0; k < n; k++) { const q = f(t - k / 40); q.id = Math.floor(t * 40) - k; p.push(q); } return p; }

/* ---------- one card ---------- */
function shopMiniDraw(m, t) {
  const c = m.ctx, w = m.w, h = m.h, it = m.item, sl = it.slot, mn = Math.min(w, h), mv = prefersReducedMotion ? 0 : 1, q = prefersReducedMotion ? .45 : 1;
  c.setTransform(m.dpr, 0, 0, m.dpr, 0, 0); c.clearRect(0, 0, w, h);
  const L = Object.assign({}, SM_DEF); if (sl === 'bundle') it.items.forEach(id => { const s = SHOP_BY_ID[id]; if (s) L[s.slot] = id; }); else if (sl !== 'theme') L[sl] = it.id;
  const tix = sl === 'theme' ? smTheme(it).ix : 0;
  smBg(c, w, h, t, tix, mv);
  const hb = SK_HITBOX;
  if (sl === 'ball') {
    const r = mn * .2, bx = w / 2, by = h / 2 + Math.sin(t * 1.6) * h * .03;
    if (!SM_CLEAN) { c.fillStyle = 'rgba(255,255,255,.05)'; c.beginPath(); c.ellipse(w / 2, h * .86, w * .22, h * .035, 0, 0, SM_TAU); c.fill(); }
    smBall(c, it.id, bx, by, r, t, Math.cos(t * .9), Math.sin(t * .9) * .6); if (hb) smRing(c, bx, by, r);
  } else if (sl === 'trail') {
    const r = mn * .085, cx = w / 2, cy = h / 2, rx = w * .3, ry = h * .26;
    const f = tt => ({ x: cx + rx * Math.sin(tt * 1.9), y: cy + ry * Math.sin(tt * 3.8) * .8, sp: 200 + 140 * (.5 + .5 * Math.sin(tt * 1.3)) });
    const pts = smPts(f, t, 24); smTrail(c, it.id, pts, r, t); smBall(c, 'b_neon', pts[0].x, pts[0].y, r, t, 1, 0);
  } else if (sl === 'rope') {
    const r = mn * .075, ax = w / 2, ay = h * .3, R = h * .34, a = t * 2.2 + 1, bx = ax + Math.cos(a) * R, by = ay + Math.sin(a) * R;
    smRope(c, it.id, ax, ay, bx, by, t, r); smAnchor(c, ax, ay, '#22e6ff', r / 11 * 1.1); smBall(c, 'b_neon', bx, by, r, t, 1, 0);
  } else if (sl === 'fx') {
    const cyc = 2.6, tc = t % cyc, ly = h * .24, k = mn / 150, r = mn * .075, sy = h * .88, x = w / 2, hitT = .8;
    const by = skLerp(sy, ly + r * 1.1, smClamp(tc / hitT, 0, 1)), u = r / 11, seed = 40;
    if (tc < hitT) smBall(c, 'b_neon', x, by, r, t, 0, -1, smClamp(tc * 6, 0, 1));
    smFx(c, it.id, 'release', tc - .02, x, sy, u, seed, q); smFx(c, it.id, 'death', tc - hitT, x, ly + r * 1.1, u, seed + 5, q);
    smLaser(c, w * .12, w * .88, ly, t, k * .9, tc > hitT && tc < hitT + .3 ? 1 : 0, mv);
  } else {                                              // theme and bundle scenes
    const r = mn * .075, ax = w / 2, ay = h * .42, R = h * .3, a = t * 2.4 + 1, th = THEMES[tix];
    if (!SM_CLEAN) {
      c.strokeStyle = 'rgba(' + th.rail + ',.7)'; c.lineWidth = 1.4; c.setLineDash([6, 5]);
      for (const x of [w * .24, w * .76]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
      c.setLineDash([]);
    }
    const f = tt => ({ x: ax + Math.cos(tt * 2.4 + 1) * R, y: ay + Math.sin(tt * 2.4 + 1) * R, sp: 300 });
    const pts = smPts(f, t, 22), bx = pts[0].x, by = pts[0].y;
    smAnchor(c, ax, ay, th.accent, r / 11 * 1.1); smRope(c, L.rope, ax, ay, bx, by, t, r); smTrail(c, L.trail, pts, r, t);
    smBall(c, L.ball, bx, by, r, t, -Math.sin(a), Math.cos(a)); if (!SM_CLEAN) smLaser(c, w * .24, w * .76, h * .09, t, mn / 170, 0, mv);
    if (hb && sl === 'bundle') smRing(c, bx, by, r);
  }
}

/* ---------- registry: draw only what is on screen ---------- */
function shopMiniSize(m) {
  const rc = m.cv.getBoundingClientRect(); m.w = rc.width || 150; m.h = rc.height || 112; m.dpr = Math.min(window.devicePixelRatio || 1, 2);
  m.cv.width = Math.round(m.w * m.dpr); m.cv.height = Math.round(m.h * m.dpr);
}
function shopMiniCanvas(it) {
  const cv = document.createElement('canvas'); cv.className = 'sMini'; cv.dataset.id = it.id; cv.setAttribute('aria-hidden', 'true'); return cv;
}
function shopRegisterMinis() {
  if (!shopMiniIO && window.IntersectionObserver) shopMiniIO = new IntersectionObserver(es => es.forEach(e => {
    const m = shopMinis.find(x => x.cv === e.target); if (!m) return; m.vis = e.isIntersecting; if (m.vis) shopMiniDraw(m, prefersReducedMotion ? 1.4 : skNow());
  }), { root: $('shopBody'), rootMargin: '60px' });
  shopMinis.forEach(m => shopMiniIO && shopMiniIO.unobserve(m.cv)); shopMinis.length = 0;
  document.querySelectorAll('#shop canvas.sMini').forEach(cv => {
    const it = SHOP_BY_ID[cv.dataset.id]; if (!it) return;
    const m = { cv, ctx: cv.getContext('2d'), item: it, vis: !shopMiniIO, w: 0, h: 0, dpr: 1 };
    shopMiniSize(m); shopMinis.push(m); if (shopMiniIO) shopMiniIO.observe(cv); shopMiniDraw(m, prefersReducedMotion ? 1.4 : skNow());
  });
}
function shopMinisTick() {                              // called every frame from shopDemo (the game's own menu loop while the shop is open)
  if (prefersReducedMotion || (++shopMiniFrame & 1)) return;
  const t = skNow(); for (const m of shopMinis) if (m.vis && m.cv.isConnected) shopMiniDraw(m, t);
}
function shopMinisRedraw() { for (const m of shopMinis) if (m.vis) shopMiniDraw(m, prefersReducedMotion ? 1.4 : skNow()); }
window.addEventListener('resize', () => { if (!shopIsOpen()) return; clearTimeout(window._smRt); window._smRt = setTimeout(() => { shopMinis.forEach(m => { shopMiniSize(m); m.vis && shopMiniDraw(m, prefersReducedMotion ? 1.4 : skNow()); }); }, 120); });
