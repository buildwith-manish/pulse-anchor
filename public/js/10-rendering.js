'use strict';
/* ======================================================================
   10. RENDERING
   ====================================================================== */
const curTheme = () => (skThemeOverride() || cfg.theme || THEMES[0]);

/* The sky gradient only changes when the theme or the viewport height changes (a handful of times per
   run), never per frame. Rebuilding the CanvasGradient on every one of 60 frames/sec was pure waste. */
let _skyGrad = null, _skyTh = null, _skyVH = -1;
function skyGradient(th) {
  if (th !== _skyTh || VH !== _skyVH) {                    // compared by identity: no per-frame key string either
    _skyGrad = ctx.createLinearGradient(0, 0, 0, VH);
    _skyGrad.addColorStop(0, th.sky1); _skyGrad.addColorStop(1, th.sky2);
    _skyTh = th; _skyVH = VH;
  }
  return _skyGrad;
}

/* ---------- Gradient cache ----------
   A CanvasGradient only has to be built when what it depends on changes. Everything below is built once per key and reused:
   - gradients that only slide up or down with the world are built at the origin and moved with translate();
   - gradients whose strength changes every frame are built at full strength and faded with globalAlpha (the same colour at both ends,
     so alpha * (a -> 0) is exactly the old (alpha*a -> 0) ramp);
   - the nebula blobs depend on a slowly drifting hue, which is rounded to whole degrees (an imperceptible step at 0.11 alpha). */
const _gcache = {};
function lin(name, x0, y0, x1, y1, stops) {              // linear gradient cached by name; rebuilt when its geometry changes
  let e = _gcache[name];
  if (!e || e.x0 !== x0 || e.y0 !== y0 || e.x1 !== x1 || e.y1 !== y1) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (let i = 0; i < stops.length; i += 2) g.addColorStop(stops[i], stops[i + 1]);
    e = _gcache[name] = { x0, y0, x1, y1, g };
  }
  return e.g;
}
function rad(name, x0, y0, r0, x1, y1, r1, stops) {
  let e = _gcache[name];
  if (!e || e.x0 !== x0 || e.y0 !== y0 || e.x1 !== x1 || e.y1 !== y1 || e.r0 !== r0 || e.r1 !== r1) {
    const g = ctx.createRadialGradient(x0, y0, r0, x1, y1, r1);
    for (let i = 0; i < stops.length; i += 2) g.addColorStop(stops[i], stops[i + 1]);
    e = _gcache[name] = { x0, y0, x1, y1, r0, r1, g };
  }
  return e.g;
}
const _nebG = [{ h: NaN, r: -1, a: -1, g: null }, { h: NaN, r: -1, a: -1, g: null }, { h: NaN, r: -1, a: -1, g: null }];
function nebulaGradient(i, hue, r, alpha) {
  const e = _nebG[i], h = Math.round(hue);
  if (e.h !== h || e.r !== r || e.a !== alpha) {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, 'hsla(' + h + ',80%,45%,' + alpha + ')'); g.addColorStop(1, 'hsla(' + h + ',80%,45%,0)');
    e.h = h; e.r = r; e.a = alpha; e.g = g;
  }
  return e.g;
}
const motifDots = [];
for (let i = 0; i < 28; i++) motifDots.push({ x: (i * 0.618034) % 1, y: (i * 0.381966) % 1, z: 0.3 + (i * 47 % 70) / 100, p: (i * 2.39996) % TAU, r: 1 + (i * 13 % 5) });
function drawThemeMotif(th) {
  const m = th.motif, high = Q.profile.glow, t = prefersReducedMotion ? 0 : time;
  ctx.globalCompositeOperation = 'lighter';
  if (m === 'planet') {
    const x = VW * 0.22, y = VH * 0.19, r = Math.min(VW, VH) * 0.085;
    ctx.fillStyle = rad('motifPlanet', x - r * 0.25, y - r * 0.25, r * 0.05, x, y, r, [0, 'rgba(155,175,255,.24)', 1, 'rgba(55,65,180,.035)']);
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(165,195,255,' + (high ? 0.2 : 0.12) + ')'; ctx.lineWidth = high ? 2 : 1.2;
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.9, r * 0.48, -0.35, 0, TAU); ctx.stroke();
  } else if (m === 'sun') {
    /* The sun sits off-screen beyond the top-right corner: only its corona and limb light reach the play area,
       so it reads as distant sky lighting and never as a disc / ring that could be mistaken for a gameplay object. */
    const x = VW + Math.min(VW, VH) * 0.08, y = -Math.min(VW, VH) * 0.1, r = Math.min(VW, VH) * 0.34, R = Math.hypot(VW, VH) * 0.72;
    ctx.fillStyle = rad('motifSunHaze', x, y, r * 0.4, x, y, R, [0, 'rgba(255,176,92,.14)', 0.32, 'rgba(255,128,58,.05)', 0.7, 'rgba(255,92,40,.018)', 1, 'rgba(255,80,30,0)']);
    ctx.fillRect(0, 0, VW, VH);
    ctx.fillStyle = rad('motifSunLimb', x, y, r * 0.55, x, y, r * 1.12, [0, 'rgba(255,224,160,.22)', 0.55, 'rgba(255,190,110,.09)', 1, 'rgba(255,150,70,0)']);
    ctx.fillRect(x - r * 1.15, y - r * 1.15, r * 2.3, r * 2.3);
    if (high) {
      /* light shafts fade out along their length (one cached gradient), so they never end in a hard edge */
      const a0 = 2.1 + Math.sin(t * 0.08) * 0.05, L = R * 1.05;
      ctx.fillStyle = rad('motifSunShaft', x, y, r * 0.5, x, y, L, [0, 'rgba(255,214,150,.05)', 0.5, 'rgba(255,190,120,.022)', 1, 'rgba(255,170,90,0)']);
      ctx.beginPath();
      for (let k = 0; k < 3; k++) { const a = a0 + k * 0.22, w = 0.03 + k * 0.01; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a - w) * L, y + Math.sin(a - w) * L); ctx.lineTo(x + Math.cos(a + w) * L, y + Math.sin(a + w) * L); ctx.closePath(); }
      ctx.fill();
    }
  } else if (m === 'spores' || m === 'embers') {
    const n = high ? motifDots.length : 7, rising = m === 'spores' ? 11 : 34;
    ctx.fillStyle = m === 'spores' ? 'rgba(220,165,255,.34)' : 'rgba(255,153,72,.56)';
    for (let i = 0; i < n; i++) {
      const p = motifDots[i], y = ((p.y * VH - t * rising * p.z) % (VH + 30) + VH + 30) % (VH + 30) - 15;
      const x = p.x * VW + Math.sin(t * (m === 'spores' ? 0.45 : 1.1) + p.p) * (m === 'spores' ? 13 : 8);
      ctx.globalAlpha = (m === 'spores' ? 0.32 : 0.48) * p.z; ctx.beginPath(); ctx.arc(x, y, (m === 'spores' ? 1.2 : 0.7) + p.r * (m === 'spores' ? 0.42 : 0.25), 0, TAU); ctx.fill();
    }
  } else if (m === 'rain') {
    const n = high ? motifDots.length : 9; ctx.strokeStyle = 'rgba(155,225,255,' + (high ? 0.15 : 0.09) + ')'; ctx.lineWidth = 1.1; ctx.beginPath();
    for (let i = 0; i < n; i++) { const p = motifDots[i], y = ((p.y * VH + t * (220 + p.z * 230)) % (VH + 60)) - 30, x = p.x * VW; ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 12 + 18 * p.z); }
    ctx.stroke();
    if (high && !prefersReducedMotion) { const f = Math.pow(Math.max(0, Math.sin(t * 0.37 - 1.8)), 24); if (f > 0.02) { ctx.globalAlpha = f * 0.045; ctx.fillStyle = '#b9eaff'; ctx.fillRect(0, 0, VW, VH); } }
  } else if (m === 'ribbons') {
    const n = high ? 2 : 1;
    for (let k = 0; k < n; k++) { ctx.strokeStyle = 'hsla(' + (148 + k * 42) + ',90%,65%,' + (high ? 0.07 : 0.04) + ')'; ctx.lineWidth = high ? 42 : 24; ctx.beginPath();
      for (let x = -30; x <= VW + 30; x += 20) { const y = VH * (0.25 + k * 0.22) + Math.sin(x * 0.012 + t * 0.28 + k * 1.7) * VH * 0.045; if (x === -30) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); }
  } else if (m === 'beams') {
    /* Warm stage light: one broad golden atmosphere plus soft-edged shafts. Each shaft fades out at its sides
       instead of ending on a hard polygon edge, so the backdrop stays airy rather than looking like flat slabs. */
    const gx = VW * 0.5, gy = VH * 0.16, gr = Math.max(VW, VH) * 0.72;
    ctx.globalAlpha = high ? 1 : 0.62;
    ctx.fillStyle = rad('motifBonusGlow', gx, gy, 0, gx, gy, gr, [0, 'rgba(255,225,145,.15)', 0.38, 'rgba(255,187,88,.055)', 1, 'rgba(255,160,55,0)']);
    ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1;
    const n = high ? 3 : 1;
    for (let k = 0; k < n; k++) {
      const x = VW * (0.12 + k * 0.34) + Math.sin(t * 0.22 + k) * 24, w = 54, skew = VH * 0.34 + 120;
      const g = ctx.createLinearGradient(x, 0, x + w, 0);       // across the shaft: transparent -> warm -> transparent
      g.addColorStop(0, 'rgba(255,232,170,0)');
      g.addColorStop(0.5, 'rgba(255,232,170,' + (high ? 0.085 : 0.05) + ')');
      g.addColorStop(1, 'rgba(255,232,170,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + w, 0); ctx.lineTo(x + skew + w, VH); ctx.lineTo(x + skew, VH); ctx.closePath(); ctx.fill();
    }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
const _glassG = new Map(), _zoneG = new Map();             // by pane / zone height
/* dash patterns: setLineDash() copies its argument, so one shared array per pattern is enough (no new array per call) */
/* Danger red: one colour for every live hazard (lasers, rotors, mines, boss beams). Amber is only the warning phase. */
const LASER_RED = '#ff4d5e', LASER_GLOW = '#ff2f45', LASER_BODY = '#2a0b14', WARN_AMBER = '#ffb347';
const DASH_GATEOFF = [10, 8], DASH_RAIL = [34, 9], DASH_NONE = [], DASH_MOVER = [6, 8], DASH_TARGET = [7, 7], DASH_MINE = [3, 9], DASH_SPINE = [5, 6], DASH_SWEEP = [4, 8], DASH_SHRINK = [3, 5], DASH_FOGEDGE = [4, 10];
function drawBackground(s, speed) {
  const alt = Math.max(0, -camY), th = curTheme(), hue = (skThemeOverride() ? skThemeOverride().hue : (cfg.hue || 235)) + 20 * Math.sin(alt / 2500);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = skyGradient(th); ctx.fillRect(0, 0, VW, VH);
  ctx.globalCompositeOperation = 'lighter';
  const span = VH * 1.4;
  const neb = Q.profile.glow ? 3 : 1;                     // LOW quality: one nebula blob instead of three
  for (let i = 0; i < neb; i++) {
    const z = 0.08 + i * 0.05, bx = VW * (0.2 + 0.3 * i * (neb === 1 ? 1.4 : 1));
    const by = (((i * 0.37 * VH - camY * z * baseScale) % span) + span) % span - VH * 0.2, r = Math.max(VW, VH) * 0.45;
    ctx.setTransform(dpr, 0, 0, dpr, bx * dpr, by * dpr);          // gradient is built at the origin, the blob is moved
    /* only the part of the blob that is on the screen is filled: outside the screen nothing would show (same picture, fewer pixels) */
    const nx0 = Math.max(-r, -bx), nx1 = Math.min(r, VW - bx), ny0 = Math.max(-r, -by), ny1 = Math.min(r, VH - by);
    if (nx1 <= nx0 || ny1 <= ny0) continue;
    ctx.fillStyle = nebulaGradient(i, hue + 40 * i, r, Q.profile.glow ? 0.11 : 0.07); ctx.fillRect(nx0, ny0, nx1 - nx0, ny1 - ny0);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawThemeMotif(th);                                      // one cheap, theme-specific background layer
  ctx.fillStyle = '#fff';
  const stretch = 1 + clamp(speed / 220, 0, 4);
  const starCount = Q.profile.glow ? stars.length : 60;    // LOW quality: fewer stars
  for (let si = 0; si < starCount; si++) {
    const st = stars[si];
    const sy = (((st.y * VH - camY * st.z * baseScale * 0.6) % VH) + VH) % VH;
    ctx.globalAlpha = st.a * (0.6 + 0.4 * Math.sin(time * st.tw + st.x * 9)) * 0.9;
    ctx.fillRect(st.x * VW, sy, st.s, st.s * stretch * (st.z + 0.4));
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

/* Wide screens: the lane is narrow, so the areas beside it get a themed backdrop of their own
   (vignette, wall glow, slow data streams that scroll with the climb). Screen space, drawn under the world. */
const sideStreams = [];
for (let i = 0; i < 28; i++) sideStreams.push({ u: ((i * 0.618034) % 1), y: (i * 0.377) % 1, len: 50 + ((i * 53) % 110), z: 0.25 + ((i * 37) % 70) / 100, a: 0.07 + ((i * 29) % 12) / 100 });
const SIDE_VIG = [0, 'rgba(2,3,14,0.30)', 0.55, 'rgba(2,3,14,0.55)', 1, 'rgba(1,2,8,0.82)'];
let _sgRc = '', _sgG = null;
function sideGlow(rc) {
  if (rc !== _sgRc) { _sgG = ctx.createLinearGradient(0, 0, 1, 0); _sgG.addColorStop(0, 'rgba(' + rc + ',1)'); _sgG.addColorStop(1, 'rgba(' + rc + ',0)'); _sgRc = rc; }
  return _sgG;
}
function drawSides(s) {
  const laneL = VW / 2 - W / 2 * s, laneR = laneL + W * s;
  if (laneL < 6) return;
  const th = curTheme(), rc = th.rail, glowOn = Q.profile.glow;
  /* vignette: darker toward the screen edge. The gradients are built once in unit space (0 at the lane wall, 1 at the far end) and
     stretched onto the lane / screen edge by the transform, because the lane width follows the zoom every frame. */
  for (let side = 0; side < 2; side++) {
    const x0 = side ? laneR : 0, x1 = side ? VW : laneL, wallX = side ? laneR : laneL, edgeX = side ? VW : 0;
    const vg = lin('sideV', 0, 0, 1, 0, SIDE_VIG);
    ctx.setTransform(dpr * (edgeX - wallX), 0, 0, dpr, dpr * wallX, 0);
    ctx.fillStyle = vg; ctx.fillRect(0, 0, 1, VH);
    /* soft glow bleeding out of the lane walls: full-strength rail colour, faded by globalAlpha (0.20 * Q.glow + 0.04) */
    const gw = Math.min(x1 - x0, 150 + 60 * s), dir = side ? gw : -gw;
    ctx.setTransform(dpr * dir, 0, 0, dpr, dpr * wallX, 0);
    ctx.globalAlpha = 0.20 * Q.glow + 0.04; ctx.fillStyle = sideGlow(rc); ctx.fillRect(0, 0, 1, VH); ctx.globalAlpha = 1;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  /* data streams: thin vertical dashes drifting down as you climb, each layer at its own parallax depth */
  const n = glowOn ? sideStreams.length : 10;
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const st = sideStreams[i], side = i & 1, room = side ? VW - laneR : laneL, margin = 14;
    if (room < 40) continue;
    const x = (side ? laneR : 0) + margin + st.u * (room - margin * 2);
    const drift = prefersReducedMotion ? 0 : time * 14 * st.z;
    const span = VH + st.len * 2, y = (((st.y * span - camY * st.z * baseScale * 0.9 + drift) % span) + span) % span - st.len;
    const fade = 1 - Math.abs(x - (side ? laneR : laneL)) / room;           // stronger near the lane
    ctx.strokeStyle = 'rgba(' + rc + ',' + (st.a * (0.35 + 0.9 * fade)) + ')'; ctx.lineWidth = 1 + st.z * 1.6;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + st.len * st.z); ctx.stroke();
  }
  ctx.lineCap = 'butt';
}

let _railRc = '', _railFl = -1, _railOuter = '', _railInner = '', _railLine = '';
function drawRails(top, bot, left, right) {
  const th = curTheme(), rc = th.rail;
  ctx.fillStyle = 'rgba(30,50,120,0.10)'; ctx.fillRect(0, top, W, bot - top);
  const fl = wallFlash;
  if (rc !== _railRc || fl !== _railFl) {                   // rail colours only change with the theme or while the wall flashes
    _railRc = rc; _railFl = fl;
    _railOuter = 'rgba(' + rc + ',' + Math.min(1, 0.07 + fl * 0.18) + ')';
    _railInner = 'rgba(' + rc + ',' + Math.min(1, 0.20 + fl * 0.35) + ')';
    _railLine = 'rgba(' + rc + ',' + Math.min(1, 0.95 + fl * 0.05) + ')';
  }
  ctx.lineCap = 'butt'; ctx.lineDashOffset = 0;              // rail dashes never crawl (including reduced motion)
  for (let k = 0; k < 2; k++) {
    const x = k ? W : 0;
    ctx.strokeStyle = _railOuter; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bot); ctx.stroke();
    ctx.strokeStyle = _railInner; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bot); ctx.stroke();
    ctx.strokeStyle = _railLine; ctx.lineWidth = 1.8; ctx.setLineDash(DASH_RAIL);
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bot); ctx.stroke(); ctx.setLineDash(DASH_NONE);
  }
  // altitude markers (use the theme accent for a hint of colour)
  ctx.fillStyle = 'rgba(180,200,255,0.28)'; ctx.font = '700 12px Orbitron, system-ui'; ctx.textAlign = 'left';
  const step = 1000, first = Math.floor(top / step) * step;
  for (let y = first; y < bot; y += step) {
    if (y >= 0) continue;
    ctx.fillRect(0, y, 22, 1.5); ctx.fillText(Math.round(-y / 10) + ' m', 28, y + 4);
  }
}

/* The Void (the rising danger): a molten front. Layers, back to front: heat haze above the line (full strength in the lane, softer on the desktop side areas),
   a light shaft over the lane, a body that cools from molten red at the surface to near black, a back wave, the front wave (one gradient from white-hot rim to deep red,
   so there is no seam), two faint molten veins, a three-pass hot rim and rising embers (High quality only). It glows brighter and pulses as the player gets close
   (danger 0..1, the same measure as the red screen edge). Reduced motion: the waves and embers stand still. Gradients are cached by lin() and slide with translate(). */
const VOID_HAZE = [0, 'rgba(255,40,80,0)', 0.55, 'rgba(190,20,60,0.20)', 1, 'rgba(255,70,100,0.46)'];
const VOID_SHAFT = [0, 'rgba(255,90,120,0)', 1, 'rgba(255,90,120,0.17)'];
const VOID_BODY = [0, 'rgba(128,8,38,0.96)', 0.22, 'rgba(78,4,28,0.97)', 0.6, 'rgba(34,0,16,0.99)', 1, 'rgba(12,0,8,1)'];
const VOID_FRONT = [0, 'rgba(255,104,84,0.97)', 0.07, 'rgba(226,44,66,0.97)', 0.3, 'rgba(150,12,48,0.97)', 0.7, 'rgba(96,6,34,0.97)', 1, 'rgba(82,4,29,0.97)'];
function drawVoid(top, bot, left, right) {
  const rm = prefersReducedMotion, t = rm ? 0 : time, w = right - left, hi = Q.profile.glow;
  const danger = state === 'playing' ? clamp(1 - (voidY - P.y) / 380, 0, 1) : 0, pulse = 1 + (rm ? 0 : danger * 0.25 * Math.sin(time * 7));
  const wave = (x, ph, a1, a2) => Math.sin(x * 0.03 + t * 2 + ph) * a1 + Math.sin(x * 0.011 - t * 1.4 + ph) * a2;
  const ha = Math.min(1, (0.75 + 0.5 * danger) * pulse), x0 = Math.max(left, 0), x1 = Math.min(right, W);
  ctx.translate(0, voidY);
  ctx.fillStyle = lin('voidHaze', 0, -240, 0, 0, VOID_HAZE);                                                                                   // heat haze: lane full, sides softer
  ctx.globalAlpha = ha; if (x1 > x0) ctx.fillRect(x0, -240, x1 - x0, 258);
  ctx.globalAlpha = ha * 0.4; if (x0 > left) ctx.fillRect(left, -240, x0 - left, 258); if (right > x1) ctx.fillRect(x1, -240, right - x1, 258);
  ctx.globalAlpha = 1;
  if (hi && x1 > x0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, 0.7 + 0.6 * danger) * (rm ? 1 : pulse); ctx.fillStyle = lin('voidShaft', 0, -300, 0, 0, VOID_SHAFT); ctx.fillRect(x0, -300, x1 - x0, 318); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }   // light shaft over the lane
  ctx.fillStyle = lin('voidBody', 0, 0, 0, 560, VOID_BODY); ctx.fillRect(left, 30, w, Math.max(0, bot - voidY) + 400);                         // body
  ctx.beginPath(); ctx.moveTo(left, 70);                                                                                                       // back wave
  for (let x = left; x <= right + 14; x += 14) ctx.lineTo(x, 9 + wave(x, 1.7, 4, 7));
  ctx.lineTo(right + 14, 70); ctx.closePath(); ctx.fillStyle = 'rgba(62,3,28,0.72)'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(left, 112);                                                                                                      // front wave (fill + rim path)
  for (let x = left; x <= right + 14; x += 12) ctx.lineTo(x, wave(x, 0, 5, 6));
  ctx.save(); ctx.globalCompositeOperation = hi ? 'lighter' : 'source-over';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(255,40,80,' + (0.16 * pulse) + ')'; ctx.lineWidth = 16; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,66,84,' + Math.min(1, 0.5 * pulse) + ')'; ctx.lineWidth = 5; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,214,204,' + Math.min(1, 0.55 + 0.35 * danger) + ')'; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.restore();
  ctx.lineTo(right + 14, 112); ctx.closePath(); ctx.fillStyle = lin('voidFront', 0, -8, 0, 112, VOID_FRONT); ctx.fill();                      // one gradient, white-hot at the rim to the body colour
  ctx.save(); ctx.beginPath(); ctx.rect(left, 0, w, 120); ctx.clip();
  ctx.fillStyle = 'rgba(255,60,90,0.07)'; for (const y of [78, 150, 250]) ctx.fillRect(left, y, w, 1.5);                                       // depth bands
  if (hi) {                                                                                                                                    // two faint molten veins under the surface
    ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
    for (let v = 0; v < 2; v++) {
      ctx.beginPath(); for (let x = left; x <= right + 14; x += 14) { const y = 17 + v * 19 + wave(x, 2.4 + v * 1.9, 2.5, 5); x === left ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
      ctx.strokeStyle = 'rgba(255,' + (96 - v * 24) + ',' + (84 - v * 20) + ',' + (0.2 - v * 0.07) * pulse + ')'; ctx.stroke();
    }
  }
  ctx.restore();
  if (hi && !rm) {                                                                                                                             // rising embers, mostly over the lane
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 16; i++) {
      const p = ((t * (0.18 + (i % 4) * 0.04) + i * 0.137) % 1), f = (i * 0.6180339) % 1, x = (i % 4 ? 0 + f * W : left + f * w) + Math.sin(t * 1.3 + i) * 9, y = 6 - p * (150 + (i % 3) * 40), s = 1.6 + (i % 3) * 0.7;
      ctx.fillStyle = '#ff5a78'; ctx.globalAlpha = (1 - p) * 0.2; ctx.beginPath(); ctx.arc(x, y, s * 2.2, 0, TAU); ctx.fill();                 // soft round halo
      ctx.fillStyle = i % 3 ? '#ff8a94' : '#ffd6cc'; ctx.globalAlpha = (1 - p) * 0.9; ctx.beginPath(); ctx.arc(x, y, s * 0.7, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  ctx.translate(0, -voidY);
}

let _ringA = -1, _ringCol = '';
function drawAnchor(a) {
  const col = anchorCol(a);
  let ox = 0, oy = 0, k = 0;
  if (a.type === 'fragile' && a.latched) { k = a.crack / FRAGILE_T; ox = (Math.random() - 0.5) * k * 5; oy = (Math.random() - 0.5) * k * 5; }
  const sk = a.type === 'shrink' ? (a.sk || 0) : 0, sc = 1 - (1 - CFG.SHRINK_MIN) * sk;      // shrinking anchor (Ascent 2): size 1 -> SHRINK_MIN while it is held; sc is 1 for every other anchor
  const x = a.x + ox, y = a.y + oy, pulse = 1 + 0.08 * Math.sin(time * 4 + a.seed);
  if (a.type === 'moving') {
    ctx.strokeStyle = 'rgba(180,100,255,0.55)'; ctx.lineWidth = 2; ctx.setLineDash(DASH_MOVER);
    ctx.beginPath(); ctx.moveTo(a.baseX - a.amp, a.y); ctx.lineTo(a.baseX + a.amp, a.y); ctx.stroke(); ctx.setLineDash(DASH_NONE);
  }
  ctx.globalCompositeOperation = 'lighter';
  glow(col, x, y, 46 * pulse * (1 + k * 0.4) * sc, 0.8);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.lineWidth = 2.5; ctx.strokeStyle = col;
  if (a.type === 'fragile') ctx.setLineDash(DASH_FRAGILE);      // a broken ring: fragile anchors differ by outline, not only by amber
  ctx.beginPath(); ctx.arc(x, y, (a.r + 4) * sc, 0, TAU); ctx.stroke();
  if (a.type === 'fragile') ctx.setLineDash(DASH_NONE);
  ctx.fillStyle = k > 0.6 && (prefersReducedMotion || Math.sin(time * 18) > 0) ? '#ff8a8a' : '#fff';
  ctx.beginPath(); ctx.arc(x, y, a.r * 0.55 * sc, 0, TAU); ctx.fill();
  if (a.type === 'shrink') {
    /* the full-size ring stays behind as a faint dotted outline (the anchor melts inside it); while held, a countdown arc empties clockwise:
       white, then amber and flashing for the last 0.6 s (amber = warning). Reduced motion: no flashing. */
    ctx.strokeStyle = 'rgba(255,122,217,' + (0.3 + 0.25 * sk) + ')'; ctx.lineWidth = 1.5; ctx.setLineDash(DASH_SHRINK);
    ctx.beginPath(); ctx.arc(x, y, a.r + 4, 0, TAU); ctx.stroke(); ctx.setLineDash(DASH_NONE);
    if (P.anchor !== a && twistHintOn('shrink')) {                    // first-time hint on the intro level: the word MELTS over a pink anchor
      ctx.globalAlpha = 0.9; ctx.textAlign = 'center'; ctx.font = '800 11px Orbitron, system-ui'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(2,4,18,.85)';
      ctx.strokeText('MELTS', x, y - a.r - 18); ctx.fillStyle = '#ffb3ea'; ctx.fillText('MELTS', x, y - a.r - 18); ctx.globalAlpha = 1;
    }
    if (P.anchor === a) {
      const warn = anchorFuse(a) - a.crack < 0.6, on = !warn || prefersReducedMotion || Math.sin(time * 18) > -0.2;      // at most about 3 flashes a second
      if (on) { ctx.strokeStyle = warn ? '#ffb020' : '#fff'; ctx.lineWidth = 3; if (warn) ctx.setLineDash(DASH_FRAGILE); ctx.beginPath(); ctx.arc(x, y, a.r + 11, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - sk)); ctx.stroke(); ctx.setLineDash(DASH_NONE); }      // the last 0.6 s: dashed as well as amber
    }
  } else if (a.type === 'fragile') {
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.35 + k * 0.6) + ')'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (let i = 0; i < 4; i++) { const an = a.seed + i * 1.6; ctx.moveTo(x + Math.cos(an) * 5, y + Math.sin(an) * 5); ctx.lineTo(x + Math.cos(an + 0.3) * (a.r + 3), y + Math.sin(an + 0.3) * (a.r + 3)); }
    ctx.stroke();
    if (a.latched) { ctx.strokeStyle = k > 0.6 ? '#ff5a5a' : '#fff'; ctx.lineWidth = 3; if (k > 0.6) ctx.setLineDash(DASH_FRAGILE); ctx.beginPath(); ctx.arc(x, y, a.r + 11, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - k)); ctx.stroke(); ctx.setLineDash(DASH_NONE); }      // the last stretch: dashed as well as red
  } else if (a.type === 'boost') {                        // green boost anchor: pulsing upward chevrons
    ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const yy = y - a.r - 10 - i * 7 - ((time * 24) % 7); ctx.globalAlpha = 1 - i * 0.4;
      ctx.beginPath(); ctx.moveTo(x - 6, yy + 4); ctx.lineTo(x, yy - 1); ctx.lineTo(x + 6, yy + 4); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(x, y, a.r + 9, 0, TAU); ctx.globalAlpha = 0.35; ctx.stroke(); ctx.globalAlpha = 1;
  } else if (a.type === 'moving') {
    ctx.fillStyle = col; ctx.beginPath();
    ctx.moveTo(x - a.r - 10, y); ctx.lineTo(x - a.r - 3, y - 5); ctx.lineTo(x - a.r - 3, y + 5); ctx.closePath();
    ctx.moveTo(x + a.r + 10, y); ctx.lineTo(x + a.r + 3, y - 5); ctx.lineTo(x + a.r + 3, y + 5); ctx.closePath(); ctx.fill();
  }
  if (ringTarget() === a) {
    const st = targetRingStyle(time, prefersReducedMotion);
    if (st.alpha !== _ringA) { _ringA = st.alpha; _ringCol = 'rgba(255,255,255,' + st.alpha + ')'; }
    ctx.strokeStyle = _ringCol; ctx.lineWidth = st.width; ctx.setLineDash(st.dash); ctx.lineDashOffset = st.offset;
    ctx.beginPath(); ctx.arc(x, y, a.r + 17, 0, TAU); ctx.stroke(); ctx.setLineDash(DASH_NONE);
  }
}

/* The "this is the one you will grab" ring. Only while the ball is flying free in play: never attached, paused, dead, finished or in a menu.
   P.target comes from updateFx() -> lookAheadAnchor(): the anchor the next grab takes, from the same pickAnchor() the grab uses. */
const ringTarget = () => (state === 'playing' && !P.anchor) ? P.target : null;
/* Faint, thin, dashed. The dashes crawl slowly; with reduced motion they stand still (nothing about the ring moves or pulses). */
const targetRingStyle = (t, reduced) => ({ alpha: 0.4, width: 1.5, dash: DASH_TARGET, offset: reduced ? 0 : -t * 30 });   // dash array is shared (setLineDash copies it)

const FINISH_STOPS = [0, 'rgba(255,226,122,0)', 1, 'rgba(255,226,122,0.38)'];
const FINISH_BEAM = [0, 'rgba(255,226,122,0)', 1, 'rgba(255,226,122,0.22)'], FINISH_SHADE = [0, 'rgba(0,0,12,0.5)', 1, 'rgba(0,0,12,0)'];
/* What the finish gate announces. The next stage is read from levelConfig(seq + 1): "NEXT UP / LEVEL 12 / SOLAR DRIFT", a BOSS or BONUS chip when it is one, and on the last level
   "FINAL LEVEL / FINISH". Built once per stage, so the draw loop builds no strings. Display only: nothing here changes the stage or the run. */
let _finInfo = null;
function finishInfo() {
  if (_finInfo && _finInfo.seq === seq) return _finInfo;
  const nx = seq >= 0 && seq + 1 < TOTAL_STAGES ? levelConfig(seq + 1) : null;
  return _finInfo = {
    seq, top: nx ? 'NEXT UP' : cfg.daily ? 'DAILY CHALLENGE' : 'FINAL LEVEL', big: nx ? (nx.bonus ? 'BONUS ROUND' : 'LEVEL ' + nx.n) : 'FINISH',
    sub: nx ? (nx.bonus ? '2X SHARDS' : nx.theme.name) : cfg.daily ? '' : 'ALL ' + LEVEL_TABLE.length + ' LEVELS', tag: nx && nx.boss ? 'BOSS' : '', col: nx ? nx.theme.accent : '#ffe27a'
  };
}
function plate(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function drawFinish(top, bot, left, right) {
  if (cfg.bonus || cfg.free || state === 'menu' || state === 'map') return;
  const y = -cfg.goal;
  if (y < top - 260 || y > bot + 60) return;
  const L = left - 20, R = right + 20, sz = 16, rm = prefersReducedMotion, t = rm ? 0 : time, hi = Q.profile.glow, cx = W / 2, info = finishInfo();
  ctx.translate(0, y); ctx.fillStyle = lin('finish', 0, -240, 0, 0, FINISH_STOPS); ctx.fillRect(L, -240, R - L, 240);                      // warm light above the line
  if (hi) {                                                                                                                            // five soft light beams rising from the line
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = lin('finishBeam', 0, -230, 0, 0, FINISH_BEAM);
    for (const [dx, bw] of [[-170, 26], [-92, 16], [0, 34], [92, 16], [170, 26]]) ctx.fillRect(cx + dx - bw / 2, -230, bw, 230);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.fillStyle = lin('finishShade', 0, sz + 2, 0, sz + 46, FINISH_SHADE); ctx.fillRect(L, sz + 2, R - L, 44);                          // the line sits on a soft shadow
  ctx.translate(0, -y);
  for (let r = 0; r < 2; r++) for (let x = L, i = 0; x < R; x += sz, i++) {
    ctx.fillStyle = (i + r) % 2 ? '#ffffff' : '#141c3e'; ctx.fillRect(x, y - sz + r * sz, sz, sz);
  }
  ctx.fillStyle = 'rgba(255,226,122,0.95)'; ctx.fillRect(L, y - sz - 2, R - L, 3); ctx.fillRect(L, y + sz - 1, R - L, 3);
  if (hi) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,226,122,0.16)'; ctx.fillRect(L, y - sz - 9, R - L, 7); ctx.fillRect(L, y + sz + 2, R - L, 7); ctx.globalCompositeOperation = 'source-over'; }
  ctx.fillStyle = '#fff6c8';                                                                                                          // twinkles on the line (steady under reduced motion)
  for (let i = 0; i < 10; i++) {
    const sx = L + ((i * 0.6180339) % 1) * (R - L), sy = y + ((i * 37) % 9) - 4;
    ctx.globalAlpha = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t * 3 + i * 1.7)); ctx.fillRect(sx - 1, sy - 3, 2, 6); ctx.fillRect(sx - 3, sy - 1, 6, 2);
  }
  ctx.globalAlpha = 1;
  const pw = 290, ph = 84, px = cx - pw / 2, py = y - 44 - ph;                                                                         // the announcement plate
  plate(px, py, pw, ph, 12); ctx.fillStyle = 'rgba(6,8,26,0.8)'; ctx.fill(); ctx.strokeStyle = info.col; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.9; ctx.stroke(); ctx.globalAlpha = 1;
  ctx.fillStyle = info.col; ctx.globalAlpha = 0.9; ctx.fillRect(px + 14, py, 36, 2.5); ctx.fillRect(px + pw - 50, py + ph - 2.5, 36, 2.5); ctx.globalAlpha = 1;      // accent corner bars
  ctx.textAlign = 'center'; ctx.globalCompositeOperation = 'source-over';
  ctx.font = '700 10px Orbitron, system-ui'; ctx.fillStyle = info.col; ctx.globalAlpha = 0.85; ctx.fillText(info.top, cx, py + 19); ctx.globalAlpha = 1;
  ctx.font = '900 ' + (info.big.length > 9 ? 25 : 34) + 'px Orbitron, system-ui'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,20,0.85)';
  ctx.strokeText(info.big, cx, py + 56); ctx.fillStyle = '#ffffff'; ctx.fillText(info.big, cx, py + 56);
  if (info.sub) { ctx.font = '700 11px Orbitron, system-ui'; ctx.fillStyle = info.col; ctx.globalAlpha = 0.9; ctx.fillText(info.sub, cx, py + 75); ctx.globalAlpha = 1; }
  if (info.tag) {                                                                                                                      // BOSS chip
    const bw = 46, cxp = px + pw - bw - 10;
    plate(cxp, py + 9, bw, 19, 6); ctx.fillStyle = '#ff3b5c'; ctx.fill();
    ctx.font = '900 10px Orbitron, system-ui'; ctx.fillStyle = '#ffffff'; ctx.fillText(info.tag, cxp + bw / 2, py + 22);
  }
  const bob = Math.sin(t * 3) * 2;                                                                                                     // three chevrons point down at the line
  ctx.strokeStyle = info.col; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) { const cy = y - 40 + i * 7 + bob; ctx.globalAlpha = 0.95 - i * 0.3; ctx.beginPath(); ctx.moveTo(cx - 8, cy); ctx.lineTo(cx, cy + 6); ctx.lineTo(cx + 8, cy); ctx.stroke(); }
  ctx.globalAlpha = 1; ctx.lineCap = 'butt';
}
function drawGlass(b) {
  ctx.globalCompositeOperation = Q.profile.glow ? 'lighter' : 'source-over'; ctx.fillStyle = 'rgba(110,190,255,0.16)'; ctx.globalAlpha = 1;
  ctx.fillRect(b.x - 6, b.y - 6, b.w + 12, b.h + 12);
  ctx.globalCompositeOperation = 'source-over';
  let g = _glassG.get(b.h);                                   // one gradient per pane height, drawn relative to the pane's top
  if (!g) { g = ctx.createLinearGradient(0, 0, 0, b.h); g.addColorStop(0, 'rgba(210,240,255,0.55)'); g.addColorStop(1, 'rgba(110,170,255,0.25)'); _glassG.set(b.h, g); }
  ctx.translate(b.x, b.y); ctx.fillStyle = g; ctx.fillRect(0, 0, b.w, b.h); ctx.translate(-b.x, -b.y);
  ctx.strokeStyle = '#eaf6ff'; ctx.lineWidth = hcHaz() ? 3 : 1.5; ctx.setLineDash(DASH_GLASS); ctx.strokeRect(b.x, b.y, b.w, b.h); ctx.setLineDash(DASH_NONE);      // dashed frame: glass is told apart by its outline
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5; ctx.beginPath();
  for (let x = b.x + 12; x < b.x + b.w - 6; x += 26) { ctx.moveTo(x, b.y + b.h); ctx.lineTo(x + 10, b.y); }
  ctx.stroke();
  const sx = prefersReducedMotion ? b.x + b.w * 0.5 : b.x + ((time * 70 + b.x) % b.w);
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(sx - 1, b.y + 2, 2, b.h - 4);
}

/* ---- Accessibility: hazards read by shape and pattern, never by colour alone ----
   Live lasers have a dark-striped core and a white warning triangle on the beam next to each emitter; mines are spiked; fragile anchors have a
   broken ring; glass has a dashed frame. "High contrast hazards" (Settings) adds a bold white outline. Stripes crawl under 2 per second and stand
   still with reduced motion. Nothing here blinks faster than about 3 times a second. */
const DASH_LASER = [6, 10], DASH_FRAGILE = [7, 4], DASH_GLASS = [9, 5];
const hcHaz = () => save.hcHazards === true;
const laserFlick = ph => prefersReducedMotion ? 1 : 0.86 + 0.14 * Math.sin(time * 16 + ph);      // beam shimmer (about 2.5 per second, small)
function laserStripe(x0, y0, x1, y1, th, a) {                       // dark dashes over a beam of thickness th; call with source-over
  const len = Math.hypot(x1 - x0, y1 - y0); if (a <= 0.02 || len < 1) return;
  const lc = ctx.lineCap; ctx.lineCap = 'butt';
  ctx.globalAlpha = a; ctx.strokeStyle = LASER_BODY; ctx.lineWidth = th; ctx.setLineDash(DASH_LASER); ctx.lineDashOffset = prefersReducedMotion ? 0 : -time * 30;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  if (hcHaz()) {                                                    // two solid white edge lines
    const nx = -(y1 - y0) / len * (th / 2 + 2.5), ny = (x1 - x0) / len * (th / 2 + 2.5);
    ctx.setLineDash(DASH_NONE); ctx.lineDashOffset = 0; ctx.globalAlpha = a * 0.9; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x0 + nx, y0 + ny); ctx.lineTo(x1 + nx, y1 + ny); ctx.moveTo(x0 - nx, y0 - ny); ctx.lineTo(x1 - nx, y1 - ny); ctx.stroke();
  }
  ctx.setLineDash(DASH_NONE); ctx.lineDashOffset = 0; ctx.lineCap = lc; ctx.globalAlpha = 1;
}

/* Laser emitter (replaces the old small warning triangle): a faceted housing whose lens points along the beam, a charge ring that fills while the laser warms up
   (amber), a lens that goes white-hot when live, and two chevrons that flow along the beam away from the emitter (the SHAPE says "danger this way",
   colour is only a second cue). dx, dy = unit vector from the emitter into its beam. k = warm-up progress 0..1 (defaults from the beam brightness). */
function laserEmitter(x, y, r, dx, dy, look, la, k, noChev) {
  if (la <= 0.02) return;
  const warn = look.warn > 0, live = la >= 1, rim = warn ? WARN_AMBER : LASER_RED, rm = prefersReducedMotion;
  if (k === undefined) k = warn ? clamp((la - 0.2) / 0.55, 0, 1) : 1;
  ctx.globalCompositeOperation = 'source-over'; ctx.lineJoin = 'round';
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(dy, dx)); ctx.globalAlpha = Math.max(la, 0.4);
  ctx.fillStyle = LASER_BODY; ctx.strokeStyle = rim; ctx.lineWidth = hcHaz() ? 3.5 : 2.5;
  ctx.beginPath(); ctx.moveTo(r * 1.15, 0); ctx.lineTo(r * 0.35, -r); ctx.lineTo(-r * 0.95, -r * 0.8); ctx.lineTo(-r * 0.95, r * 0.8); ctx.lineTo(r * 0.35, r); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-r * 0.7, -r * 0.42); ctx.lineTo(-r * 0.3, -r * 0.42); ctx.moveTo(-r * 0.7, r * 0.42); ctx.lineTo(-r * 0.3, r * 0.42); ctx.stroke();   // vents
  ctx.fillStyle = live ? '#fff' : warn ? WARN_AMBER : '#5a1626'; ctx.beginPath(); ctx.arc(r * 0.25, 0, r * 0.4, 0, TAU); ctx.fill();                                              // lens
  if (live) { ctx.strokeStyle = LASER_RED; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(r * 0.25, 0, r * 0.62, 0, TAU); ctx.stroke(); }
  ctx.restore();
  if (warn) {                                                                                                                                                                       // charge ring
    ctx.globalAlpha = 0.95; ctx.strokeStyle = WARN_AMBER; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, y, r + 6, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.08, k)); ctx.stroke(); ctx.lineCap = 'butt';
  }
  const nx = -dy, ny = dx;
  for (let i = 0; i < (noChev ? 0 : 2); i++) {                                                                                                                                       // flowing chevrons
    const d = r + 13 + i * 10, f = rm ? 1 : (((time * 2.2 - i * 0.35) % 1) + 1) % 1, al = live ? 0.95 : warn ? 0.3 + 0.7 * f : 0.3, cx = x + dx * d, cy = y + dy * d;
    ctx.globalAlpha = al * Math.max(la, 0.5);
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass ? (warn ? WARN_AMBER : '#fff') : LASER_BODY; ctx.lineWidth = pass ? 2.2 : 4.6;
      ctx.beginPath(); ctx.moveTo(cx - dx * 4 + nx * 7, cy - dy * 4 + ny * 7); ctx.lineTo(cx + dx * 4, cy + dy * 4); ctx.lineTo(cx - dx * 4 - nx * 7, cy - dy * 4 - ny * 7); ctx.stroke();
    }
  }
  ctx.lineJoin = 'miter'; ctx.globalAlpha = 1;
}

/* How a laser should look: asleep (dim), warming up (amber glow that blinks faster and brighter) or live.
   a = body brightness, warn = strength of the amber warning glow. */
function laserLook(b) {
  const k = laserLevel(b);
  if (k >= 1) return { a: 1, warn: 0 };
  const blink = prefersReducedMotion ? 1 : 0.5 + 0.5 * Math.sin(time * 17);      // steady with reduced motion; otherwise under 3 blinks a second (the urgency is the brightness, which grows with k)
  return { a: 0.2 + 0.55 * k, warn: k > 0 ? (0.45 + 0.55 * blink) * (0.35 + 0.65 * k) : 0 };
}

/* A switch gate that is OFF: a faint red outline, and in the last SWITCH_WARN seconds an amber flash that gets faster (a steady amber with reduced motion).
   A wall with no gap gets its emitter pods at the lane rails instead of in the middle. The beam itself is not drawn, so it can never be mistaken for a live one. */
function drawGateOff(g, rem) {
  const y = g.y, L = g.cx - g.gap / 2, R = g.cx + g.gap / 2, pl = g.gap === 0 ? 12 : L, pr = g.gap === 0 ? W - 12 : R;
  const warn = rem <= CFG.SWITCH_WARN, k = warn ? 1 - rem / CFG.SWITCH_WARN : 0;
  const bl = !warn ? 0 : prefersReducedMotion ? 1 : (Math.sin(time * 18) > -0.15 ? 1 : 0.2);      // at most about 3 flashes a second
  g.offT = time;
  if (warn) {
    ctx.globalCompositeOperation = Q.profile.glow ? 'lighter' : 'source-over';
    for (let i = 0; i < 2; i++) {
      const s0 = i ? R : -3000, w = (i ? W + 3000 : L) - s0;
      ctx.globalAlpha = 0.22 * bl; ctx.fillStyle = WARN_AMBER; ctx.fillRect(s0, y - 14, w, 28);
      ctx.globalAlpha = 0.9 * bl; ctx.fillRect(s0, y - 2.5, w, 5);
    }
    glow(WARN_AMBER, pl, y, 50, 0.9 * bl); glow(WARN_AMBER, pr, y, 50, 0.9 * bl);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  } else {
    ctx.strokeStyle = LASER_RED; ctx.lineWidth = 1.5; ctx.setLineDash(DASH_GATEOFF); ctx.globalAlpha = 0.3;
    for (let i = 0; i < 2; i++) {
      const s0 = i ? R : -3000, e0 = i ? W + 3000 : L;
      ctx.beginPath(); ctx.moveTo(s0, y - 6); ctx.lineTo(e0, y - 6); ctx.moveTo(s0, y + 6); ctx.lineTo(e0, y + 6); ctx.stroke();
    }
    ctx.setLineDash(DASH_NONE); ctx.globalAlpha = 1;
  }
  ctx.fillStyle = LASER_BODY; ctx.strokeStyle = warn ? WARN_AMBER : LASER_RED; ctx.lineWidth = 2; ctx.globalAlpha = warn ? 0.5 + 0.5 * bl : 0.35;
  for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.arc(i ? pr : pl, y, 8, 0, TAU); ctx.fill(); ctx.stroke(); }
  ctx.globalAlpha = 1;
}
function drawGate(g) {
  if (g.gid !== undefined && switches.length) { const rem = switchRem(g.gid); if (rem > 0) { drawGateOff(g, rem); return; } }
  const y = g.y, L = g.cx - g.gap / 2, R = g.cx + g.gap / 2, fl = laserFlick(g.ph);
  const look = laserLook(g), la = look.a;
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 2; k++) {
    const s0 = k ? R : -3000, w = (k ? W + 3000 : L) - s0;
    if (look.warn > 0) { const gr = ctx.createLinearGradient(0, y - 26, 0, y + 26); gr.addColorStop(0, 'rgba(255,179,71,0)'); gr.addColorStop(0.5, 'rgba(255,179,71,1)'); gr.addColorStop(1, 'rgba(255,179,71,0)'); ctx.globalAlpha = 0.55 * look.warn; ctx.fillStyle = gr; ctx.fillRect(s0, y - 26, w, 52); }      // soft amber telegraph band
    ctx.globalAlpha = 0.33 * fl * la; ctx.fillStyle = LASER_GLOW; ctx.fillRect(s0, y - 10, w, 20);
    ctx.globalAlpha = fl * la; ctx.fillStyle = LASER_RED; ctx.fillRect(s0, y - 3.5, w, 7);
    ctx.globalAlpha = la; ctx.fillStyle = '#fff'; ctx.fillRect(s0, y - 1.2, w, 2.4);   // white-hot core
  }
  ctx.globalCompositeOperation = 'source-over';
  for (let k = 0; k < 2; k++) laserStripe(k ? R : -3000, y, k ? W + 3000 : L, y, 7, la);      // striped core
  ctx.globalCompositeOperation = 'lighter';
  const pl = g.gid !== undefined && g.gap === 0 ? 12 : L, pr = g.gid !== undefined && g.gap === 0 ? W - 12 : R;      // switch walls: pods at the rails
  const re = g.offT !== undefined ? clamp(1 - (time - g.offT) / 0.35, 0, 1) : 0;                                   // red again: a short white-hot flash right after the gate closes
  if (re > 0 && time > g.offT + 0.02) { ctx.globalAlpha = 0.5 * re; ctx.fillStyle = '#fff'; ctx.fillRect(-3000, y - 9, W + 6000, 18); }
  glow(LASER_GLOW, pl, y, 34, la); glow(LASER_GLOW, pr, y, 34, la);
  if (look.warn > 0) { glow(WARN_AMBER, L, y, 52, look.warn); glow(WARN_AMBER, R, y, 52, look.warn); }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  const rail = g.gid !== undefined && g.gap === 0;
  laserEmitter(pl, y, 14, rail ? 1 : -1, 0, look, la); laserEmitter(pr, y, 14, rail ? -1 : 1, 0, look, la);      // emitters with charge ring and flowing chevrons
  if (la >= 1 && Math.random() < 0.3) { const sx = Math.random() < 0.5 ? L : R; ctx.fillStyle = '#fff'; ctx.fillRect(sx + rand(-14, 14), y + rand(-10, 10), 2, 2); }
}

/* ---------- Boss gate rendering: two moving emitter beams with a breathing gap ---------- */
function drawBoss(top, bot) {
  if (!boss) return;
  const b = boss;
  if (b.y + 120 < top || b.yTop - 120 > bot) return;     // off screen
  const rem = switches.length ? switchRem('boss') : 0, warnB = rem > 0 && rem <= CFG.SWITCH_WARN;          // a switch holds the boss gate open (faint), amber flash in the last SWITCH_WARN s
  const blB = !warnB ? 1 : prefersReducedMotion ? 1 : (Math.sin(time * 18) > -0.15 ? 1 : 0.2);      // at most about 3 flashes a second
  if (rem > 0) b.offT = time;
  const dim = rem > 0 ? (warnB ? 0.9 * blB : 0.16) : b.passed ? 0.25 : (b.active ? 1 : 0.55);
  const L = b.cx - b.gap / 2, R = b.cx + b.gap / 2;
  const hueBase = b.passed ? 120 : 345;                   // green-ish when cleared, red-hot when live
  const t = time;
  for (let yi = 0; yi < 2; yi++) {
    const y = yi ? b.yTop : b.y, fl = laserFlick(y * 0.05);
    ctx.globalCompositeOperation = Q.profile.glow ? 'lighter' : 'source-over';
    /* same red when live or cleared; `dim` carries the state */
    const main = warnB ? WARN_AMBER : LASER_GLOW, core = warnB ? WARN_AMBER : LASER_RED;   // cleared gates are the same red, just dimmed (green is reserved for boost anchors)
    for (let k = 0; k < 2; k++) {
      const s0 = k ? R : -3000, s1 = k ? W + 3000 : L, w = s1 - s0;
      ctx.globalAlpha = 0.30 * fl * dim; ctx.fillStyle = main; ctx.fillRect(s0, y - 12, w, 24);
      ctx.globalAlpha = fl * dim; ctx.fillStyle = core; ctx.fillRect(s0, y - 4, w, 8);
      ctx.globalAlpha = dim; ctx.fillStyle = '#fff'; ctx.fillRect(s0, y - 1.2, w, 2.4);   // white-hot core
      /* moving energy dashes */
      ctx.globalAlpha = 0.55 * dim; ctx.fillStyle = core;
      const dashOff = (((prefersReducedMotion ? 0 : t * 130) + (y > b.y ? 40 : 0)) % 64);
      for (let x = s0 + dashOff; x < s1; x += 64) { if (x > -2000 && x < W + 2000) ctx.fillRect(x, y - 12, 18, 24); }
    }
    ctx.globalCompositeOperation = 'source-over';
    for (let k = 0; k < 2; k++) laserStripe(k ? R : -3000, y, k ? W + 3000 : L, y, 8, dim);      // striped core
    ctx.globalCompositeOperation = Q.profile.glow ? 'lighter' : 'source-over';
    glow(main, L, y, 40, dim); glow(main, R, y, 40, dim);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    laserEmitter(L, y, 10, -1, 0, { warn: warnB ? 1 : 0 }, dim, warnB ? 1 : undefined); laserEmitter(R, y, 10, 1, 0, { warn: warnB ? 1 : 0 }, dim, warnB ? 1 : undefined);      // emitters at the gap edges
  }
  /* emitter spine connecting the two beam lines at the gap (rotating energy ring) */
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = b.passed ? 'rgba(255,77,94,.3)' : 'rgba(255,77,94,.75)'; ctx.lineWidth = 1.5;
  ctx.setLineDash(DASH_SPINE); ctx.beginPath();
  for (let i = -1; i <= 1; i += 2) { ctx.moveTo(b.cx + i * b.gap / 2, b.yTop); ctx.lineTo(b.cx + i * b.gap / 2, b.y); }
  ctx.stroke(); ctx.setLineDash(DASH_NONE);
  /* label */
  ctx.textAlign = 'center';
  ctx.font = '900 22px Orbitron, system-ui'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,20,0.85)';
  const label = b.passed ? 'GATE CLEARED' : rem > 0 ? 'GATE OPEN' : 'BOSS GATE';
  const lblY = b.yTop - 34;
  ctx.strokeText(label, W / 2, lblY); ctx.fillStyle = b.passed ? '#d6d9ee' : rem > 0 ? (warnB ? WARN_AMBER : SWITCH_GOLD) : '#ff9aa6'; ctx.fillText(label, W / 2, lblY);
  if (b.tier > 1) { ctx.font = '700 12px Orbitron, system-ui'; ctx.fillStyle = '#ffd0d8'; ctx.fillText('TIER ' + b.tier, W / 2, lblY + 18); }
  /* hit ping */
  if (b.hitT > 0) { ctx.globalAlpha = b.hitT * 3; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(P.x, P.y, 26 + (0.3 - b.hitT) * 120, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
}

/* rotating laser bar */
function drawSpinner(b) {
  const ca = Math.cos(b.ang) * b.len, sa = Math.sin(b.ang) * b.len, fl = laserFlick(b.ph);
  const x1 = b.cx - ca, y1 = b.cy - sa, x2 = b.cx + ca, y2 = b.cy + sa;
  const look = laserLook(b), la = look.a;
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  if (look.warn > 0) {
    ctx.strokeStyle = WARN_AMBER; ctx.globalAlpha = 0.4 * look.warn; ctx.lineWidth = 38; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  ctx.strokeStyle = LASER_GLOW; ctx.globalAlpha = 0.3 * fl * la; ctx.lineWidth = 22; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  if (hcHaz()) { ctx.strokeStyle = '#fff'; ctx.globalAlpha = 0.9 * la; ctx.lineWidth = 12; ctx.stroke(); }      // high contrast: bold white outline under the beam
  ctx.strokeStyle = LASER_RED; ctx.globalAlpha = fl * la; ctx.lineWidth = 7; ctx.stroke();
  ctx.strokeStyle = '#fff'; ctx.globalAlpha = la; ctx.lineWidth = 2.4; ctx.stroke();   // white-hot core
  ctx.globalCompositeOperation = 'source-over'; laserStripe(x1, y1, x2, y2, 7, la); ctx.globalCompositeOperation = 'lighter';      // striped core
  glow(LASER_GLOW, x1, y1, 30, 0.9 * la); glow(LASER_GLOW, x2, y2, 30, 0.9 * la);
  if (look.warn > 0) { glow(WARN_AMBER, x1, y1, 46, look.warn); glow(WARN_AMBER, x2, y2, 46, look.warn); }
  ctx.globalAlpha = 0.14 + 0.5 * look.warn; ctx.strokeStyle = look.warn > 0 ? WARN_AMBER : LASER_RED; ctx.lineWidth = 1.5; ctx.setLineDash(DASH_SWEEP);   // faint sweep circle
  ctx.beginPath(); ctx.arc(b.cx, b.cy, b.len, 0, TAU); ctx.stroke(); ctx.setLineDash(DASH_NONE);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  { const ux = Math.cos(b.ang), uy = Math.sin(b.ang), er = clamp(b.len * 0.16, 4, 9), nc = b.len < 60; laserEmitter(x1, y1, er, ux, uy, look, la, undefined, nc); laserEmitter(x2, y2, er, -ux, -uy, look, la, undefined, nc); }      // blade-tip emitters (the beam runs from each tip to the hub)
  ctx.fillStyle = LASER_BODY; ctx.strokeStyle = look.warn > 0 ? WARN_AMBER : LASER_RED; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(b.cx, b.cy, 9, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = LASER_RED; ctx.beginPath(); ctx.arc(b.cx, b.cy, 3.5, 0, TAU); ctx.fill();
}

/* drifting mine: a spiked orange orb sliding along a faint track. Overdrive destroys it. */
function drawMine(b) {
  const r = b.r, spin = time * 1.6 + b.ph, pulse = 0.5 + 0.5 * Math.sin(time * 6 + b.ph);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = b.safe ? 0.12 : 0.2; ctx.strokeStyle = LASER_RED; ctx.lineWidth = 2; ctx.setLineDash(DASH_MINE); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(b.baseCx - b.amp, b.cy); ctx.lineTo(b.baseCx + b.amp, b.cy); ctx.stroke(); ctx.setLineDash(DASH_NONE);
  const st = mineState(b);
  if (st < 2) {      // harmless: no spikes, hollow. Warning: a blinking amber ring (steady under reduced motion)
    ctx.globalAlpha = st ? (prefersReducedMotion || Math.sin(time * 24) > 0 ? 1 : 0.35) : 0.35;
    ctx.strokeStyle = st ? '#ffb020' : LASER_RED; ctx.lineWidth = st ? 4 : 2;
    ctx.beginPath(); ctx.arc(b.cx, b.cy, r, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; return;
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = Q.profile.glow ? 'lighter' : 'source-over'; glow(LASER_GLOW, b.cx, b.cy, r * 3, 0.55 + 0.25 * pulse);
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = LASER_RED; ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = spin + i * TAU / 8, c = Math.cos(a), sn = Math.sin(a);
    ctx.beginPath(); ctx.moveTo(b.cx + c * (r - 2), b.cy + sn * (r - 2)); ctx.lineTo(b.cx + c * (r + 8), b.cy + sn * (r + 8)); ctx.stroke();
  }
  ctx.fillStyle = LASER_BODY; ctx.strokeStyle = LASER_RED; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(b.cx, b.cy, r, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,' + Math.round(77 + 100 * pulse) + ',' + Math.round(94 + 90 * pulse) + ',' + (0.7 + 0.3 * pulse) + ')';
  ctx.beginPath(); ctx.arc(b.cx, b.cy, r * 0.42, 0, TAU); ctx.fill();
  if (hcHaz()) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(b.cx, b.cy, r + 12, 0, TAU); ctx.stroke(); }      // high contrast: bold white ring
}

/* wind zone: tinted band with streaks that blow in the wind direction */
const ZONE_STOPS = [0, 'rgba(120,220,255,0)', 0.5, 'rgba(120,220,255,0.10)', 1, 'rgba(120,220,255,0)'];
function drawZone(z, left, right) {
  const h = z.y1 - z.y0, w = right - left, k = z.k || 1, gale = k > 1;      // gale: Ascent 2 doubled wind (stronger tint, more and faster streaks, double arrows, a "x2" tag)
  ctx.globalCompositeOperation = 'source-over';
  let zg = _zoneG.get(h);
  if (!zg) { zg = ctx.createLinearGradient(0, 0, 0, h); for (let i = 0; i < ZONE_STOPS.length; i += 2) zg.addColorStop(ZONE_STOPS[i], ZONE_STOPS[i + 1]); _zoneG.set(h, zg); }
  ctx.translate(0, z.y0); ctx.fillStyle = zg; ctx.fillRect(left, 0, w, h);
  if (gale) { ctx.globalAlpha = 0.7; ctx.fillRect(left, 0, w, h); ctx.globalAlpha = 1; }      // the same tint again: twice as thick
  ctx.translate(0, -z.y0);
  ctx.strokeStyle = gale ? 'rgba(225,248,255,0.65)' : 'rgba(190,240,255,0.5)'; ctx.lineWidth = gale ? 2.6 : 2; ctx.lineCap = 'round';
  const n = gale ? 15 : 9, fast = gale ? 1.7 : 1;
  for (let i = 0; i < n; i++) {
    const fy = z.y0 + h * ((i + 0.5) / n), sp = (150 + ((i * 53 + z.seed * 17) % 90)) * fast, off = (time * sp * z.dir + i * 97 + z.seed * 40);
    const len = (38 + (i % 3) * 14) * (gale ? 1.5 : 1), x = left + (((off % (w + 120)) + (w + 120)) % (w + 120)) - 60;
    ctx.globalAlpha = 0.35 + 0.2 * ((i + 1) % 3) / 2;
    ctx.beginPath(); ctx.moveTo(x, fy); ctx.lineTo(x + len * z.dir, fy); ctx.stroke();
  }
  ctx.globalAlpha = 0.5; ctx.fillStyle = 'rgba(190,240,255,0.8)';                    // direction arrows near the rails
  for (let kk = 0; kk < 2; kk++) {
    const ax = kk ? W - 28 : 28, ay = (z.y0 + z.y1) / 2;
    for (let c = 0; c < (gale ? 2 : 1); c++) {                                         // gale: two chevrons side by side
      const bx = ax + c * 14 * z.dir; ctx.beginPath(); ctx.moveTo(bx - 8 * z.dir, ay - 9); ctx.lineTo(bx + 8 * z.dir, ay); ctx.lineTo(bx - 8 * z.dir, ay + 9); ctx.closePath(); ctx.fill();
    }
    if (gale) {                                                                        // the "x2" tag under the arrows
      ctx.globalAlpha = 0.85; ctx.textAlign = 'center'; ctx.font = '900 13px Orbitron, system-ui'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(2,4,18,.85)';
      ctx.strokeText('x2', ax + 7 * z.dir, ay + 28); ctx.fillStyle = '#e6f9ff'; ctx.fillText('x2', ax + 7 * z.dir, ay + 28);
      ctx.fillStyle = 'rgba(190,240,255,0.8)'; ctx.globalAlpha = 0.5;
    }
  }
  ctx.globalAlpha = 1;
}

/* ---------- Gravity well (new levels only) ----------
   Reads as: dashed circle = how far the pull reaches; white swirl = it is pulling; black core with a thin red rim = touching it kills.
   The rim is the laser red (LASER_RED), so no new colour is added to the palette. The spin and the dust speed rise with the pull strength K.
   The three swirl arms are drawn ONCE into a small sprite and then only rotated (a well costs a few drawImage calls per frame, not ~80 strokes).
   LOW quality: no glow, no dust (the dashed reach, the swirl and the core stay). prefers-reduced-motion: the swirl and the dashes stand still, no dust. */
const WELL_REACH = 'rgba(215,205,255,0.2)', WELL_GLOW_A = '#8264ff', WELL_GLOW_B = '#beaaff', DASH_WELL = [6, 8];
const WELL_ARM_R = 52, WELL_SPR = 80;                                    // swirl arm length beyond the core gap (px) / half size of the sprite (world px)
let _wellSwirl = null;
function wellSwirlSprite() {
  if (_wellSwirl) return _wellSwirl;
  const k = 2, c = document.createElement('canvas'); c.width = c.height = WELL_SPR * 2 * k;
  const g = c.getContext('2d'); g.scale(k, k); g.translate(WELL_SPR, WELL_SPR); g.lineCap = 'round';
  for (let a = 0; a < 3; a++) {
    let px = 0, py = 0;
    for (let i = 0; i <= 26; i++) {
      const u = i / 26, r = CFG.WELL_CORE + 7 + u * WELL_ARM_R, an = a * TAU / 3 - u * 2.4, cx = Math.cos(an) * r, cy = Math.sin(an) * r;
      if (i) { g.strokeStyle = 'rgba(244,240,255,' + (0.95 * (1 - u) * (1 - u) + 0.03) + ')'; g.lineWidth = 3.2 * (1 - u) + 0.8; g.beginPath(); g.moveTo(px, py); g.lineTo(cx, cy); g.stroke(); }
      px = cx; py = cy;
    }
  }
  return _wellSwirl = c;
}
const wellSpin = (w, t) => prefersReducedMotion ? 0 : t * (0.5 + w.K / 1600);
/* Pull hint (first well level only, while the ball hangs on a rope): white dots along the path the ball takes if released now (see updateWellHint()),
   fading with distance; a red ring at the end if that path ends in a core. Same on Low and with reduced motion (the dots never move). */
function drawWellHint() {
  if (!hintN && !hintHit) return;
  if (!portals.length) return;                    // the dotted pull hint is no longer shown for gravity wells (portal levels keep their jump preview)
  if (hintJ) {                                    // portal preview: a small white ring where the preview enters and where it leaves
    ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.arc(hintJump[0], hintJump[1], 9, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(hintJump[2], hintJump[3], 9, 0, TAU); ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#ffffff';
  for (let i = 0; i < hintN; i++) {
    ctx.globalAlpha = 0.7 * (1 - i / HINT_MAX); ctx.beginPath(); ctx.arc(hintPts[i * 2], hintPts[i * 2 + 1], 2.6 - 1.2 * i / HINT_MAX, 0, TAU); ctx.fill();
  }
  if (hintHit) { ctx.globalAlpha = 0.9; ctx.strokeStyle = LASER_RED; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(hintX, hintY, 11, 0, TAU); ctx.stroke(); }
  ctx.globalAlpha = 1;
}
function drawWell(w) {
  const x = w.x, y = w.y, t = time, kk = w.K / 1400, hi = Q.profile.glow, sc = w.core / CFG.WELL_CORE;
  // (the dotted reach circle around the well is no longer drawn)
  ctx.globalCompositeOperation = 'source-over';
  // glow (High only) + inward dust (High only, never with reduced motion)
  if (hi) {
    ctx.globalCompositeOperation = 'lighter';
    glow(WELL_GLOW_A, x, y, w.R * 0.7, 0.28 * Math.min(1.4, kk)); glow(WELL_GLOW_B, x, y, 46, 0.35);
    if (!prefersReducedMotion) {
      ctx.fillStyle = '#e9e2ff';
      for (let i = 0; i < 22; i++) {
        const sd = ((i * 0.6180339 + w.seed) % 1), sp = 0.5 + ((i * 37) % 100) / 125, ph = (sd + t * 0.12 * sp * kk) % 1;
        const r = w.R * (1 - ph) * 0.92 + w.core + 4, an = i * 2.399963 + w.seed * 3 + ph * ph * 7 + t * 0.3;
        ctx.globalAlpha = Math.min(1, ph * 1.6) * 0.75; ctx.beginPath(); ctx.arc(x + Math.cos(an) * r, y + Math.sin(an) * r, 1.1 + ph * 1.4, 0, TAU); ctx.fill();
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  // swirl: the sprite, turned
  ctx.save(); ctx.translate(x, y); ctx.rotate(wellSpin(w, t)); ctx.scale(sc, sc);
  ctx.drawImage(wellSwirlSprite(), -WELL_SPR, -WELL_SPR, WELL_SPR * 2, WELL_SPR * 2); ctx.restore();
  // core: near-black disc, thin white lens ring, thin red rim (deadly, laser red)
  ctx.fillStyle = '#020108'; ctx.beginPath(); ctx.arc(x, y, w.core, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, w.core + 5, 0, TAU); ctx.stroke();
  ctx.globalAlpha = 0.9; ctx.strokeStyle = LASER_RED; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(x, y, w.core + 1, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
}

/* ---------- Portals ----------
   Per pair: a faint dotted link (the dots drift toward the exit), two white rings (outer ring + thinner inner ring), a slow INWARD shimmer
   (thin rings that contract toward the centre and fade), a soft glow (High only), and the EXIT ring pulses so the eye finds where the ball
   will appear. Which ring is the exit: the one farther from the ball (the ball is going to the near one). The pulse grows as the ball gets
   closer. A jump flashes both rings for 0.7 s (ripples are particles, see portalFx()). Low quality: no glow. Reduced motion: no drift, no
   shimmer motion, no beacon, a steady (not pulsing) exit ring. Nothing allocates per frame. */
const PORTAL_WHITE = '#ffffff', PORTAL_TINT = '#bfe8ff', DASH_PORTAL = [2, 9];
/* ---------- Switches: a gold diamond, a dotted gold link to its gate, a countdown ring ----------
   Gold is only for switches and pickups. While the timer runs the diamond is hollow and a ring around it empties (gold, amber and flashing for the
   last SWITCH_WARN seconds, the same moment the gate flashes amber). Idle: the diamond pulses gently and a faint dotted ring marks the touch zone.
   Low quality: no glow. Reduced motion: no pulse, no drifting dots, a steady amber at the end. */
const SWITCH_GOLD = '#ffd24a', SWITCH_PALE = '#fff3c4', DASH_SWITCH = [2, 9], DASH_ZONE = [3, 7];
function switchTarget(id) {                       // where the link ends: the gate's centre (the boss: the middle of its beams)
  if (id === 'boss') return boss ? { x: boss.cx, y: (boss.y + boss.yTop) / 2 } : null;
  for (let j = 0; j < barriers.length; j++) { const b = barriers[j]; if (b.gid === id) return { x: clamp(b.cx, 60, W - 60), y: b.y }; }
  return null;
}
function drawSwitches(top, bot) {
  const t = time, hi = Q.profile.glow, rm = prefersReducedMotion;
  for (let i = 0; i < switches.length; i++) {
    const s = switches[i];
    let ymin = s.y, ymax = s.y;
    const tg = [];
    for (let k = 0; k < s.gateIds.length; k++) { const q = switchTarget(s.gateIds[k]); if (q) { tg.push(q); ymin = Math.min(ymin, q.y); ymax = Math.max(ymax, q.y); } }
    if (ymin > bot + 60 || ymax < top - 60) continue;
    const on = s.timer > 0, frac = on ? clamp(s.timer / s.duration, 0, 1) : 0, warn = on && s.timer <= CFG.SWITCH_WARN;
    const bl = !warn ? 1 : rm ? 1 : (Math.sin(t * (16 + 22 * (1 - s.timer / CFG.SWITCH_WARN))) > -0.15 ? 1 : 0.25);
    const fl = clamp(1 - (t - s.ft) / 0.5, 0, 1);                                   // flash after a touch
    const hint = switchHintOn();
    // dotted gold link (the dots drift toward the gate)
    ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'round';
    ctx.setLineDash(DASH_SWITCH); ctx.lineDashOffset = rm ? 0 : -t * 16;
    ctx.strokeStyle = warn ? WARN_AMBER : SWITCH_GOLD; ctx.lineWidth = 2;
    ctx.globalAlpha = (on ? 0.5 : (hint ? 0.5 : 0.26)) * (warn ? 0.5 + 0.5 * bl : 1);
    for (let k = 0; k < tg.length; k++) { ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(tg[k].x, tg[k].y); ctx.stroke(); }
    ctx.setLineDash(DASH_NONE); ctx.lineDashOffset = 0;
    if (s.y < top - 60 || s.y > bot + 60) continue;
    const R = CFG.SWITCH_R, zr = CFG.SWITCH_TOUCH + 4, beat = rm ? 0 : Math.sin(t * 4 + s.seed) * 0.5 + 0.5;
    const sc = on ? 1 : 1 + 0.07 * beat * (hint ? 2 : 1) + 0.25 * fl;
    // soft glow
    if (hi) { ctx.globalCompositeOperation = 'lighter'; glow(warn ? WARN_AMBER : SWITCH_GOLD, s.x, s.y, R * (on ? 2.2 : 2.6) * sc, (on ? 0.28 : 0.42 + 0.2 * beat) + 0.4 * fl); ctx.globalCompositeOperation = 'source-over'; }
    // countdown ring: a faint track, and the arc that empties clockwise from the top
    ctx.lineWidth = 3.5;
    if (on) {
      ctx.globalAlpha = 0.18; ctx.strokeStyle = SWITCH_GOLD; ctx.beginPath(); ctx.arc(s.x, s.y, zr, 0, TAU); ctx.stroke();
      ctx.globalAlpha = warn ? 0.35 + 0.65 * bl : 0.95; ctx.strokeStyle = warn ? WARN_AMBER : SWITCH_GOLD;
      ctx.beginPath(); ctx.arc(s.x, s.y, zr, -Math.PI / 2, -Math.PI / 2 + TAU * frac); ctx.stroke();
    } else {
      ctx.lineWidth = 1.5; ctx.setLineDash(DASH_ZONE); ctx.lineDashOffset = rm ? 0 : t * 6;
      ctx.globalAlpha = 0.28 + 0.2 * beat; ctx.strokeStyle = SWITCH_GOLD; ctx.beginPath(); ctx.arc(s.x, s.y, zr, 0, TAU); ctx.stroke();
      ctx.setLineDash(DASH_NONE); ctx.lineDashOffset = 0;
    }
    // the diamond: solid while the gate is on (touch it), hollow while it is open
    ctx.beginPath(); ctx.moveTo(s.x, s.y - R * sc); ctx.lineTo(s.x + R * 0.82 * sc, s.y); ctx.lineTo(s.x, s.y + R * sc); ctx.lineTo(s.x - R * 0.82 * sc, s.y); ctx.closePath();
    if (!on) { ctx.globalAlpha = 0.95; ctx.fillStyle = SWITCH_GOLD; ctx.fill(); }
    else { ctx.globalAlpha = 0.14; ctx.fillStyle = SWITCH_GOLD; ctx.fill(); }
    ctx.globalAlpha = on ? 0.85 : 1; ctx.strokeStyle = on ? (warn ? WARN_AMBER : SWITCH_GOLD) : '#ffffff'; ctx.lineWidth = on ? 2 : 1.6; ctx.stroke();
    // bright core
    ctx.globalAlpha = on ? 0.6 : 0.95; ctx.fillStyle = SWITCH_PALE;
    ctx.beginPath(); ctx.moveTo(s.x, s.y - R * 0.45 * sc); ctx.lineTo(s.x + R * 0.37 * sc, s.y); ctx.lineTo(s.x, s.y + R * 0.45 * sc); ctx.lineTo(s.x - R * 0.37 * sc, s.y); ctx.closePath(); ctx.fill();
    // first-time hint: a small word above the diamond
    if (hint && !on) {
      ctx.globalAlpha = 0.65 + 0.3 * beat; ctx.fillStyle = SWITCH_GOLD; ctx.font = '800 11px Orbitron, system-ui'; ctx.textAlign = 'center';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(30,20,0,.8)'; ctx.strokeText('TOUCH', s.x, s.y - zr - 8); ctx.fillText('TOUCH', s.x, s.y - zr - 8);
    }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
function drawPortals(top, bot) {
  const t = time, hi = Q.profile.glow, rm = prefersReducedMotion;
  for (let i = 0; i < portals.length; i++) {
    const p = portals[i], ya = p.a.y, yb = p.b.y;
    if (Math.min(ya, yb) > bot + p.R * 3 || Math.max(ya, yb) < top - p.R * 3) continue;
    const d0 = Math.hypot(P.x - p.a.x, P.y - p.a.y), d1 = Math.hypot(P.x - p.b.x, P.y - p.b.y), near = Math.min(d0, d1);
    const live = state === 'playing' && P.pcd <= 0;
    const kx = live ? clamp((900 - near) / 400, 0, 1) : 0, exitB = d0 <= d1;      // exit emphasis 0..1, and which ring it is
    const fl = clamp(1 - (t - p.ft) / 0.7, 0, 1);                                  // flash after a jump
    // dotted link
    ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'round';
    ctx.setLineDash(DASH_PORTAL); ctx.lineDashOffset = rm ? 0 : (exitB ? -t * 14 : t * 14);   // dots drift toward the exit ctx.strokeStyle = PORTAL_WHITE; ctx.lineWidth = 2;
    ctx.globalAlpha = 0.13 + 0.1 * kx + 0.2 * fl;
    ctx.beginPath(); ctx.moveTo(p.a.x, p.a.y); ctx.lineTo(p.b.x, p.b.y); ctx.stroke();
    ctx.setLineDash(DASH_NONE); ctx.lineDashOffset = 0;
    for (let s = 0; s < 2; s++) {
      const c = s ? p.b : p.a, R = p.R, isExit = (s === 1) === exitB;
      if (c.y < top - R * 3 || c.y > bot + R * 3) continue;
      const k = isExit ? kx : 0, beat = rm ? 0 : Math.sin(t * 5 + p.seed) * 0.5 + 0.5;
      const sc = 1 + (isExit ? 0.07 * k * beat : 0) + 0.12 * fl;
      if (hi) { ctx.globalCompositeOperation = 'lighter'; glow(PORTAL_TINT, c.x, c.y, R * 2.1 * sc, 0.2 + 0.3 * k * (0.6 + 0.4 * beat) + 0.35 * fl); }
      ctx.globalCompositeOperation = 'source-over';
      // faint opening: the inside of the ring is slightly lighter
      ctx.globalAlpha = 0.05 + 0.05 * k + 0.1 * fl; ctx.fillStyle = PORTAL_WHITE; ctx.beginPath(); ctx.arc(c.x, c.y, R * sc, 0, TAU); ctx.fill();
      // slow inward shimmer: three thin rings contracting toward the centre
      ctx.strokeStyle = PORTAL_TINT; ctx.lineWidth = 1.2;
      for (let j = 0; j < 3; j++) {
        const ph = rm ? (j + 0.5) / 3 : (t * 0.22 + j / 3 + p.seed * 0.159 + s * 0.5) % 1;     // 0 = at the ring, 1 = at the centre
        ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.45; ctx.beginPath(); ctx.arc(c.x, c.y, R * sc * (0.95 - 0.8 * ph), 0, TAU); ctx.stroke();
      }
      // the two white rings
      ctx.strokeStyle = PORTAL_WHITE;
      ctx.globalAlpha = 0.95; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(c.x, c.y, R * sc, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 0.6 + 0.3 * k; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(c.x, c.y, R * sc * 0.66, 0, TAU); ctx.stroke();
      // exit beacon: a ring that grows out of the exit and fades (a steady brighter outer ring instead with reduced motion)
      if (isExit && k > 0) {
        if (rm) { ctx.globalAlpha = 0.45 * k; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(c.x, c.y, R * 1.35, 0, TAU); ctx.stroke(); }
        else for (let j = 0; j < 2; j++) {
          const ph = (t * 0.8 + j * 0.5 + p.seed) % 1;
          ctx.globalAlpha = (1 - ph) * 0.6 * k; ctx.lineWidth = 2 * (1 - ph) + 0.6; ctx.beginPath(); ctx.arc(c.x, c.y, R * (1.05 + 0.9 * ph), 0, TAU); ctx.stroke();
        }
      }
    }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
/* the ball stretches along its velocity for a moment: as it is drawn toward a ring, and for 0.22 s after it came out (never on a rope, never with reduced motion) */
function portalStretch() {
  if (!portals.length || P.anchor || prefersReducedMotion) return 0;
  let k = 0; const age = time - hopT;
  if (age >= 0 && age < 0.22) k = 1 - age / 0.22;
  for (let i = 0; i < portals.length; i++) {
    const p = portals[i], q = 1 - Math.min(Math.hypot(P.x - p.a.x, P.y - p.a.y), Math.hypot(P.x - p.b.x, P.y - p.b.y)) / (p.R * 2.4);
    if (q > 0) k = Math.max(k, q * 0.7);
  }
  return k;
}

function drawGem(g) {                                   // the pick-up is the same pink faceted gem as the icon everywhere else (ICONS.gem)
  const bob = Math.sin(time * 3 + g.ph) * 3, x = g.x, y = g.y + bob, sz = 8 + Math.sin(time * 6 + g.ph) * 0.8;
  ctx.globalCompositeOperation = Q.profile.glow ? 'lighter' : 'source-over'; glow('#ff6bd6', x, y, 26, 0.7);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  drawIcon(ctx, 'gem', x, y, sz * 2.7, '#ff8fe3', 'rgba(8,4,20,.9)', 1.9);
}

function drawRope() {
  const a = P.anchor; if (!a) return;
  const col = P.charge >= OD_T ? '#ffe27a' : '#7ff0ff';
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = col; ctx.lineCap = 'round';
  ctx.globalAlpha = 0.25; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(P.x, P.y); ctx.stroke();
  ctx.globalAlpha = 0.95; ctx.lineWidth = 2.5 + P.charge * 2.5; ctx.stroke();
  ctx.globalAlpha = 1; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;      // (the faint reach circle around the anchor is no longer drawn)
}

/* Boost flight: speed streaks behind the ball while it flies faster than any normal release (drawing only; nothing here touches the simulation). */
function drawBoostStreaks() {
  if (!P.bfly || P.anchor || prefersReducedMotion) return;
  const sp = Math.hypot(P.vx, P.vy); if (sp < MAX_FLY * 0.6) return;
  const k = clamp((sp - MAX_FLY * 0.6) / (MAX_FLY * 0.6), 0, 1), ux = P.vx / sp, uy = P.vy / sp, nx = -uy, ny = ux, lc = ctx.lineCap;
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.strokeStyle = '#7dffbf';
  for (let i = 0; i < 5; i++) {
    const off = (i - 2) * 7, len = (46 + 26 * ((i * 37) % 3)) * (0.6 + 0.6 * k);
    ctx.globalAlpha = 0.75 * k * (1 - Math.abs(i - 2) * 0.22); ctx.lineWidth = i === 2 ? 3 : 1.8;
    ctx.beginPath(); ctx.moveTo(P.x + nx * off - ux * 14, P.y + ny * off - uy * 14); ctx.lineTo(P.x + nx * off - ux * (14 + len), P.y + ny * off - uy * (14 + len)); ctx.stroke();
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = lc;
}

function drawTrail() {
  if (trN < 2) return;
  const sk = curSkin(), od = P.od > 0 || (P.anchor && P.charge >= OD_T);
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const c1 = od && sk.id === 'core' ? '#ffd24a' : sk.c1;
  const mask = trCap - 1;
  for (let i = 1; i < trN; i++) {
    const ia = (trHead + i - 1) & mask, ib = (trHead + i) & mask, k = clamp(1 - (time - trT[ib]) / CFG.TRAIL_LEN, 0, 1);
    let ax = trX[ia], ay = trY[ia], bx = trX[ib], by = trY[ib], w = 2 + 11 * k;
    if (sk.id === 'void') { const f = 1 - k; ax += trJx[ia] * f; ay += trJy[ia] * f; bx += trJx[ib] * f; by += trJy[ib] * f; w = 1.5 + 7 * k; }
    if (sk.id === 'emerald') w *= 0.75 + 0.35 * Math.sin(i * 0.9 - time * 14);
    ctx.strokeStyle = sk.id === 'prism' ? 'hsl(' + ((time * 160 + i * 14) % 360) + ',100%,62%)' : c1; ctx.globalAlpha = k * 0.75; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = sk.c2; ctx.globalAlpha = k * 0.8; ctx.lineWidth = w * 0.38;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    if (sk.id === 'emerald' && i % 5 === 0) { ctx.strokeStyle = c1; ctx.globalAlpha = k * 0.6; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(bx, by, 6 + (1 - k) * 18, 0, TAU); ctx.stroke(); }
    if ((sk.id === 'nova' || sk.id === 'gold') && i % 3 === 0) {          // twinkling sparks
      const r = 2 + 5 * k, sx = bx + Math.sin(i * 7 + time * 9) * 14, sy = by + Math.cos(i * 5 + time * 7) * 14;
      ctx.strokeStyle = sk.c2; ctx.globalAlpha = k; ctx.lineWidth = 1.5; ctx.beginPath();
      ctx.moveTo(sx - r, sy); ctx.lineTo(sx + r, sy); ctx.moveTo(sx, sy - r); ctx.lineTo(sx, sy + r); ctx.stroke();
    }
    if (sk.id === 'void' && i % 4 === 0 && Math.random() < 0.6) {
      ctx.strokeStyle = sk.c2; ctx.globalAlpha = k * 0.9; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(bx, by);
      ctx.lineTo(bx + rand(-22, 22), by + rand(-22, 22)); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

function drawPlayer() {
  const sk = curSkin(), od = P.od > 0 || (P.anchor && P.charge >= OD_T);
  const sBall = skEq('ball'), shopBall = skIsBall(sBall);        // shop ball: the art draws its own glow; Overdrive keeps the game's gold aura
  ctx.globalCompositeOperation = 'lighter';
  if (!shopBall || od) glow(od ? '#ffd24a' : sk.c1, P.x, P.y, (od ? 48 : 34) * (1 + 0.1 * Math.sin(time * 18)), 0.9);
  if (od) glow('#ffffff', P.x, P.y, 22, 0.5);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  const sq = portals.length ? portalStretch() : 0;
  if (shopBall) skDrawPlayerBall(sBall, sq);
  else if (sq > 0.02) {                                              // portal stretch: the same disc, longer along the velocity and thinner across
    ctx.save(); ctx.translate(P.x, P.y); ctx.rotate(Math.atan2(P.vy, P.vx)); ctx.scale(1 + 0.9 * sq, 1 - 0.4 * sq);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, P.r, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(8,4,20,.9)'; ctx.lineWidth = 2.5 / (1 + 0.5 * sq); ctx.stroke(); ctx.restore();
  } else {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(P.x, P.y, P.r, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(8,4,20,.9)'; ctx.lineWidth = 2.5; ctx.stroke();
  }
  if (P.anchor) {
    const full = P.charge >= OD_T;
    ctx.lineWidth = 3.5; ctx.strokeStyle = full ? '#ffe27a' : '#dff7ff'; ctx.globalAlpha = 0.95;
    ctx.beginPath(); ctx.arc(P.x, P.y, 20, -Math.PI / 2, -Math.PI / 2 + TAU * P.charge); ctx.stroke();
    if (full) { ctx.globalAlpha = 0.5 + 0.5 * Math.sin(time * 25); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(P.x, P.y, 26, 0, TAU); ctx.stroke(); }
    ctx.globalAlpha = 1;
  } else if (P.od > 0) {
    ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.8;
    ctx.beginPath(); ctx.arc(P.x, P.y, 20, -Math.PI / 2, -Math.PI / 2 + TAU * (P.od / OD_TIME)); ctx.stroke(); ctx.globalAlpha = 1;
  }
}

function drawParts() {
  const ps = baseScale * zoom, vt = camY, vb = camY + VH / ps, vl = W / 2 - VW / (2 * ps), vr = W / 2 + VW / (2 * ps);   // the visible world box
  for (let pi = 0; pi < partN; pi++) {
    const p = parts[pi], k = p.life / p.max;
    const m = p.size * 2.5 + 6;                                                                                           // nothing outside the screen is drawn
    if (p.y < vt - m || p.y > vb + m || p.x < vl - m || p.x > vr + m) continue;
    if (p.kind === 'shard') {
      const z = p.size; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = Math.min(1, k * 1.6); ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.moveTo(p.x + Math.cos(p.rot) * z, p.y + Math.sin(p.rot) * z);
      ctx.lineTo(p.x + Math.cos(p.rot + 2.4) * z * 0.8, p.y + Math.sin(p.rot + 2.4) * z * 0.8);
      ctx.lineTo(p.x + Math.cos(p.rot + 4.0) * z * 0.6, p.y + Math.sin(p.rot + 4.0) * z * 0.6); ctx.closePath(); ctx.fill();
      if (Q.profile.glow) { ctx.globalCompositeOperation = 'lighter'; glow(p.color, p.x, p.y, z * 2.2, k * 0.5); }
    } else if (p.kind === 'ring') {
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = k; ctx.strokeStyle = p.color; ctx.lineWidth = 3 * k + 0.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 - k * k), 0, TAU); ctx.stroke();
    } else if (Q.profile.glow) {
      ctx.globalCompositeOperation = 'lighter'; glow(p.color, p.x, p.y, p.size * (0.8 + k * 1.6), clamp(k * 1.4, 0, 1));
    } else {
      /* LOW quality: plain dots, no glow sprites */
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = clamp(k * 1.2, 0, 1); ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 0.5 * (0.5 + k * 0.5), 0, TAU); ctx.fill();
    }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

function drawPops() {
  ctx.textAlign = 'center'; ctx.globalCompositeOperation = 'source-over';
  const busy = msgSlotBusy();
  for (let pi = 0; pi < popN; pi++) {
    const p = pops[pi];
    if (busy && !p.aux) continue;
    const k = p.life / p.max; ctx.globalAlpha = Math.min(1, k * 2.2);
    ctx.font = '900 ' + p.size + 'px Orbitron, system-ui'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(8,4,20,.85)';
    /* keep the whole label (plus its outline) inside the lane, so text near a wall is never cut off */
    const half = richWidth(ctx, p.text, p.size) / 2 + 6;
    const x = half * 2 >= W ? W / 2 : clamp(p.x, half, W - half);
    drawRich(ctx, p.text, x, p.y, p.size, '#f7f5ff');
  }
  ctx.globalAlpha = 1;
}

/* ---------- Tutorial ghost finger (drawn in screen space over the ball) ---------- */
const GHOST_STOPS = [0, 'rgba(140,240,255,1)', 1, 'rgba(140,240,255,0)'];
function drawTutorial() {
  if (!TUT.active || state !== 'playing') return;
  const gs = TUT.GHOST[Math.min(TUT.step, TUT.GHOST.length - 1)];
  if (!gs) return;
  const s = baseScale * zoom;
  /* where the ball is in screen pixels */
  const sx = VW / 2 + (P.x - W / 2) * s, sy = (P.y - camY) * s;
  const holding = held || (TUT.step === 1 && P.anchor), full = P.charge >= OD_T;
  const pulse = 0.5 + 0.5 * Math.sin(time * 5);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  /* ghost finger: a soft translucent blob with a ring, positioned over/under the ball depending on step */
  const ghx = sx, ghy = sy + 46 + pulse * 5;
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(ghx, ghy); ctx.globalAlpha = 0.42 + (holding ? 0.3 : 0);
  ctx.fillStyle = rad('ghost', 0, 0, 0, 0, 0, 36, GHOST_STOPS); ctx.beginPath(); ctx.arc(0, 0, 36, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1; ctx.translate(-ghx, -ghy);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = 'rgba(230,250,255,' + (0.55 + 0.25 * pulse) + ')';
  const fr = holding ? 20 + 3 * pulse : 20;
  ctx.beginPath(); ctx.ellipse(ghx, ghy, fr * 0.82, fr, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#7ff0ff'; ctx.lineWidth = 2.5; ctx.stroke();
  /* direction arrows: down = hold, up = release */
  if (TUT.step >= 1 && !full) {
    ctx.strokeStyle = 'rgba(255,226,122,' + (0.55 + 0.4 * pulse) + ')'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) { const yy = ghy - 30 - i * 12 - pulse * 6; ctx.beginPath(); ctx.moveTo(sx - 10, yy + 6); ctx.lineTo(sx, yy); ctx.lineTo(sx + 10, yy + 6); ctx.stroke(); }
  }
  if (TUT.step === 2) {
    /* release arrow: a ring pulse around the ball */
    ctx.strokeStyle = 'rgba(255,210,74,' + (0.8 - (TUT.stepT * 1.4) % 0.8) + ')'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(sx, sy, 28 + ((TUT.stepT * 60) % 46), 0, TAU); ctx.stroke();
  }
  /* caption (yields to the hazard banner: one message at a time) */
  if (typeof hazOn !== 'undefined' && hazOn) return;
  ctx.textAlign = 'center';
  const capY = Math.max(60, Math.min(VH - 96, sy + 108));
  const txt = gs.text, sub = gs.sub;
  /* outlined text, no backing box (same treatment as the floating labels) */
  ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(2,4,18,.9)';
  ctx.font = '900 20px Orbitron, system-ui';
  ctx.strokeText(txt, VW / 2, capY); ctx.fillStyle = '#fff'; ctx.fillText(txt, VW / 2, capY);
  if (sub) {
    ctx.font = '700 12px Sora, system-ui'; ctx.lineWidth = 4;
    ctx.strokeText(sub, VW / 2, capY + 19); ctx.fillStyle = '#bfe8ff'; ctx.fillText(sub, VW / 2, capY + 19);
  }
}
function roundRect(x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r); ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r); ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r); ctx.closePath();
}

/* ---------- Fog (Ascent 2 levels whose table row has fog > 0) ----------
   A visible circle around the ball: the lane, the anchors, the shards and the sky go dark outside it. Render only, nothing in the simulation.
   Everything dangerous (lasers, rotors, mines, glass, wells, the Void, the boss gate) and the finish line are drawn AFTER the fog, so they are never hidden.
   The radius is never below CFG.FOG_MIN (320 px, see fogRadius()): an anchor the ball can grab is at most 260 px away, so it is always in the clear part.
   The first 1.6 s of a level start with the circle opened wide, closing to its size (not with reduced motion). */
const FOG_STOPS = [0, 'rgba(4,6,20,0)', 0.8, 'rgba(4,6,20,0)', 0.93, 'rgba(4,6,20,0.5)', 1, 'rgba(4,6,20,0.97)'];
function drawFog(top, bot, left, right, R) {
  const r = R * (prefersReducedMotion ? 1 : 1 + 0.7 * clamp(1 - time / 1.6, 0, 1));
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.translate(P.x, P.y);                                                   // the gradient is built once, relative to the ball
  ctx.fillStyle = rad('fog', 0, 0, 0, 0, 0, r, FOG_STOPS);
  ctx.fillRect(left - P.x, top - P.y, right - left, bot - top);
  if (twistHintOn('fog') && state === 'playing') {                           // first-time hint on the intro level: a dotted line at the edge of the clear circle
    ctx.strokeStyle = 'rgba(190,230,255,0.3)'; ctx.lineWidth = 2; ctx.setLineDash(DASH_FOGEDGE);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.9, 0, TAU); ctx.stroke(); ctx.setLineDash(DASH_NONE);
  }
  ctx.translate(-P.x, -P.y);
}
const OD_STOPS = [0, 'rgba(255,190,50,0)', 1, 'rgba(255,190,50,1)'], DANGER_STOPS = [0, 'rgba(255,30,70,1)', 1, 'rgba(255,30,70,0)'], BANNER_STOPS = [0, 'rgba(255,30,60,1)', 1, 'rgba(255,30,60,0)'];
function render() {
  const speed = Math.hypot(P.vx, P.vy), s = baseScale * zoom;
  drawBackground(s, state === 'menu' || state === 'map' ? 0 : speed);
  drawSides(s);
  const shk = prefersReducedMotion ? 0 : shake, shx = (Math.random() - 0.5) * shk, shy = (Math.random() - 0.5) * shk;   // no screen shake under reduced motion
  ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * (VW / 2 - W / 2 * s + shx), dpr * (-camY * s + shy));
  const top = camY - 40, bot = camY + VH / s + 40, left = W / 2 - VW / (2 * s) - 10, right = W / 2 + VW / (2 * s) + 10;

  const fogR = (state !== 'menu' && state !== 'map') ? fogRadius() : 0;      // Ascent 2 fog: 0 on every other level
  drawRails(top, bot, left, right);
  if (!fogR) drawFinish(top, bot, left, right);
  if (state !== 'menu' && state !== 'map') { for (const z of zones) if (z.y1 > top && z.y0 < bot) drawZone(z, left, right); }
  if (state !== 'menu' && state !== 'map' && !fogR) drawVoid(top, bot, left, right);
  for (const g of gems) if (!g.got && g.y > top - 30 && g.y < bot + 30) drawGem(g);
  if (fogR) {                                                                // under the fog: the anchors and shards. On top of it: the finish line, the Void and (below) every hazard.
    for (const a of anchors) if (a.y > top - 80 && a.y < bot + 80) drawAnchor(a);
    drawFog(top, bot, left, right, fogR);
    drawFinish(top, bot, left, right); drawVoid(top, bot, left, right);
  }
  /* shop trail / rope / effects: under every hazard and anchor (the default items keep their old draw order below) */
  const shopTrail = skIsTrail(skEq('trail')), shopRope = skIsRope(skEq('rope'));
  if (shopTrail || shopRope || skFx.length) skDrawUnderHazards(top, bot, shopTrail, shopRope);
  for (const b of barriers) {
    if (b.safe && b.alive !== false) {
      ctx.globalAlpha = 0.9; ctx.fillStyle = '#9dffb0'; ctx.font = '700 11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('PRACTICE', b.kind === 'glass' ? b.x + b.w / 2 : b.cx, b.y - (b.kind === 'spinner' ? b.len : 0) - 16);
      ctx.globalAlpha = 1;
    }
    if (b.kind === 'glass') { if (b.alive && b.y > top - 30 && b.y < bot + 30) drawGlass(b); }
    else if (b.kind === 'mine') { if (b.alive !== false && b.y > top - 40 && b.y < bot + 40) drawMine(b); }
    else if (b.kind === 'spinner') { if (b.y > top - b.len - 30 && b.y < bot + b.len + 30) drawSpinner(b); }
    else if (b.y > top - 30 && b.y < bot + 30) drawGate(b);
  }
  if (state !== 'menu' && state !== 'map') drawBoss(top, bot);
  if (state !== 'menu' && state !== 'map') { for (const w of wells) if (w.y > top - w.R - 20 && w.y < bot + w.R + 20) drawWell(w); }
  if (portals.length && state !== 'menu' && state !== 'map') drawPortals(top, bot);
  if (switches.length && state !== 'menu' && state !== 'map') drawSwitches(top, bot);
  if (state === 'playing') drawWellHint();
  if (!fogR) { for (const a of anchors) if (a.y > top - 80 && a.y < bot + 80) drawAnchor(a); }
  if (!shopRope) drawRope();
  if (state !== 'dead') { if (!shopTrail) drawTrail(); drawBoostStreaks(); drawPlayer(); if (SK_HITBOX) skHitbox(); }
  drawParts(); drawPops();

  // screen-space overlays
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const od = state === 'playing' && (P.od > 0 || (P.anchor && P.charge >= OD_T));
  if (od && Q.profile.glow) {
    ctx.globalAlpha = 0.22 + 0.06 * Math.sin(time * 14);
    ctx.fillStyle = rad('od', VW / 2, VH / 2, Math.min(VW, VH) * 0.35, VW / 2, VH / 2, Math.max(VW, VH) * 0.75, OD_STOPS); ctx.fillRect(0, 0, VW, VH);
    ctx.globalAlpha = 1;
  }
  if (state === 'playing') {
    const danger = clamp(1 - (voidY - P.y) / 380, 0, 1);
    if (danger > 0) {
      ctx.globalAlpha = danger * (0.45 + 0.15 * Math.sin(time * 12));
      ctx.fillStyle = lin('danger', 0, VH, 0, VH * 0.55, DANGER_STOPS); ctx.fillRect(0, VH * 0.55, VW, VH * 0.45);
      ctx.globalAlpha = 1;
    }
    /* boss warning banner + red edge pulse while the gate is close */
    if (boss && boss.banner > 0.01 && !boss.passed) {
      const a = boss.banner, warnOn = Math.sin(time * 9) > -0.2;
      ctx.globalAlpha = 0.5 * a;
      ctx.fillStyle = lin('banner', 0, 0, 0, 74, BANNER_STOPS); ctx.fillRect(0, 0, VW, 74);
      ctx.globalAlpha = 1;
      ctx.textAlign = 'center'; ctx.font = '900 ' + Math.round(Math.min(22, VW / 18)) + 'px Orbitron, system-ui';
      ctx.globalAlpha = a * (warnOn ? 1 : 0.35);
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,0,6,.8)';
      const wtxt = '{alert} BOSS GATE AHEAD {alert}', wsz = Math.round(Math.min(22, VW / 18));
      drawRich(ctx, wtxt, VW / 2, Math.max(56, 92), wsz, '#ff5c7a');
      ctx.globalAlpha = 1;
    }
    if (boss && boss.active && !boss.passed && !(switches.length && bossOff())) {
      const dd = clamp(1 - (P.y - boss.y - 420) / 520, 0, 1);
      if (dd > 0) {
        ctx.strokeStyle = 'rgba(255,40,80,' + (0.35 + 0.25 * Math.sin(time * 10)) * dd + ')'; ctx.lineWidth = 6;
        ctx.strokeRect(3, 3, VW - 6, VH - 6);
      }
    }
  }
  if (flash > 0.01) { ctx.fillStyle = 'rgba(' + flashCol + ',' + Math.min(0.6, flash) * (prefersReducedMotion ? 0.35 : 1) + ')'; ctx.fillRect(0, 0, VW, VH); }
  drawTutorial();
}
