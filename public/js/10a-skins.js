'use strict';
/* ======================================================================
   10a. SKINS  (shop art: ball, trail, rope, release/death effects)
   PURE DRAWING. Takes the positions the game already has and draws on the game's canvas context.
   - No anchors, lane, lasers, wells, portals or switches are drawn here. No movement, grab, release, gravity or timing code.
   - Ported from tools/reference/pulse-anchor-shop-preview-v2.html (art only). Names are sk-prefixed so they never clash with the
     game's own drawTrail / drawRope / drawPlayer.
   - Every glow and halo is multiplied by the glow level (Off 0 / Soft .4 / Full 1, default Soft) and uses the soft 'screen' blend.
   - Own deterministic hash (skRnd) for all randomness: never the level RNG (gr), never Math.random.
   - Allocation-light: pooled trail points, typed arrays for ribbon outlines, a hard cap on active effects and particles.
   ====================================================================== */
const SK_GLOW_VALUES = { off: 0, soft: 0.4, full: 1 };
let SK_GL = 0.4;                                                  // glow multiplier for the draw call in progress
const skRnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const skLerp = (a, b, t) => a + (b - a) * t;
/* effective glow: the player's glow level, forced to 0 by LOW quality (which already turns glow off everywhere) */
function skGlowNow() {
  const lv = (save && save.shop && save.shop.glowLevel) || 'soft';
  if (typeof Q !== 'undefined' && Q.profile && !Q.profile.glow) return 0;
  return SK_GLOW_VALUES[lv] != null ? SK_GLOW_VALUES[lv] : 0.4;
}
const SK_BALLS = { b_neon: 1, b_glass: 1, b_plasma: 1, b_pixel: 1, b_planet: 1, b_face: 1, b_core: 1 };
const SK_TRAILS = { t_comet: 1, t_sparks: 1, t_ribbon: 1, t_rainbow: 1, t_electric: 1, t_stardust: 1, t_speed: 1 };
const SK_ROPES = { r_beam: 1, r_dotted: 1, r_chain: 1, r_whip: 1 };
const SK_FX = { f_shatter: 1, f_confetti: 1, f_ripple: 1, f_glitch: 1, f_pixel: 1 };
/* the 'game' ids (b_game, t_game, r_game, f_game) are not here on purpose: they mean "use the game's own drawing" */
const skIsBall = id => SK_BALLS[id] === 1, skIsTrail = id => SK_TRAILS[id] === 1, skIsRope = id => SK_ROPES[id] === 1, skIsFx = id => SK_FX[id] === 1;

/* ---------- balls ---------- */
function skGlowDisc(ctx, r, rgb, a) {
  a *= SK_GL; r *= 0.8; if (a < 0.01) return;
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
}
/* (x, y) ball centre, r radius (the game's P.r: the hitbox is never read or changed here), t seconds, (dx, dy) direction of travel */
function skDrawBall(ctx, id, x, y, r, t, dx, dy, alpha) {
  if (!SK_BALLS[id]) return false;
  SK_GL = skGlowNow();
  const reduced = prefersReducedMotion, tt = reduced ? 0 : t;
  ctx.save(); ctx.translate(x, y); ctx.globalAlpha *= (alpha == null ? 1 : alpha);
  const circ = rad => { ctx.beginPath(); ctx.arc(0, 0, rad, 0, TAU); };
  ctx.globalCompositeOperation = 'source-over';
  switch (id) {
    case 'b_glass': {
      skGlowDisc(ctx, r * 2.4, '140,210,255', 0.28);
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
      g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(0.55, 'rgba(170,225,255,.22)'); g.addColorStop(1, 'rgba(90,150,255,.5)');
      ctx.fillStyle = g; circ(r); ctx.fill();
      ctx.lineWidth = r * 0.12; ctx.strokeStyle = 'rgba(255,255,255,.85)'; circ(r * 0.94); ctx.stroke();
      ctx.lineCap = 'round'; ctx.lineWidth = r * 0.16; ctx.strokeStyle = 'rgba(255,255,255,.95)';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.66, Math.PI * 1.1, Math.PI * 1.55); ctx.stroke();
      ctx.lineWidth = r * 0.12; ctx.strokeStyle = 'rgba(34,230,255,.85)';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.68, Math.PI * 0.2, Math.PI * 0.7); ctx.stroke();
      break;
    }
    case 'b_plasma': {
      skGlowDisc(ctx, r * 3, '210,90,255', 0.5);
      ctx.save(); circ(r); ctx.clip();
      ctx.fillStyle = '#1a0846'; ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.globalCompositeOperation = 'screen';
      const hues = [300, 260, 190, 320, 220];
      for (let i = 0; i < 5; i++) {
        const a = tt * (1.2 + i * 0.37) + i * 1.7, px = Math.cos(a) * r * 0.42, py = Math.sin(a * 1.3 + i) * r * 0.42;
        const gg = ctx.createRadialGradient(px, py, 0, px, py, r * 0.85);
        gg.addColorStop(0, 'hsla(' + hues[i] + ',95%,65%,.9)'); gg.addColorStop(1, 'hsla(' + hues[i] + ',95%,55%,0)');
        ctx.fillStyle = gg; ctx.fillRect(-r, -r, r * 2, r * 2);
      }
      ctx.restore();
      skGlowDisc(ctx, r * 0.55, '255,255,255', 0.85);
      ctx.lineWidth = r * 0.12; ctx.strokeStyle = 'rgba(255,200,255,.9)'; circ(r * 0.93); ctx.stroke();
      break;
    }
    case 'b_pixel': {
      const n = 6, c = r * 2 / n;
      skGlowDisc(ctx, r * 2.2, '61,107,255', 0.3);
      for (let gx = 0; gx < n; gx++) for (let gy = 0; gy < n; gy++) {
        const cx = -r + (gx + 0.5) * c, cy = -r + (gy + 0.5) * c;
        if (Math.hypot(cx, cy) > r * 1.02) continue;
        const lum = 1 - Math.hypot(cx + r * 0.35, cy + r * 0.4) / (r * 1.7);
        ctx.fillStyle = lum > 0.7 ? '#ffffff' : lum > 0.45 ? '#9fefff' : lum > 0.22 ? '#35b6ff' : '#1b6bff';
        ctx.fillRect(Math.round((cx - c / 2) * 4) / 4, Math.round((cy - c / 2) * 4) / 4, c + 0.5, c + 0.5);
      }
      break;
    }
    case 'b_planet': {
      skGlowDisc(ctx, r * 2.6, '140,130,255', 0.35);
      const rg = a0 => { ctx.beginPath(); ctx.ellipse(0, 0, r * 1.75, r * 0.55, -0.38, a0, a0 + Math.PI); ctx.stroke(); };
      ctx.lineWidth = r * 0.2; ctx.strokeStyle = 'rgba(200,185,255,.8)'; rg(Math.PI);
      ctx.save(); circ(r); ctx.clip();
      const cols = ['#6fe3d0', '#4aa6ff', '#7a78f5', '#b79bff', '#4aa6ff', '#6fe3d0'], bh = r * 2 / cols.length;
      for (let i = 0; i < cols.length; i++) { ctx.fillStyle = cols[i]; ctx.fillRect(-r, -r + i * bh + Math.sin(tt * 0.8 + i) * r * 0.05, r * 2, bh + 1); }
      const sh = ctx.createRadialGradient(-r * 0.4, -r * 0.45, r * 0.1, 0, 0, r * 1.15);
      sh.addColorStop(0, 'rgba(255,255,255,.4)'); sh.addColorStop(0.45, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(4,6,40,.72)');
      ctx.fillStyle = sh; ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.restore();
      ctx.lineWidth = r * 0.2; ctx.strokeStyle = 'rgba(215,200,255,.95)'; rg(0);
      break;
    }
    case 'b_face': {
      skGlowDisc(ctx, r * 2.6, '34,230,255', 0.3);
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
      g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#bfe4ff');
      ctx.fillStyle = g; circ(r); ctx.fill();
      const m = Math.hypot(dx || 0, dy || 0) || 1, ux = (dx || 0) / m, uy = (dy || 0) / m, bl = (tt % 3.4) < 0.12 ? 0.12 : 1;
      for (const sd of [-1, 1]) {
        const ex = sd * r * 0.34 + ux * r * 0.2, ey = -r * 0.08 + uy * r * 0.2;
        ctx.fillStyle = '#0b1236'; ctx.beginPath(); ctx.ellipse(ex, ey, r * 0.15, r * 0.24 * bl, 0, 0, TAU); ctx.fill();
        if (bl > 0.5) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + r * 0.04, ey - r * 0.09, r * 0.05, 0, TAU); ctx.fill(); }
      }
      ctx.strokeStyle = '#0b1236'; ctx.lineWidth = r * 0.11; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(ux * r * 0.12, r * 0.2 + uy * r * 0.1, r * 0.2, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      break;
    }
    case 'b_core': {
      skGlowDisc(ctx, r * 3, '34,230,255', 0.5);
      const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
      g.addColorStop(0, 'rgba(40,90,190,.5)'); g.addColorStop(1, 'rgba(15,30,100,.7)');
      ctx.fillStyle = g; circ(r); ctx.fill();
      ctx.lineWidth = r * 0.14; ctx.strokeStyle = 'rgba(255,255,255,.9)'; circ(r * 0.93); ctx.stroke();
      const pc = r * (0.36 + 0.08 * Math.sin(tt * 5));
      skGlowDisc(ctx, pc * 2.4, '34,230,255', 0.8);
      ctx.fillStyle = '#fff'; circ(pc); ctx.fill();
      ctx.lineCap = 'round'; ctx.lineWidth = r * 0.14; ctx.strokeStyle = '#22E6FF';
      for (let i = 0; i < 3; i++) { const a = tt * 2.4 + i * TAU / 3; ctx.beginPath(); ctx.arc(0, 0, r * 0.68, a, a + 1.1); ctx.stroke(); }
      ctx.lineWidth = r * 0.09; ctx.strokeStyle = 'rgba(255,255,255,.7)';
      for (let i = 0; i < 2; i++) { const a = -tt * 3.1 + i * Math.PI; ctx.beginPath(); ctx.arc(0, 0, r * 0.5, a, a + 0.8); ctx.stroke(); }
      break;
    }
    default: {   // b_neon
      skGlowDisc(ctx, r * 3, '34,230,255', 0.5);
      ctx.fillStyle = '#fff'; circ(r * 0.86); ctx.fill();
      ctx.lineWidth = r * 0.16; ctx.strokeStyle = 'rgba(34,230,255,.95)'; circ(r * 0.92); ctx.stroke();
    }
  }
  ctx.restore(); return true;
}

/* ---------- trails ---------- */
/* Trail points come from the game's own trail ring buffer (trX/trY/trT), newest first, into pooled objects: { x, y, id, sp }.
   Returns the reusable view array (length = points used, capped). */
const SK_MAX_PTS = 120, SK_POOL = [], SK_VIEW = [];
for (let i = 0; i < SK_MAX_PTS; i++) SK_POOL.push({ x: 0, y: 0, id: 0, sp: 0 });
function skTrailPoints() {
  const n = Math.min(trN, SK_MAX_PTS), mask = trCap - 1;
  for (let k = 0; k < n; k++) {
    const i = (trHead + trN - 1 - k) & mask, p = SK_POOL[k];
    p.x = trX[i]; p.y = trY[i]; p.id = Math.round(trT[i] * 60);
    if (k > 0) {
      const q = SK_POOL[k - 1], j = (trHead + trN - k) & mask, dt = trT[j] - trT[i];
      p.sp = dt > 0.0001 ? Math.hypot(q.x - p.x, q.y - p.y) / dt : (q.sp || 0);
    } else p.sp = 0;
  }
  if (n > 1) SK_POOL[0].sp = SK_POOL[1].sp;
  SK_VIEW.length = n; for (let k = 0; k < n; k++) SK_VIEW[k] = SK_POOL[k];
  return SK_VIEW;
}
const SK_RB_L = new Float64Array(SK_MAX_PTS * 2), SK_RB_R = new Float64Array(SK_MAX_PTS * 2);
function skRibbonPath(ctx, pts, wf) {
  const n = pts.length; if (n < 2) return false;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let tx = a.x - b.x, ty = a.y - b.y; const m = Math.hypot(tx, ty) || 1; tx /= m; ty /= m;
    const w = wf(i, n) / 2;
    SK_RB_L[i * 2] = pts[i].x - ty * w; SK_RB_L[i * 2 + 1] = pts[i].y + tx * w;
    SK_RB_R[i * 2] = pts[i].x + ty * w; SK_RB_R[i * 2 + 1] = pts[i].y - tx * w;
  }
  ctx.beginPath(); ctx.moveTo(SK_RB_L[0], SK_RB_L[1]);
  for (let i = 1; i < n; i++) ctx.lineTo(SK_RB_L[i * 2], SK_RB_L[i * 2 + 1]);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(SK_RB_R[i * 2], SK_RB_R[i * 2 + 1]);
  ctx.closePath(); return true;
}
function skStar4(ctx, x, y, s) {
  ctx.beginPath(); ctx.moveTo(x, y - s * 2); ctx.lineTo(x + s * 0.4, y - s * 0.4); ctx.lineTo(x + s * 2, y); ctx.lineTo(x + s * 0.4, y + s * 0.4);
  ctx.lineTo(x, y + s * 2); ctx.lineTo(x - s * 0.4, y + s * 0.4); ctx.lineTo(x - s * 2, y); ctx.lineTo(x - s * 0.4, y - s * 0.4); ctx.closePath(); ctx.fill();
}
const SK_EJX = new Float64Array(SK_MAX_PTS), SK_EJY = new Float64Array(SK_MAX_PTS);
/* pts: newest first (see skTrailPoints). r: ball radius. t: seconds. */
function skDrawTrail(ctx, id, pts, r, t) {
  if (!SK_TRAILS[id]) return false;
  const n = pts.length; if (n < 2) return true;
  SK_GL = skGlowNow();
  const reduced = prefersReducedMotion, u = r / 11, head = pts[0], tail = pts[n - 1];
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const grad = (rgb, a0, a1) => {
    const g = ctx.createLinearGradient(head.x, head.y, tail.x, tail.y);
    g.addColorStop(0, 'rgba(' + rgb + ',' + a0 + ')'); g.addColorStop(1, 'rgba(' + rgb + ',' + (a1 || 0) + ')'); return g;
  };
  ctx.globalCompositeOperation = 'screen';
  switch (id) {
    case 't_sparks':
      if (skRibbonPath(ctx, pts, (i, nn) => r * 0.8 * (1 - i / nn))) { ctx.fillStyle = grad('34,230,255', 0.3); ctx.fill(); }
      for (let k = 0; k < n; k++) {
        const p = pts[k], f = 1 - k / n;
        for (let j = 0; j < 2; j++) {
          const sd = p.id * 7 + j, a = skRnd(sd) * TAU, d = (3 + skRnd(sd + 1) * 9 + k * 0.7) * u;
          const sx = p.x + Math.cos(a) * d, sy = p.y + Math.sin(a) * d;
          ctx.strokeStyle = j ? 'rgba(255,255,255,' + f + ')' : 'rgba(120,240,255,' + f + ')';
          ctx.lineWidth = (0.8 + skRnd(sd + 2)) * u;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - Math.cos(a) * 3 * u, sy - Math.sin(a) * 3 * u); ctx.stroke();
        }
      }
      break;
    case 't_ribbon': {
      const ph = reduced ? 0 : t * 7;
      if (skRibbonPath(ctx, pts, (i, nn) => r * 1.9 * (1 - i / nn) * (0.65 + 0.35 * Math.sin(i * 0.55 - ph)))) { ctx.fillStyle = grad('166,139,255', 0.75 * (0.45 + 0.55 * SK_GL)); ctx.fill(); }
      if (skRibbonPath(ctx, pts, (i, nn) => r * 0.5 * (1 - i / nn))) { ctx.fillStyle = grad('255,255,255', 0.8); ctx.fill(); }
      if (SK_GL > 0 && skRibbonPath(ctx, pts, (i, nn) => r * 2.6 * (1 - i / nn))) { ctx.fillStyle = grad('34,230,255', 0.22 * SK_GL / 0.4 > 0.3 ? 0.3 : 0.22 * SK_GL / 0.4); ctx.fill(); }
      break;
    }
    case 't_rainbow':
      for (let i = n - 2; i >= 0; i--) {
        const f = 1 - i / n, hue = 140 + ((i * 8 + (reduced ? 0 : t * 70)) % 160);
        ctx.strokeStyle = 'hsla(' + hue + ',95%,62%,' + (f * 0.9) + ')'; ctx.lineWidth = r * 1.4 * f + 0.8;
        ctx.beginPath(); ctx.moveTo(pts[i + 1].x, pts[i + 1].y); ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke();
      }
      break;
    case 't_electric': {
      const step = reduced ? 0 : Math.floor(t * 18);
      for (let i = 0; i < n; i++) {
        const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
        let tx = a.x - b.x, ty = a.y - b.y; const m = Math.hypot(tx, ty) || 1; tx /= m; ty /= m;
        const amp = i === 0 ? 0 : r * (0.5 + 0.9 * i / n) * (skRnd(p.id * 3.1 + step * 1.7) - 0.5) * 2;
        SK_EJX[i] = p.x - ty * amp; SK_EJY[i] = p.y + tx * amp;
      }
      const layers = [[r * 0.9, '34,230,255', 0.25 * SK_GL], [r * 0.28, '34,230,255', 0.95], [r * 0.1, '255,255,255', 1]];
      for (let li = 0; li < 3; li++) {
        const L = layers[li]; if (L[2] < 0.01) continue;
        ctx.strokeStyle = grad(L[1], L[2]); ctx.lineWidth = Math.max(0.8, L[0]);
        ctx.beginPath(); ctx.moveTo(SK_EJX[0], SK_EJY[0]); for (let i = 1; i < n; i++) ctx.lineTo(SK_EJX[i], SK_EJY[i]); ctx.stroke();
      }
      break;
    }
    case 't_stardust':
      if (skRibbonPath(ctx, pts, (i, nn) => r * 1.6 * (1 - i / nn))) { ctx.fillStyle = grad('166,139,255', 0.22); ctx.fill(); }
      for (let k = 0; k < n; k++) {
        const p = pts[k], f = 1 - k / n;
        for (let j = 0; j < 2; j++) {
          const sd = p.id * 5 + j, a = skRnd(sd) * TAU, d = (2 + skRnd(sd + 1) * 8 + k * 0.5) * u;
          const tw = 0.5 + 0.5 * Math.sin((reduced ? 0 : t * 6) + sd);
          ctx.globalAlpha = f * (0.35 + 0.65 * tw);
          ctx.fillStyle = ['#fff', '#d9ccff', '#8ff3ff'][Math.abs(sd) % 3];
          skStar4(ctx, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, (0.9 + skRnd(sd + 2) * 1.5) * u * (1 - k / n * 0.5));
        }
      }
      break;
    case 't_speed':
      for (let i = n - 2; i >= 0; i--) {
        const p = pts[i], f = 1 - i / n, m = clamp((p.sp - 200) / 300, 0, 1);      // calm cyan at slow speed -> hot yellow when fast
        const rgb = Math.round(skLerp(34, 255, m)) + ',' + Math.round(skLerp(230, 200, m)) + ',' + Math.round(skLerp(255, 61, m));
        if (SK_GL > 0.01) { ctx.strokeStyle = 'rgba(' + rgb + ',' + (f * 0.28 * SK_GL) + ')'; ctx.lineWidth = r * 1.9 * f + 1;
          ctx.beginPath(); ctx.moveTo(pts[i + 1].x, pts[i + 1].y); ctx.lineTo(p.x, p.y); ctx.stroke(); }
        ctx.strokeStyle = 'rgba(' + rgb + ',' + (0.25 + f * 0.7) + ')'; ctx.lineWidth = r * 1.0 * Math.pow(f, 0.8) + 0.6;
        ctx.beginPath(); ctx.moveTo(pts[i + 1].x, pts[i + 1].y); ctx.lineTo(p.x, p.y); ctx.stroke();
      }
      break;
    default:   // t_comet
      for (const L of [[2.0, '34,230,255', 0.28], [1.2, '120,240,255', 0.5], [0.5, '255,255,255', 0.8]]) {
        const a = L[0] > 1.5 ? L[2] * SK_GL / 0.4 : L[2];            // only the outer halo follows the glow level
        if (a < 0.01) continue;
        if (skRibbonPath(ctx, pts, (i, nn) => r * L[0] * Math.pow(1 - i / nn, 0.9))) { ctx.fillStyle = grad(L[1], Math.min(a, 0.4)); ctx.fill(); }
      }
  }
  ctx.restore(); return true;
}

/* ---------- ropes ---------- */
/* (ax, ay) = the game's real anchor point, (bx, by) = the real ball. charge 0..1 widens the line like the game's own rope;
   od adds a gold under-line so Overdrive stays readable with every rope. The anchor itself is never drawn here. */
function skDrawRope(ctx, id, ax, ay, bx, by, t, r, charge, od) {
  if (!SK_ROPES[id]) return false;
  SK_GL = skGlowNow();
  const reduced = prefersReducedMotion, dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux, u = r / 11;
  const ch = charge || 0;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (od) { ctx.globalCompositeOperation = 'screen'; ctx.strokeStyle = 'rgba(255,226,122,.55)'; ctx.lineWidth = r * 0.5; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); }
  ctx.globalCompositeOperation = 'source-over';
  switch (id) {
    case 'r_dotted': {
      const sp = r * 0.95, off = reduced ? 0 : (t * 14 * u) % sp;
      ctx.fillStyle = '#9ff3ff'; ctx.globalAlpha = 0.95;
      for (let d = off; d < L; d += sp) { ctx.beginPath(); ctx.arc(ax + ux * d, ay + uy * d, r * (0.17 + 0.05 * ch), 0, TAU); ctx.fill(); }
      break;
    }
    case 'r_chain': {
      const ln = r * 1.2; ctx.lineWidth = r * 0.15;
      for (let i = 0, d = ln * 0.5; d < L; i++, d += ln) {
        const cx = ax + ux * d, cy = ay + uy * d;
        ctx.strokeStyle = i % 2 ? '#7f95e6' : '#c3d2ff';
        if (i % 2) { ctx.beginPath(); ctx.moveTo(cx - ux * ln * 0.4, cy - uy * ln * 0.4); ctx.lineTo(cx + ux * ln * 0.4, cy + uy * ln * 0.4); ctx.lineWidth = r * 0.26; ctx.stroke(); ctx.lineWidth = r * 0.15; }
        else { ctx.beginPath(); ctx.ellipse(cx, cy, ln * 0.62, r * 0.32, Math.atan2(uy, ux), 0, TAU); ctx.stroke(); }
      }
      break;
    }
    case 'r_whip': {
      const N = 26, amp = r * 0.95, ph = reduced ? 0 : t * 12;
      const path = () => {
        ctx.beginPath();
        for (let i = 0; i <= N; i++) { const f = i / N, o = Math.sin(f * 9 - ph) * amp * Math.sin(Math.PI * f); const px = ax + dx * f + nx * o, py = ay + dy * f + ny * o; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
        ctx.stroke();
      };
      ctx.globalCompositeOperation = 'screen';
      if (SK_GL > 0.01) { ctx.strokeStyle = 'rgba(255,107,214,' + (0.3 * SK_GL) + ')'; ctx.lineWidth = r * 0.95; path(); }
      ctx.strokeStyle = '#ff6bd6'; ctx.lineWidth = r * (0.36 + 0.08 * ch); path();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = r * 0.12; path();
      ctx.fillStyle = '#fff';
      for (let i = 3; i < N; i += 6) { const f = i / N, o = Math.sin(f * 9 - ph) * amp * Math.sin(Math.PI * f); ctx.beginPath(); ctx.arc(ax + dx * f + nx * o, ay + dy * f + ny * o, r * 0.13, 0, TAU); ctx.fill(); }
      break;
    }
    default: {   // r_beam
      if (SK_GL > 0.01) { ctx.strokeStyle = 'rgba(34,230,255,' + (0.25 * SK_GL / 0.4) + ')'; ctx.lineWidth = r * 0.6; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); }
      ctx.strokeStyle = '#8ff3ff'; ctx.lineWidth = Math.max(1.4, r * 0.13) + ch * 1.2; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    }
  }
  ctx.restore(); return true;
}

/* ---------- release + death effects (analytic: position is a pure function of age, so no per-particle state) ---------- */
const SK_FXSPEC = { f_shatter: [14, 5, 0.9, 0.45], f_confetti: [36, 8, 1.3, 0.7], f_ripple: [3, 1, 1.0, 0.55], f_glitch: [10, 3, 0.75, 0.35], f_pixel: [28, 7, 1.0, 0.5] };   // [death n, release n, death s, release s]
const SK_FX_MAX = 6, SK_FX_CAP = 150;                    // at most 6 live effects and ~150 particles drawn per frame in total
const SK_CONF = ['#22e6ff', '#3ddc97', '#a68bff', '#ff6bd6', '#ffffff'];
const skFx = []; let skFxSeed = 1;
/* kind: 'release' | 'death'. Returns false if id is not a shop effect (then the game's own effect runs). */
function skSpawnFx(id, kind, x, y, now) {
  if (!SK_FX[id]) return false;
  if (skFx.length >= SK_FX_MAX) skFx.shift();
  skFx.push({ id, kind, x, y, t0: now, seed: (skFxSeed += 37) });
  return true;
}
function skFxClear() { skFx.length = 0; }
function skFxDur(id, kind) { return SK_FXSPEC[id][kind === 'death' ? 2 : 3]; }
/* now: game time (s). top/bot: visible world y range, effects fully outside it are skipped. u: ball radius / 11. */
function skDrawFx(ctx, now, u, top, bot) {
  if (!skFx.length) return;
  SK_GL = skGlowNow();
  const qm = (typeof Q !== 'undefined' && Q.profile ? Q.profile.particleMul : 1) * (prefersReducedMotion ? 0.4 : 1);
  let budget = SK_FX_CAP;
  for (let i = skFx.length - 1; i >= 0; i--) {
    const e = skFx[i], age = now - e.t0, dur = SK_FXSPEC[e.id][e.kind === 'death' ? 2 : 3];
    if (age > dur || age < -0.5) { skFx.splice(i, 1); continue; }
    if (e.y < top - 260 || e.y > bot + 260) continue;
    const n = Math.max(1, Math.min(budget, Math.round(SK_FXSPEC[e.id][e.kind === 'death' ? 0 : 1] * qm)));
    budget -= n; if (budget <= 0) budget = 1;
    skDrawFxOne(ctx, e.id, e.kind, Math.max(0, age), e.x, e.y, u, e.seed, n);
  }
}
function skDrawFxOne(ctx, id, kind, age, x, y, u, seed, n) {
  const reduced = prefersReducedMotion, death = kind === 'death', dur = SK_FXSPEC[id][death ? 2 : 3];
  const p = age / dur, sc = death ? 1 : 0.55;
  ctx.save(); ctx.translate(x, y); ctx.globalCompositeOperation = 'screen';
  switch (id) {
    case 'f_confetti':
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < n; i++) {
        const s = seed + i * 3, a = skRnd(s) * TAU, v = (60 + skRnd(s + 1) * 110) * sc * u, d = v * age * (1 - 0.45 * p);
        const px = Math.cos(a) * d, py = Math.sin(a) * d + 150 * u * age * age * sc * 0.6;
        ctx.save(); ctx.translate(px, py); ctx.rotate(skRnd(s + 2) * TAU + age * 6); ctx.scale(1, Math.abs(Math.cos(age * 9 + skRnd(s + 3) * 6)) + 0.1);
        ctx.globalAlpha = 1 - p * p; ctx.fillStyle = SK_CONF[i % SK_CONF.length]; const z = (3.6 + skRnd(s + 4) * 2) * u * (death ? 1 : 0.7);
        ctx.fillRect(-z, -z * 0.5, z * 2, z); ctx.restore();
      }
      break;
    case 'f_ripple': {
      const rings = death ? 3 : 1;
      for (let j = 0; j < rings; j++) {
        const dl = j * 0.18, lp = clamp((age - dl) / (dur - dl - 0.02), 0, 1); if (lp <= 0 || lp >= 1) continue;
        const e = 1 - Math.pow(1 - lp, 2.2), rad = (6 + e * (death ? 74 : 34)) * u;
        ctx.globalAlpha = (1 - lp) * 0.95; ctx.strokeStyle = '#22e6ff'; ctx.lineWidth = (3 * (1 - lp) + 0.8) * u;
        ctx.beginPath(); ctx.arc(0, 0, rad, 0, TAU); ctx.stroke();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.8 * u; ctx.globalAlpha *= 0.8; ctx.beginPath(); ctx.arc(0, 0, rad * 0.94, 0, TAU); ctx.stroke();
      }
      break;
    }
    case 'f_glitch': {
      const step = reduced ? 0 : Math.floor(age * 28), cols = ['#22e6ff', '#ff6bd6', '#ffffff'];
      if (death && !reduced) {                                  // the RGB-split flash is skipped with reduced motion
        const off = (5 + p * 9) * u; ctx.globalAlpha = (1 - p) * 0.55;
        ctx.fillStyle = '#22e6ff'; ctx.beginPath(); ctx.arc(-off, 0, 11 * u, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ff6bd6'; ctx.beginPath(); ctx.arc(off, 0, 11 * u, 0, TAU); ctx.fill();
      }
      for (let i = 0; i < n; i++) {
        const s = seed + i * 11, vis = reduced ? true : skRnd(s + step * 3) > 0.3; if (!vis) continue;
        const bw = (16 + skRnd(s + 1) * 48) * sc * u, bh = (1.5 + skRnd(s + 2) * 4) * u, by = (skRnd(s + 3) - 0.5) * 46 * sc * u;
        const jx = reduced ? 0 : (skRnd(s + step * 7 + 5) - 0.5) * 30 * u;
        ctx.globalAlpha = (1 - p) * 0.95; ctx.fillStyle = cols[i % 3]; ctx.fillRect(jx - bw / 2, by, bw, bh);
      }
      break;
    }
    case 'f_pixel': {
      const g = 3 * u * (death ? 1 : 0.8), pal = ['#ffffff', '#22e6ff', '#3d6bff', '#a68bff'];
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < n; i++) {
        const s = seed + i * 3, a = skRnd(s) * TAU, v = (40 + skRnd(s + 1) * 100) * sc * u, d = v * age;
        const px = Math.round(Math.cos(a) * d / g) * g, py = Math.round((Math.sin(a) * d + 90 * u * age * age) / g) * g;
        ctx.globalAlpha = Math.ceil((1 - p) * 4) / 4; ctx.fillStyle = pal[i % 4]; ctx.fillRect(px, py, g, g);
      }
      break;
    }
    default:   // f_shatter
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < n; i++) {
        const s = seed + i * 3, a = skRnd(s) * TAU, v = (50 + skRnd(s + 1) * 110) * sc * u, d = v * age * (1 - 0.35 * p);
        const px = Math.cos(a) * d, py = Math.sin(a) * d + 40 * u * age * age, z = (2.5 + skRnd(s + 2) * 4) * u * (death ? 1 : 0.6);
        ctx.save(); ctx.translate(px, py); ctx.rotate(skRnd(s + 3) * TAU + age * (skRnd(s + 4) - 0.5) * 14);
        ctx.globalAlpha = 1 - p; ctx.fillStyle = ['#ffffff', '#22e6ff', '#8fb4ff'][i % 3];
        ctx.beginPath(); ctx.moveTo(0, -z); ctx.lineTo(z * 0.9, z * 0.7); ctx.lineTo(-z * 0.9, z * 0.7); ctx.closePath(); ctx.fill(); ctx.restore();
      }
      if (death && !reduced && age < 0.18) { ctx.globalAlpha = (1 - age / 0.18) * 0.75; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.arc(0, 0, (12 + age * 190) * u, 0, TAU); ctx.stroke(); }
  }
  ctx.restore();
}

/* ---------- hooks used by the game's renderer (all cosmetic, read-only on game state) ---------- */
const skNow = () => ((typeof performance !== 'undefined' && performance.now) ? performance.now() : 0) / 1000;   // own clock: effects keep their pace while the world slows down
let SK_PREVIEW = null;          // the shop preview sets { ball, trail, rope, fx, theme } here to show "try" items; null = what is really equipped
const skEq = slot => (SK_PREVIEW && SK_PREVIEW[slot]) || (save.shop && save.shop.equipped[slot]) || SHOP_DEFAULTS[slot];
/* theme override: only the game's existing themes, never during a bonus round */
function skThemeOverride() {
  const it = SHOP_BY_ID[skEq('theme')];
  return (it && it.themeIx != null && !cfg.bonus) ? THEMES[it.themeIx] : null;
}
/* the ball: replaces only the disc (and its own glow); the game's charge ring and Overdrive aura are still drawn by drawPlayer */
function skDrawPlayerBall(id, sq) {
  if (sq > 0.02) {
    ctx.save(); ctx.translate(P.x, P.y); ctx.rotate(Math.atan2(P.vy, P.vx)); ctx.scale(1 + 0.9 * sq, 1 - 0.4 * sq);
    skDrawBall(ctx, id, 0, 0, P.r, time, 1, 0, 1); ctx.restore();
  } else skDrawBall(ctx, id, P.x, P.y, P.r, time, P.vx, P.vy, 1);
}
/* trail, rope and effects for non-default items. Called BEFORE the hazards and anchors are drawn, so lasers, well cores, portal rings,
   switches and anchors always sit on top of them. The ball itself is still drawn last by the game. */
function skDrawUnderHazards(top, bot, shopTrail, shopRope) {
  if (shopTrail && state !== 'dead') skDrawTrail(ctx, skEq('trail'), skTrailPoints(), P.r, time);
  const a = P.anchor;
  if (shopRope && a && state !== 'dead') {
    skDrawRope(ctx, skEq('rope'), a.x, a.y, P.x, P.y, time, P.r, P.charge, P.charge >= OD_T);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.14; ctx.strokeStyle = P.charge >= OD_T ? '#ffe27a' : '#7ff0ff'; ctx.lineWidth = 1.5;   // the reach ring the default rope also draws
    ctx.beginPath(); ctx.arc(a.x, a.y, P.R, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
  }
  skDrawFx(ctx, skNow(), P.r / 11, top, bot);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
/* effect spawns: return true when a shop effect took over (the caller then skips the game's own small burst) */
function skReleaseFx() { const id = skEq('fx'); return skIsFx(id) ? skSpawnFx(id, 'release', P.x, P.y, skNow()) : false; }
function skDeathFx() { const id = skEq('fx'); return skIsFx(id) ? skSpawnFx(id, 'death', P.x, P.y, skNow()) : false; }

/* "Show hitbox" (shop preview only): the ball's real radius P.r, identical for every skin. Drawn on top of the ball. */
function skHitbox() {
  ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.95; ctx.setLineDash([3, 3]); ctx.lineWidth = 1.5; ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.beginPath(); ctx.arc(P.x, P.y, P.r, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
}
