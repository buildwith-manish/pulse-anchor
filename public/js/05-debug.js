'use strict';
/* ======================================================================
   5. DEBUG  (hidden; only active with ?debug=1 in the URL)
   ====================================================================== */
const Debug = {
  on: DEBUG,          // snapshot taken at boot; the URL is never re-read
  fps: 0, _acc: 0, _frames: 0, _el: null,
  init() {
    if (!this.on) return;
    const d = document.createElement('div'); d.id = 'debugHud';
    d.innerHTML = '<button id="dbgToggle" aria-label="debug">' + ico('gear', 'sm') + '</button>' +
      '<div id="dbgPanel" class="hide"><div id="dbgTxt">FPS --</div>' +
      '<div><button class="db" id="dbgSkip">SKIP TO FINISH</button>' +
      '<button class="db" id="dbgUnlock">UNLOCK ALL</button>' +
      '<button class="db" id="dbgStars">+3 stars ALL</button></div></div>';
    document.body.appendChild(d); this._el = d;
    $('dbgToggle').addEventListener('click', e => { e.currentTarget.blur(); $('dbgPanel').classList.toggle('hide'); });
    d.addEventListener('click', ev => {
      const id = ev.target && ev.target.id;
      if (id === 'dbgSkip') Debug.skipToFinish();
      else if (id === 'dbgUnlock') Debug.unlockAll();
      else if (id === 'dbgStars') Debug.starAll();
    });
    /* tiny inspection API for automated tests; only exists when ?debug=1 */
    window.__PA = {
      info: () => ({ state, seq, lives, score: Math.floor(score), goal: cfg.goal, bestY: Math.floor(P.bestY), y: Math.floor(P.y), voidY: Math.floor(voidY),
        bonus: !!cfg.bonus, bonusLeft: +bonusLeft.toFixed(1), boss: boss ? { y: boss.y, active: boss.active, passed: boss.passed, tier: boss.tier } : null,
        deaths: deathsThisLevel, laser: laserHits, tut: TUT.active ? TUT.step : -1, held, anchor: !!P.anchor, charge: +P.charge.toFixed(2), od: +P.od.toFixed(2),
        unlocked: save.unlocked, stars: save.stars, shards: save.shards, quality: save.quality, music: !!Snd.mus, intensity: +Snd.intensity.toFixed(2),
        audio: { ctx: Snd.ctx ? Snd.ctx.state : 'none', step: Snd.mus ? Snd.mus.step : -1, paused: Snd.mus ? !!Snd.mus.paused : false,
          hum: !!Snd.hum, sus: Object.keys(Snd.sus || {}), soundOn: Snd.soundOn, musicOn: Snd.musicOn, muted: Snd.muted } }),
      skip: () => Debug.skipToFinish(),
      unlock: () => Debug.unlockAll(),
      startStage: i => startRun(i),
      hurt: r => die(r || 'void'),
      finishNow: () => { if (state === 'playing' && !cfg.bonus) { P.bestY = -cfg.goal - 5; startFinish(); } },
      skipBonus: () => { if (state === 'playing' && cfg.bonus) bonusLeft = 0.05; },
      bossTo: dy => { if (boss && state === 'playing') { P.y = boss.y + dy; P.vy = -300; P.vx = 0; camY = P.y - viewH() * 0.65; } },
      give: n => { save.shards += n; persist(); }
    };
  },
  tick(dtMs) {
    if (!this.on) return;
    this._acc += dtMs; this._frames++;
    if (this._acc >= 250) {
      this.fps = Math.round(1000 / (this._acc / this._frames)); this._acc = 0; this._frames = 0;
      const t = $('dbgTxt'), tg = $('dbgToggle');
      const prog = cfg.bonus ? ('bonus ' + Math.ceil(bonusLeft) + 's') : (cfg.n ? Math.round(clamp(-P.bestY / cfg.goal, 0, 1) * 100) + '%' : '-');
      if (tg) tg.innerHTML = ico('gear', 'sm') + ' ' + this.fps + 'fps ' + prog;
      if (t) t.textContent = 'FPS ' + this.fps + ' \u00B7 state ' + state + ' \u00B7 seq ' + seq + ' \u00B7 ' + prog + ' \u00B7 parts ' + parts.length + ' \u00B7 q ' + Q.profile.name;
    }
  },
  skipToFinish() {                      // jump to the finish line of the current stage (or instantly clear a bonus round)
    if (state !== 'playing') { toast('debug: start a level first'); return; }
    if (cfg.bonus) { bonusLeft = 0.05; return; }
    P.bestY = -cfg.goal - 10; P.y = Math.min(P.y, -cfg.goal + 60);
    startFinish();
  },
  unlockAll() {                          // unlock every stage on the map
    save.unlocked = Math.max(save.unlocked || 0, CFG.TOTAL_STAGES - 1);
    persist();
    if (!$('map').classList.contains('hide')) renderMap();
    toast('debug: all stages unlocked');
  },
  starAll() {
    for (let i = 0; i < CFG.TOTAL_STAGES; i++) if (!levelConfig(i).bonus) save.stars[i] = 3;
    persist(); if (!$('map').classList.contains('hide')) renderMap(); if (!$('menu').classList.contains('hide')) refreshMenu();
    toast('debug: all stars set');
  }
};
