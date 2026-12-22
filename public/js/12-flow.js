'use strict';
/* ======================================================================
   12. FLOW  (level start, game over, pause, main loop, input, boot)
   ====================================================================== */
function buildLevel() {
  /* every layout is fixed: daily challenge by date, levels by level number, bonus rounds by stage */
  if (cfg.free) freeReset();
  genRng = mulberry32(cfg.daily || cfg.free ? cfg.seed : hashStr('pulse-anchor:' + (cfg.bonus ? 'bonus:' + cfg.seq : 'level:' + cfg.n)));
  zones = []; wells = []; wellInit(); portals = []; portalInit(); switches = []; switchInit(); twistInit(); lv = { peak: 1, shards: 0, glass: 0, od: 0, voidEsc: 0, skim: 0, done: false, first: false };
  slowT = 0; nearT = 99; voidScare = false; heartT = 0; stretchShown = false; tierShown = false;
  featAlt = {}; featShown = {}; segCount = 0; mode = 'normal'; modeLeft = 0;
  anchors = []; barriers = []; gems = []; partN = 0; popN = 0; anchorDied = false;
  time = 0; shake = 0; hitStop = 0; flash = 0; combo = 0; held = false; awaitPress = false;
  deathsThisLevel = 0; laserHits = 0; attemptStat = false;
  lastAnchor = null; lastAnchorT = -9; zoom = 1; pendingClear = false;
  Object.assign(P, { x: W / 2, y: 0, vx: 0, vy: -480, anchor: null, charge: 0, od: 0, buffer: 0, bestY: 0, target: null, dir: 1, pinged: false }); trailClear();
  voidY = CFG.VOID_START;
  teachQ = cfg.bonus || cfg.daily || cfg.free || beatsOn() ? [] : introducedAt(cfg.n).filter(id => id !== 'well' && id !== 'portal' && id !== 'switch' && id !== 'fog' && id !== 'gale').flatMap(id => [id, id]);   // the intro well / portal / switch / fog / gale levels have their real thing and the banner, no teaching stretch (the shrink intro keeps one: two safe practice anchors)
  addAnchor(W / 2 + 70, -170, 'std'); addAnchor(W / 2 - 70, -380, 'std');
  addGem(W / 2 - 10, -280);
  genY = -380; lastGenX = W / 2 - 70;
  { const swp = switchPlan(); if (swp && swp.first && !beatsOn()) switchFirst(swp); }   // switch intro: the switch on the first anchor's orbit, the wall above it
  twistIntro = twistOn() ? introducedAt(cfg.n).filter(id => id === 'shrink' || id === 'fog' || id === 'gale') : [];   // Ascent 2: which twist this level introduces (none on every other level)
  if (twistIntro.includes('fog')) featAlt.fog = 365;                                                                    // fog intro: the NEW banner shows at once
  camY = P.y - viewH() * 0.65;
  spawnBoss();                    // boss gate (if this is a boss level) lives in a safe pocket near the finish
  beatInit();                     // levels 1-50 with a script: the beat grid (08b-beats.js); a no-op for daily, bonus, Free
  generate(camY - 700);
  bonusLeft = cfg.bonus ? cfg.time : 0;
  levelShards0 = runShards;
  refBest = 0; heightPassed = true;                 // no best-height marker any more (the saved heights stay in the save file)
}
function startLevel() {
  cfg = seq === FREE.SEQ ? freeConfig() : seq < 0 ? dailyConfig() : levelConfig(seq);
  if (!cfg.bonus && !cfg.daily && !cfg.free && cfg.n > (save.bestLevel || 1)) { save.bestLevel = cfg.n; persist(); }
  buildLevel(); updateSide();
  $('levelclear').classList.add('hide');
  state = 'playing'; Portal.gameplayStart(); Snd.levelStart();
  { const noMap = !!(cfg.free || cfg.daily); $('btnQuit').classList.toggle('hide', noMap); $('pausePair2').classList.toggle('one', noMap); }
  if (cfg.free) {
    pop(W / 2, -300, 'FREE MODE', '#7ff0ff', 30, true); pop(W / 2, -262, 'ONE ENDLESS CLIMB', '#dff7ff', 13, true);
    hc.lives = hc.lbl = hc.lw = hc.goal = hc.gp = null; return;
  }
  pop(W / 2, -300, cfg.bonus ? 'BONUS ROUND' : cfg.daily ? 'DAILY CHALLENGE' : 'LEVEL ' + cfg.n, cfg.bonus ? '#ffd24a' : cfg.daily ? '#ffe27a' : '#7ff0ff', cfg.daily ? 24 : 30, true);
  if (!TUT.active) pop(W / 2, -262, cfg.bonus ? 'COLLECT {shard}  2x SHARDS' : 'REACH ' + (cfg.goal / 10).toLocaleString() + ' m', '#dff7ff', 13, true);
  if (!cfg.bonus && !TUT.active) pop(W / 2, -230, (!cfg.daily && cfg.n >= CFG.ASCENT2_FROM ? 'ASCENT 2 \u00B7 ' : '') + cfg.theme.name + (cfg.boss ? ' \u00B7 BOSS GATE' : ''), cfg.theme.accent, 13, true);
  if (TUT.active) { /* tutorial: just the level name, the caption does the teaching */ }
  else if (cfg.task) pop(W / 2, -204, '{target} GOAL: ' + cfg.task.text.toUpperCase(), '#9dffb0', 12, true);
  else if (cfg.daily) pop(W / 2, -204, 'SAME LAYOUT ALL DAY', '#9dffb0', 12, true);
  hc.lives = hc.lbl = hc.lw = hc.goal = hc.gp = null;
}
/* a returning player has finished the tutorial or already scored / cleared something (existing save fields only) */
const isReturning = () => !!(save.tutDone || save.best > 0 || (save.unlocked || 0) > 0);
/* every new run goes through a commercial break first (07-audio.js); nextStage does the same (Resume has no ad: the player is mid-run) */
function startRun(i, forceTut) { Portal.commercial(() => beginRun(i, forceTut)); }
function beginRun(i, forceTut) {
  Snd.init(); Anim.skip();
  Portal.cancelAd();
  ['menu', 'map', 'gameover', 'pause', 'levelclear', 'settings', 'achievements', 'daily', 'levelstats', 'finish'].forEach(id => $(id).classList.add('hide'));
  el.hud.classList.remove('hide');
  score = 0; peakMult = 1; runShards = 0; banked = 0; revived = false; lives = i === FREE.SEQ ? 1 : MAX_LIVES; seq = i;
  save.newBest = false;
  if (i === -1) { dailyRec().plays++; persist(); }
  /* first-time tutorial: only on a fresh save's first play of level 1, or when forced from settings */
  TUT.stop(false);
  TUT.replay = !!forceTut; TUT.ended = false;
  if (forceTut || (i === 0 && !isReturning())) TUT.start();
  startLevel();
  hc.score = hc.combo = hc.shards = hc.best = hc.od = -1;
}
function nextStage() {
  if (state !== 'clear') return;
  TUT.replay = false;
  if (TUT.ended && !(save.unlocked > 0)) { TUT.ended = false; startRun(0); return; }   // level 1 not cleared yet
  if (cfg.daily) { replayLevel(); return; }         // daily challenge: play the same layout again
  if (seq >= TOTAL_STAGES - 1) { bankRun(); openMap(); return; }   // after level 50 there is nothing next
  Portal.commercial(() => {
    lives = MAX_LIVES;                               // every level starts with full hearts: lives lost in the last level never carry over
    seq++; startLevel();
  });
}
/* Replay level: the same level again, same layout (every layout comes from the level number or the date, so nothing has to be remembered).
   It is a brand-new run: score 0, full lives, runShards = banked = 0. Nothing from the finished run can be paid twice:
   - shards: the clear already banked them; bankRun() only ever banks the difference (runShards - banked), so calling it here adds 0
   - stars: levelComplete() only raises save.stars[seq], never lowers it
   - level goal: paid only while save.goals[seq] is unset, so a replay never pays it again */
function replayLevel() {
  if (state !== 'clear') return;
  bankRun();
  startRun(seq);
}

function toMenu() {
  noteAttempt(false, 'quit');             // play log: an attempt abandoned mid-run (no-op once it already has its record)
  awaitPress = false; Snd.stopHum(); Portal.gameplayStop(); Snd.setIntensity(0); state = 'menu';
  el.hud.classList.add('hide'); el.blockHint.classList.add('hide'); document.body.classList.remove('free');
  closeAllOverlays(['menu']);
  $('menu').classList.remove('hide');
  refreshMenu(); initMenuDemo();
}
const TIPS = [
  'Release above 75% charge to enter Overdrive and smash glass walls.',
  'Amber anchors explode 1.2s after latching \u2014 release early and keep the rhythm.',
  'Purple anchors add their sideways speed to your launch.',
  'Chain Overdrive releases to build your combo up to x10.',
  'Red lasers never break. Swing wide and thread the gap.',
  'Hold early: while your finger is down the game keeps searching for an anchor, so you never need to time it.',
  'Skim a laser or climb away from the Void for a CLOSE CALL: bonus points and a burst of slow motion.',
  'Every level has a small goal. Finish it once for bonus shards, then chase it again on replays.',
  'Green boost anchors charge faster and launch you harder.',
  'Wind zones push you sideways in free flight. Lean into it or fight it.',
  'The daily challenge uses the same layout all day: one score to beat.',
  'Hanging around is dangerous \u2014 the Void keeps rising.',
  'Boss gates hit you with one beam: watch the gap and swing through it.',
  'Clear a level without losing a life for a bonus NO-HIT star.'
];
function showGameOver() {
  gameOverShown = true;
  noteAttempt(false, lastDeath);          // play log: the attempt ended here (a revive takes it back out)
  Anim.skip();
  Anim.count($('goScore'), Math.floor(score), 800, 200);
  const fr = !!cfg.free;
  $('goBest').textContent = save.freeBest.toLocaleString();
  $('goTBest').classList.toggle('hide', !fr); $('goTiles').classList.toggle('n3', !fr);   // best score: Free mode only
  $('goCause').classList.toggle('hide', !fr); $('goCause').textContent = DEATH_WHY[lastDeath] || 'CRASHED';
  $('goTHeight').classList.toggle('hide', !fr); $('goHeight').textContent = Math.max(0, Math.floor(-P.bestY / 10)).toLocaleString();
  $('goTLevel').classList.toggle('hide', fr);
  { const noMap = !!(fr || cfg.daily); $('btnMenu').classList.toggle('hide', noMap); $('goPair').classList.toggle('one', noMap); }    // Free and Daily have no level map: Home only
  $('reviveSub').textContent = fr ? 'Back at your last anchor \u00B7 once per run' : 'Back with 1 life \u00B7 once per run';
  Anim.count($('goShards'), runShards, 600, 350, v => String(Math.round(v)));
  $('goCombo').textContent = 'x' + peakMult;
  $('goLevel').textContent = cfg.n;
  $('goNew').classList.toggle('hide', !(fr && save.newBest));
  $('btnRevive').classList.toggle('hide', revived || !Portal.hasRewarded());   // no ad SDK -> no button
  $('btnRevive').disabled = false;
  $('goTip').textContent = 'TIP: ' + TIPS[Math.floor(Math.random() * TIPS.length)];
  const gd = $('goDaily');
  if (cfg.daily) { const dr = dailyRec(cfg.dailyKey); gd.textContent = 'DAILY CHALLENGE'; gd.classList.remove('hide'); }
  else gd.classList.add('hide');
  $('gameover').classList.remove('hide');
}
function setPause(p, auto) {
  if (p && state === 'playing') {
    spaceResumed = false;
    heldAtPause = auto ? null : { ptr: [...pointers], space: spaceDown };   // a press that is still down on resume carries on (not after a focus loss)
    /* a pause forgets every press WITHOUT launching the ball: it stays on its anchor, and nothing that was
       down when the game stopped (finger, mouse button, Space) can count as a press or release later */
    state = 'paused'; dropInput(); awaitPress = false; recordHeight(); Snd.stopHum(); Portal.gameplayStop(); $('pause').classList.remove('hide');
    $('pauseLvl').textContent = cfg.free ? 'FREE MODE' : cfg.daily ? 'DAILY CHALLENGE' : cfg.bonus ? 'BONUS ROUND' : 'LEVEL ' + cfg.n; disarmLeave();
    Snd.setMusicPaused(true);
  } else if (!p && state === 'paused') {
    state = 'playing'; dropInput(); $('pause').classList.add('hide'); Portal.gameplayStart(); lastTs = performance.now(); disarmLeave();
    Snd.setMusicPaused(false);
    /* resumed on an anchor: keep the ball there and freeze the world until the player's next fresh press
       (see pressInput), so it never carries on without them. A ball in free flight just carries on. */
    awaitPress = !!P.anchor;
    /* paused with the mouse / Space still held (P or Esc): when it is still held on resume, that hold carries on at once */
    if (heldAtPause) {
      const ids = heldAtPause.ptr.filter(id => physDown.has(id)), sp = heldAtPause.space && physSpace;
      if ((ids.length || sp) && pressInput()) { ids.forEach(id => pointers.add(id)); if (sp) spaceDown = true; }
    }
    heldAtPause = null;
  }
}

/* ---------- Menu demo ---------- */
const demoA = { x: W / 2, y: 0, type: 'std', r: 13, seed: 1, latched: false, dead: false, crack: 0, baseX: W / 2, amp: 0, vx: 0, dx: 0 };
let demoAng = 0;
function initMenuDemo() {
  anchors = [demoA]; barriers = []; gems = []; partN = 0; popN = 0; P.anchor = null; trailClear(); P.od = 0; P.charge = 0; P.vx = 0; P.vy = 0; P.target = null;
  zoom = 1; camY = 0; hitStop = 0; shake = 0; flash = 0; boss = null;
}
function menuDemo(dt) {
  time += dt; demoAng += dt * 2.4; camY = 0; zoom = 1;
  demoA.y = viewH() * 0.3;
  P.x = demoA.x + Math.cos(demoAng) * 130; P.y = demoA.y + Math.sin(demoAng) * 130;
  P.vx = -Math.sin(demoAng) * 300; P.vy = Math.cos(demoAng) * 300;
  pushTrail(); updateParts(dt);
}

/* ---------- Feel: graze tick + spark, short death hit-stop (these only READ positions and state) ---------- */
const grazed = new WeakSet();                       // a hazard grazes at most once
let grazeLast = 0, deadHold = 0, deadHeld = false;
const GRAZE_PX = 25, GRAZE_GAP = 340;               // within about 25 px of a hazard, at most 3 per second
function grazeScan() {
  const now = performance.now();
  if (cfg.bonus || now - grazeLast < GRAZE_GAP || nearT < 0.5) return;       // nearT: the big near-miss reward just fired
  const pr = P.r * 0.8;
  for (const b of barriers) {
    if (b.safe || b.kind === 'glass' || grazed.has(b)) continue;
    let gap;                                         // free distance between the ball's hit circle and the hazard (0 = touching)
    if (b.kind === 'spinner') {
      if (!laserLive(b) || Math.abs(P.y - b.cy) > b.len + 60) continue;
      const ca = Math.cos(b.ang) * b.len, sa = Math.sin(b.ang) * b.len;
      gap = distSeg(P.x, P.y, b.cx - ca, b.cy - sa, b.cx + ca, b.cy + sa) - (pr + 4);
    } else if (b.kind === 'mine') {
      if (b.alive === false || Math.abs(P.y - b.cy) > 80) continue;
      gap = Math.hypot(P.x - b.cx, P.y - b.cy) - (pr + b.r - 2);
    } else {
      if (!laserLive(b) || (b.gid !== undefined && barrierOff(b)) || Math.abs(P.y - b.y) > 60) continue;
      const L = b.cx - b.gap / 2, R = b.cx + b.gap / 2;
      const dxs = (P.x <= L || P.x >= R) ? 0 : Math.min(P.x - L, R - P.x);
      gap = Math.hypot(dxs, Math.max(0, Math.abs(P.y - b.y) - 5)) - pr;
    }
    if (gap > 0 && gap < GRAZE_PX) {
      grazed.add(b); grazeLast = now;
      Snd.graze();                                   // respects the sound setting and mute
      if (!prefersReducedMotion) burst(P.x, P.y, 3, '#ffffff', 200, 0.25, 4);     // one small spark (pool-capped by burst)
      return;
    }
  }
}

/* ---------- Main loop ---------- */
function frame(ts) {
  requestAnimationFrame(frame);
  let dtMs = ts - lastTs, dt = dtMs / 1000; lastTs = ts;
  if (!(dt > 0)) { dt = 0.016; dtMs = 16; } dt = Math.min(dt, 0.05); dtMs = Math.min(dtMs, 250);

  qualityMeasure(dtMs);           // auto-detects slow devices once, then never again
  Q.glow += ((Q.isLow() ? 0.7 : 1) - Q.glow) * Math.min(1, dt * 2.5);   // smooth glow fade on quality change
  Debug.tick(dtMs);               // no-op unless ?debug=1

  if (state === 'playing') {
    if (awaitPress) { /* resumed on an anchor: frozen until the next press */ }
    else if (hitStop > 0) hitStop -= dt;
    else {
      /* near-miss slow motion: ease down fast, ease back up over the last 0.18 s */
      let ts = 1;
      if (slowT > 0) { ts = CFG.SLOWMO_SCALE + (1 - CFG.SLOWMO_SCALE) * (1 - Math.min(1, slowT / 0.18)); slowT = Math.max(0, slowT - dt); }
      const sdtAll = dt * ts, n = Math.ceil(sdtAll / 0.0167), sdt = sdtAll / n;
      for (let i = 0; i < n && state === 'playing'; i++) step(sdt);
      if (state === 'playing') updateFx(sdtAll);
      if (state === 'playing') grazeScan();
      updateCamera(dt, false);
    }
  } else if (state === 'dead') {
    if (deadT > 0) deadHeld = false;
    else if (!deadHeld) { deadHeld = true; deadHold = prefersReducedMotion ? 0 : 0.08; }   // 80 ms hit-stop on the frame of death (none under reduced motion)
    if (deadHold > 0) deadHold -= dt;
    else { deadT += dt; time += dt * 0.3; updateParts(dt * 0.5); updateCamera(dt, false); }
    if (deadT > 0.85 && $('adOverlay').classList.contains('hide')) {
      if (pendingClear) levelComplete();
      else if (lives > 0) respawn();
      else if (!gameOverShown) showGameOver();
    }
  } else if (state === 'finish') {
    finishT += dt; time += dt * 0.5;
    P.x = clamp(P.x + P.vx * dt * 0.3, 20, W - 20); P.y += P.vy * dt * 0.3; P.vy += G_FREE * dt * 0.1;
    if (Math.random() < dt * 9) {
      const fx = rand(60, W - 60), fy = P.y - rand(60, 320), c = ['#ffe27a', '#7ff0ff', '#ff8fe3', '#9dff9d'][Math.floor(Math.random() * 4)];
      burst(fx, fy, 22, c, 360, 0.8, 8); ringFx(fx, fy, c, 80, 0.5); Snd.shard(6);
    }
    updateParts(dt); pushTrail(); updateCamera(dt, false);
    if (finishT > 1.6) levelComplete();
  } else if (state === 'clear') {
    time += dt * 0.3; updateParts(dt * 0.5);
  } else if (state === 'menu' || state === 'map') {
    if (shopIsOpen()) shopDemo(dt); else menuDemo(dt);
  }
  shake *= Math.exp(-dt * 40); if (shake < 0.1) shake = 0;     // every shake is over in about 120 ms (the biggest one, 16, ends at 127 ms)
  flash = Math.max(0, flash - dt * 1.8);
  wallFlash = Math.max(0, wallFlash - dt * 3);
  render();
  if (state === 'playing' || state === 'paused' || state === 'dead' || state === 'clear' || state === 'finish') updateHUD();
}

/* ---------- Input ---------- */
/* Only presses the game actually counted (while 'playing') are tracked, so only they can count as a release later.
   That keeps the Pause / Resume button taps, and anything held across a pause, out of the game's input. */
const pointers = new Set();      // ids of counted pointers (finger / mouse) currently down
const physDown = new Set();      // every pointer physically down right now, whatever it pressed
let physSpace = false, heldAtPause = null, spaceResumed = false;   // spaceResumed: the game was resumed by Space, which may still be held
window.addEventListener('pointerdown', e => { physDown.add(e.pointerId); if (heldAtPause) heldAtPause.ptr = heldAtPause.ptr.filter(id => id !== e.pointerId); }, true);   // a new press while paused is not a carried-over one
['pointerup', 'pointercancel'].forEach(t => window.addEventListener(t, e => physDown.delete(e.pointerId), true));
window.addEventListener('keydown', e => { if (e.code !== 'Space') return; physSpace = true; if (!e.repeat && heldAtPause) heldAtPause.space = false; }, true);
window.addEventListener('keyup', e => { if (e.code === 'Space') physSpace = false; }, true);
let spaceDown = false;           // a counted Space press is currently down
function pressInput() {
  Snd.init();
  if (state !== 'playing') return false;
  held = true; P.buffer = BUFFER_T;
  if (awaitPress) {              // first fresh press after resuming on an anchor: the swing carries on from here
    awaitPress = false;
    if (P.anchor) { Snd.startHum(); Snd.setHum(P.charge); }
  }
  return true;
}
function releaseInput() {
  held = false;
  if (state === 'playing' && P.anchor) releaseTether(false);
}
/* forget every press without launching anything (pause, resume, tab switch, focus loss) */
function dropInput() { held = false; pointers.clear(); spaceDown = false; }
/* a lift only counts if it belongs to a press we counted, and only when nothing else is still down */
function liftPointer(e) { if (pointers.delete(e.pointerId) && !pointers.size && !spaceDown) releaseInput(); }
/* tab switch / focus loss: pause FIRST (the ball stays on its anchor), then forget the input */
function suspendInput() { if (state === 'playing') setPause(true, true); dropInput(); }
/* While an ad is up nothing gets through. These window-capture listeners run before every button and canvas handler. */
['pointerdown', 'click'].forEach(type => window.addEventListener(type, e => {
  if (Portal.adActive) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true));
['pointerdown', 'keydown'].forEach(type => window.addEventListener(type, () => Portal.firstPress(), true));
canvas.addEventListener('pointerdown', e => { e.preventDefault(); if (pressInput()) pointers.add(e.pointerId); });
window.addEventListener('pointerup', liftPointer);
window.addEventListener('pointercancel', liftPointer);
canvas.addEventListener('contextmenu', e => e.preventDefault());
/* phones: a long hold must stay a hold. Stop the browser's own long-press and double-tap
   gestures (iOS magnifier, callout), which can cancel the touch part-way through */
['touchstart', 'touchend'].forEach(type => canvas.addEventListener(type, e => e.preventDefault(), { passive: false }));
/* if a finger-lift was ever missed, a stale pointer would block release; no fingers down clears it */
['touchend', 'touchcancel'].forEach(type => window.addEventListener(type, e => {
  if (e.touches.length === 0 && pointers.size) { pointers.clear(); releaseInput(); }
}));
/* mobile browsers only unlock or resume audio when a finger lifts, not when it goes down */
['pointerup', 'touchend'].forEach(type => window.addEventListener(type, () => { if (Snd.ctx) Snd.init(); }, true));
/* touch never scrolls or zooms the page outside the scrollable overlays */
document.addEventListener('touchmove', e => {
  const t = e.target;
  if (t && t.closest && t.closest('.overlay, #mapScroll')) return;    // overlays handle their own pan-y scrolling
  e.preventDefault();
}, { passive: false });
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());

function anyModalOpen() {
  return ['settings', 'achievements', 'daily', 'adOverlay'].some(id => !$(id).classList.contains('hide'));
}
window.addEventListener('keydown', e => {
  if (Portal.adActive) { e.preventDefault(); return; }
  if (e.code === 'Space') {
    e.preventDefault(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (e.repeat) {                           // Space was pressed to resume and is still held: that hold starts the swing
      if (spaceResumed && state === 'playing' && !spaceDown && pressInput()) spaceDown = true;
      return;
    }
    if (!$('adOverlay').classList.contains('hide')) return;
    if (!$('levelstats').classList.contains('hide')) { closeLevelStats(); return; }
    if (!$('daily').classList.contains('hide')) { closeDaily(); return; }
    if (!$('settings').classList.contains('hide')) { closeSettings(); return; }
    if (!$('shop').classList.contains('hide')) { closeShop(); return; }
    if (!$('achievements').classList.contains('hide')) { closeAchievements(); return; }
    if (state === 'playing') { if (pressInput()) spaceDown = true; }
    else if (state === 'menu') openMap();
    else if ((state === 'dead' || state === 'clear') && Anim.busy()) Anim.skip();      // first Space finishes the count-up, the next one acts
    else if (state === 'dead' && gameOverShown && deadT > 1.1) startRun(seq);
    else if (state === 'paused') { setPause(false); spaceResumed = true; }
    else if (state === 'clear') nextStage();
  } else if (e.code === 'Escape' && !$('shop').classList.contains('hide')) { if (!e.repeat) closeShop(); }
  else if (e.code === 'Escape' && !$('resetAsk').classList.contains('hide')) { $('resetAsk').classList.add('hide'); }
  else if (e.code === 'KeyP' || e.code === 'Escape') { if (!e.repeat) setPause(state === 'playing'); }
  else if (e.code === 'KeyM') toggleMute();
});
window.addEventListener('keyup', e => {
  if (e.code !== 'Space') return;
  e.preventDefault(); spaceResumed = false;
  if (spaceDown) { spaceDown = false; if (!pointers.size) releaseInput(); }    // a Space that was not counted (Resume, menus) is not a release
});
window.addEventListener('blur', suspendInput);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { suspendInput(); Snd.setMusicPaused(true); }
  else { lastTs = performance.now(); Snd.setMusicPaused(state === 'paused'); }
});

function toggleMute() {
  Snd.muted = !Snd.muted; save.muted = Snd.muted; persist(); Snd.vol(); setMuteIcon();
  if (!Snd.muted && Snd.wantMusic()) Snd.startMusic();     // first unmute may be what lets the music start
}

/* every button press gets a soft tick; disabled buttons get a "deny" blip instead */
document.addEventListener('pointerdown', e => {
  const b = e.target && e.target.closest ? e.target.closest('button') : null;
  if (!b) return;
  Snd.init();
  if (b.disabled) Snd.deny(); else Snd.ui();
}, true);

/* guard: only act when the button's overlay is actually on screen (kills rapid double-taps) */
const onScreen = id => !$(id).classList.contains('hide');

$('btnPlay').addEventListener('click', e => { Snd.init(); e.currentTarget.blur(); if (onScreen('menu')) { if ((save.unlocked || 0) >= TOTAL_STAGES) openMap(); else startRun(save.unlocked || 0); } });
$('btnFree').addEventListener('click', e => { Snd.init(); e.currentTarget.blur(); if (onScreen('menu')) startRun(FREE.SEQ); });
$('btnLevels').addEventListener('click', e => { Snd.init(); e.currentTarget.blur(); if (onScreen('menu')) openMap(); });
$('btnRetry').addEventListener('click', e => { e.currentTarget.blur(); if (onScreen('gameover')) startRun(seq); });
$('btnMenu').addEventListener('click', e => { e.currentTarget.blur(); if (onScreen('gameover')) { bankRun(); (cfg.daily || cfg.free) ? toMenu() : openMap(); } });
$('mapBack').addEventListener('click', e => { e.currentTarget.blur(); if (onScreen('map')) toMenu(); });
$('btnMapPlay').addEventListener('click', e => {
  const b = e.currentTarget; b.blur();
  if (!onScreen('map')) return;
  if (!levelLocked(selSeq)) { startRun(selSeq); return; }
  Haptic.buzz('warn');                                   // respects the vibration setting
  if (prefersReducedMotion) return;                      // no shake under reduced motion
  b.classList.remove('shk'); void b.offsetWidth; b.classList.add('shk');
  setTimeout(() => b.classList.remove('shk'), 380);
});
/* leaving a run from Pause takes two taps: the first arms the button ("TAP AGAIN"), the second goes. Resume is always one tap. */
let leaveArm = null, leaveT = 0;
function disarmLeave() {
  clearTimeout(leaveT);
  if (leaveArm) { leaveArm.btn.classList.remove('arm'); leaveArm.btn.innerHTML = leaveArm.html; leaveArm = null; }
}
function leaveRun(btn, go) {
  btn.blur();
  if (!onScreen('pause')) return;
  if (leaveArm && leaveArm.btn === btn) { disarmLeave(); Snd.setMusicPaused(false); bankRun(); go(); return; }
  disarmLeave();
  leaveArm = { btn, html: btn.innerHTML }; btn.classList.add('arm'); btn.textContent = 'TAP AGAIN';
  leaveT = setTimeout(disarmLeave, 3000);
}
$('btnQuit').addEventListener('click', e => leaveRun(e.currentTarget, () => openMap()));
$('btnPHome').addEventListener('click', e => leaveRun(e.currentTarget, () => toMenu()));
$('btnPReplay').addEventListener('click', e => leaveRun(e.currentTarget, () => startRun(seq)));
$('btnHome').addEventListener('click', e => { e.currentTarget.blur(); if (onScreen('gameover')) { bankRun(); toMenu(); } });
$('btnNext').addEventListener('click', e => { e.currentTarget.blur(); nextStage(); });
$('btnReplay').addEventListener('click', e => { e.currentTarget.blur(); if (onScreen('levelclear')) replayLevel(); });
$('btnFnMap').addEventListener('click', e => { e.currentTarget.blur(); if (onScreen('finish')) { bankRun(); openMap(); } });
$('btnFnMenu').addEventListener('click', e => { e.currentTarget.blur(); if (onScreen('finish')) { bankRun(); toMenu(); } });
$('btnLcHome').addEventListener('click', e => { e.currentTarget.blur(); if (onScreen('levelclear')) { bankRun(); toMenu(); } });
$('btnLcMenu').addEventListener('click', e => { e.currentTarget.blur(); if (onScreen('levelclear')) { bankRun(); (cfg.daily || cfg.free) ? toMenu() : openMap(); } });
$('btnDailyCh').addEventListener('click', e => { Snd.init(); e.currentTarget.blur(); if (onScreen('menu') && dailyUnlocked()) startRun(-1); });
$('btnResume').addEventListener('click', e => { e.currentTarget.blur(); setPause(false); });
$('btnPause').addEventListener('click', e => { e.currentTarget.blur(); setPause(true); });
$('btnMute').addEventListener('click', e => { Snd.init(); toggleMute(); e.currentTarget.blur(); });
$('btnRevive').addEventListener('click', e => {
  const btn = $('btnRevive'); if (btn.disabled) return; btn.disabled = true; e.currentTarget.blur();
  Portal.rewarded(ok => {
    btn.disabled = false;
    if (ok && state === 'dead') { Snd.init(); revive(); } else if (!ok) toast('Ad unavailable \u2014 try again later');
  });
});

/* --- settings & menus --- */
$('btnGear').addEventListener('click', e => { e.currentTarget.blur(); if (onScreen('menu')) openSettings(); });
$('btnAch').addEventListener('click', e => { e.currentTarget.blur(); if (onScreen('menu')) openAchievements(); });
$('btnSetClose').addEventListener('click', e => { e.currentTarget.blur(); closeSettings(); });
$('btnAchClose').addEventListener('click', e => { e.currentTarget.blur(); closeAchievements(); });
$('btnDaily').addEventListener('click', e => { e.currentTarget.blur(); closeDaily(); });
/* --- hidden Level stats screen: long-press the small version text in the menu (550 ms, no drag) --- */
$('btnStatsClose').addEventListener('click', e => { e.currentTarget.blur(); closeLevelStats(); });
$('btnStatsCopy').addEventListener('click', async e => { e.currentTarget.blur(); if (onScreen('levelstats')) copyStats(); });
(() => {
  const v = $('verTxt'); if (!v) return;
  let t = 0, x0 = 0, y0 = 0;
  const cancel = () => { clearTimeout(t); t = 0; };
  v.addEventListener('pointerdown', e => {
    x0 = e.clientX; y0 = e.clientY; cancel();
    t = setTimeout(() => { t = 0; if (onScreen('menu')) openLevelStats(); }, 550);
  });
  v.addEventListener('pointerup', cancel);
  v.addEventListener('pointercancel', cancel);
  v.addEventListener('pointerleave', cancel);
  v.addEventListener('pointermove', e => { if (t && Math.hypot(e.clientX - x0, e.clientY - y0) > 12) cancel(); });
  v.addEventListener('contextmenu', e => e.preventDefault());
})();
function segWire(id, apply) {
  $(id).addEventListener('click', e => {
    const b = e.target.closest ? e.target.closest('button') : null; if (!b || !b.dataset.v) return;
    Snd.init(); apply(b.dataset.v); persist(); renderSettings(); b.blur();
  });
}
segWire('setSound', v => { save.sound = v === 'on'; applyAudioToggles(); });
segWire('setMusic', v => { save.music = v === 'on'; applyAudioToggles(); });
segWire('setVibe', v => { save.vibrate = v === 'on'; if (save.vibrate) Haptic.buzz('star'); });
segWire('setQual', v => { save.quality = v === 'low' ? 'low' : 'high'; Q._auto = false; Q._checked = true; resize(); });   // an explicit choice wins over the automatic one, which then stays off
segWire('setMotion', v => { save.motion = (v === 'on' || v === 'off') ? v : 'auto'; applyMotion(); });
segWire('setHaz', v => { save.hcHazards = v === 'on'; });
/* reset progress: a confirmation dialog; nothing is erased until YES */
$('btnReset').addEventListener('click', e => { e.currentTarget.blur(); $('resetAsk').classList.remove('hide'); });
$('btnResetNo').addEventListener('click', e => { e.currentTarget.blur(); $('resetAsk').classList.add('hide'); });
$('btnResetYes').addEventListener('click', e => { e.currentTarget.blur(); $('resetAsk').classList.add('hide'); resetProgress(); });
/* how to play: replay the guided tutorial on level 1 */
$('btnHowTo').addEventListener('click', e => { e.currentTarget.blur(); $('settings').classList.add('hide'); startRun(0, true); });

/* ---------- Boot ---------- */
applyQualityDefault();
Snd.soundOn = save.sound !== false; Snd.musicOn = save.music !== false;
setMuteIcon(); refreshMenu(); initMenuDemo();
Debug.init();
Portal.init();
if (isReturning()) {
  checkAchievements();    // returning players catch up on retroactive achievements (runs before the daily popup)
  checkDaily();           // first open of the local day -> shard bonus popup
} else {
  /* first-time player: no menu, straight into level 1 with the tutorial.
     The daily reward is not claimed yet, so it is waiting for them on their next visit. */
  startRun(0);
}
requestAnimationFrame(frame);
