'use strict';
/* ======================================================================
   9. SIMULATION  (mechanics, collisions, level rules, tutorial state)
   ====================================================================== */

/* ---------- First-time tutorial state (level 1, new players only) ---------- */
const TUT = {
  active: false, step: 0, t: 0, stepT: 0, demo: false,
  /* step 0: ghost finger -> HOLD. step 1: keep holding (grapple + charge). step 2: RELEASE at 75%+. step 3: overdrive done, fade out */
  GHOST: [
    { text: 'HOLD to grapple',        sub: 'Press and keep your finger down',       at: 0 },
    { text: 'KEEP HOLDING',           sub: 'Orbit the anchor and build charge',     at: 0.55 },
    { text: 'RELEASE AT 75%+',        sub: 'Overdrive smashes glass \u26A1',        at: 0.95 },
    { text: 'OVERDRIVE!',             sub: 'Release above 75% charge to keep it up', at: 0 }
  ],
  start() { this.active = true; this.step = 0; this.t = 0; this.stepT = 0; this.demo = false; },
  stop(completed) {
    if (!this.active) return;
    this.active = false; this.demo = false;
    if (completed) { save.tutDone = true; persist(); }
  },
  /* called from the simulation: advance based on what the player does */
  update(dt) {
    if (!this.active) return;
    this.t += dt; this.stepT += dt;
    if (state !== 'playing') return;
    if (this.step === 0) {                                   // waiting for the first latch
      if (P.anchor) this.goto(1);
      else if (this.stepT > (CFG.TUT_LATCH_WAIT || 2.6)) this.demoLatch();
    } else if (this.step === 1) {                            // orbiting: teach charge -> 75%
      if (!P.anchor) { if (this.stepT > 0.4) this.goto(0); } // released too early: go back to hold
      else if (P.charge >= OD_T) { this.goto(2); if (this.demo) setTimeout(() => { if (TUT.active && TUT.step === 2 && TUT.demo) releaseTether(false); }, 420); }
      else if (this.demo && this.stepT > CFG.TUT_AUTO_RELEASE) releaseTether(false);   // demo never stalls
    } else if (this.step === 2) {                            // charged: waiting for the release
      if (!P.anchor) {
        if (P.od > 0) { this.demo = false; this.goto(3); }   // released in Overdrive -> done
        else this.goto(1);                                   // released early: try again
      } else if (this.demo && this.stepT > CFG.TUT_AUTO_RELEASE) releaseTether(false);
    } else if (this.step === 3) {                            // finished one full cycle
      if (this.stepT > 1.6) {
        this.stop(true);
        pop(P.x, P.y - 76, 'TUTORIAL COMPLETE \u2713', '#9dffb0', 15);
      }
    }
    if (this.t > CFG.TUT_DUR) { this.demo = false; this.stop(true); }   // never block a player who wants to just play
  },
  goto(s) { this.step = s; this.stepT = 0; },
  /* the ghost finger: gentle auto-latch if the player hasn't latched yet */
  demoLatch() {
    if (P.anchor || held) return;      // never hijack the ball while the player is actively holding
    if (!cfg || cfg.seq !== 0) return; // only on the first level's tutorial
    this.demo = true;
    const t = findAnchor();
    if (t) { latch(t, true); return; }
    const a = anchors.find(a => !a.dead && a.y < P.y - 20 && P.y - a.y < 520);
    if (a) { P.y = a.y + 150; P.vx = 0; P.vy = 0; latch(a, true); }
    else if (held) { P.buffer = BUFFER_T; }
  }
};

/* ---------- Core mechanics ---------- */
function findAnchor() {
  let best = null, bs = -1e9;
  const sp = Math.hypot(P.vx, P.vy);
  for (const a of anchors) {
    if (a.dead) continue;
    const dx = a.x - P.x, dy = a.y - P.y, d = Math.hypot(dx, dy);
    if (d > MAX_TETHER || d < 22) continue;
    if (a === lastAnchor && time - lastAnchorT < 0.3) continue;
    let sc = (1 - d / MAX_TETHER) * 40;                       // closeness
    sc += clamp((P.y - a.y) / MAX_TETHER, -1, 1) * 45;         // favour anchors ahead (above)
    if (sp > 40) {                                              // favour ~perpendicular approach (60-120deg)
      const cos = (P.vx * dx + P.vy * dy) / (sp * d);
      const ang = Math.acos(clamp(cos, -1, 1)) * 180 / Math.PI, off = Math.abs(ang - 90);
      sc += off <= 30 ? 40 : Math.max(0, 40 * (1 - (off - 30) / 60));
    }
    if (a === lastAnchor) sc -= 25;
    if (sc > bs) { bs = sc; best = a; }
  }
  return best;
}

function latch(a, silent) {
  const dx = P.x - a.x, dy = P.y - a.y, d = Math.max(Math.hypot(dx, dy), 30);
  const sp = Math.hypot(P.vx, P.vy);
  const cross = dx * P.vy - dy * P.vx;
  P.dir = Math.abs(cross) < 1 ? (P.x < a.x ? 1 : -1) : (cross > 0 ? 1 : -1);
  const tx = -dy / d * P.dir, ty = dx / d * P.dir;               // unit tangent in swing direction
  const vt = clamp(Math.max(Math.abs(P.vx * tx + P.vy * ty), sp * 0.75, 260), 0, MAX_ORBIT);
  P.vx = tx * vt; P.vy = ty * vt;
  P.anchor = a; P.R = d; P.Rt = clamp(d, 85, 135);
  P.charge = 0; P.pinged = false; P.buffer = 0;
  a.latched = true; a.crack = 0;
  if (TUT.active && TUT.demo && !silent) TUT.demo = false;   // player took over: stop demoing
  ringFx(a.x, a.y, a.type === 'fragile' ? '#ffb020' : a.type === 'moving' ? '#b45cff' : '#22e6ff', 60, 0.4);
  burst(a.x, a.y, 8, '#ffffff', 160, 0.35, 8);
  shake = Math.max(shake, 2.5);
  Snd.latch(); Snd.startHum(); if (!silent) Haptic.buzz('latch');
}

function releaseTether(forced) {
  const a = P.anchor; if (!a) return;
  const charged = P.charge >= OD_T;
  const m = charged ? 1.45 : 1.15;
  P.vx *= m; P.vy *= m;
  if (a.type === 'moving') P.vx += a.vx * 0.8;                   // inherit track momentum
  const sp = Math.hypot(P.vx, P.vy);
  if (sp > MAX_FLY) { P.vx *= MAX_FLY / sp; P.vy *= MAX_FLY / sp; }
  if (charged) {
    P.od = OD_TIME; combo++;
    const mm = mult(); peakMult = Math.max(peakMult, mm);
    if (mm > (save.peakCombo || 1)) { save.peakCombo = mm; }
    pop(P.x, P.y - 34, mm > 1 ? 'OVERDRIVE x' + mm : 'OVERDRIVE', '#ffe27a', 20);
    bumpCombo();
    ringFx(P.x, P.y, '#ffd24a', 90, 0.5);
    burst(P.x, P.y, 16, '#ffd24a', 380, 0.5, 9);
    shake = Math.max(shake, 5);
    Haptic.buzz('overdrive');
    if (mm >= 10) checkAchievements();           // 10x combo achievement
  } else {
    loseCombo(); P.od = 0;
    burst(P.x, P.y, 6, '#7ff0ff', 200, 0.3, 6);
  }
  P.anchor = null; P.charge = 0;
  lastAnchor = a; lastAnchorT = time;
  Snd.stopHum(); Snd.release(charged);
}

function loseCombo() { if (combo > 0) { combo = 0; pop(P.x, P.y - 30, 'COMBO LOST', '#ff8a9a', 15); bumpCombo(); Snd.comboLost(); } }
let comboEl = null;
function bumpCombo() { if (!comboEl) return; comboEl.classList.add('bump'); setTimeout(() => comboEl.classList.remove('bump'), 120); }

function smash(b) {
  b.alive = false;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const bits = Math.max(4, Math.round(CFG.GLASS_BITS * pm()));
  for (let i = 0; i < bits; i++) {
    if (parts.length > Q.profile.maxParts) break;
    parts.push({ x: b.x + Math.random() * b.w, y: cy + rand(-6, 6), vx: rand(-260, 260) + P.vx * 0.25, vy: rand(-320, 120) + P.vy * 0.25,
      life: rand(0.6, 1.1), max: 1.1, size: rand(4, 9), color: Math.random() < 0.5 ? '#cfeaff' : '#8fd0ff', kind: 'shard', rot: Math.random() * TAU, vr: rand(-12, 12), g: 520 });
  }
  burst(cx, cy, 10, '#ffffff', 280, 0.45, 12);
  ringFx(cx, cy, '#9fdcff', 100, 0.45);
  hitStop = HITSTOP; shake = Math.max(shake, 9); flash = 0.25; flashCol = '200,235,255';
  const pts = 500 * mult(); score += pts; pop(cx, cy - 14, '+' + pts, '#cfeaff', 24);
  Snd.shatter(); Haptic.buzz('smash');
  save.ach._stats.glass = (save.ach._stats.glass || 0) + 1;
  checkAchievements();
}

function collectGem(g) {
  g.got = true; const v = (1 + Math.floor(combo / 4)) * (cfg.bonus ? 2 : 1);
  runShards += v; score += 50 * mult();
  save.ach._stats.shards = (save.ach._stats.shards || 0) + v;
  burst(g.x, g.y, 8, '#ff6bd6', 180, 0.4, 6);
  pop(g.x, g.y - 10, '+' + v + ' \u25C6', '#ff8fe3', 14);
  Snd.shard(runShards);
  if (save.shards + runShards - banked >= 100) checkAchievements();
}

function bankRun() {
  const d = runShards - banked; if (d > 0) { save.shards += d; banked = runShards; }
  const sc = Math.floor(score);
  if (sc > save.best) { save.best = sc; save.newBest = true; }
  persist();
  checkAchievements();
}

function die(reason) {
  if (state !== 'playing') return;
  state = 'dead'; deadT = 0; gameOverShown = false; held = false;
  deathsThisLevel++;
  if (reason === 'laser' || reason === 'boss') laserHits++;      // no-hit star is void once hit
  Snd.stopHum(); Snd.death(); Haptic.buzz('death'); Portal.gameplayStop();
  burst(P.x, P.y, CFG.BURST_DEATH_A, curSkin().c1, 480, 0.9, 10);
  burst(P.x, P.y, CFG.BURST_DEATH_B, '#ffffff', 320, 0.7, 8);
  ringFx(P.x, P.y, '#ff4a6a', 120, 0.6);
  shake = CFG.SHAKE_MAX; flash = 0.6; flashCol = '255,40,70';
  P.anchor = null; P.trail = [];
  if (cfg.bonus) {                       // bonus rounds never cost a life
    pendingClear = true; pop(P.x, P.y - 30, 'BONUS OVER', '#ffd24a', 18);
  } else {
    lives = Math.max(0, lives - 1);
    if (lives > 0) pop(P.x, P.y - 30, '\u2665 ' + lives + ' LEFT', '#ff7a94', 20);
    else bankRun();
  }
}

function relocate(od) {
  let best = null, bd = 1e9;
  const want = P.bestY + 250;               // respawn just below the best height reached (never deep enough for the Void)
  for (const a of anchors) {
    if (a.dead) continue;
    const d = Math.abs(a.y - want);
    if (d < bd) { bd = d; best = a; }
  }
  if (best) { P.x = best.x; P.y = Math.min(best.y + 120, P.bestY + 480); } else { P.x = W / 2; P.y = P.bestY + 300; }
  P.vx = 0; P.vy = -380; P.anchor = null; P.charge = 0; P.od = od; P.buffer = 0; P.trail = [];
  P.bestY = Math.min(P.bestY, P.y);
  barriers = barriers.filter(b => Math.abs((b.kind === 'gate' ? b.y : b.y + b.h / 2) - P.y) > 260);
  voidY = Math.max(voidY, P.y + CFG.VOID_RESPAWN_GAP);
  lastAnchor = null; held = false;
  /* boss re-arms if we respawned below it */
  if (boss && !boss.passed) { boss.active = false; boss.cool = 0; }
  state = 'playing'; deadT = 0;
  camY = P.y - viewH() * 0.65;
  flash = 0.4; flashCol = '120,240,255';
  ringFx(P.x, P.y, '#22e6ff', 140, 0.6); burst(P.x, P.y, 24, '#ffd24a', 360, 0.6, 9);
  Snd.revive(); Portal.gameplayStart();
}

function respawn() {                      // lost a life, still have some left
  relocate(1.6);
  pop(P.x, P.y - 40, 'GO!', '#ffe27a', 20);
}

function revive() {                       // rewarded ad at game over: come back with 1 life
  revived = true; lives = 1;
  $('gameover').classList.add('hide');
  relocate(4);
  pop(P.x, P.y - 40, 'REVIVED - OVERDRIVE!', '#ffe27a', 18);
}

let finishT = 0;
function startFinish() {                  // crossing the line: short celebration, then the clear screen
  state = 'finish'; finishT = 0; held = false; P.anchor = null; P.charge = 0; P.od = 0;
  Snd.stopHum(); Snd.finishSwell();
  flash = 0.5; flashCol = '255,226,122';
  ringFx(P.x, P.y, '#ffe27a', 170, 0.8); burst(P.x, P.y, 40, '#ffe27a', 520, 0.9, 10);
  pop(W / 2, P.y - 90, 'FINISH!', '#ffe27a', 34);
}

function levelComplete() {
  if (state !== 'playing' && state !== 'dead' && state !== 'finish') return;
  const died = state === 'dead', wasBonus = cfg.bonus;
  state = 'clear'; held = false; P.anchor = null; P.charge = 0; pendingClear = false;
  Snd.stopHum(); Portal.gameplayStop(); Snd.levelClear();
  const got = runShards - levelShards0;
  let extra = 0, lifeBack = false;
  if (!wasBonus) { extra = 3 + cfg.n; runShards += extra; score += 1000 * cfg.n; }
  else if (!died && lives < MAX_LIVES) { lives++; lifeBack = true; }
  /* ---- stars (1..3, shown as part of the star rating) ----
     ★   = cleared the level
     ★★  = cleared with 2 lives left (lost at most one life)
     ★★✦ = NO-HIT bonus star: cleared without losing a life and without hitting a laser (the 3rd star is drawn as a diamond)
     Bonus round: 1 star for finishing it alive. */
  const noLifeLost = deathsThisLevel === 0;
  const noHit = !wasBonus && noLifeLost && laserHits === 0;
  let starsNow;
  if (wasBonus) starsNow = died ? 0 : 1;
  else if (noHit) starsNow = 3;
  else starsNow = clamp(lives, 1, 2);
  const prevStars = save.stars[seq] || 0;
  if (starsNow > prevStars) save.stars[seq] = starsNow;
  const unlockedNew = seq + 1 > (save.unlocked || 0);
  if (unlockedNew) {
    save.unlocked = seq + 1;
    save.newStage = seq + 1;                       // newest unlocked stage gets a "NEW" badge on the map
  }
  if (!wasBonus) {
    save.totalCleared = (save.totalCleared || 0) + 1;
    if (noHit) {
      save.ach._stats.noHit = (save.ach._stats.noHit || 0) + 1;
      save.noHit[seq] = 1;                         // remember the bonus star for the map stars row
      if (starsNow >= 3) save.ach._stats.perfect = (save.ach._stats.perfect || 0) + 1;
    }
  } else save.totalBonus = (save.totalBonus || 0) + 1;
  flash = 0.5; flashCol = wasBonus ? '255,210,80' : '120,240,255';
  burst(P.x, P.y, 30, wasBonus ? '#ffd24a' : '#7ff0ff', 420, 0.8, 9);
  bankRun();
  if (unlockedNew) {
    Haptic.buzz('star');
    /* a distinct jingle for the new stage, a beat after the level-clear sound */
    setTimeout(() => { if (state === 'clear') Snd.stageUnlock(); }, 650);
  }
  checkAchievements();
  /* --- fill the clear screen --- */
  const next = levelConfig(seq + 1);
  $('lcKicker').textContent = wasBonus ? (died ? 'BONUS ROUND OVER' : 'BONUS ROUND COMPLETE') : 'LEVEL CLEAR';
  $('lcTitle').textContent = wasBonus ? '+' + got + ' \u25C6' : 'LEVEL ' + cfg.n;
  $('lcScore').textContent = Math.floor(score).toLocaleString();
  $('lcShards').textContent = got + extra;
  $('lcLife').classList.toggle('hide', !lifeBack);
  $('lcStars').classList.toggle('hide', wasBonus);
  /* the third star is drawn as a diamond when it was earned as the no-hit bonus star */
  const totalNow = Math.max(starsNow, prevStars);
  const diamond = totalNow === 3 && !!save.noHit[seq] && !wasBonus;
  $('lcStars').innerHTML = [1, 2, 3].map(i => {
    if (i > totalNow) return '<span class="no">\u2605</span>';
    if (i === 3 && diamond) return '<span class="nh">\u2726</span>';
    return '\u2605';
  }).join('');
  $('lcNoHit').textContent = noHit ? '+1 NO-HIT STAR \u2014 flawless run'
    : (wasBonus ? '' : 'No-hit star: clear without losing a life');
  let h = ''; for (let i = 0; i < MAX_LIVES; i++) h += '<span class="' + (i < lives ? '' : 'off') + '">\u2665</span>';
  $('lcLives').innerHTML = h;
  $('lcNext').textContent = next.bonus ? 'NEXT: BONUS ROUND - 2x shards, no hazards' : 'NEXT: LEVEL ' + next.n + (next.boss ? ' - BOSS GATE!' : ' - ' + next.theme.name.toLowerCase());
  $('btnNext').textContent = next.bonus ? 'BONUS ROUND' : 'NEXT LEVEL';
  if (noHit) setTimeout(() => { if (state === 'clear') Snd.starEarn(); }, 1050);
  $('levelclear').classList.remove('hide');
}

function circleRect(cx, cy, r, rx, ry, rw, rh) {
  const nx = Math.max(rx, Math.min(cx, rx + rw)), ny = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - nx, dy = cy - ny; return dx * dx + dy * dy < r * r;
}

/* ---------- Simulation step ---------- */
function step(dt) {
  time += dt;
  TUT.update(dt);                       // first-time tutorial watches what the player does
  if (cfg.bonus) { bonusLeft -= dt; if (bonusLeft <= 0) { bonusLeft = 0; levelComplete(); return; } }
  const alt = -P.bestY;
  const prog = cfg.bonus ? 0 : clamp(alt / cfg.goal, 0, 1);
  voidY -= (cfg.bonus ? CFG.VOID_BONUS_SPEED : CFG.VOID_SPEED + Math.min(CFG.VOID_LEVEL_CAP, cfg.n * CFG.VOID_PER_LEVEL) + prog * (CFG.VOID_PROG + Math.min(CFG.VOID_PROG_CAP, cfg.n * CFG.VOID_PROG_LEVEL))) * dt;
  voidY = Math.min(voidY, P.bestY + CFG.VOID_GAP);

  /* moving anchors / gates */
  for (const a of anchors) {
    if (a.type === 'moving') {
      const nx = a.baseX + Math.sin(time * a.spd + a.phase) * a.amp;
      a.dx = nx - a.x; a.vx = a.dx / dt; a.x = nx;
    }
  }
  for (const b of barriers) if (b.kind === 'gate' && b.amp) b.cx = b.baseCx + Math.sin(time * b.spd + b.ph) * b.amp;
  updateBoss(dt);

  const a = P.anchor;
  if (a) {
    // ---- Tethered: pendulum / orbital constraint ----
    if (a.type === 'moving') P.x += a.dx;
    P.vy += G_SWING * dt;
    P.x += P.vx * dt; P.y += P.vy * dt;
    P.R += (P.Rt - P.R) * Math.min(1, 6 * dt);                   // reel rope in
    const dx = P.x - a.x, dy = P.y - a.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
    P.x = a.x + nx * P.R; P.y = a.y + ny * P.R;                  // snap to rope length
    const tx = -ny, ty = nx;
    let vt = P.vx * tx + P.vy * ty;                              // keep tangential only (drop radial)
    vt *= Math.pow(ORBIT_BOOST, 60 * dt);                        // gentle rotational boost
    let sg = vt >= 0 ? 1 : -1, sp = Math.abs(vt);
    if (sp < 1) sg = P.dir;
    sp = clamp(sp, MIN_ORBIT, MAX_ORBIT); P.dir = sg;
    P.vx = tx * sp * sg; P.vy = ty * sp * sg;

    P.charge = Math.min(1, P.charge + CHARGE_RATE * dt);
    Snd.setHum(P.charge);
    if (!P.pinged && P.charge >= OD_T) {
      P.pinged = true; Snd.ready(); ringFx(P.x, P.y, '#ffd24a', 60, 0.35); pop(P.x, P.y - 34, 'RELEASE!', '#ffe27a', 16);
    }
    if (a.type === 'fragile') {
      a.crack += dt;
      if (Math.random() < 0.15) Snd.crack();
      if (a.crack >= FRAGILE_T) {
        a.dead = true;
        burst(a.x, a.y, 26, '#ffb020', 420, 0.7, 9); burst(a.x, a.y, 10, '#ffffff', 300, 0.4, 8);
        ringFx(a.x, a.y, '#ffb020', 110, 0.5); shake = Math.max(shake, 8); Snd.boom();
        releaseTether(true);
      }
    }
  } else {
    // ---- Free flight ----
    P.vy += G_FREE * dt;
    P.x += P.vx * dt; P.y += P.vy * dt;
    const sp = Math.hypot(P.vx, P.vy);
    if (sp > MAX_FLY * 1.15) { P.vx *= MAX_FLY * 1.15 / sp; P.vy *= MAX_FLY * 1.15 / sp; }
    // soft side rails
    if (P.x < P.r) { P.x = P.r; if (P.vx < -100) wallHit(); P.vx = Math.abs(P.vx) * 0.7; }
    else if (P.x > W - P.r) { P.x = W - P.r; if (P.vx > 100) wallHit(); P.vx = -Math.abs(P.vx) * 0.7; }
    if (P.od > 0) {
      P.od -= dt;
      if (P.od <= 0) { P.od = 0; Snd.stopSus('od'); loseCombo(); }
      else if (!Snd.sus.od) Snd.startSus('od');         // sustained Overdrive drone, built once per burst
    }
    // input buffer + auto-latch
    if (held && P.buffer > 0) {
      P.buffer -= dt;
      const t = findAnchor(); if (t) latch(t);
    }
  }

  // altitude score
  if (P.y < P.bestY) { score += (P.bestY - P.y) * 0.1 * mult(); P.bestY = P.y; }
  if (!cfg.bonus && -P.bestY >= cfg.goal) { startFinish(); return; }
  for (const id in featAlt) {
    if (featShown[id] || -P.bestY < featAlt[id] - 450) continue;
    featShown[id] = 1;
    if (!save.seen[id]) { save.seen[id] = 1; persist(); pop(P.x, P.y - 70, FEATURES.find(f => f.id === id).msg, '#ffe27a', 14); }
  }

  // boss gate collision (a pass costs shards, not lives; brief invulnerability so one pass = one hit)
  if (boss && boss.active && !boss.passed && boss.cool <= 0 && bossHitTest(P.x, P.y, P.r * 0.8)) {
    boss.cool = CFG.BOSS_COOL; boss.hitT = 0.3;
    const loss = Math.min(CFG.BOSS_DMG, runShards);
    if (loss > 0) runShards -= loss;
    loseCombo();
    pop(P.x, P.y - 40, 'ZAP! -' + (loss || 0) + ' \u25C6', '#ff8a9a', 18);
    shake = Math.max(shake, 10); flash = 0.35; flashCol = '255,60,90';
    burst(P.x, P.y, 14, '#ff4a6a', 320, 0.5, 8);
    Snd.bossHit(); Haptic.buzz('smash');
  }

  // collisions
  const smashing = P.od > 0 || (P.anchor && P.charge >= OD_T);
  const pr = P.r * 0.8;
  for (const b of barriers) {
    if (b.kind === 'glass') {
      if (!b.alive) continue;
      if (circleRect(P.x, P.y, P.r, b.x + 2, b.y + 2, b.w - 4, b.h - 4)) {
        if (smashing) smash(b); else { die('glass'); return; }
      }
    } else {
      const L = b.cx - b.gap / 2, R = b.cx + b.gap / 2;
      if (circleRect(P.x, P.y, pr, -3000, b.y - 5, L + 3000, 10) || circleRect(P.x, P.y, pr, R, b.y - 5, W + 3000 - R, 10)) { die('laser'); return; }
    }
  }
  const magnet = P.od > 0 ? 70 : 28;
  for (const g of gems) {
    if (g.got) continue;
    const dx = g.x - P.x, dy = g.y - P.y, d2 = dx * dx + dy * dy;
    if (d2 < magnet * magnet) collectGem(g);
  }
  if (P.y + P.r > voidY) { die('void'); return; }
}

function wallHit() {
  wallFlash = 1; shake = Math.max(shake, 3); Snd.wall(); Snd.clink();
  burst(P.x, P.y, 6, '#8fa8ff', 160, 0.3, 5);
  loseCombo();
}

/* ---------- Per-frame effects & housekeeping ---------- */
function pushTrail() {
  P.trail.push({ x: P.x, y: P.y, t: time, jx: rand(-9, 9), jy: rand(-9, 9) });
  while (P.trail.length && time - P.trail[0].t > CFG.TRAIL_LEN) P.trail.shift();
}
function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt;
    if (p.life <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.rot += p.vr * dt;
    if (p.kind !== 'shard') { const d = Math.pow(0.15, dt); p.vx *= d; p.vy *= d; }
  }
  for (let i = pops.length - 1; i >= 0; i--) {
    const p = pops[i]; p.life -= dt; p.y -= 38 * dt;
    if (p.life <= 0) pops.splice(i, 1);
  }
}
function updateFx(dt) {
  updateParts(dt);
  pushTrail();
  P.target = (!P.anchor && state === 'playing') ? findAnchor() : null;
  const sk = curSkin();
  const fxMul = Q.profile.particleMul;
  if (sk.id === 'solar' && state === 'playing' && Math.hypot(P.vx, P.vy) > 120 && Math.random() < 0.7 * fxMul && parts.length < Q.profile.maxParts) {
    parts.push({ x: P.x + rand(-4, 4), y: P.y + rand(-4, 4), vx: rand(-40, 40) - P.vx * 0.1, vy: rand(-40, 40) - P.vy * 0.1, life: 0.5, max: 0.5, size: rand(3, 6), color: Math.random() < 0.5 ? '#ff7a1a' : '#ffe066', kind: 'spark', rot: 0, vr: 0, g: 80 });
  }
  if (P.od > 0 && Math.random() < 0.6 * fxMul && parts.length < Q.profile.maxParts) parts.push({ x: P.x + rand(-5, 5), y: P.y + rand(-5, 5), vx: rand(-30, 30), vy: rand(-30, 30), life: 0.4, max: 0.4, size: rand(3, 6), color: '#ffd24a', kind: 'spark', rot: 0, vr: 0, g: 0 });
  // cleanup
  if (anchors.length > 40 || barriers.length > 30 || gems.length > 60) {
    const lim = voidY + 500;
    anchors = anchors.filter(a => !a.dead && a.y < lim);
    barriers = barriers.filter(b => (b.kind === 'gate' ? b.y : b.y + b.h) < lim && (b.kind !== 'glass' || b.alive));
    gems = gems.filter(g => !g.got && g.y < lim);
  } else {
    anchors = anchors.filter(a => !a.dead);
  }
}
function updateCamera(dt, snap) {
  const sp = Math.hypot(P.vx, P.vy);
  const tz = 1 - 0.15 * clamp((sp - 320) / 480, 0, 1);
  zoom += (tz - zoom) * (snap ? 1 : Math.min(1, dt * 2.2));
  const target = P.y - viewH() * 0.65;
  camY += (target - camY) * (snap ? 1 : Math.min(1, dt * 9));
  generate(camY - 700);
  /* music intensity follows level progress (0 at start, 1 near the finish) + a little heat from the live combo */
  const prog = cfg.bonus ? Math.min(1, 1 - bonusLeft / Math.max(1, cfg.time)) * 0.6 : clamp(-P.bestY / Math.max(1, cfg.goal), 0, 1);
  const heat = state === 'playing' ? Math.min(0.12, combo * 0.015) : 0;
  Snd.setIntensity(state === 'playing' ? clamp(prog * 0.92 + heat, 0, 1) : 0);
}
