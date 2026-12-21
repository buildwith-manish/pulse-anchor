'use strict';
/* ======================================================================
   11. UI  (HUD, skins, achievements, settings, daily reward, level map)
   ====================================================================== */
const el = { hud: $('hud'), score: $('score'), best: $('bestLine'), combo: $('combo'), od: $('odFill'), shards: $('shardCount'), blockHint: $('blockHint'), mute: $('btnMute'), lives: $('lives'), goalLine: $('goalLine'), lvlLabel: $('lvlLabel'), lvlFill: $('lvlFill') };
comboEl = el.combo;
const hc = { goal: null, gdone: null, score: -1, combo: -1, shards: -1, hint: '', best: -1, od: -1, full: null, lives: -1, lbl: '', lw: -1, near: null, gp: null };

/* lives as hearts: lit for lives left, dim for lives lost */
function heartsHTML() { let h = ''; for (let i = 0; i < MAX_LIVES; i++) h += '<span class=\"' + (i < lives ? (lives === 1 ? 'last' : '') : 'off') + '\">' + ico('heart') + '</span>'; return h; }
/* Lives animation (drawing only, reads the lives value): the last life beats slowly; a lost heart breaks in two and falls; a regained heart refills with a ring.
   Static under reduced motion (the CSS switches every one of these off). */
function heartFx(box, prev, now) {
  if (prefersReducedMotion || prev < 0 || prev === now) return;
  const slot = box.children[now < prev ? now : prev]; if (!slot) return;
  if (now < prev) { slot.insertAdjacentHTML('beforeend', '<i class="hb l">' + ico('heart') + '</i><i class="hb r">' + ico('heart') + '</i>'); setTimeout(() => slot.querySelectorAll('.hb').forEach(h => h.remove()), 760); }
  else { slot.classList.add('fill'); setTimeout(() => slot.classList.remove('fill'), 760); }
}

function updateHUD() {
  if ((state === 'dead' || state === 'finish' || state === 'clear') && (hazOn || hazQueue.length)) { hazQueue.length = 0; hideHazard(); }
  const sc = Math.floor(score);
  if (sc !== hc.score) { hc.score = sc; el.score.textContent = sc.toLocaleString(); }
  /* the best score is shown in Free mode only (in play and on its game-over screen) */
  const fr = !!cfg.free;
  if (fr !== hc.bshow) { hc.bshow = fr; el.best.classList.toggle('hide', !fr); hc.best = -1; hc.near = null; }
  if (fr) {
    const bs = Math.max(save.freeBest, sc);
    if (bs !== hc.best) { hc.best = bs; el.best.textContent = 'BEST ' + bs.toLocaleString(); $('sdBest').textContent = bs.toLocaleString(); }
    const near = bs > 0 && sc >= bs * 0.8;                      // BEST stays dim until you are close to beating it
    if (near !== hc.near) { hc.near = near; el.best.classList.toggle('near', near); }
  }
  const m = mult();
  if (m !== hc.combo) { hc.combo = m; el.combo.textContent = 'x' + m; el.combo.classList.toggle('hot', m > 1); el.combo.classList.toggle('idle', m <= 1); }
  const sh = save.shards + runShards - banked;
  if (sh !== hc.shards) { hc.shards = sh; el.shards.innerHTML = ico('shard') + sh; }
  if (hc.lives !== lives) { const pv = typeof hc.lives === 'number' ? hc.lives : -1; hc.lives = lives; el.lives.innerHTML = heartsHTML(); heartFx(el.lives, pv, lives); }
  const lbl = cfg.bonus ? 'BONUS ' + Math.ceil(bonusLeft) + 's' : cfg.free ? Math.max(0, Math.floor(-P.bestY / 10)).toLocaleString() + ' M' : cfg.daily ? 'DAILY' : 'LV ' + cfg.n;
  if (lbl !== hc.lbl) { hc.lbl = lbl; el.lvlLabel.textContent = lbl; el.lvlLabel.classList.toggle('bonus', !!cfg.bonus); el.lvlFill.classList.toggle('bonus', !!cfg.bonus); }
  const lw = Math.round(clamp(cfg.bonus ? bonusLeft / cfg.time : -P.bestY / cfg.goal, 0, 1) * 100);
  if (lw !== hc.lw) { hc.lw = lw; el.lvlFill.style.width = lw + '%'; }
  /* level goal: full wording for the first few seconds, then a small counter that flashes when it changes */
  let gt = '', gdone = false;
  if (cfg.task && !cfg.bonus) {
    const t = cfg.task, p = Math.min(taskProgress(t), t.target); gdone = !!lv.done;
    const full = time < 6 && !gdone && !TUT.active;      // the tutorial owns the message slot
    gt = gdone ? '{target} {check}' : full ? '{target} ' + t.text + ' ' + p + '/' + t.target : '{target} ' + p + '/' + t.target;
    if (hc.gp !== null && hc.gp !== p + '/' + gdone && hc.goal) { el.goalLine.classList.remove('flash'); void el.goalLine.offsetWidth; el.goalLine.classList.add('flash'); }
    hc.gp = p + '/' + gdone;
  } else hc.gp = null;
  if (gt !== hc.goal) { hc.goal = gt; el.goalLine.innerHTML = rich(gt); el.goalLine.classList.toggle('hide', !gt); el.goalLine.classList.toggle('compact', !!gt && time >= 6 && !gdone); }
  if (gdone !== hc.gdone) { hc.gdone = gdone; el.goalLine.classList.toggle('ok', gdone); }
  let w = 0, full = false;
  if (P.anchor) { w = P.charge * 100; full = P.charge >= OD_T; }
  else if (P.od > 0) { w = P.od / OD_TIME * 100; full = true; }
  w = Math.round(w);
  if (w !== hc.od) { hc.od = w; el.od.style.width = w + '%'; }
  if (full !== hc.full) { hc.full = full; el.od.classList.toggle('full', full); }
  /* legacy text hint replaced by the guided tutorial; keep a block-hint for the boss gate */
  let h = '';
  if (state === 'playing' && boss && boss.banner > 0.5 && !boss.passed) h = 'BOSS GATE: SWING THROUGH THE GAP';
  if (TUT.active) h = '';
  if (state === 'playing' && awaitPress) h = 'HOLD TO CONTINUE';
  if (hazOn) h = '';                       // shared message slot: the hazard banner wins
  if (h !== hc.hint) { hc.hint = h; el.blockHint.textContent = h; el.blockHint.classList.toggle('hide', !h); }
}

/* ---------- Side panel level card (wide screens; harmless when the panels are hidden) ---------- */
function updateSide() {
  const th = skThemeOverride() || cfg.theme || (cfg.bonus ? BONUS_THEME : THEMES[0]), r = $('sideR');
  r.style.setProperty('--acc', th.accent); r.style.setProperty('--rail', th.rail); $('sideL').style.setProperty('--rail', th.rail);
  document.body.classList.toggle('free', !!cfg.free);
  $('sdBestRow').classList.toggle('hide', !cfg.free); $('sdBest').textContent = save.freeBest.toLocaleString();
  $('sdGoal').previousElementSibling.textContent = cfg.free ? 'MODE' : 'GOAL';
  $('sdKick').textContent = cfg.free ? 'FREE MODE' : cfg.bonus ? 'BONUS ROUND' : cfg.daily ? 'DAILY CHALLENGE' : 'LEVEL ' + cfg.n + (cfg.boss ? ' \u00B7 BOSS' : '');
  $('sdTheme').textContent = th.name;
  $('sdGoal').textContent = cfg.free ? 'ENDLESS' : cfg.bonus ? cfg.time + ' sec' : (cfg.goal / 10).toLocaleString() + ' m';
  $('sdTask').innerHTML = cfg.task && !cfg.bonus ? rich('{target} ' + cfg.task.text) : '';
}

/* ---------- Short UI animations: score count-up and star reveal ----------
   Every job can be finished instantly (a tap on the result screen calls Anim.skip(), which jumps to the final values).
   With prefers-reduced-motion nothing animates: values are shown at once. */
const Anim = {
  jobs: new Set(),
  on() { return !prefersReducedMotion; },
  busy() { return this.jobs.size > 0; },
  /* run fn after ms; skip() runs it straight away with byTimer = false (so it can stay silent) */
  later(fn, ms) {
    const job = { done: false, t: 0, finish(byTimer) { if (job.done) return; job.done = true; clearTimeout(job.t); Anim.jobs.delete(job); fn(byTimer === true); } };
    job.t = setTimeout(() => job.finish(true), ms); this.jobs.add(job); return job;
  },
  /* count el's text from 0 to `to` (ease-out) after `delay` ms */
  count(el, to, ms, delay, fmt) {
    fmt = fmt || (v => Math.round(v).toLocaleString());
    if (!this.on() || !(to > 0)) { el.textContent = fmt(to); return; }
    el.textContent = fmt(0);
    const job = { done: false, raf: 0, finish() { if (job.done) return; job.done = true; cancelAnimationFrame(job.raf); Anim.jobs.delete(job); el.textContent = fmt(to); } };
    const t0 = performance.now() + delay;
    const tick = now => { if (job.done) return; const k = clamp((now - t0) / ms, 0, 1); el.textContent = fmt(to * (1 - Math.pow(1 - k, 3))); if (k < 1) job.raf = requestAnimationFrame(tick); else job.finish(); };
    job.raf = requestAnimationFrame(tick); this.jobs.add(job);
  },
  skip() { [...this.jobs].forEach(j => j.finish(false)); }
};
/* any tap on a result screen jumps its animation to the end (buttons still work as usual) */
['levelclear', 'gameover'].forEach(id => $(id).addEventListener('pointerdown', () => Anim.skip(), true));

/* crystal burst for an earned star: the 10 facets of the star flash white from the bottom up, a glint shows on the top tip, sparks fly out and a soft glow opens behind it.
   Purely visual (an overlay inside the .lcStar, removed after ~1.3 s); the star's own fill, bump and ring are unchanged. */
function crystalBurst(st) {
  if (!Anim.on() || st.querySelector('.lcFx')) return;
  const tris = (STAR_FACETS.light + STAR_FACETS.dark).split('z').filter(Boolean).map(t => {
    const pts = t.match(/-?\d+(?:\.\d+)?/g).map(Number);
    return { pts: [[pts[0], pts[1]], [pts[2], pts[3]], [pts[4], pts[5]]] };
  });
  tris.forEach(t => { t.cy = (t.pts[0][1] + t.pts[1][1] + t.pts[2][1]) / 3; });
  const order = tris.map((t, i) => i).sort((a, b) => tris[b].cy - tris[a].cy);
  let h = '<svg class="lcFx" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><defs><clipPath id="lcFxClip"><path d="' + ICONS.star + '"/></clipPath></defs><g clip-path="url(#lcFxClip)">';
  order.forEach((idx, rank) => { h += '<polygon points="' + tris[idx].pts.map(q => q.join(',')).join(' ') + '" style="animation-delay:' + (0.25 + rank * 0.045).toFixed(3) + 's"/>'; });
  h += '</g>';
  for (let i = 0; i < 10; i++) {                                                  // sparks flying out from the star
    const a = (i / 10) * Math.PI * 2 + (i % 2 ? 0.15 : 0), d = 13 + (i % 3) * 3;
    h += '<circle class="lcSpark" cx="12" cy="12.4" r="' + (i % 2 ? 0.5 : 0.75) + '" style="--dx:' + (Math.cos(a) * d).toFixed(1) + 'px;--dy:' + (Math.sin(a) * d).toFixed(1) + 'px;animation-delay:' + (0.18 + (i % 3) * 0.04).toFixed(2) + 's"/>';
  }
  h += '<path class="lcGlint" d="M12 .4Q12.7 2.9 15.2 3.6Q12.7 4.3 12 6.8Q11.3 4.3 8.8 3.6Q11.3 2.9 12 .4z"/></svg>';
  st.insertAdjacentHTML('beforeend', h);
  setTimeout(() => { const f = st.querySelector('.lcFx'); if (f) f.remove(); }, 1600);
}

/* "ALL LEVELS CLEARED" celebration: two waves of confetti in the game's colours (gold, cyan, pink, white) fly out from the three stars and fall.
   finalClearUI only runs once per save, so this shows once. Skipped with reduced motion and when the result screen is skipped by a tap (Anim.later -> byTimer false). */
function finishCelebration() {
  const box = $('fnStars'); if (!box || !Anim.on()) return;
  const cols = ['#ffd24a', '#7ff0ff', '#ff8fe3', '#ffffff'];
  let h = '';
  for (let w = 0; w < 2; w++) for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 + w * 0.11, d = 90 + ((i * 37) % 7) * 22 + w * 30;
    const dx = Math.cos(a) * d, dy = Math.sin(a) * d * 0.7 - 40 + 130 * (0.4 + (i % 4) * 0.2);   // spread out, then gravity pulls it down
    h += '<i style="--dx:' + dx.toFixed(0) + 'px;--dy:' + dy.toFixed(0) + 'px;--rot:' + (((i * 97) % 9) - 4) * 90 + 'deg;background:' + cols[(i + w) % 4] + ';animation-delay:' + (w * 0.45 + (i % 5) * 0.03).toFixed(2) + 's;border-radius:' + (i % 3 ? '1px' : '50%') + '"></i>';
  }
  box.insertAdjacentHTML('beforeend', '<div class="fnConf" aria-hidden="true">' + h + '</div>');
  setTimeout(() => { const c = box.querySelector('.fnConf'); if (c) c.remove(); }, 3200);
}

/* level-clear sequence: score and shards count up, then the earned stars light up one by one */
function revealClear(o) {
  Anim.skip();
  const stars = [...document.querySelectorAll('#lcStars .lcStar')];
  stars.forEach(st => st.classList.remove('got', 'pop'));
  Anim.count($('lcScore'), o.score, 900, 250);
  Anim.count($('lcShards'), o.shards, 700, 450, v => String(Math.round(v)));
  let n = 0;
  stars.forEach(st => {
    if (st.dataset.on !== '1') return;
    const k = n++;
    if (!Anim.on()) { st.classList.add('got'); return; }
    Anim.later(byTimer => { st.classList.add('got'); if (byTimer) { st.classList.add('pop'); crystalBurst(st); } }, 450 + k * 300);
    /* sound and vibration land with the star's impact (the slam-in takes ~0.3 s), not when it starts */
    Anim.later(byTimer => { if (byTimer && state === 'clear') { Snd.shard(1 + k * 2); Haptic.buzz('star'); } }, 450 + k * 300 + 300);
  });
  cleanClearUI();
  if (isFinalClear()) finalClearUI();
}
/* Level complete screen, kept short: the stars, score and shards, an "UP NEXT" card and the buttons. A line shows only when it is news (a bonus star earned just now,
   a goal reward earned just now); "already earned", the lives row and the gems line are hidden. The text is still written by the clear code; this only hides. */
function cleanClearUI() {
  const noMap = !!(cfg.daily || cfg.free);                                                         // Free and Daily have no level map: Replay and Home only
  $('btnLcMenu').classList.toggle('hide', noMap); $('lcTri').classList.toggle('two', noMap);
  $('lcNoHit').classList.add('hide');                                                           // the no-hit line is never shown (the bonus star itself is still earned and saved)
  const gl = $('lcGoal'); if (!/\+\d/.test(gl.textContent)) gl.classList.add('hide');
  const gm = $('lcGems'); if (gm) gm.classList.add('hide');
  const nx = !noMap && seq + 1 < TOTAL_STAGES ? finishInfo() : null, up = $('lcUp');                // finishInfo(): the same "next stage" facts the finish gate shows
  up.classList.toggle('hide', !nx); $('lcNext').classList.toggle('hide', !!nx);
  if (!nx) return;
  $('lcUpBar').style.background = nx.col; $('lcUpBig').textContent = nx.big; $('lcUpSub').textContent = nx.sub; $('lcUpSub').style.color = nx.col;
  $('lcUpTag').classList.toggle('hide', !nx.tag); $('lcUpTag').textContent = nx.tag;
}
/* ---------- Level 50 cleared: no level 51, finish screen once ---------- */
const isFinalClear = () => seq === TOTAL_STAGES - 1 && !cfg.daily && !cfg.free && !cfg.bonus;
function finalClearUI() {
  $('btnNext').classList.add('hide'); $('btnReplay').classList.add('primary');      // nothing after the last level: Replay is the main action
  $('lcNext').textContent = 'Final level cleared';
  if (save.finishedGame) return;                                                    // seen once: normal result screen from now on
  save.finishedGame = true; persist();
  const all = LEVEL_TABLE.length;
  $('fnTitle').textContent = 'ALL ' + all + ' LEVELS CLEARED';
  $('fnStarsTxt').textContent = totalStars() + ' / ' + all * 3;
  const pc = save.peakCombo || 1;
  $('fnBestBox').classList.toggle('hide', !(pc > 1));
  $('fnBest').textContent = 'x' + pc;
  $('fnStars').innerHTML = [0, 1, 2].map(() => '<span class="lcStar">' + ico('star') + '</span>').join('');
  $('levelclear').classList.add('hide'); $('finish').classList.remove('hide');
  [...document.querySelectorAll('#fnStars .lcStar')].forEach((st, k) => {
    if (!Anim.on()) { st.classList.add('got'); return; }                            // reduced motion: static
    Anim.later(byTimer => { st.classList.add('got'); if (byTimer) { st.classList.add('pop'); crystalBurst(st); } }, 300 + k * 300);
  });
  if (Anim.on()) Anim.later(byTimer => { if (byTimer && state === 'clear') { Snd.starEarn(); Haptic.buzz('finish'); finishCelebration(); } }, 1300);   // one celebration sound, a buzz and the burst once the last star has landed
  else Snd.starEarn();
}

/* ---------- Toasts & achievement toasts ---------- */
let toastT = 0;
function toast(msg) {
  let t = $('toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.innerHTML = rich(msg); t.classList.remove('hide'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hide'), 1600);
}
/* Achievements are queued and shown one at a time, small, and only outside a live run
   (game over, level clear, menu, map), so they never cover the HUD or stack up. */
const achQueue = []; let achShown = null;
function achToast(a) { achQueue.push(a); pumpAch(); }
function dismissAch(d, requeue) {
  if (!d || achShown !== d) return;
  achShown = null; if (requeue && d._a) achQueue.unshift(d._a);
  d.classList.add('out'); setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 350);
}
function pumpAch() {
  const box = $('toasts'); if (!box) return;
  const busy = state === 'playing' || state === 'finish' || state === 'paused';
  if (achShown) { if (busy && performance.now() - achShown._t0 < 1000) dismissAch(achShown, true); else if (busy) dismissAch(achShown, false); return; }
  if (busy || !achQueue.length) return;
  const a = achQueue.shift(), d = document.createElement('div'); d.className = 'achToast'; d._a = a; d._t0 = performance.now();
  d.innerHTML = '<span class="ico">' + ico(a.ico) + '</span><span>ACHIEVEMENT \u00B7 ' + a.name + '</span>';
  box.appendChild(d); achShown = d;
  setTimeout(() => dismissAch(d, false), 2400);
}
setInterval(pumpAch, 300);

/* ---------- New-hazard banner: one centred banner at a time, queued ---------- */
const hazQueue = []; let hazOn = false, hazT = 0;
function showHazard(msg, sub, head) { hazQueue.push({ t: msg.replace(/^NEW:\s*/, ''), s: sub || '', k: head || 'NEW HAZARD' }); pumpHazard(); }       // head: the small line above (NEW TWIST for the Ascent 2 twists)
function hideHazard() { hazOn = false; clearTimeout(hazT); const b = $('hazBanner'); if (b) b.classList.add('hide'); }
function pumpHazard() {
  const b = $('hazBanner'); if (!b || hazOn || !hazQueue.length) return;
  const hq = hazQueue.shift(); { const k = b.querySelector('.hzK'); if (k) k.textContent = hq.k; } $('hazText').textContent = hq.t; $('hazSub').textContent = hq.s; $('hazSub').classList.toggle('hide', !hq.s);
  hazOn = true; b.classList.remove('hide', 'out'); void b.offsetWidth; b.classList.add('in');
  hazT = setTimeout(() => { b.classList.remove('in'); b.classList.add('out'); hazT = setTimeout(() => { hideHazard(); pumpHazard(); }, 350); }, 3000);
}

/* check every achievement; newly earned ones toast + persist */
function checkAchievements() {
  let changed = false;
  for (const a of ACHIEVEMENTS) {
    if (save.ach[a.id]) continue;
    let ok = false; try { ok = !!a.check(); } catch (e) { ok = false; }
    if (ok) { save.ach[a.id] = 1; achToast(a); changed = true; }
  }
  if (changed) persist();
  if (!$('achievements').classList.contains('hide')) renderAchievements();
}

/* shard + star totals as the same chips the menu top bar uses */
function chipsHTML(shards, stars) {
  return '<span class="chip sh">' + ico('shard') + '<b>' + shards + '</b></span><span class="chip stt">' + ico('star') + '<b>' + stars + '</b></span>';
}

/* ---------- Skins UI (shards OR total stars unlock a skin) ---------- */
function skinUnlocked(sk) { return save.owned.includes(sk.id) || (sk.stars > 0 && totalStars() >= sk.stars); }
/* ---------- Daily challenge button ---------- */
/* TESTING ONLY: every level can be picked on the map. Set to false before publishing. */
const TEST_UNLOCK_ALL = true;
const levelLocked = i => !TEST_UNLOCK_ALL && i > (save.unlocked || 0);
const dailyUnlocked = () => (save.unlocked || 0) >= 1 || save.best > 0;
function refreshDailyBtn() {
  const b = $('btnDailyCh'); if (!b) return;
  const d = dailyRec(), ok = dailyUnlocked();
  b.disabled = !ok;
  $('dcSub').textContent = !ok ? 'Clear level 1 to unlock'
    : (d.done ? 'Cleared today \u00B7 play again' : 'Same layout all day');
}
/* number of real levels (not bonus rounds) cleared at least once */
function levelsCleared() { let n = 0; for (let i = 0; i < TOTAL_STAGES; i++) if (!levelConfig(i).bonus && (save.stars[i] || 0) > 0) n++; return n; }
function refreshMenu() {
  refreshDailyBtn();
  $('menuLevel').textContent = save.bestLevel || 1;
  const cur = levelConfig(save.unlocked || 0);
  const allDone = (save.unlocked || 0) >= TOTAL_STAGES;           // level 50 cleared: there is no level 51
  $('btnPlay').innerHTML = ico('play') + (allDone ? 'LEVEL MAP' : cur.bonus ? 'PLAY BONUS ROUND' : 'PLAY LEVEL ' + cur.n);
  $('menuShards').textContent = save.shards;
  $('menuStars').textContent = totalStars();
  /* progress under Play: levels cleared out of all levels (bonus rounds are not counted) */
  const done = levelsCleared(), all = LEVEL_TABLE.length, pct = Math.round(done / all * 100);
  $('menuProgTxt').textContent = done >= all ? 'All ' + all + ' levels cleared' : done + ' of ' + all + ' levels cleared';
  $('menuProgPct').textContent = pct + '%';
  $('menuProgFill').style.width = pct + '%';
  $('menuProg').setAttribute('aria-label', done + ' of ' + all + ' levels cleared');
}
function setMuteIcon() { el.mute.innerHTML = Snd.muted ? ico('mute') + 'SOUND OFF' : ico('sound') + 'SOUND ON'; }

/* ---------- Achievements UI ---------- */
function renderAchievements() {
  const box = $('achList'); if (!box) return;
  box.innerHTML = '';
  let got = 0;
  for (const a of ACHIEVEMENTS) {
    const on = !!save.ach[a.id]; if (on) got++;
    const d = document.createElement('div'); d.className = 'achRow' + (on ? ' got' : '');
    d.innerHTML = '<div class="ai">' + ico(a.ico) + '</div><div><div class="an">' + a.name + '</div><div class="ad">' + a.desc + '</div></div>' +
      '<div class="as">' + ico(on ? 'check' : 'lock', 'sm') + '</div>';
    box.appendChild(d);
  }
  $('achCount').textContent = got + ' / ' + ACHIEVEMENTS.length;
}
function openAchievements() { if (!$('achievements').classList.contains('hide')) return; Snd.init(); renderAchievements(); $('achievements').classList.remove('hide'); $('achievements').querySelector('.scrBody').scrollTop = 0; }
function closeAchievements() { $('achievements').classList.add('hide'); refreshMenu(); }

/* ---------- Settings UI ---------- */
function renderSettings() {
  const seg = (id, on) => document.querySelectorAll('#' + id + ' button').forEach(b => { b.classList.toggle('on', b.dataset.v === on); b.setAttribute('aria-pressed', b.dataset.v === on ? 'true' : 'false'); });
  seg('setSound', save.sound !== false ? 'on' : 'off');
  seg('setMusic', save.music !== false ? 'on' : 'off');
  seg('setVibe', save.vibrate !== false ? 'on' : 'off');
  seg('setQual', save.quality === 'low' ? 'low' : 'high');
  seg('setMotion', save.motion === 'on' || save.motion === 'off' ? save.motion : 'auto');
  seg('setHaz', save.hcHazards === true ? 'on' : 'off');
  /* the reset button always returns to its un-armed look when the panel re-renders */
  const rb = $('btnReset'); rb.classList.remove('arm'); rb.textContent = 'RESET PROGRESS'; rb.dataset.arm = '0';
}
let resetArmT = 0;
function openSettings() { if (!$('settings').classList.contains('hide')) return; Snd.init(); renderSettings(); $('settings').classList.remove('hide'); }
function closeSettings() { $('settings').classList.add('hide'); refreshMenu(); applyAudioToggles(); }
function applyAudioToggles() {
  Snd.soundOn = save.sound !== false; Snd.musicOn = save.music !== false;
  if (Snd.musicOn && Snd.wantMusic()) { if (Snd.ctx) Snd.startMusic(); } else { Snd.stopMusic(); }
  Snd.vol(); setMuteIcon();
}
function resetProgress() {
  Portal.cancelAd();
  try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  const fresh = JSON.parse(JSON.stringify(DEFAULT_SAVE));
  save = Object.assign(save, fresh);
  applyMotion();
  persist(); resize();          // quality is back to High: High's canvas resolution
  score = 0; runShards = 0; banked = 0; lives = MAX_LIVES; seq = 0; revived = false;
  hc.score = hc.combo = hc.shards = hc.best = hc.od = hc.lives = -1; hc.lbl = ''; hc.lw = -1;
  applyAudioToggles();
  $('settings').classList.add('hide');
  toMenu();
  toast('Progress reset');
}

/* ---------- Daily reward (first open each local day, guarded against clock rewind) ---------- */
function localDateKey(d) { const p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
function parseLocalDateKey(k) { if (typeof k !== 'string') return null; const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(k); if (!m) return null; const t = new Date(+m[1], +m[2] - 1, +m[3], 12, 0, 0); t.setHours(0, 0, 0, 0); return isNaN(t.getTime()) ? null : t.getTime(); }
function checkDaily() {
  const now = new Date(), today = localDateKey(now), todayMs = parseLocalDateKey(today);
  const d = save.daily || (save.daily = { last: '', streak: 0 });
  if (d.last === today) return;                        // already claimed today
  const lastMs = parseLocalDateKey(d.last);
  if (lastMs !== null && todayMs < lastMs) {
    /* clock rewound: never grant again, just remember the furthest date seen */
    d.last = localDateKey(new Date(lastMs)); persist(); return;
  }
  let streak = 1;
  if (lastMs !== null) {
    const gap = todayMs - lastMs;
    if (gap <= CFG.DAILY_GAP_MS && gap > 0) streak = Math.max(1, (d.streak || 1) + 1);
  }
  const amount = Math.min(CFG.DAILY_MAX, CFG.DAILY_BASE + (streak - 1) * CFG.DAILY_STEP);
  d.last = today; d.streak = streak;
  save.shards += amount;
  persist();
  $('dailyAmt').textContent = '+' + amount;
  $('dailyStreak').textContent = streak > 1 ? 'Day ' + streak + ' streak \u00B7 come back tomorrow for more!' : 'First shards of the day \u00B7 come back tomorrow!';
  const dEl = $('daily'); dEl.classList.remove('hide');
  setTimeout(() => { if (!dEl.classList.contains('hide')) { dEl.classList.add('hide'); checkAchievements(); refreshMenu(); } }, 9000);
}
function closeDaily() { $('daily').classList.add('hide'); checkAchievements(); refreshMenu(); }

/* ---------- Level stats (hidden screen: long-press the version text in the menu) ----------
   Everything is read from the local play log in save.attempts; nothing is sent anywhere. */
function renderLevelStats() {
  const rows = statsByLevel(), box = $('statsList');
  const per = r => r.clears ? (r.attempts / r.clears).toFixed(1) : '\u2014';
  const top = r => { const t = statsTopDeath(r); return t ? t.cause + ' x' + t.n : '\u2014'; };
  const row = (label, r, cls) => '<tr class="st ' + (cls || '') + (r ? '' : ' none') + '">' +
    '<td>' + label + '</td><td>' + (r ? r.attempts : 0) + '</td><td>' + (r ? r.clears : 0) + '</td>' +
    '<td>' + (r ? per(r) : '\u2014') + '</td><td>' + (r ? top(r) : '\u2014') + '</td></tr>';
  let html = '<table class="statTbl"><thead><tr><th>LEVEL</th><th>TRIES</th><th>CLEARS</th><th>PER CLEAR</th><th>TOP DEATH</th></tr></thead><tbody>';
  let total = 0;
  for (let n = 1; n <= LEVEL_TABLE.length; n++) { const r = rows[n]; if (r) total += r.attempts; html += row(n, r, n % CFG.BOSS_EVERY === 0 ? 'boss' : ''); }
  const d = rows[0];                                       // 0 = the daily challenge
  if (d) { total += d.attempts; html += row('DAILY', d, 'daily'); }
  html += '</tbody></table>';
  box.innerHTML = html;
  $('statsSub').textContent = 'Latest ' + (save.attempts || []).length + ' attempts \u00B7 stored on this device only';
  $('statsTot').innerHTML = '<span class="chip stt" title="Attempts recorded">' + ico('eye') + '<b>' + total + '</b></span>';
}
function openLevelStats() {
  if (!$('levelstats').classList.contains('hide')) return;
  Snd.init(); renderLevelStats();
  $('levelstats').classList.remove('hide');
  $('levelstats').querySelector('.scrBody').scrollTop = 0;
}
function closeLevelStats() { $('levelstats').classList.add('hide'); }
async function copyStats() {
  const txt = statsText();
  let ok = false;
  try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(txt); ok = true; } } catch (e) { ok = false; }
  if (!ok) {
    try {
      const ta = document.createElement('textarea');
      ta.value = txt; ta.readOnly = true; ta.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, txt.length);
      ok = document.execCommand('copy'); document.body.removeChild(ta);
    } catch (e) { ok = false; }
  }
  toast(ok ? 'Level stats copied' : 'Could not copy \u2014 the log is in localStorage');
}

/* ---------- Overlay helper ---------- */
function closeAllOverlays(except) {
  ['menu', 'map', 'gameover', 'levelclear', 'pause', 'settings', 'achievements', 'daily', 'levelstats', 'finish'].forEach(id => { if (!except || except.indexOf(id) < 0) $(id).classList.add('hide'); });
}

/* ---------- Level map ---------- */
/* Level beats task, step 5: a short hint of the level's sector mix on the level panel (e.g. "GLASS + LASER"), below the existing "NEW:" line (unchanged).
   One all-caps tag per mechanic in the row, in the same fixed order every level uses it (matches docs/levels.md); wind and gale share one tag. */
const MIX_HINT_NAME = { glass: 'GLASS', gate: 'LASER', fragile: 'FRAGILE', moving: 'MOVING', spinner: 'ROTOR', boost: 'BOOST', wind: 'WIND', gale: 'WIND', well: 'WELL', mine: 'MINES', switch: 'SWITCH', portal: 'PORTAL', shrink: 'SHRINK', fog: 'FOG' };
const MIX_HINT_ORDER = ['glass', 'gate', 'fragile', 'moving', 'spinner', 'boost', 'wind', 'gale', 'well', 'mine', 'switch', 'portal', 'shrink', 'fog'];
function mixHint(n) {
  const row = levelRow(n), seen = new Set(), out = [];
  for (const k of MIX_HINT_ORDER) if (row[k] > 0) { const name = MIX_HINT_NAME[k]; if (!seen.has(name)) { seen.add(name); out.push(name); } }
  return out.join(' + ');
}
const stageDesc = i => {
  const c = levelConfig(i);
  if (c.bonus) return BONUS_TIME + ' seconds \u00B7 no hazards \u00B7 2x shards \u00B7 survive to win back a life';
  const secs = c.goal / EST_PXS, dur = secs < 90 ? Math.round(secs / 10) * 10 + ' sec' : Math.round(secs / 30) / 2 + ' min';
  const news = introducedAt(c.n).map(id => FEATURES.find(f => f.id === id).msg.replace('NEW: ', ''));
  let s = 'Theme: ' + c.theme.name + ' \u00B7 Reach ' + (c.goal / 10).toLocaleString() + ' m \u00B7 about ' + dur;
  if (c.task) s += '<br><span style="color:' + (save.goals[i] ? '#9dffb0' : '#ffe27a') + '">' + rich('{target} GOAL ' + (save.goals[i] ? '{check} ' : '') + c.task.text + (save.goals[i] ? '' : ' \u00B7 +' + CFG.GOAL_SHARDS + ' {shard}')) + '</span>';
  if (c.boss) s += '<br><span style="color:#ff9aac">' + rich('{alert} BOSS GATE before the finish line') + '</span>';
  if (news.length) s += '<br>NEW: ' + news.join(', ');
  if (!c.bonus) { const hint = mixHint(c.n); if (hint) s += '<br><span style="opacity:.7;letter-spacing:.03em">' + hint + '</span>'; }
  return s;
};
function selectStage(i) {
  selSeq = i;
  document.querySelectorAll('#mapInner .node').forEach(n => n.classList.toggle('sel', +n.dataset.i === i));
  const c = levelConfig(i), locked = levelLocked(i), st = save.stars[i] || 0;
  $('miTitle').textContent = c.bonus ? 'BONUS ROUND' : (c.n >= CFG.ASCENT2_FROM ? 'ASCENT 2 \u00B7 ' : '') + 'LEVEL ' + c.n + (c.boss ? ' \u00B7 BOSS' : '');
  $('miDesc').innerHTML = locked ? 'Locked \u2014 clear the previous stage first.' : stageDesc(i) + (st && !c.bonus ? '<br>STARS ' + ico('star', 'in').repeat(st) + ico('star', 'in ic-o').repeat(3 - st) : '');
  /* locked: Play stays pressable (it shakes) but looks dimmed and says LOCKED */
  $('btnMapPlay').classList.toggle('lockedBtn', locked);
  $('btnMapPlay').setAttribute('aria-disabled', locked ? 'true' : 'false');
  $('btnMapPlay').textContent = locked ? 'LOCKED' : (save.stars[i] ? 'PLAY AGAIN' : 'PLAY');
}
function renderMap() {
  const inner = $('mapInner'); inner.innerHTML = '';
  const H = 104, top = 90, bot = 80, total = top + bot + (TOTAL_STAGES - 1) * H;
  inner.style.height = total + 'px';
  const w = inner.clientWidth || 360, pts = [];
  for (let i = 0; i < TOTAL_STAGES; i++) pts.push({ x: w * (0.5 + Math.sin(i * 0.9) * 0.28), y: total - bot - i * H });
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.id = 'mapSvg'; svg.setAttribute('viewBox', '0 0 ' + w + ' ' + total);
  let d = 'M' + pts[0].x + ' ' + pts[0].y;
  const at = Math.min(save.unlocked || 0, TOTAL_STAGES - 1); let lit = d;
  for (let i = 1; i < pts.length; i++) { const s = ' L' + pts[i].x + ' ' + pts[i].y; d += s; if (i <= at) lit += s; }
  const mk = (stroke, wd, dash) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', stroke); p.setAttribute('stroke-width', wd); p.setAttribute('stroke-linecap', 'round'); if (dash) p.setAttribute('stroke-dasharray', dash); svg.appendChild(p); };
  mk('rgba(160,200,255,.22)', 2, '3 8');
  [[12, 'rgba(39,224,255,.18)'], [3, '#8ff2ff']].forEach(([wd, col]) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', lit); p.setAttribute('fill', 'none'); p.setAttribute('stroke', col); p.setAttribute('stroke-width', wd); p.setAttribute('stroke-linejoin', 'round'); svg.appendChild(p); });
  inner.appendChild(svg);
  const cur = Math.min(save.unlocked || 0, TOTAL_STAGES - 1);
  const newest = save.newStage;
  for (let i = 0; i < TOTAL_STAGES; i++) {
    const c = levelConfig(i), locked = levelLocked(i), done = (save.stars[i] || 0) > 0;
    const b = document.createElement('button'); b.dataset.i = i;
    /* theme colour comes through the --th CSS variable; bonus nodes stay gold */
    b.className = 'node' + (c.bonus ? ' bonus' : '') + (locked ? ' locked' : done ? ' done' : ' open') + (i === cur && !locked ? ' cur' : '');
    b.style.left = pts[i].x + 'px'; b.style.top = pts[i].y + 'px';
    if (!c.bonus) b.style.setProperty('--th', c.theme.hue);
    b.innerHTML = '<span>' + (c.bonus ? ico('star') : c.n) + '</span>';
    /* a tap selects; a drag/pan or a long press never does. Keyboard clicks (detail 0) always count. */
    b.addEventListener('pointerdown', e => { mapDown = { x: e.clientX, y: e.clientY, t: performance.now(), sy: $('mapScroll').scrollTop }; });
    b.addEventListener('pointercancel', () => { mapDown = null; });
    b.addEventListener('click', e => {
      Snd.init();
      const d = mapDown; mapDown = null;
      if (d && e.detail !== 0) {
        const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10 || Math.abs($('mapScroll').scrollTop - d.sy) > 4;
        if (moved || performance.now() - d.t > 500) return;
      }
      mapTapNode(i);
    });
    inner.appendChild(b);
    if (!c.bonus && (i === 0 || (levelConfig(i - 1).boss || (levelConfig(i - 1).bonus && i > 1 && levelConfig(i - 2).boss)) && !c.bonus)) {
      const sec = document.createElement('div'); sec.className = 'sector';
      sec.textContent = (c.n === CFG.ASCENT2_FROM ? 'ASCENT 2 \u00B7 ' : '') + 'SECTOR ' + (Math.floor((c.n - 1) / 5) + 1); sec.style.top = (pts[i].y + 42) + 'px';
      inner.appendChild(sec);
    }
    if (i === cur) {                       // your core circles the anchor you are on
      const o = document.createElement('div'); o.className = 'orbit'; o.style.left = pts[i].x + 'px'; o.style.top = pts[i].y + 'px';
      o.style.setProperty('--sk', curSkin().c1); inner.appendChild(o);
    }
    /* boss marker */
    if (c.boss && !c.bonus) {
      const bo = document.createElement('div'); bo.className = 'nboss';
      bo.innerHTML = ico('skull', 'in') + ' BOSS'; bo.style.left = pts[i].x + 'px'; bo.style.top = (pts[i].y - 42) + 'px';
      inner.appendChild(bo);
    }
    /* NEW badge for the newest unlocked stage */
    if (newest >= 0 && i === newest && !locked) {
      const nb = document.createElement('div'); nb.className = 'nboss';
      nb.textContent = 'NEW'; nb.style.cssText = 'left:' + pts[i].x + 'px;top:' + (pts[i].y - 42) + 'px;background:linear-gradient(180deg,#27e0ff,#0b8bff);border-color:#9ff1ff;color:#02121f;text-shadow:none';
      inner.appendChild(nb);
    }
    if (!c.bonus && !locked) {
      const st = document.createElement('div'); st.className = 'nst'; st.style.left = pts[i].x + 'px'; st.style.top = (pts[i].y + 34) + 'px';
      const n = save.stars[i] || 0, dia = n === 3 && !!save.noHit[i];
      st.innerHTML = [1, 2, 3].map(k => k > n ? '<span class="no">' + ico('star') + '</span>' : (k === 3 && dia ? '<span class="nh">' + ico('spark') + '</span>' : ico('star'))).join('') + '<span class="ng' + (save.goals[i] ? '' : ' no') + '" title="Level goal">' + ico('target') + '</span>';
      inner.appendChild(st);
    }
  }
  /* progress line + total stars */
  const cleared = levelsCleared();
  $('mapProg').textContent = cleared + ' of ' + LEVEL_TABLE.length + ' levels cleared';
  $('mapTotal').innerHTML = '<span class="chip stt">' + ico('star') + '<b>' + totalStars() + '</b></span>';
  selectStage(cur);
  /* gentle scroll-to-current-stage when the map opens */
  const scroller = $('mapScroll'), targetY = Math.max(0, pts[cur].y - scroller.clientHeight * 0.5);
  if (scrollAnim) cancelAnimationFrame(scrollAnim);
  if (prefersReducedMotion) scroller.scrollTop = targetY;
  else {
    const from = scroller.scrollTop, t0 = performance.now(), dur = 420;
    const tickScroll = now => { const k = clamp((now - t0) / dur, 0, 1), e = 1 - Math.pow(1 - k, 3); scroller.scrollTop = from + (targetY - from) * e; if (k < 1) scrollAnim = requestAnimationFrame(tickScroll); else scrollAnim = 0; };
    scrollAnim = requestAnimationFrame(tickScroll);
  }
  /* once seen, the NEW badge is cleared */
  if (newest >= 0) { save.newStage = -1; persist(); }
}
let scrollAnim = 0, mapDown = null;
/* tap on a node: select it; tapping the already-selected unlocked node starts it (locked never starts) */
function mapTapNode(i) {
  if (i === selSeq && !levelLocked(i) && onScreen('map')) { startRun(i); return; }
  selectStage(i);
}
function openMap() {
  noteAttempt(false, 'quit');             // play log: an attempt abandoned mid-run (no-op once it already has its record)
  Snd.stopHum(); Portal.gameplayStop(); Snd.setIntensity(0); state = 'map';
  el.hud.classList.add('hide'); el.blockHint.classList.add('hide');
  closeAllOverlays(['map']);
  $('map').classList.remove('hide');
  renderMap(); initMenuDemo();
}
