'use strict';
/* ======================================================================
   11c. SHOP CARD PREVIEWS  (ported from the reference shop's drawMini / bg / drawAnchor / drawLaser)
   Every card is a small animated scene: balls bob and turn, trails follow a path, ropes swing, effects play against a laser,
   themes and bundles show a swinging ball on that sky. Starter items (b_game, t_game, r_game, f_game) are drawn with the game's own classic drawing (see smGame*). Drawn only while the card is on screen (IntersectionObserver),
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
  if (!smLow()) { const gr = c.createRadialGradient(0, 0, 0, 0, 0, 22 * k); gr.addColorStop(0, col + '88'); gr.addColorStop(1, col + '00');
    c.fillStyle = gr; c.beginPath(); c.arc(0, 0, 22 * k, 0, SM_TAU); c.fill(); }
  c.strokeStyle = col; c.lineWidth = 1.8 * k; c.beginPath(); c.arc(0, 0, 7 * k, 0, SM_TAU); c.stroke();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 2.6 * k, 0, SM_TAU); c.fill(); c.restore();
}
function smLaser(c, x0, x1, y, t, k, flash, mv) {
  c.save(); const th = 4 * k;
  if (!smLow()) { const g = c.createLinearGradient(0, y - 15 * k, 0, y + 15 * k);       // the soft red glow band (off on LOW quality)
    g.addColorStop(0, 'rgba(255,51,85,0)'); g.addColorStop(.5, 'rgba(255,51,85,' + (.42 + .4 * flash) + ')'); g.addColorStop(1, 'rgba(255,51,85,0)');
    c.fillStyle = g; c.fillRect(x0, y - 15 * k, x1 - x0, 30 * k); }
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

/* ---------- starter items: the game's classic drawing (drawPlayer / drawTrail / drawRope and the default bursts) ----------
   Same numbers, same colour skin (curSkin), same glow sprite (glowSprite) as the real renderer, scaled by r / P.r (SM_PR = the game's P.r).
   They are mirrors on the card's own canvas: the real functions are bound to the main canvas and to the live P / trail buffers, and a card must never touch those. */
const SM_PR = 11;
const smLow = () => typeof Q !== 'undefined' && !!Q.profile && !Q.profile.glow;      // LOW quality: no glow sprites (the same flag the game reads)
function smGameBall(c, x, y, r, t, a) {
  const sk = curSkin(), s = r / SM_PR;
  c.save(); c.globalAlpha = a;
  if (!smLow()) { const R = 34 * s * (1 + .1 * Math.sin(t * 18)); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * .9; c.drawImage(glowSprite(sk.c1), x - R, y - R, R * 2, R * 2); }
  c.globalAlpha = a; c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, r, 0, SM_TAU); c.fill(); c.strokeStyle = 'rgba(8,4,20,.9)'; c.lineWidth = 2.5 * s; c.stroke(); c.restore();
}
function smGameTrail(c, pts, r, t) {
  const sk = curSkin(), s = r / SM_PR, n = pts.length; if (n < 2) return;
  c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'round';
  for (let i = 1; i < n; i++) {
    const k = smClamp(1 - i / n, 0, 1), A = pts[i - 1], B = pts[i]; let ax = A.x, ay = A.y, bx = B.x, by = B.y, w = (2 + 11 * k) * s;
    if (sk.id === 'void') { const f = (1 - k) * 22 * s; ax += (skRnd(i * 2 + 5) - .5) * f; ay += (skRnd(i * 2 + 6) - .5) * f; bx += (skRnd(i * 2 + 7) - .5) * f; by += (skRnd(i * 2 + 8) - .5) * f; w = (1.5 + 7 * k) * s; }
    if (sk.id === 'emerald') w *= .75 + .35 * Math.sin(i * .9 - t * 14);
    c.strokeStyle = sk.id === 'prism' ? 'hsl(' + ((t * 160 + i * 14) % 360) + ',100%,62%)' : sk.c1; c.globalAlpha = k * .75; c.lineWidth = w;
    c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
    c.strokeStyle = sk.c2; c.globalAlpha = k * .8; c.lineWidth = w * .38; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
    if (sk.id === 'emerald' && i % 5 === 0) { c.strokeStyle = sk.c1; c.globalAlpha = k * .6; c.lineWidth = 1.5 * s; c.beginPath(); c.arc(bx, by, (6 + (1 - k) * 18) * s, 0, SM_TAU); c.stroke(); }
    if ((sk.id === 'nova' || sk.id === 'gold') && i % 3 === 0) {
      const q = (2 + 5 * k) * s, sx = bx + Math.sin(i * 7 + t * 9) * 14 * s, sy = by + Math.cos(i * 5 + t * 7) * 14 * s;
      c.strokeStyle = sk.c2; c.globalAlpha = k; c.lineWidth = 1.5 * s; c.beginPath(); c.moveTo(sx - q, sy); c.lineTo(sx + q, sy); c.moveTo(sx, sy - q); c.lineTo(sx, sy + q); c.stroke();
    }
  }
  c.restore();
}
function smGameRope(c, ax, ay, bx, by, r) {
  const s = r / SM_PR, col = '#7ff0ff';
  c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = col; c.lineCap = 'round';
  c.globalAlpha = .25; c.lineWidth = 11 * s; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
  c.globalAlpha = .95; c.lineWidth = 2.5 * s; c.stroke();
  c.globalAlpha = 1; c.strokeStyle = '#fff'; c.lineWidth = Math.max(1, s); c.stroke();
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = .14; c.strokeStyle = col; c.lineWidth = 1.5 * s;      // the faint reach ring round the anchor
  c.beginPath(); c.arc(ax, ay, Math.hypot(bx - ax, by - ay), 0, SM_TAU); c.stroke(); c.restore();
}
/* the default release burst (6 cyan sparks) and crash (two bursts + the red ring), with the game's numbers: speed, life, size, drag 0.15^dt */
function smGameBurst(c, age, x, y, n, col, speed, life, size, u, seed, q) {
  n = Math.max(1, Math.round(n * q));
  for (let i = 0; i < n; i++) {
    const ang = skRnd(seed + i * 3) * SM_TAU, sp = speed * (.3 + skRnd(seed + i * 3 + 1) * .7), l = life * (.6 + skRnd(seed + i * 3 + 2) * .4);
    if (age >= l) continue;
    const k = 1 - age / l, d = sp * (1 - Math.pow(.15, age)) / 1.897 * u * .33, px = x + Math.cos(ang) * d, py = y + Math.sin(ang) * d, sz = size * (.6 + skRnd(seed + i + 77) * .7) * u * .55;
    if (!smLow()) { const R = sz * (.8 + k * 1.6); c.globalCompositeOperation = 'lighter'; c.globalAlpha = smClamp(k * 1.4, 0, 1); c.drawImage(glowSprite(col), px - R, py - R, R * 2, R * 2); }
    else { c.globalCompositeOperation = 'source-over'; c.globalAlpha = smClamp(k * 1.2, 0, 1); c.fillStyle = col; c.beginPath(); c.arc(px, py, sz * .5 * (.5 + k * .5), 0, SM_TAU); c.fill(); }
  }
}
function smGameFx(c, kind, age, x, y, u, seed, q) {
  if (age < 0) return; c.save();
  if (kind === 'release') smGameBurst(c, age, x, y, 6, '#7ff0ff', 200, .3, 6, u, seed, q);
  else {
    smGameBurst(c, age, x, y, CFG.BURST_DEATH_A * .5, '#dff7ff', 480, .9, 10, u, seed, q);
    smGameBurst(c, age, x, y, CFG.BURST_DEATH_B * .5, '#ffffff', 320, .7, 8, u, seed + 200, q);
    if (age < .6) { const k = 1 - age / .6; c.globalCompositeOperation = 'lighter'; c.globalAlpha = k; c.strokeStyle = '#ff4a6a'; c.lineWidth = (3 * k + .5) * u * .6; c.beginPath(); c.arc(x, y, 120 * u * .35 * (1 - k * k), 0, SM_TAU); c.stroke(); }
  }
  c.restore();
}
function smBall(c, id, x, y, r, t, dx, dy, a) {
  if (a === undefined) a = 1;
  if (skDrawBall(c, id, x, y, r, t, dx, dy, a)) return;
  smGameBall(c, x, y, r, t, a);
}
function smTrail(c, id, pts, r, t) {
  if (skDrawTrail(c, id, pts, r, t)) return;
  smGameTrail(c, pts, r, t);
}
function smRope(c, id, ax, ay, bx, by, t, r) {
  if (skDrawRope(c, id, ax, ay, bx, by, t, r, 0, false)) return;
  smGameRope(c, ax, ay, bx, by, r);
}
function smFx(c, id, kind, age, x, y, u, seed, q) {
  const dur = kind === 'death' ? .9 : .55; if (age < 0 || age > dur) return;
  if (skIsFx(id)) { skDrawFxOne(c, id, kind, age, x, y, u, seed, Math.max(4, Math.round(Math.min(18, SK_FXSPEC[id][0]) * q))); return; }
  smGameFx(c, kind, age, x, y, u, seed, q);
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
    const r = mn * .075, ax = w / 2, ay = h * .25, R = h * .5, a = Math.PI / 2 + .6 * Math.sin(t * 2.2), bx = ax + Math.cos(a) * R, by = ay + Math.sin(a) * R;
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
  }), { root: $('shopRow'), rootMargin: '60px' });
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
