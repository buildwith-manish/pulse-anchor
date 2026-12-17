'use strict';
/* ======================================================================
   10. RENDERING
   ====================================================================== */
const curTheme = () => (cfg.theme || THEMES[0]);

function drawBackground(s, speed) {
  const alt = Math.max(0, -camY), th = curTheme(), hue = (cfg.hue || 235) + 20 * Math.sin(alt / 2500);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, th.sky1); g.addColorStop(1, th.sky2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  ctx.globalCompositeOperation = 'lighter';
  const span = VH * 1.4;
  const neb = Q.profile.glow ? 3 : 1;                     // LOW quality: one nebula blob instead of three
  for (let i = 0; i < neb; i++) {
    const z = 0.08 + i * 0.05, bx = VW * (0.2 + 0.3 * i * (neb === 1 ? 1.4 : 1));
    const by = (((i * 0.37 * VH - camY * z * baseScale) % span) + span) % span - VH * 0.2, r = Math.max(VW, VH) * 0.45;
    const rg = ctx.createRadialGradient(bx, by, 0, bx, by, r);
    rg.addColorStop(0, 'hsla(' + (hue + 40 * i) + ',80%,45%,' + (Q.profile.glow ? 0.11 : 0.07) + ')'); rg.addColorStop(1, 'hsla(' + (hue + 40 * i) + ',80%,45%,0)');
    ctx.fillStyle = rg; ctx.fillRect(bx - r, by - r, r * 2, r * 2);
  }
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
function drawSides(s) {
  const laneL = VW / 2 - W / 2 * s, laneR = laneL + W * s;
  if (laneL < 6) return;
  const th = curTheme(), rc = th.rail, glowOn = Q.profile.glow;
  /* vignette: darker toward the screen edge */
  for (const side of [0, 1]) {
    const x0 = side ? laneR : 0, x1 = side ? VW : laneL, wallX = side ? laneR : laneL, edgeX = side ? VW : 0;
    let g = ctx.createLinearGradient(wallX, 0, edgeX, 0);
    g.addColorStop(0, 'rgba(2,3,14,0.30)'); g.addColorStop(0.55, 'rgba(2,3,14,0.55)'); g.addColorStop(1, 'rgba(1,2,8,0.82)');
    ctx.fillStyle = g; ctx.fillRect(x0, 0, x1 - x0, VH);
    /* soft glow bleeding out of the lane walls */
    const gw = Math.min(x1 - x0, 150 + 60 * s);
    g = ctx.createLinearGradient(wallX, 0, wallX + (side ? gw : -gw), 0);
    g.addColorStop(0, 'rgba(' + rc + ',' + (0.20 * Q.glow + 0.04) + ')'); g.addColorStop(1, 'rgba(' + rc + ',0)');
    ctx.fillStyle = g; ctx.fillRect(side ? wallX : wallX - gw, 0, gw, VH);
  }
  /* data streams: thin vertical dashes drifting down as you climb, each layer at its own parallax depth */
  const n = glowOn ? sideStreams.length : 10;
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const st = sideStreams[i], side = i & 1, room = side ? VW - laneR : laneL, margin = 14;
    if (room < 40) continue;
    const x = (side ? laneR : 0) + margin + st.u * (room - margin * 2);
    const span = VH + st.len * 2, y = (((st.y * span - camY * st.z * baseScale * 0.9 + time * 14 * st.z) % span) + span) % span - st.len;
    const fade = 1 - Math.abs(x - (side ? laneR : laneL)) / room;           // stronger near the lane
    ctx.strokeStyle = 'rgba(' + rc + ',' + (st.a * (0.35 + 0.9 * fade)) + ')'; ctx.lineWidth = 1 + st.z * 1.6;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + st.len * st.z); ctx.stroke();
  }
  ctx.lineCap = 'butt';
}

function drawRails(top, bot, left, right) {
  const th = curTheme(), rc = th.rail;
  ctx.fillStyle = 'rgba(30,50,120,0.10)'; ctx.fillRect(0, top, W, bot - top);
  const fl = wallFlash;
  ctx.lineCap = 'butt';
  for (const x of [0, W]) {
    ctx.strokeStyle = 'rgba(' + rc + ',' + (0.12 + fl * 0.3) + ')'; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bot); ctx.stroke();
    ctx.strokeStyle = 'rgba(' + rc + ',' + (0.5 + fl * 0.5) + ')'; ctx.lineWidth = 2.5; ctx.setLineDash([36, 22]);
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bot); ctx.stroke(); ctx.setLineDash([]);
  }
  // altitude markers (use the theme accent for a hint of colour)
  ctx.fillStyle = 'rgba(180,200,255,0.28)'; ctx.font = '700 12px Orbitron, system-ui'; ctx.textAlign = 'left';
  const step = 1000, first = Math.floor(top / step) * step;
  for (let y = first; y < bot; y += step) {
    if (y >= 0) continue;
    ctx.fillRect(0, y, 22, 1.5); ctx.fillText(Math.round(-y / 10) + ' m', 28, y + 4);
  }
}

function drawVoid(top, bot, left, right) {
  const t = time * 2;
  const g = ctx.createLinearGradient(0, voidY - 140, 0, voidY + 70);
  g.addColorStop(0, 'rgba(255,30,80,0)'); g.addColorStop(0.75, 'rgba(255,30,80,0.38)'); g.addColorStop(1, 'rgba(25,0,12,0.96)');
  ctx.fillStyle = g; ctx.fillRect(left, voidY - 140, right - left, 210);
  ctx.fillStyle = 'rgba(18,0,10,0.97)'; ctx.fillRect(left, voidY + 69, right - left, Math.max(0, bot - voidY) + 400);
  ctx.beginPath(); ctx.moveTo(left, voidY + 6);
  for (let x = left; x <= right; x += 14) ctx.lineTo(x, voidY + Math.sin(x * 0.03 + t) * 5 + Math.sin(x * 0.011 - t * 0.7) * 6);
  ctx.strokeStyle = 'rgba(255,90,120,0.95)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,40,80,0.25)'; ctx.lineWidth = 12; ctx.stroke();
}

function drawAnchor(a) {
  const col = anchorCol(a);
  let ox = 0, oy = 0, k = 0;
  if (a.type === 'fragile' && a.latched) { k = a.crack / FRAGILE_T; ox = (Math.random() - 0.5) * k * 5; oy = (Math.random() - 0.5) * k * 5; }
  const x = a.x + ox, y = a.y + oy, pulse = 1 + 0.08 * Math.sin(time * 4 + a.seed);
  if (a.type === 'moving') {
    ctx.strokeStyle = 'rgba(180,100,255,0.28)'; ctx.lineWidth = 2; ctx.setLineDash([6, 8]);
    ctx.beginPath(); ctx.moveTo(a.baseX - a.amp, a.y); ctx.lineTo(a.baseX + a.amp, a.y); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.globalCompositeOperation = 'lighter';
  glow(col, x, y, 46 * pulse * (1 + k * 0.4), 0.8);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.lineWidth = 2.5; ctx.strokeStyle = col;
  ctx.beginPath(); ctx.arc(x, y, a.r + 4, 0, TAU); ctx.stroke();
  ctx.fillStyle = k > 0.6 && Math.sin(time * 40) > 0 ? '#ff8a8a' : '#fff';
  ctx.beginPath(); ctx.arc(x, y, a.r * 0.55, 0, TAU); ctx.fill();
  if (a.type === 'fragile') {
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.35 + k * 0.6) + ')'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (let i = 0; i < 4; i++) { const an = a.seed + i * 1.6; ctx.moveTo(x + Math.cos(an) * 5, y + Math.sin(an) * 5); ctx.lineTo(x + Math.cos(an + 0.3) * (a.r + 3), y + Math.sin(an + 0.3) * (a.r + 3)); }
    ctx.stroke();
    if (a.latched) { ctx.strokeStyle = k > 0.6 ? '#ff5a5a' : '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, a.r + 11, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - k)); ctx.stroke(); }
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
  if (P.target === a) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5; ctx.setLineDash([7, 7]); ctx.lineDashOffset = -time * 30;
    ctx.beginPath(); ctx.arc(x, y, a.r + 17, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  }
}

function drawFinish(top, bot, left, right) {
  if (cfg.bonus || state === 'menu' || state === 'map') return;
  const y = -cfg.goal;
  if (y < top - 260 || y > bot + 60) return;
  const L = left - 20, R = right + 20, sz = 16;
  const g = ctx.createLinearGradient(0, y - 240, 0, y);
  g.addColorStop(0, 'rgba(255,226,122,0)'); g.addColorStop(1, 'rgba(255,226,122,0.38)');
  ctx.fillStyle = g; ctx.fillRect(L, y - 240, R - L, 240);
  for (let r = 0; r < 2; r++) for (let x = L, i = 0; x < R; x += sz, i++) {
    ctx.fillStyle = (i + r) % 2 ? '#ffffff' : '#141c3e'; ctx.fillRect(x, y - sz + r * sz, sz, sz);
  }
  ctx.fillStyle = 'rgba(255,226,122,0.95)'; ctx.fillRect(L, y - sz - 2, R - L, 3); ctx.fillRect(L, y + sz - 1, R - L, 3);
  ctx.textAlign = 'center'; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.font = '900 30px Orbitron, system-ui'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,20,0.85)';
  ctx.strokeText('FINISH', W / 2, y - 50); ctx.fillStyle = '#ffe27a'; ctx.fillText('FINISH', W / 2, y - 50);
}
function drawGlass(b) {
  ctx.globalCompositeOperation = Q.profile.glow ? 'lighter' : 'source-over'; ctx.fillStyle = 'rgba(110,190,255,0.16)'; ctx.globalAlpha = 1;
  ctx.fillRect(b.x - 6, b.y - 6, b.w + 12, b.h + 12);
  ctx.globalCompositeOperation = 'source-over';
  const g = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
  g.addColorStop(0, 'rgba(210,240,255,0.55)'); g.addColorStop(1, 'rgba(110,170,255,0.25)');
  ctx.fillStyle = g; ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = '#eaf6ff'; ctx.lineWidth = 1.5; ctx.strokeRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5; ctx.beginPath();
  for (let x = b.x + 12; x < b.x + b.w - 6; x += 26) { ctx.moveTo(x, b.y + b.h); ctx.lineTo(x + 10, b.y); }
  ctx.stroke();
  const sx = b.x + ((time * 70 + b.x) % b.w);
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(sx - 1, b.y + 2, 2, b.h - 4);
}

/* How a laser should look: asleep (dim), warming up (amber glow that blinks faster and brighter) or live.
   a = body brightness, warn = strength of the amber warning glow. */
function laserLook(b) {
  const k = laserLevel(b);
  if (k >= 1) return { a: 1, warn: 0 };
  const blink = 0.5 + 0.5 * Math.sin(time * (14 + k * 26));
  return { a: 0.2 + 0.55 * k, warn: k > 0 ? (0.45 + 0.55 * blink) * (0.35 + 0.65 * k) : 0 };
}

function drawGate(g) {
  const y = g.y, L = g.cx - g.gap / 2, R = g.cx + g.gap / 2, fl = 0.82 + 0.18 * Math.sin(time * 50 + g.ph);
  const look = laserLook(g), la = look.a;
  ctx.globalCompositeOperation = 'lighter';
  for (const seg of [[-3000, L], [R, W + 3000]]) {
    const w = seg[1] - seg[0];
    if (look.warn > 0) { ctx.globalAlpha = 0.4 * look.warn; ctx.fillStyle = '#ffb347'; ctx.fillRect(seg[0], y - 22, w, 44); }
    ctx.globalAlpha = 0.33 * fl * la; ctx.fillStyle = '#ff2a4a'; ctx.fillRect(seg[0], y - 10, w, 20);
    ctx.globalAlpha = fl * la; ctx.fillStyle = '#ff4d6d'; ctx.fillRect(seg[0], y - 3.5, w, 7);
    ctx.globalAlpha = 0.9 * la; ctx.fillStyle = '#fff'; ctx.fillRect(seg[0], y - 1, w, 2);
  }
  glow('#ff2a4a', L, y, 34, la); glow('#ff2a4a', R, y, 34, la);
  if (look.warn > 0) { glow('#ffb347', L, y, 52, look.warn); glow('#ffb347', R, y, 52, look.warn); }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#2a0b14'; ctx.strokeStyle = look.warn > 0 ? '#ffb347' : '#ff4060'; ctx.lineWidth = 2.5;
  for (const x of [L, R]) { ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.fill(); ctx.stroke(); }
  if (la >= 1 && Math.random() < 0.3) { const sx = Math.random() < 0.5 ? L : R; ctx.fillStyle = '#fff'; ctx.fillRect(sx + rand(-14, 14), y + rand(-10, 10), 2, 2); }
}

/* ---------- Boss gate rendering: two moving emitter beams with a breathing gap ---------- */
function drawBoss(top, bot) {
  if (!boss) return;
  const b = boss;
  if (b.y + 120 < top || b.yTop - 120 > bot) return;     // off screen
  const dim = b.passed ? 0.25 : (b.active ? 1 : 0.55);
  const L = b.cx - b.gap / 2, R = b.cx + b.gap / 2;
  const hueBase = b.passed ? 120 : 345;                   // green-ish when cleared, red-hot when live
  const t = time;
  for (const y of [b.y, b.yTop]) {
    const fl = 0.75 + 0.25 * Math.sin(t * 42 + y * 0.05);
    ctx.globalCompositeOperation = Q.profile.glow ? 'lighter' : 'source-over';
    /* emerald tint when passed, red when live */
    const main = b.passed ? '#3dff9a' : '#ff2a4a', core = b.passed ? '#c8ffe0' : '#ff4d6d';
    for (const seg of [[-3000, L], [R, W + 3000]]) {
      const w = seg[1] - seg[0];
      ctx.globalAlpha = 0.30 * fl * dim; ctx.fillStyle = main; ctx.fillRect(seg[0], y - 12, w, 24);
      ctx.globalAlpha = fl * dim; ctx.fillStyle = core; ctx.fillRect(seg[0], y - 4, w, 8);
      ctx.globalAlpha = 0.9 * dim; ctx.fillStyle = '#fff'; ctx.fillRect(seg[0], y - 1, w, 2);
      /* moving energy dashes */
      ctx.globalAlpha = 0.55 * dim; ctx.fillStyle = core;
      const dashOff = ((t * 130 + (y > b.y ? 40 : 0)) % 64);
      for (let x = seg[0] + dashOff; x < seg[1]; x += 64) { if (x > -2000 && x < W + 2000) ctx.fillRect(x, y - 12, 18, 24); }
    }
    glow(main, L, y, 40, dim); glow(main, R, y, 40, dim);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    /* emitter pods at the gap edges */
    ctx.fillStyle = b.passed ? '#0c2a18' : '#2a0b14'; ctx.strokeStyle = core; ctx.lineWidth = 2.5;
    for (const x of [L, R]) {
      ctx.beginPath(); ctx.arc(x, y, 9, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = core; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, TAU); ctx.fill(); ctx.fillStyle = b.passed ? '#0c2a18' : '#2a0b14';
    }
  }
  /* emitter spine connecting the two beam lines at the gap (rotating energy ring) */
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = b.passed ? 'rgba(61,255,154,.5)' : 'rgba(255,90,120,.75)'; ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 6]); ctx.beginPath();
  for (let i = -1; i <= 1; i += 2) { ctx.moveTo(b.cx + i * b.gap / 2, b.yTop); ctx.lineTo(b.cx + i * b.gap / 2, b.y); }
  ctx.stroke(); ctx.setLineDash([]);
  /* label */
  ctx.textAlign = 'center';
  ctx.font = '900 22px Orbitron, system-ui'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,20,0.85)';
  const label = b.passed ? 'GATE CLEARED' : 'BOSS GATE';
  const lblY = b.yTop - 34;
  ctx.strokeText(label, W / 2, lblY); ctx.fillStyle = b.passed ? '#9dffb0' : '#ff9aac'; ctx.fillText(label, W / 2, lblY);
  if (b.tier > 1) { ctx.font = '700 12px Orbitron, system-ui'; ctx.fillStyle = '#ffd0d8'; ctx.fillText('TIER ' + b.tier, W / 2, lblY + 18); }
  /* hit ping */
  if (b.hitT > 0) { ctx.globalAlpha = b.hitT * 3; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(P.x, P.y, 26 + (0.3 - b.hitT) * 120, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
}

/* rotating laser bar */
function drawSpinner(b) {
  const ca = Math.cos(b.ang) * b.len, sa = Math.sin(b.ang) * b.len, fl = 0.82 + 0.18 * Math.sin(time * 50 + b.ph);
  const x1 = b.cx - ca, y1 = b.cy - sa, x2 = b.cx + ca, y2 = b.cy + sa;
  const look = laserLook(b), la = look.a;
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  if (look.warn > 0) {
    ctx.strokeStyle = '#ffb347'; ctx.globalAlpha = 0.4 * look.warn; ctx.lineWidth = 38; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  ctx.strokeStyle = '#ff2a4a'; ctx.globalAlpha = 0.3 * fl * la; ctx.lineWidth = 22; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = '#ff4d6d'; ctx.globalAlpha = fl * la; ctx.lineWidth = 7; ctx.stroke();
  ctx.strokeStyle = '#fff'; ctx.globalAlpha = 0.9 * la; ctx.lineWidth = 2; ctx.stroke();
  glow('#ff2a4a', x1, y1, 30, 0.9 * la); glow('#ff2a4a', x2, y2, 30, 0.9 * la);
  if (look.warn > 0) { glow('#ffb347', x1, y1, 46, look.warn); glow('#ffb347', x2, y2, 46, look.warn); }
  ctx.globalAlpha = 0.14 + 0.5 * look.warn; ctx.strokeStyle = look.warn > 0 ? '#ffb347' : '#ff4d6d'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 8]);   // faint sweep circle
  ctx.beginPath(); ctx.arc(b.cx, b.cy, b.len, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#2a0b14'; ctx.strokeStyle = look.warn > 0 ? '#ffb347' : '#ff4060'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(b.cx, b.cy, 9, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff4d6d'; ctx.beginPath(); ctx.arc(b.cx, b.cy, 3.5, 0, TAU); ctx.fill();
}

/* drifting mine: a spiked orange orb sliding along a faint track. Overdrive destroys it. */
function drawMine(b) {
  const r = b.r, spin = time * 1.6 + b.ph, pulse = 0.5 + 0.5 * Math.sin(time * 6 + b.ph);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = b.safe ? 0.12 : 0.2; ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 2; ctx.setLineDash([3, 9]); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(b.baseCx - b.amp, b.cy); ctx.lineTo(b.baseCx + b.amp, b.cy); ctx.stroke(); ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = Q.profile.glow ? 'lighter' : 'source-over'; glow('#ff8a1a', b.cx, b.cy, r * 3, 0.55 + 0.25 * pulse);
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = spin + i * TAU / 8, c = Math.cos(a), sn = Math.sin(a);
    ctx.beginPath(); ctx.moveTo(b.cx + c * (r - 2), b.cy + sn * (r - 2)); ctx.lineTo(b.cx + c * (r + 8), b.cy + sn * (r + 8)); ctx.stroke();
  }
  ctx.fillStyle = '#2a1204'; ctx.strokeStyle = '#ff9a2a'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(b.cx, b.cy, r, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,' + Math.round(150 + 80 * pulse) + ',60,' + (0.7 + 0.3 * pulse) + ')';
  ctx.beginPath(); ctx.arc(b.cx, b.cy, r * 0.42, 0, TAU); ctx.fill();
}

/* wind zone: tinted band with streaks that blow in the wind direction */
function drawZone(z, left, right) {
  const h = z.y1 - z.y0, w = right - left;
  ctx.globalCompositeOperation = 'source-over';
  const g = ctx.createLinearGradient(0, z.y0, 0, z.y1);
  g.addColorStop(0, 'rgba(120,220,255,0)'); g.addColorStop(0.5, 'rgba(120,220,255,0.10)'); g.addColorStop(1, 'rgba(120,220,255,0)');
  ctx.fillStyle = g; ctx.fillRect(left, z.y0, w, h);
  ctx.strokeStyle = 'rgba(190,240,255,0.5)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  const n = 9;
  for (let i = 0; i < n; i++) {
    const fy = z.y0 + h * ((i + 0.5) / n), sp = 150 + ((i * 53 + z.seed * 17) % 90), off = (time * sp * z.dir + i * 97 + z.seed * 40);
    const len = 38 + (i % 3) * 14, x = left + (((off % (w + 120)) + (w + 120)) % (w + 120)) - 60;
    ctx.globalAlpha = 0.35 + 0.2 * ((i + 1) % 3) / 2;
    ctx.beginPath(); ctx.moveTo(x, fy); ctx.lineTo(x + len * z.dir, fy); ctx.stroke();
  }
  ctx.globalAlpha = 0.5; ctx.fillStyle = 'rgba(190,240,255,0.8)';                    // direction arrows near the rails
  for (const ax of [28, W - 28]) {
    const ay = (z.y0 + z.y1) / 2; ctx.beginPath(); ctx.moveTo(ax - 8 * z.dir, ay - 9); ctx.lineTo(ax + 8 * z.dir, ay); ctx.lineTo(ax - 8 * z.dir, ay + 9); ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/* glowing line at your best height on this level: "just a bit further" */
function drawBestLine(top, bot, left, right) {
  if (refBest <= 0 || state === 'menu' || state === 'map') return;
  const y = -refBest; if (y < top - 60 || y > bot + 60) return;
  const near = clamp(1 - Math.abs(P.y - y) / 420, 0, 1), a = (heightPassed ? 0.4 : 0.8 + 0.2 * Math.sin(time * 5)) * (0.7 + 0.3 * near);
  const L = left - 20, R = right + 20;
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(0, y - 46, 0, y + 46);
  g.addColorStop(0, 'rgba(255,226,122,0)'); g.addColorStop(0.5, 'rgba(255,226,122,' + 0.28 * a + ')'); g.addColorStop(1, 'rgba(255,226,122,0)');
  ctx.fillStyle = g; ctx.fillRect(L, y - 46, R - L, 92);
  ctx.globalAlpha = a; ctx.fillStyle = '#ffe27a'; ctx.fillRect(L, y - 2, R - L, 4);
  ctx.globalAlpha = a * 0.9; ctx.fillStyle = '#fff'; ctx.fillRect(L, y - 0.75, R - L, 1.5);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = Math.min(1, a + 0.1);
  ctx.textAlign = 'center'; ctx.font = '900 13px Orbitron, system-ui'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,20,0.85)';
  const lbl = (heightPassed ? 'PREVIOUS BEST ' : 'BEST ') + Math.round(refBest / 10).toLocaleString() + ' m';
  ctx.strokeText(lbl, W / 2, y - 12); ctx.fillStyle = '#ffe27a'; ctx.fillText(lbl, W / 2, y - 12);
  ctx.globalAlpha = 1;
}

function drawGem(g) {
  const bob = Math.sin(time * 3 + g.ph) * 3, x = g.x, y = g.y + bob, sz = 8 + Math.sin(time * 6 + g.ph) * 0.8;
  ctx.globalCompositeOperation = Q.profile.glow ? 'lighter' : 'source-over'; glow('#ff6bd6', x, y, 26, 0.7);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#ff9fe9'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(x, y - sz); ctx.lineTo(x + sz * 0.7, y); ctx.lineTo(x, y + sz); ctx.lineTo(x - sz * 0.7, y); ctx.closePath(); ctx.fill(); ctx.stroke();
}

function drawRope() {
  const a = P.anchor; if (!a) return;
  const col = P.charge >= OD_T ? '#ffe27a' : '#7ff0ff';
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = col; ctx.lineCap = 'round';
  ctx.globalAlpha = 0.25; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(P.x, P.y); ctx.stroke();
  ctx.globalAlpha = 0.95; ctx.lineWidth = 2.5 + P.charge * 2.5; ctx.stroke();
  ctx.globalAlpha = 1; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.14; ctx.strokeStyle = col; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(a.x, a.y, P.R, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
}

function drawTrail() {
  const t = P.trail; if (t.length < 2) return;
  const sk = curSkin(), od = P.od > 0 || (P.anchor && P.charge >= OD_T);
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const c1 = od && sk.id === 'core' ? '#ffd24a' : sk.c1;
  for (let i = 1; i < t.length; i++) {
    const a = t[i - 1], b = t[i], k = clamp(1 - (time - b.t) / CFG.TRAIL_LEN, 0, 1);
    let ax = a.x, ay = a.y, bx = b.x, by = b.y, w = 2 + 11 * k;
    if (sk.id === 'void') { const f = 1 - k; ax += a.jx * f; ay += a.jy * f; bx += b.jx * f; by += b.jy * f; w = 1.5 + 7 * k; }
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
  ctx.globalCompositeOperation = 'lighter';
  glow(od ? '#ffd24a' : sk.c1, P.x, P.y, (od ? 48 : 34) * (1 + 0.1 * Math.sin(time * 18)), 0.9);
  if (od) glow('#ffffff', P.x, P.y, 22, 0.5);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(P.x, P.y, P.r, 0, TAU); ctx.fill();
  ctx.strokeStyle = od ? '#ffd24a' : sk.c1; ctx.lineWidth = 3; ctx.stroke();
  if (P.anchor) {
    const full = P.charge >= OD_T;
    ctx.lineWidth = 3.5; ctx.strokeStyle = full ? '#ffe27a' : sk.c1; ctx.globalAlpha = 0.95;
    ctx.beginPath(); ctx.arc(P.x, P.y, 20, -Math.PI / 2, -Math.PI / 2 + TAU * P.charge); ctx.stroke();
    if (full) { ctx.globalAlpha = 0.5 + 0.5 * Math.sin(time * 25); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(P.x, P.y, 26, 0, TAU); ctx.stroke(); }
    ctx.globalAlpha = 1;
  } else if (P.od > 0) {
    ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.8;
    ctx.beginPath(); ctx.arc(P.x, P.y, 20, -Math.PI / 2, -Math.PI / 2 + TAU * (P.od / OD_TIME)); ctx.stroke(); ctx.globalAlpha = 1;
  }
}

function drawParts() {
  for (const p of parts) {
    const k = p.life / p.max;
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
  for (const p of pops) {
    if (busy && !p.aux) continue;
    const k = p.life / p.max; ctx.globalAlpha = Math.min(1, k * 2.2);
    ctx.font = '900 ' + p.size + 'px Orbitron, system-ui'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,20,0.8)';
    /* keep the whole label (plus its outline) inside the lane, so text near a wall is never cut off */
    const half = ctx.measureText(p.text).width / 2 + 6;
    const x = half * 2 >= W ? W / 2 : clamp(p.x, half, W - half);
    ctx.strokeText(p.text, x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, x, p.y);
  }
  ctx.globalAlpha = 1;
}

/* ---------- Tutorial ghost finger (drawn in screen space over the ball) ---------- */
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
  const rgrad = ctx.createRadialGradient(ghx, ghy, 0, ghx, ghy, 36);
  rgrad.addColorStop(0, 'rgba(140,240,255,' + (0.42 + (holding ? 0.3 : 0)) + ')'); rgrad.addColorStop(1, 'rgba(140,240,255,0)');
  ctx.fillStyle = rgrad; ctx.beginPath(); ctx.arc(ghx, ghy, 36, 0, TAU); ctx.fill();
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
  ctx.font = '900 19px Orbitron, system-ui';
  const tw = ctx.measureText(txt).width;
  ctx.fillStyle = 'rgba(0,0,20,0.55)';
  const bx = VW / 2 - Math.min(VW * 0.42, Math.max(tw, 190) / 2 + 16), bw = Math.min(VW * 0.84, Math.max(tw, 190) + 32);
  roundRect(bx, capY - 22, bw, sub ? 44 : 30, 12); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillText(txt, VW / 2, capY);
  if (sub) { ctx.font = '700 10px Orbitron, system-ui'; ctx.fillStyle = '#9fd8ff'; ctx.fillText(sub, VW / 2, capY + 14); }
}
function roundRect(x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r); ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r); ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r); ctx.closePath();
}

function render() {
  const speed = Math.hypot(P.vx, P.vy), s = baseScale * zoom;
  drawBackground(s, state === 'menu' || state === 'map' ? 0 : speed);
  drawSides(s);
  const shx = (Math.random() - 0.5) * shake, shy = (Math.random() - 0.5) * shake;
  ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * (VW / 2 - W / 2 * s + shx), dpr * (-camY * s + shy));
  const top = camY - 40, bot = camY + VH / s + 40, left = W / 2 - VW / (2 * s) - 10, right = W / 2 + VW / (2 * s) + 10;

  drawRails(top, bot, left, right);
  drawFinish(top, bot, left, right);
  if (state !== 'menu' && state !== 'map') { for (const z of zones) if (z.y1 > top && z.y0 < bot) drawZone(z, left, right); }
  drawBestLine(top, bot, left, right);
  if (state !== 'menu' && state !== 'map') drawVoid(top, bot, left, right);
  for (const g of gems) if (!g.got && g.y > top - 30 && g.y < bot + 30) drawGem(g);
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
  for (const a of anchors) if (a.y > top - 80 && a.y < bot + 80) drawAnchor(a);
  drawRope();
  if (state !== 'dead') { drawTrail(); drawPlayer(); }
  drawParts(); drawPops();

  // screen-space overlays
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const od = state === 'playing' && (P.od > 0 || (P.anchor && P.charge >= OD_T));
  if (od && Q.profile.glow) {
    const g = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.35, VW / 2, VH / 2, Math.max(VW, VH) * 0.75);
    g.addColorStop(0, 'rgba(255,190,50,0)'); g.addColorStop(1, 'rgba(255,190,50,' + (0.22 + 0.06 * Math.sin(time * 14)) + ')');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  }
  if (state === 'playing') {
    const danger = clamp(1 - (voidY - P.y) / 380, 0, 1);
    if (danger > 0) {
      const g = ctx.createLinearGradient(0, VH, 0, VH * 0.55);
      g.addColorStop(0, 'rgba(255,30,70,' + (danger * (0.45 + 0.15 * Math.sin(time * 12))) + ')'); g.addColorStop(1, 'rgba(255,30,70,0)');
      ctx.fillStyle = g; ctx.fillRect(0, VH * 0.55, VW, VH * 0.45);
    }
    /* best-height pointer: when the glowing line is just above the screen, hint how far it is */
    if (refBest > 0 && !heightPassed) {
      const sy = (-refBest - camY) * s;
      if (sy < 0 && sy > -1100) {
        const k = clamp(1 + sy / 1100, 0, 1);
        ctx.globalAlpha = 0.35 + 0.65 * k; ctx.textAlign = 'center'; ctx.font = '900 11px Orbitron, system-ui';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,20,.85)';
        const t = '\u25B2 BEST HEIGHT ' + Math.max(0, Math.round((-P.bestY < refBest ? refBest + P.bestY : 0) / 10)) + ' m AWAY';
        ctx.strokeText(t, VW / 2, 112); ctx.fillStyle = '#ffe27a'; ctx.fillText(t, VW / 2, 112); ctx.globalAlpha = 1;
      }
    }
    /* boss warning banner + red edge pulse while the gate is close */
    if (boss && boss.banner > 0.01 && !boss.passed) {
      const a = boss.banner, warnOn = Math.sin(time * 9) > -0.2;
      const g = ctx.createLinearGradient(0, 0, 0, 74);
      g.addColorStop(0, 'rgba(255,30,60,' + 0.5 * a + ')'); g.addColorStop(1, 'rgba(255,30,60,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, 74);
      ctx.textAlign = 'center'; ctx.font = '900 ' + Math.round(Math.min(22, VW / 18)) + 'px Orbitron, system-ui';
      ctx.globalAlpha = a * (warnOn ? 1 : 0.35);
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,0,6,.8)';
      const wtxt = '! BOSS GATE AHEAD !';
      ctx.strokeText(wtxt, VW / 2, Math.max(56, 92)); ctx.fillStyle = '#ff5c7a'; ctx.fillText(wtxt, VW / 2, Math.max(56, 92));
      ctx.globalAlpha = 1;
    }
    if (boss && boss.active && !boss.passed) {
      const dd = clamp(1 - (P.y - boss.y - 420) / 520, 0, 1);
      if (dd > 0) {
        ctx.strokeStyle = 'rgba(255,40,80,' + (0.35 + 0.25 * Math.sin(time * 10)) * dd + ')'; ctx.lineWidth = 6;
        ctx.strokeRect(3, 3, VW - 6, VH - 6);
      }
    }
  }
  if (flash > 0.01) { ctx.fillStyle = 'rgba(' + flashCol + ',' + Math.min(0.6, flash) + ')'; ctx.fillRect(0, 0, VW, VH); }
  drawTutorial();
}
