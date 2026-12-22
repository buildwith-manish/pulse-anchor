'use strict';
/* ======================================================================
   9. SIMULATION  (mechanics, collisions, level rules, tutorial state)
   ====================================================================== */

/* ---------- First-time tutorial state (level 1, new players only) ---------- */
const TUT = {
  active: false, step: 0, t: 0, stepT: 0, demo: false, replay: false, ended: false,   // replay: started from Settings > Replay tutorial; ended: its pop-up is up
  /* step 0: ghost finger -> HOLD. step 1: keep holding (grapple + charge). step 2: RELEASE at 75%+. step 3: overdrive done, fade out */
  GHOST: [
    { text: 'HOLD',         sub: 'Press and hold anywhere', at: 0 },
    { text: 'KEEP HOLDING', sub: 'Build up charge',        at: 0.55 },
    { text: 'LET GO',       sub: 'Smash the glass',        at: 0.95 },
    { text: 'OVERDRIVE!',   sub: 'Release above 75% to repeat', at: 0 }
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
        pop(P.x, P.y - 76, 'TUTORIAL DONE', '#9dffb0', 15);
        if (this.replay) setTimeout(tutorialComplete, 0);   // after this step, not in the middle of it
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

/* A replayed tutorial ends here with its own pop-up. It is not a level clear: no stars, unlock or clear bonus. */
function tutorialComplete() {
  if (state !== 'playing') return;
  noteAttempt(false, 'quit');
  state = 'clear'; held = false; P.anchor = null; P.charge = 0; P.od = 0;
  Snd.stopHum(); Portal.gameplayStop(); Snd.levelClear(); slowT = 0;
  bankRun();                                    // shards picked up on the way are kept
  Anim.skip();
  $('lcKicker').textContent = 'TUTORIAL'; $('lcTitle').textContent = 'COMPLETE';
  $('btnNext').textContent = (save.unlocked || 0) > 0 ? 'PLAY LEVEL 2' : 'PLAY LEVEL 1';   // level 2 only if it is already unlocked
  $('btnNext').classList.remove('hide');
  TUT.ended = true;
  $('levelclear').classList.add('tutOnly');
  $('levelclear').classList.remove('hide');
}

/* ---------- Core mechanics ---------- */
/* Which anchor would the ball grab right now?
   findAnchor() is the ONE place that decides: the grab (press / hold), the tutorial demo, the bot and the target ring all call it,
   so they cannot disagree. pickAnchor() does the work and is a pure function of its input: no randomness, no state is changed,
   and a tie goes to the anchor that comes first in the list. Same position + velocity + world = same anchor, every time.
     ball  { x, y, vx, vy }      list  anchors in world order
     env   { last, lastT, now }  the anchor just released, when, and the game clock
   The rule: take the nearest anchor. A HIGHER anchor may win instead only if it is almost as near (within CFG.NEAR_RATIO times the
   nearest distance) and the ball is moving toward it (angle under 90 deg; a ball at rest counts as moving toward everything).
   Among those, the highest wins. So a clearly nearer anchor is never skipped for a farther one, and the ring never points at an
   anchor the ball is flying away from. The anchor just released counts as 1.3x farther, so the ball does not grab it straight back. */
/* Can this anchor be grabbed from here at all? The same exclusions pickAnchor() applies (alive, within reach, not too close, not the anchor
   just released). grabTarget() uses it to honour the ringed anchor. */
function anchorEligible(a, ball, env) {
  if (a.dead) return false;
  const d = Math.hypot(a.x - ball.x, a.y - ball.y);
  if (d > MAX_TETHER || d < 22) return false;
  if (a === env.last && env.now - env.lastT < 0.3) return false;
  return true;
}
function pickAnchor(ball, list, env) {
  /* two passes over the list instead of an array of { a, dx, dy, d } entries: same arithmetic, same tie rules, nothing allocated */
  const sp = Math.hypot(ball.vx, ball.vy), last = env.last, recent = env.now - env.lastT < 0.3;
  let nearest = null, dn = Infinity;
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (a.dead || !blinkOn(a)) continue;
    const dx = a.x - ball.x, dy = a.y - ball.y, d = Math.hypot(dx, dy);
    if (d > MAX_TETHER || d < 22) continue;
    if (a === last && recent) continue;
    const ed = a === last ? d * 1.3 : d;
    if (ed < dn) { dn = ed; nearest = a; }                      // strict <: the earlier anchor wins a tie
  }
  if (!nearest) return null;
  let best = nearest, bestDy = nearest.y - ball.y, bestD = dn;
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (a === nearest || a.dead) continue;
    const dx = a.x - ball.x, dy = a.y - ball.y, d = Math.hypot(dx, dy);
    if (d > MAX_TETHER || d < 22) continue;
    if (a === last && recent) continue;
    const ed = a === last ? d * 1.3 : d;
    if (ed > dn * CFG.NEAR_RATIO || dy >= 0) continue;          // only anchors above the ball, and almost as near
    if (sp > 40 && ball.vx * dx + ball.vy * dy <= 0) continue;  // ...that the ball is moving toward
    const bestUp = best !== nearest || bestDy < 0;
    if (!bestUp || dy < bestDy || (dy === bestDy && ed < bestD)) { best = a; bestDy = dy; bestD = ed; }   // highest wins; then nearer; then list order
  }
  /* No snap-back: while the ball is still rising away from the anchor it just left, the ring does not return to it if a higher anchor
     is in reach and ahead of the ball (the nearest such one). Once the ball falls or heads back, the old anchor can be ringed again. */
  if (best === last && ball.vy < 0 && sp > 40 && ball.vx * (last.x - ball.x) + ball.vy * (last.y - ball.y) < 0) {
    let up = null, du = Infinity;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a === last || a.dead || a.y >= last.y || a.y >= ball.y) continue;
      const dx = a.x - ball.x, dy = a.y - ball.y, d = Math.hypot(dx, dy);
      if (d > MAX_TETHER || d < 22 || ball.vx * dx + ball.vy * dy <= 0) continue;
      if (d < du) { du = d; up = a; }
    }
    if (up) return up;
  }
  return best;
}
function findAnchor() { return pickAnchor(P, anchors, { last: lastAnchor, lastT: lastAnchorT, now: time }); }
/* set whenever an anchor dies (fragile burnout), so updateFx() only pays for an anchors.filter() copy
   on the rare frame that needs one, instead of every frame regardless of whether anything changed. */
let anchorDied = false;
/* How many seconds the ball may hold this anchor before it is gone (0 = it never goes): the amber anchor's fuse, or a shrinking anchor's own `fuse`. */
const anchorFuse = a => a.type === 'fragile' ? FRAGILE_T : 0;
/* Blink anchor (type 'shrink'): solid 1.6 s, faded 1.0 s. It can be grabbed and held only while solid. */
const blinkT = a => (time + (a.seed || 0)) % 2.6;
const blinkOn = a => a.type !== 'shrink' || blinkT(a) < 1.6;
/* A shrinking anchor has shrunk away: pink motes, a small white ring, a soft falling tone. No blast, no shake, no damage. Reduced motion: only the ring and the sound. */
function shrinkFx(a) {
  ringFx(a.x, a.y, '#ffffff', 46, 0.3);
  if (!prefersReducedMotion) { burst(a.x, a.y, 14, '#ff7ad9', 170, 0.5, 5); burst(a.x, a.y, 5, '#ffffff', 110, 0.35, 4); }
  a.sk = 1; Snd.vanish();
}

/* Gravity well pull on a ball { x, y, vx, vy }: inside reach R the ball is accelerated toward the centre by K * (1 - d/R)^2.
   Only flightStep() calls it, so every predictor that runs flightStep() (target ring look-ahead) gets the same pull. */
function wellPull(b, w, dt) {
  const dx = w.x - b.x, dy = w.y - b.y, d = Math.hypot(dx, dy);
  if (d >= w.R || d <= 1) return;
  const f = Math.pow(1 - d / w.R, 2) * w.K * dt / d;
  b.vx += dx * f; b.vy += dy * f;
}
/* Is the ball touching a well core? (any state: touching it is deadly, only the PULL is limited to free flight) */
function wellCoreHit(x, y, r) {
  for (let i = 0; i < wells.length; i++) { const w = wells[i]; if (Math.hypot(x - w.x, y - w.y) < w.core + r) return w; }
  return null;
}

/* Portals. In free flight a ball whose centre is inside a ring (the drawn radius * PORTAL_CATCH: a bit generous on the player's side)
   leaves the OTHER ring of the pair: same speed, same direction, placed on the exit ring's centre. Then PORTAL_CD seconds in which no ring
   takes the ball, so it cannot bounce back; and the exit ring stays disarmed (`b.pin`) until the ball has left it, so even a very slow ball
   cannot ping-pong. `b.pcd` is the cooldown, `b.hop` records the jump (1 + 2 * pair + entered side) for the effects.
   Called only from flightStep(), so a rope never uses a portal and every predictor that runs flightStep() sees the jump. */
function portalHop(b) {
  for (let i = 0; i < portals.length; i++) {
    const p = portals[i], rr = p.R * CFG.PORTAL_CATCH, r2 = rr * rr;
    for (let s = 0; s < 2; s++) {
      const en = s ? p.b : p.a, ex = s ? p.a : p.b, code = 1 + i * 2 + s, dx = b.x - en.x, dy = b.y - en.y;
      if (dx * dx + dy * dy < r2) {
        if (b.pin === code) continue;                       // still inside the ring it came out of: that ring is not armed until the ball has left it (no ping-pong, however slow the ball)
        b.x = ex.x; b.y = ex.y; b.pcd = CFG.PORTAL_CD; b.hop = code; b.pin = 1 + i * 2 + (1 - s); return;
      } else if (b.pin === code) b.pin = 0;                 // it has left the exit ring: armed again
    }
  }
}

/* The look of a jump (step() calls it once per jump: the real ball only, never a look-ahead copy): ripples at the entry and the exit ring,
   a few sparks at the exit, a soft whoosh, and a cleared trail (so no streak is drawn across the screen between the two rings).
   Reduced motion: no ripples, no sparks (the rings still flash, see drawPortals). */
let hopT = -9;                           // time of the last jump (the ball stretch in drawPlayer)
function portalFx(h) {
  const p = portals[(h - 1) >> 1]; if (!p) return;
  const s = (h - 1) & 1, en = s ? p.b : p.a, ex = s ? p.a : p.b, R = p.R;
  p.ft = time; p.fs = s; hopT = time;
  trailClear(); Snd.whoosh();
  if (prefersReducedMotion) return;
  ringFx(en.x, en.y, '#ffffff', R * 2.6, 0.5); ringFx(en.x, en.y, '#bfe8ff', R * 1.5, 0.35);
  ringFx(ex.x, ex.y, '#ffffff', R * 3.4, 0.75); ringFx(ex.x, ex.y, '#bfe8ff', R * 2.0, 0.5);
  burst(ex.x, ex.y, 10, '#ffffff', 220, 0.45, 6);
}

/* Switches. A switch is touched when the ball centre is closer than SWITCH_TOUCH + the ball radius, in ANY state (swinging or flying).
   A touch sets its timer to `duration`; while the timer is above 0 every gate it lists is OFF (cannot hurt; drawn as a faint outline).
   Touching again while it runs simply refreshes it (an orbit that passes the switch every turn keeps the gate open). The timer is
   counted down by step() in game time, so a pause or the slow motion stretch it exactly like everything else. relocate() puts every
   timer back to 0 (the gate is red again after a respawn).
   switchRem(gid): seconds the gate `gid` stays off (0 = on). It is also what the planner and the renderer ask. */
/* The first-time hint (the intro level only, once per save): the gold diamond pulses bigger, its dotted link is brighter and a small word TOUCH
   hangs above it (drawSwitches). Together with the banner "NEW: SWITCHES - Touch gold to open the gate" (FEATURES, shown on the intro level only).
   Clearing the level retires the hint for good (markSwitchHintSeen, next to the well and portal ones). */
const switchHintOn = () => !save.seen.switchHint && !cfg.bonus && !cfg.daily && !cfg.free && switches.length > 0 && introducedAt(cfg.n).includes('switch');
/* Ascent 2 twists: the first-time hint shows on the level that introduces the twist (twistIntro, set by buildLevel), until that level has been cleared once
   (save.seen.<id>Hint, an open object: old saves load unchanged). shrink: the word BLINKS over every pink anchor; fog: the NEW banner only, no marker on the circle. gale: the x2 tag is always there. */
let twistIntro = [];
const twistHintOn = id => twistIntro.length > 0 && twistIntro.includes(id) && !save.seen[id + 'Hint'];
function markTwistHintsSeen() { for (const id of twistIntro) if (!save.seen[id + 'Hint']) { save.seen[id + 'Hint'] = 1; persist(); } }
function markSwitchHintSeen() { if (introducedAt(cfg.n).includes('switch') && !save.seen.switchHint) { save.seen.switchHint = 1; persist(); } }
function switchRem(gid) {
  let r = 0;
  for (let i = 0; i < switches.length; i++) { const s = switches[i]; if (s.timer > r && s.gateIds.indexOf(gid) >= 0) r = s.timer; }
  return r;
}
const barrierOff = b => b.gid !== undefined && switches.length > 0 && switchRem(b.gid) > 0;     // a switch gate that is off right now
const bossOff = () => !!boss && switches.length > 0 && switchRem('boss') > 0;                    // the boss gate is off right now
/* The look of a touch (step() calls it for the real ball only): a gold ring + sparks at the switch, and when the gate was ON before this touch
   (`fresh`) a gold ripple + sparks at each linked gate and a soft two-bell cue. A re-touch while the timer runs (an orbit passing the switch)
   only gives a small ring, no sound. Reduced motion: no ripples or sparks (the switch still flashes, see drawSwitches). */
function switchFx(s, fresh) {
  s.ft = time;
  if (fresh) { Snd.switchOn(); Haptic.buzz('latch'); }
  if (prefersReducedMotion) return;
  ringFx(s.x, s.y, '#ffd24a', fresh ? 100 : 60, fresh ? 0.55 : 0.35);
  if (!fresh) return;
  ringFx(s.x, s.y, '#ffffff', 56, 0.3);
  burst(s.x, s.y, 16, '#ffd24a', 300, 0.5, 7);
  burst(s.x, s.y, 8, '#ffffff', 220, 0.35, 5);
  for (let i = 0; i < s.gateIds.length; i++) {
    const id = s.gateIds[i];
    let gx = W / 2, gy = null;
    if (id === 'boss') { if (boss) { gx = boss.cx; gy = boss.y; } }
    else for (let j = 0; j < barriers.length; j++) if (barriers[j].gid === id) { gx = barriers[j].cx; gy = barriers[j].y; break; }
    if (gy === null) continue;
    ringFx(gx, gy, '#ffd24a', 90, 0.5);
    burst(gx, gy, 10, '#ffd24a', 260, 0.45, 6);
  }
}
function updateSwitches(dt) {
  const rr = CFG.SWITCH_TOUCH + P.r;
  for (let i = 0; i < switches.length; i++) {
    const s = switches[i];
    if (s.timer > 0) s.timer = Math.max(0, s.timer - dt);
    const dx = P.x - s.x, dy = P.y - s.y;
    if (dx * dx + dy * dy < rr * rr) {
      const fresh = s.timer <= 0;
      s.timer = s.duration;
      if (fresh || time - s.ft > 0.6) switchFx(s, fresh);
    }
  }
}

/* One step of free flight for a ball { x, y, vx, vy, r, boosted, pcd }. step() runs it on the real ball; the target ring runs it on a
   copy to see where the ball will be at the next grab. One copy of the arithmetic, so the two cannot drift apart.
   onWall(): called when the ball hits a side rail hard (the real step plays the sound; the copy passes nothing). */
function flightStep(b, dt, onWall) {
  b.vy += G_FREE * dt;
  for (const z of zones) if (b.y > z.y0 && b.y < z.y1) b.vx += z.dir * CFG.WIND_ACCEL * (z.k || 1) * dt;   // wind zones
  for (let i = 0; i < wells.length; i++) wellPull(b, wells[i], dt);                                         // gravity wells (free flight only: flightStep is never run on a rope)
  b.x += b.vx * dt; b.y += b.vy * dt;
  if (portals.length) { if (b.pcd > 0) b.pcd -= dt; else portalHop(b); }                                     // portals (free flight only; velocity is untouched: same speed and direction)
  const sp = Math.hypot(b.vx, b.vy);
  const lim = MAX_FLY * (b.bfly ? CFG.BOOST_FLY : 1.15);        // a ball released from a green anchor flies faster than any other
  if (sp > lim) { b.vx *= lim / sp; b.vy *= lim / sp; }
  // soft side rails
  if (b.x < b.r) { b.x = b.r; if (b.vx < -100 && onWall) onWall(); b.vx = Math.abs(b.vx) * 0.7; }
  else if (b.x > W - b.r) { b.x = W - b.r; if (b.vx > 100 && onWall) onWall(); b.vx = -Math.abs(b.vx) * 0.7; }
}

/* The target ring: the anchor the NEXT grab will take. The grab runs inside step(), right after the ball has moved, so the ring
   looks one step ahead: the ball is moved one step on a copy (same flightStep()), moving anchors are put where they will be,
   and the same pickAnchor() is asked. `dt` is the frame's step length, split the way the main loop splits it. */
const _laBall = { x: 0, y: 0, vx: 0, vy: 0, r: 0, boosted: false, pcd: 0, hop: 0, pin: 0 }, _laEnv = { last: null, lastT: 0, now: 0 };
let _laSaved = new Float64Array(64);
function lookAheadAnchor(dt) {
  const n = Math.max(1, Math.ceil(dt / 0.0167)), sdt = dt / n, t1 = time + sdt;
  const ball = _laBall;
  ball.x = P.x; ball.y = P.y; ball.vx = P.vx; ball.vy = P.vy; ball.r = P.r; ball.boosted = P.boosted; ball.bfly = P.bfly; ball.pcd = P.pcd; ball.hop = 0; ball.pin = P.pin;
  flightStep(ball, sdt);
  /* moving anchors are put where they will be for the pick, then put back (the old code picked from copies of them) */
  const cnt = anchors.length;
  if (_laSaved.length < cnt) _laSaved = new Float64Array(cnt * 2);
  for (let i = 0; i < cnt; i++) { const a = anchors[i]; if (a.type === 'moving') { _laSaved[i] = a.x; a.x = a.baseX + Math.sin(t1 * a.spd + a.phase) * a.amp; } }
  const env = _laEnv; env.last = lastAnchor; env.lastT = lastAnchorT; env.now = t1;     // the cooldown compares by identity: the same anchor objects now
  const t = pickAnchor(ball, anchors, env);
  for (let i = 0; i < cnt; i++) { const a = anchors[i]; if (a.type === 'moving') a.x = _laSaved[i]; }
  return t;
}

/* The grab (called from step() while the button is held and the ball is free), at its old time: after the ball has moved.
   What you saw is what you get: `seen` is the ring that was on screen when the press arrived (P.target as updateFx() left it).
   The look-ahead guesses the length of the next step from the last one; if the real step came out a little different and the pick
   flipped, the anchor on the ring is still the one grabbed, as long as it can be grabbed at all (alive, in reach, not on cooldown).
   With equal step lengths (the bot, the tests, steady 60 Hz) the two always agree and this changes nothing. */
/* Re-grab lock: when the anchor the ball hangs on falls apart (amber fuse or a shrinking anchor) while the button is still down, the ball must NOT
   snap to the next anchor by itself. The player has to lift the finger and press again. Lifting clears the lock (see the free-flight grab below). */
let regrabLock = false;
function grabTarget(seen) {
  const t = findAnchor();
  if (seen && seen !== t && anchorEligible(seen, P, { last: lastAnchor, lastT: lastAnchorT, now: time })) return seen;
  return t;
}

/* Release preview (the "hint"): where the ball goes if the rope is let go right now. Runs releaseKick() + flightStep(), the same code as the real
   release and flight, so the dots are the real path (wells, wind and PORTAL JUMPS included: the dots leave by the exit ring, and a small white
   ring marks where the preview enters and leaves). Pre-allocated: no per-frame allocation. Shown on the first well level and on the first portal level only. */
const HINT_MAX = 16, HINT_EVERY = 5, HINT_STEPS = HINT_MAX * HINT_EVERY, HINT_DT = 1 / 60;
const hintPts = new Float32Array(HINT_MAX * 2), _hintBall = { x: 0, y: 0, vx: 0, vy: 0, r: 0, boosted: false, pcd: 0, hop: 0 };
let hintN = 0, hintHit = false, hintX = 0, hintY = 0, hintJ = false;
const hintJump = new Float32Array(4);                 // where the previewed jump enters (x, y) and leaves (x, y); valid when hintJ
const wellHintOn = () => !save.seen.wellHint && !cfg.bonus && !cfg.daily && !cfg.free && introducedAt(cfg.n).includes('well');
/* clearing the first well level retires the hint for good */
function markWellHintSeen() { if (introducedAt(cfg.n).includes('well') && !save.seen.wellHint) { save.seen.wellHint = 1; persist(); } }
const portalHintOn = () => !save.seen.portalHint && !cfg.bonus && !cfg.daily && !cfg.free && introducedAt(cfg.n).includes('portal');
function markPortalHintSeen() { if (introducedAt(cfg.n).includes('portal') && !save.seen.portalHint) { save.seen.portalHint = 1; persist(); } }
function updateWellHint() {
  hintN = 0; hintHit = false; hintJ = false;
  if (state !== 'playing' || !P.anchor || !(wells.length || portals.length)) return;
  if (!((wells.length && wellHintOn()) || (portals.length && portalHintOn()))) return;
  let near = false;
  for (let i = 0; i < wells.length; i++) { const w = wells[i]; if (Math.hypot(w.x - P.x, w.y - P.y) < w.R + 700) { near = true; break; } }
  for (let i = 0; i < portals.length && !near; i++) { const p = portals[i]; if (Math.min(Math.hypot(p.a.x - P.x, p.a.y - P.y), Math.hypot(p.b.x - P.x, p.b.y - P.y)) < 800) near = true; }
  if (!near) return;
  const b = _hintBall;
  b.x = P.x; b.y = P.y; b.vx = P.vx; b.vy = P.vy; b.r = P.r; b.boosted = P.boosted; b.bfly = P.bfly; b.pcd = P.pcd; b.hop = 0; b.pin = P.pin;
  releaseKick(b, P.anchor, P.charge >= OD_T);
  for (let i = 1; i <= HINT_STEPS; i++) {
    const hx = b.x, hy = b.y;
    flightStep(b, HINT_DT);
    if (b.hop) { if (!hintJ) { hintJ = true; hintJump[0] = hx; hintJump[1] = hy; hintJump[2] = b.x; hintJump[3] = b.y; } b.hop = 0; }
    if (wellCoreHit(b.x, b.y, b.r)) { hintHit = true; hintX = b.x; hintY = b.y; return; }
    if (i % HINT_EVERY === 0) { hintPts[hintN * 2] = b.x; hintPts[hintN * 2 + 1] = b.y; hintN++; }
  }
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
  P.charge = 0; P.pinged = false; P.buffer = 0; P.pcd = 0; P.hop = 0; P.pin = 0; P.bfly = false;
  a.latched = true; a.crack = 0; lastLatched = a;
  if (TUT.active && TUT.demo && !silent) TUT.demo = false;   // player took over: stop demoing
  ringFx(a.x, a.y, anchorCol(a), 60, 0.4);
  burst(a.x, a.y, 8, '#ffffff', 160, 0.35, 8);
  shake = Math.max(shake, 2.5);
  Snd.latch(); Snd.startHum(); if (!silent) Haptic.buzz('latch');
}

/* The launch velocity when the rope is let go: one copy of the arithmetic, used by releaseTether() and by the well hint arc. */
function releaseKick(b, a, charged) {
  const m = charged ? 1.45 : 1.15;
  b.vx *= m; b.vy *= m;
  if (a.type === 'moving') b.vx += a.vx * 0.8;                   // inherit track momentum
  if (a.type === 'boost') { b.vx *= CFG.BOOST_LAUNCH; b.vy *= CFG.BOOST_LAUNCH; }   // green boost anchor: extra launch speed
  const sp = Math.hypot(b.vx, b.vy), cap = a.type === 'boost' ? MAX_FLY * CFG.BOOST_FLY : MAX_FLY;      // a boost release may be faster than any other
  if (sp > cap) { b.vx *= cap / sp; b.vy *= cap / sp; }
}
function releaseTether(forced) {
  const a = P.anchor; if (!a) return;
  const charged = P.charge >= OD_T;
  releaseKick(P, a, charged);
  P.bfly = a.type === 'boost';
  if (a.type === 'boost') { pop(P.x, P.y - 56, 'BOOST!', '#3dff9a', 16); ringFx(P.x, P.y, '#3dff9a', 110, 0.45); }
  if (charged) {
    P.od = OD_TIME; combo++;
    const mm = mult(); peakMult = Math.max(peakMult, mm);
    lv.od++; lv.peak = Math.max(lv.peak, mm);
    if (mm > (save.peakCombo || 1)) { save.peakCombo = mm; }
    pop(P.x, P.y - 34, mm > 1 ? 'OVERDRIVE x' + mm : 'OVERDRIVE', '#ffe27a', 20);
    bumpCombo();
    ringFx(P.x, P.y, '#ffd24a', 90, 0.5);
    ringFx(P.x, P.y, '#ffffff', 55, 0.3);
    burst(P.x, P.y, 16, '#ffd24a', 380, 0.5, 9);      // no full-screen gold flash here (removed)
    shake = Math.max(shake, 5);
    Haptic.buzz('overdrive');
    if (mm >= 10) checkAchievements();           // 10x combo achievement
    checkTask();
  } else {
    loseCombo(); P.od = 0;
    if (!skReleaseFx()) burst(P.x, P.y, 6, '#7ff0ff', 200, 0.3, 6);
  }
  P.anchor = null; P.charge = 0;
  lastAnchor = a; lastAnchorT = time;
  Snd.stopHum();                                  // no launch sound: the flight is silent
}

function loseCombo() { if (combo > 0) { combo = 0; pop(P.x, P.y - 30, 'COMBO LOST', '#ff8a9a', 15); bumpCombo(); Snd.comboLost(); } }
let comboEl = null;
function bumpCombo() { if (!comboEl) return; comboEl.classList.add('bump'); setTimeout(() => comboEl.classList.remove('bump'), 120); }

function smash(b) {
  b.alive = false;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const bits = Math.max(4, Math.round(CFG.GLASS_BITS * pm()));
  for (let i = 0; i < bits; i++) {
    if (partN > Q.profile.maxParts) break;
    const p = newPart();                                       // same order of Math.random() calls as the old object literal
    p.x = b.x + Math.random() * b.w; p.y = cy + rand(-6, 6); p.vx = rand(-260, 260) + P.vx * 0.25; p.vy = rand(-320, 120) + P.vy * 0.25;
    p.life = rand(0.6, 1.1); p.max = 1.1; p.size = rand(4, 9); p.color = Math.random() < 0.5 ? '#cfeaff' : '#8fd0ff'; p.kind = 'shard'; p.rot = Math.random() * TAU; p.vr = rand(-12, 12); p.g = 520;
  }
  burst(cx, cy, 10, '#ffffff', 280, 0.45, 12);
  ringFx(cx, cy, '#9fdcff', 100, 0.45);
  hitStop = HITSTOP; shake = Math.max(shake, 9); flash = 0.25; flashCol = '200,235,255';
  const pts = 500 * mult(); score += pts; pop(cx, cy - 14, '+' + pts, '#cfeaff', 24, true);
  Snd.shatter(); Haptic.buzz('smash');
  save.ach._stats.glass = (save.ach._stats.glass || 0) + 1;
  lv.glass++; checkTask();
  checkAchievements();
}

function collectGem(g) {
  g.got = true; const v = (1 + Math.floor(combo / 4)) * (cfg.bonus ? 2 : 1);
  runShards += v; score += 50 * mult();
  save.ach._stats.shards = (save.ach._stats.shards || 0) + v;
  lv.shards += v; checkTask();
  burst(g.x, g.y, 8, '#ff6bd6', 180, 0.4, 6);
  pop(g.x, g.y - 10, '+' + v + ' {shard}', '#ff8fe3', 14, true);
  Snd.shard(runShards);
  if (save.shards + runShards - banked >= 100) checkAchievements();
}

function bankRun() {
  const d = runShards - banked; if (d > 0) { save.shards += d; banked = runShards; }
  const sc = Math.floor(score);
  recordHeight();
  if (cfg.free) { if (sc > save.freeBest) { save.freeBest = sc; save.newBest = true; } }          // Free mode keeps its own best score
  else if (cfg.daily) {                             // the daily challenge keeps its own score to beat
    const dr = dailyRec();
    if (sc > dr.best) { dr.best = sc; save.newBest = true; }
  } else if (sc > save.best) { save.best = sc; save.newBest = true; }
  persist();
  checkAchievements();
}

/* ---------- Play log: every level / daily attempt, local only ----------
   One record per attempt (a run of one level from startRun to its end):
     lv     level number, 0 = the daily challenge (bonus rounds and Free mode are not attempts)
     ok     1 = cleared, 0 = died or quit
     cause  death cause: laser | rotor | glass | mine | void | boss | quit ('' when cleared)
     h      height reached (m)      s  attempt length (s, game clock)
   Nothing here ever leaves the device. A rewarded-ad revive takes the just-written death record
   back out, because the attempt goes on; its real end (clear or a later game over) is recorded then. */
let attemptStat = false;                  // the current attempt already has its record
function pushAttempt(rec) {
  save.attempts.push(rec);
  if (save.attempts.length > CFG.ATTEMPTS_MAX) save.attempts.splice(0, save.attempts.length - CFG.ATTEMPTS_MAX);
  persist();
}
function noteAttempt(ok, cause) {
  if (attemptStat || cfg.bonus || cfg.free) return;
  if (!ok && cause === 'quit' && state !== 'playing' && state !== 'paused' && state !== 'dead' && state !== 'finish') return;
  attemptStat = true;
  pushAttempt({ lv: cfg.daily ? 0 : cfg.n, ok: ok ? 1 : 0, cause: ok ? '' : (cause || 'crash'),
    h: Math.max(0, Math.floor(-P.bestY / 10)), s: Math.max(0, Math.round(time)) });
}
/* per level (key 0 = daily): attempts, clears, attempts per clear, average height / seconds, death counts */
function statsByLevel() {
  const rows = {};
  for (const a of (save.attempts || [])) {
    const k = a.lv | 0;
    const r = rows[k] || (rows[k] = { attempts: 0, clears: 0, h: 0, s: 0, deaths: {} });
    r.attempts++; if (a.ok) r.clears++;
    r.h += a.h || 0; r.s += a.s || 0;
    if (!a.ok && a.cause) r.deaths[a.cause] = (r.deaths[a.cause] || 0) + 1;
  }
  for (const k in rows) { const r = rows[k]; r.avgH = r.attempts ? Math.round(r.h / r.attempts) : 0; r.avgS = r.attempts ? Math.round(r.s / r.attempts) : 0; }
  return rows;
}
const DEATH_SHORT = { well: 'WELL', laser: 'LASER', rotor: 'ROTOR', glass: 'GLASS', mine: 'MINE', void: 'VOID', boss: 'BOSS', quit: 'QUIT', crash: 'CRASH' };
function statsTopDeath(r) { const t = Object.entries(r.deaths).sort((a, b) => b[1] - a[1])[0]; return t ? { cause: DEATH_SHORT[t[0]] || t[0], n: t[1] } : null; }
/* the "Copy as text" payload: tab-separated, one line per level, parseable by tools/difficulty.js */
function statsText() {
  const rows = statsByLevel(), out = ['SWINGBURST PLAYER STATS', '# local attempt log, nothing leaves this device',
    '# lv attempts clears per_clear avg_height_m avg_seconds top_death'];
  for (const k of Object.keys(rows).map(Number).sort((a, b) => a - b)) {
    const r = rows[k], top = statsTopDeath(r);
    out.push([k === 0 ? 'daily' : k, r.attempts, r.clears, r.clears ? (r.attempts / r.clears).toFixed(1) : '-',
      r.avgH, r.avgS, top ? top.cause.toLowerCase() + '(' + top.n + ')' : '-'].join('\t'));
  }
  return out.join('\n');
}

/* ---------- Best height line, level goals, daily record ---------- */
function dailyRec(key) {
  key = key || localDateKey(new Date());
  const d = save.dailyCh;
  if (d.date !== key) { d.date = key; d.best = 0; d.plays = 0; d.height = 0; d.done = false; }
  return d;
}
function heightRecord() {                             // best height from earlier runs of THIS level (px)
  if (cfg.free) return 0;
  if (cfg.daily) { const d = save.dailyCh; return d.date === cfg.dailyKey ? (d.height || 0) : 0; }
  return save.heights[seq] || 0;
}
function recordHeight() {
  const px = Math.floor(-P.bestY); if (px <= 0 || cfg.free) return;
  if (cfg.daily) { const d = dailyRec(cfg.dailyKey); if (px > d.height) { d.height = px; persist(); } }
  else if (px > (save.heights[seq] || 0)) { save.heights[seq] = px; persist(); }
}
function checkTask() {
  const t = cfg.task; if (!t || lv.done || cfg.bonus || cfg.daily) return;
  if (taskProgress(t) < t.target) return;
  lv.done = true; lv.first = !save.goals[seq];
  save.goals[seq] = 1;
  if (lv.first) { runShards += CFG.GOAL_SHARDS; score += CFG.GOAL_PTS; } else score += 500;
  pop(P.x, P.y - 84, '{check} GOAL COMPLETE', '#9dffb0', 20);
  pop(P.x, P.y - 58, lv.first ? '+' + CFG.GOAL_SHARDS + ' {shard}  +' + CFG.GOAL_PTS : '+500', '#d8ffe4', 14, true);
  ringFx(P.x, P.y, '#9dffb0', 130, 0.6); burst(P.x, P.y, 18, '#9dffb0', 340, 0.6, 8);
  Snd.goal(); Haptic.buzz('star');
  persist(); checkAchievements();
}

/* ---------- Near misses: skim a laser / escape the Void ---------- */
function rewardNearMiss(kind, x, y) {
  if (nearT < CFG.NEAR_GAP || cfg.bonus) return false;
  nearT = 0;
  const isVoid = kind === 'void', pts = Math.round((isVoid ? CFG.VOID_ESC_PTS : CFG.SKIM_PTS) * mult());
  score += pts;
  if (isVoid) lv.voidEsc++; else lv.skim++;
  save.ach._stats.skims = (save.ach._stats.skims || 0) + 1;
  slowT = CFG.SLOWMO_T;                                           // brief slow motion
  const col = isVoid ? '#ff8aa8' : '#9dfff0';
  pop(x, y - 40, (isVoid ? 'VOID ESCAPE' : 'CLOSE CALL') + ' +' + pts, col, 20);
  ringFx(x, y, '#ffffff', 70, 0.35); ringFx(x, y, col, 130, 0.55); burst(x, y, 14, col, 340, 0.5, 7);
  flash = Math.max(flash, 0.2); flashCol = '215,255,250';
  Snd.nearMiss(isVoid); Haptic.buzz('star');
  checkTask(); checkAchievements(); persist();
  return true;
}
/* did the ball cross beam line y this step through the gap [L,R], shaving an edge without being hit? */
function skimLine(y, L, R, px0, py0) {
  if ((py0 - y) * (P.y - y) >= 0 || py0 === P.y) return false;
  const k = (y - py0) / (P.y - py0), x = px0 + (P.x - px0) * k;
  const clear = Math.min(x - L, R - x) - P.r * 0.8;
  return clear >= 0 && clear < CFG.SKIM_CLEAR;
}
function distSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

const DEATH_WHY = { well: 'PULLED INTO A WELL', rotor: 'HIT A ROTOR', laser: 'HIT A LASER', glass: 'HIT GLASS', mine: 'HIT A MINE', void: 'THE VOID CAUGHT YOU', boss: 'HIT BY THE BOSS' };
function die(reason) {
  if (state !== 'playing') return;
  state = 'dead'; deadT = 0; gameOverShown = false; held = false;
  lastDeath = reason; deathsThisLevel++; slowT = 0; voidScare = false; recordHeight();
  if (reason === 'laser' || reason === 'rotor' || reason === 'boss' || reason === 'mine') laserHits++;      // no-hit star is void once hit
  if (hazOn || hazQueue.length) { hazQueue.length = 0; hideHazard(); }
  pop(P.x, P.y - 58, DEATH_WHY[reason] || 'CRASHED', '#ffffff', 18);
  if (!cfg.bonus && !cfg.free) pop(P.x, P.y - 92, Math.floor(clamp(-P.bestY / cfg.goal, 0, 0.99) * 100) + '% THERE', '#ffd24a', 24);
  Snd.stopHum(); Snd.death(); Haptic.buzz('death'); Portal.gameplayStop();
  if (!skDeathFx()) { burst(P.x, P.y, CFG.BURST_DEATH_A, '#dff7ff', 430, 0.8, 5, 'chip', 380); burst(P.x, P.y, CFG.BURST_DEATH_B, '#ffffff', 300, 0.6, 4, 'chip', 380); }
  ringFx(P.x, P.y, '#ff4a6a', 120, 0.6);
  if (reason === 'well') { burst(P.x, P.y, 22, '#ff4d5e', 420, 0.8, 8); burst(P.x, P.y, 12, '#ffffff', 300, 0.6, 7); }   // red + white burst
  shake = CFG.SHAKE_MAX; flash = 0.28; flashCol = '255,40,70';
  P.anchor = null; trailClear();
  if (cfg.bonus) {                       // bonus rounds never cost a life
    pendingClear = true; pop(P.x, P.y - 30, 'BONUS OVER', '#ffd24a', 18);
  } else {
    lives = Math.max(0, lives - 1);
    if (lives > 0) pop(P.x, P.y - 30, '{heart} ' + lives + ' LEFT', '#ff7a94', 20);
    else bankRun();
  }
}

function relocate(od, at) {               // at: put the ball back at this anchor (Free mode revive: the last anchor it held)
  let best = null, bd = 1e9;
  const want = P.bestY + 250;               // respawn just below the best height reached (never deep enough for the Void)
  if (at && !at.dead && anchors.includes(at)) best = at;
  else for (const a of anchors) {
    if (a.dead) continue;
    const d = Math.abs(a.y - want);
    if (d < bd) { bd = d; best = a; }
  }
  if (best) { P.x = best.x; P.y = best === at ? best.y + 120 : Math.min(best.y + 120, P.bestY + 480); } else { P.x = W / 2; P.y = P.bestY + 300; }
  P.vx = 0; P.vy = -380; P.anchor = null; P.target = null; P.charge = 0; P.od = od; P.buffer = 0; P.pcd = 0; P.hop = 0; P.pin = 0; P.bfly = false; trailClear();
  P.bestY = Math.min(P.bestY, P.y);
  for (let i = 0; i < switches.length; i++) switches[i].timer = 0;          // switches: every gate is on again after a respawn
  for (const b of barriers) if (b.mo) resetGateMotion(b);                     // moving gates: the clock starts over at first sight
  barriers = barriers.filter(b => Math.abs((b.kind === 'gate' ? b.y : b.y + b.h / 2) - P.y) > 260);
  if (wells.length) wells = wells.filter(w => Math.hypot(w.x - P.x, w.y - P.y) > w.R + 60);   // like the other hazards: nothing deadly at the respawn point
  voidY = Math.max(voidY, P.y + CFG.VOID_RESPAWN_GAP);
  lastAnchor = null; held = false; voidScare = false; nearT = 0;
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
  if (attemptStat && save.attempts.length && save.attempts[save.attempts.length - 1].lv === (cfg.daily ? 0 : cfg.n)) {
    save.attempts.pop();                  // the run goes on: the game-over record was not the attempt's end
    attemptStat = false;
  }
  $('gameover').classList.add('hide');
  relocate(4, cfg.free ? lastLatched : null);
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
  noteAttempt(true, '');                                  // play log: attempt cleared (bonus / free are skipped inside)
  state = 'clear'; held = false; P.anchor = null; P.charge = 0; pendingClear = false;
  $('levelclear').classList.remove('tutOnly'); TUT.ended = false;
  Snd.stopHum(); Portal.gameplayStop(); Snd.levelClear(); slowT = 0;
  if (cfg.daily) { dailyComplete(); return; }
  if (!wasBonus) { markWellHintSeen(); markPortalHintSeen(); markSwitchHintSeen(); markTwistHintsSeen(); }
  const got = runShards - levelShards0;
  let extra = 0;
  if (!wasBonus) { extra = 3 + cfg.n; runShards += extra; score += 1000 * cfg.n; }
  /* ---- stars (1..3, shown as part of the star rating) ----
     stars = lives left when the level was cleared (1, 2 or 3 of MAX_LIVES)
     a clear with no life lost AND no laser hit also earns the separate NO-HIT bonus:
     star 3 is then drawn as a diamond/spark on the map instead of a plain star
     Bonus round: 1 star for finishing it alive. */
  const noLifeLost = deathsThisLevel === 0;
  const noHit = !wasBonus && noLifeLost && laserHits === 0;
  let starsNow;
  if (wasBonus) starsNow = died ? 0 : 1;
  else starsNow = clamp(lives, 1, 3);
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
  shopClearRewards({ seq, n: cfg.n, bonus: wasBonus, noHit });          // shop gems: touches only save.shop and the clear screen line
  /* --- fill the clear screen --- */
  const next = levelConfig(seq + 1);
  $('lcKicker').textContent = wasBonus ? (died ? 'BONUS ROUND OVER' : 'BONUS ROUND COMPLETE') : 'LEVEL CLEAR';
  $('lcTitle').innerHTML = wasBonus ? '+' + got + ' ' + ico('shard', 'in') : 'LEVEL ' + cfg.n;
  $('lcKicker').textContent = wasBonus ? $('lcKicker').textContent : 'LEVEL COMPLETE';
  $('lcScore').textContent = Math.floor(score).toLocaleString();
  $('lcShards').textContent = got + extra;
  $('lcStars').classList.toggle('hide', wasBonus);
  /* the third star is drawn as a diamond when it was earned as the no-hit bonus star */
  const totalNow = Math.max(starsNow, prevStars);
  $('lcStars').innerHTML = [1, 2, 3].map(i => '<span class="lcStar" data-on="' + (i <= totalNow ? 1 : 0) + '">' + ico('star') + '</span>').join('');
  const hadNoHit = !!save.noHit[seq];                 // a replay never takes a bonus star away
  $('lcNoHit').innerHTML = '';                         // no text on the result screen any more (the bonus star logic above is unchanged)
  $('lcNoHit').classList.toggle('ok', noHit || (!wasBonus && hadNoHit));
  $('btnNext').classList.remove('hide'); $('btnReplay').classList.remove('primary');
  const gl = $('lcGoal'), tk = cfg.task;
  if (tk && !wasBonus) {
    const pr = Math.min(taskProgress(tk), tk.target);
    gl.innerHTML = rich((lv.done || save.goals[seq] ? '{check} ' + tk.text : '{x} ' + tk.text + ' (' + pr + '/' + tk.target + ')') + (lv.done && lv.first ? '  +' + CFG.GOAL_SHARDS + ' {shard}' : ''));
    gl.classList.toggle('ok', !!lv.done || !!save.goals[seq]); gl.classList.remove('hide');
  } else gl.classList.add('hide');
  $('lcLives').innerHTML = heartsHTML();
  $('lcNext').textContent = next.bonus ? 'NEXT: BONUS ROUND - 2x shards, no hazards' : 'Up next: ' + (next.boss ? 'Boss gate' : next.theme.name.toLowerCase());
  $('btnNext').textContent = next.bonus ? 'PLAY BONUS ROUND' : 'PLAY LEVEL ' + next.n;
  if (noHit) setTimeout(() => { if (state === 'clear') Snd.starEarn(); }, 1050);
  $('levelclear').classList.remove('hide');
  revealClear({ score: Math.floor(score), shards: got + extra });
}

function dailyComplete() {                // finishing the daily challenge layout
  const dr = dailyRec(cfg.dailyKey);
  const first = !dr.done; dr.done = true;
  if (first) runShards += CFG.DAILY_CH_FIRST;
  score += 2000 + lives * 500;
  const got = runShards - levelShards0;
  flash = 0.5; flashCol = '255,226,122'; burst(P.x, P.y, 30, '#ffe27a', 420, 0.8, 9);
  bankRun();
  shopDailyRewards(first);                                              // shop gems (own save section only)
  $('lcKicker').textContent = 'DAILY CHALLENGE';
  $('lcTitle').textContent = 'CLEARED';
  $('lcScore').textContent = Math.floor(score).toLocaleString();
  $('lcShards').textContent = got;
  $('lcStars').classList.add('hide'); $('lcGoal').classList.add('hide');
  $('lcNoHit').innerHTML = first ? rich('+' + CFG.DAILY_CH_FIRST + ' {shard} first clear') : '';
  $('lcLives').innerHTML = heartsHTML();
  $('lcNext').textContent = 'Same layout all day';
  $('btnNext').classList.add('hide'); $('btnReplay').classList.add('primary');      // no next level: Replay is the main action
  Snd.starEarn(); $('levelclear').classList.remove('hide');
  revealClear({ score: Math.floor(score), shards: got });
}

/* ---------- Lasers wake up with a warning: harmless and dim until a glow has played, then dangerous ---------- */
const isLaser = b => (b.kind === 'gate' || b.kind === 'spinner') && !b.safe;
/* 0 = asleep, 0..1 = warning glow building, 1 = live. Lasers without an armT (practice ones, old saves) are always live. */
const laserLevel = b => b.armT === undefined ? 1 : b.armT < 0 ? 0 : Math.min(1, b.armT / CFG.LASER_WARN_T);
const laserLive = b => laserLevel(b) >= 1;
function updateLaserWarning(b, dt) {
  if (b.armT === undefined || b.armT >= CFG.LASER_WARN_T) return;
  if (b.armT < 0) {
    if (Math.abs(P.y - (b.kind === 'spinner' ? b.cy : b.y)) < CFG.LASER_ARM_DIST) b.armT = 0;
  } else {
    b.armT += dt;
  }
}

/* mine cycle (game time): 0 dim and harmless 1.5 s, 1 amber warning 0.5 s, 2 red and dangerous 1.2 s */
const mineState = b => { const t = (time + (b.ph || 0)) % 3.2; return t < 1.5 ? 0 : t < 2 ? 1 : 2; };
function mineBreak(b) {
  b.alive = false;
  burst(b.cx, b.cy, 12, '#ffb347', 300, 0.6, 5, 'chip', 340); burst(b.cx, b.cy, 5, '#ffffff', 240, 0.45, 4, 'chip', 340);
  ringFx(b.cx, b.cy, '#ffb347', 90, 0.4);
  hitStop = HITSTOP; shake = Math.max(shake, 7); flash = 0.1; flashCol = '255,190,90';
  if (b.safe) return;
  const pts = 400 * mult(); score += pts; pop(b.cx, b.cy - 14, '+' + pts, '#ffd9a0', 22, true);
  Snd.boom(); Haptic.buzz('smash');
}

function circleRect(cx, cy, r, rx, ry, rw, rh) {
  const nx = Math.max(rx, Math.min(cx, rx + rw)), ny = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - nx, dy = cy - ny; return dx * dx + dy * dy < r * r;
}

/* ---------- Teaching stretch: touching a practice hazard only explains it ---------- */
function practiceTouch(b, smashing) {
  if (b.warned || b.alive === false) return;
  let hit, msg = 'SAFE HERE - NEXT ONE KILLS';
  if (b.kind === 'glass') {
    hit = circleRect(P.x, P.y, P.r, b.x, b.y, b.w, b.h);
    if (hit && smashing) { smash(b); return; }
    msg = 'RELEASE AT 75%+ TO SMASH IT';
  } else if (b.kind === 'spinner') {
    const ca = Math.cos(b.ang) * b.len, sa = Math.sin(b.ang) * b.len;
    hit = distSeg(P.x, P.y, b.cx - ca, b.cy - sa, b.cx + ca, b.cy + sa) < P.r + 4;
  } else if (b.kind === 'mine') {
    hit = Math.hypot(P.x - b.cx, P.y - b.cy) < P.r + b.r;
    if (hit && smashing) { mineBreak(b); return; }
    msg = 'RELEASE AT 75%+ TO DESTROY IT';
  } else hit = Math.abs(P.y - b.y) < P.r + 5 && Math.abs(P.x - b.cx) > b.gap / 2 - P.r;
  if (hit) { b.warned = true; pop(P.x, P.y - 40, msg, '#9dffb0', 14); Snd.ready(); }
}

/* ---------- Simulation step ---------- */
function step(dt) {
  const seen = P.target; P.target = null;   // the ring drawn last frame covers only the first step after it (updateFx() sets it again)
  time += dt; nearT += dt;
  const px0 = P.x, py0 = P.y;
  TUT.update(dt);                       // first-time tutorial watches what the player does
  if (cfg.bonus) { bonusLeft -= dt; if (bonusLeft <= 0) { bonusLeft = 0; levelComplete(); return; } }
  const alt = -P.bestY;
  const prog = cfg.bonus ? 0 : clamp(alt / cfg.goal, 0, 1);
  const vrow = (cfg.bonus || cfg.free) ? null : rowFor(cfg);          // rowFor: the daily reads its frozen DAILY_TABLE, a level its table row
  voidY -= (cfg.bonus ? CFG.VOID_BONUS_SPEED : cfg.free ? freeVoid(alt) : vrow.v0 + prog * (vrow.v1 - vrow.v0)) * dt;
  voidY = Math.min(voidY, P.bestY + CFG.VOID_GAP);

  /* moving anchors / gates */
  for (const a of anchors) {
    if (a.type === 'moving') {
      const nx = a.baseX + Math.sin(time * a.spd + a.phase) * a.amp;
      a.dx = nx - a.x; a.vx = a.dx / dt; a.x = nx;
    }
  }
  for (const b of barriers) {
    if (b.mo) updateGateMotion(b, dt, P.y);
    else if (b.kind === 'gate' && b.amp) b.cx = b.baseCx + Math.sin(time * b.spd + b.ph) * b.amp;
    else if (b.kind === 'spinner') b.ang = b.ph + b.w * time;
    else if (b.kind === 'mine' && b.alive !== false) b.cx = b.baseCx + Math.sin(time * b.spd + b.ph) * b.amp;
    if (isLaser(b)) updateLaserWarning(b, dt);
  }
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
    const bo = a.type === 'boost' ? CFG.BOOST_ORBIT : 1;          // green anchor: the swing is clearly faster than on any other anchor
    vt *= Math.pow(ORBIT_BOOST, 60 * dt * (bo > 1 ? CFG.BOOST_ACCEL : 1));     // gentle rotational boost (stronger on a green anchor)
    let sg = vt >= 0 ? 1 : -1, sp = Math.abs(vt);
    if (sp < 1) sg = P.dir;
    sp = clamp(sp, MIN_ORBIT * (bo > 1 ? CFG.BOOST_MIN : 1), MAX_ORBIT * bo); P.dir = sg;
    P.vx = tx * sp * sg; P.vy = ty * sp * sg;

    P.charge = Math.min(1, P.charge + CHARGE_RATE * (a.type === 'boost' ? CFG.BOOST_CHARGE : 1) * dt);
    Snd.setHum(P.charge);
    if (!P.pinged && P.charge >= OD_T) {
      P.pinged = true; Snd.ready(); ringFx(P.x, P.y, '#ffd24a', 60, 0.35); pop(P.x, P.y - 34, 'RELEASE!', '#ffe27a', 16);
    }
    if (a.type === 'fragile') {
      a.crack += dt;
      if (Math.random() < 0.15) Snd.crack();
      if (a.crack >= FRAGILE_T) {
        a.dead = true; anchorDied = true; regrabLock = true;
        burst(a.x, a.y, 26, '#ffb020', 420, 0.7, 9); burst(a.x, a.y, 10, '#ffffff', 300, 0.4, 8);
        ringFx(a.x, a.y, '#ffb020', 110, 0.5); shake = Math.max(shake, 8); Snd.boom();
        releaseTether(true);
      }
    } else if (!blinkOn(a)) {                                // blink anchor faded while held: let go, no damage
      regrabLock = true; shrinkFx(a); releaseTether(true);
    }
  } else {
    // ---- Free flight ----
    flightStep(P, dt, wallHit);
    if (P.hop) { portalFx(P.hop); P.hop = 0; }                    // the ball just used a portal: effects (the jump itself happened inside flightStep)
    if (P.od > 0) {
      P.od -= dt;
      if (P.od <= 0) { P.od = 0; loseCombo(); }         // no sustained Overdrive drone: removed, it sounded harsh
    }
    // holding keeps looking for an anchor for as long as the button is down (no more 0.12 s give-up)
    if (!held) regrabLock = false;                                // lifting the finger arms the next grab
    if (held && !regrabLock) {
      const t = grabTarget(seen); if (t) latch(t);
    }
  }

  // altitude score
  if (P.y < P.bestY) { score += (P.bestY - P.y) * 0.1 * mult(); P.bestY = P.y; }
  if (cfg.free) freeTick();
  if (!cfg.bonus && -P.bestY >= cfg.goal) { startFinish(); return; }
  if (!cfg.bonus && !cfg.free && !cfg.daily) {
    if (!tierShown) { tierShown = true; if (cfg.n % 5 === 0) pop(P.x, P.y - 90, cfg.n >= 35 ? 'EXTREME' : 'HARD', '#ff4d5e', 28); }
    if (!stretchShown && -P.bestY >= cfg.goal * 0.8) { stretchShown = true; pop(P.x, P.y - 90, 'FINAL STRETCH', '#ffd24a', 24); }
  }
  for (const id in featAlt) {
    if (featShown[id] || -P.bestY < featAlt[id] - 450) continue;
    featShown[id] = 1;
    if (!save.seen[id] || cfg.free) { save.seen[id] = 1; persist(); const f = FEATURES.find(f => f.id === id); showHazard(f.msg, f.sub, f.twist ? 'NEW TWIST' : undefined); }
  }

  if (switches.length) updateSwitches(dt);       // switch timers count down (game time) and a touch re-arms them; before the hazard tests, so touching a switch and crossing its gate in one step is safe

  // gravity well core: same death / restart flow as the other hazards
  if (wells.length && wellCoreHit(P.x, P.y, P.r)) { die('well'); return; }

  // boss gate collision (a pass costs shards, not lives; brief invulnerability so one pass = one hit)
  if (boss && boss.active && !boss.passed && boss.cool <= 0 && bossHitTest(P.x, P.y, P.r * 0.8)) {
    boss.cool = CFG.BOSS_COOL; boss.hitT = 0.3;
    Snd.bossHit(); die('boss'); return;              // the boss beams cost a life, like any laser
  }

  // collisions
  const smashing = P.od > 0 || (P.anchor && P.charge >= OD_T);
  const pr = P.r * 0.8;
  for (const b of barriers) {
    if (b.safe) { practiceTouch(b, smashing); continue; }      // teaching stretch: never kills
    if (b.kind === 'glass') {
      if (!b.alive) continue;
      if (circleRect(P.x, P.y, P.r, b.x + 2, b.y + 2, b.w - 4, b.h - 4)) {
        if (smashing) smash(b); else { die('glass'); return; }
      }
    } else if (b.kind === 'mine') {
      if (b.alive === false || Math.abs(P.y - b.cy) > 80) continue;
      if (Math.hypot(P.x - b.cx, P.y - b.cy) < pr + b.r - 2) {
        if (smashing) mineBreak(b); else if (mineState(b) === 2) { die('mine'); return; }
      }
    } else if (b.kind === 'spinner') {
      if (!laserLive(b)) continue;                              // still warming up: cannot hurt yet
      if (Math.abs(P.y - b.cy) > b.len + 140) { b.minD = 1e9; continue; }
      const ca = Math.cos(b.ang) * b.len, sa = Math.sin(b.ang) * b.len;
      const d = distSeg(P.x, P.y, b.cx - ca, b.cy - sa, b.cx + ca, b.cy + sa);
      if (d < pr + 4) { die('rotor'); return; }
      if (d < 90) b.minD = Math.min(b.minD, d);
      else if (b.minD < 1e8) { if (b.minD < pr + 4 + CFG.SKIM_CLEAR + 2) rewardNearMiss('skim', P.x, P.y); b.minD = 1e9; }
    } else {
      if (!laserLive(b)) continue;                              // still warming up: cannot hurt yet
      if (b.gid !== undefined && barrierOff(b)) continue;       // a switch has opened this gate: cannot hurt (and no skim reward)
      const L = b.cx - b.gap / 2, R = b.cx + b.gap / 2;
      if (circleRect(P.x, P.y, pr, -3000, b.y - 5, L + 3000, 10) || circleRect(P.x, P.y, pr, R, b.y - 5, W + 3000 - R, 10)) { die('laser'); return; }
      if (skimLine(b.y, L, R, px0, py0)) rewardNearMiss('skim', P.x, P.y);
    }
  }
  if (boss && boss.active && !boss.passed && boss.hitT <= 0 && !(switches.length && bossOff())) {      // threading the boss gate close to an emitter (not while a switch holds it open)
    const L = boss.cx - boss.gap / 2, R = boss.cx + boss.gap / 2;
    if (skimLine(boss.y, L, R, px0, py0) || skimLine(boss.yTop, L, R, px0, py0)) rewardNearMiss('skim', P.x, P.y);
  }
  const magnet = P.od > 0 ? 70 : 28;
  for (const g of gems) {
    if (g.got) continue;
    const dx = g.x - P.x, dy = g.y - P.y, d2 = dx * dx + dy * dy;
    if (d2 < magnet * magnet) collectGem(g);
  }
  if (P.y + P.r > voidY) { die('void'); return; }
  /* the Void got scary close, then you climbed away: reward the escape */
  if (!cfg.bonus) {
    const vd = voidY - P.y - P.r;
    if (vd < CFG.VOID_SCARE) voidScare = true;
    else if (voidScare && vd > CFG.VOID_ESCAPE && rewardNearMiss('void', P.x, P.y)) voidScare = false;
  }
}

function wallHit() {
  wallFlash = 1; shake = Math.max(shake, 3); Snd.wall(); Snd.clink();
  burst(P.x, P.y, 6, '#8fa8ff', 160, 0.3, 5);
  loseCombo();
}

/* ---------- Per-frame effects & housekeeping ---------- */
/* The trail is a ring buffer of numbers (power-of-two capacity, doubles when full): no object per point, no Array.shift().
   Point i (0 = oldest) lives at index (trHead + i) & (trCap - 1). */
let trCap = 128, trX = new Float64Array(trCap), trY = new Float64Array(trCap), trT = new Float64Array(trCap), trJx = new Float64Array(trCap), trJy = new Float64Array(trCap);
let trHead = 0, trN = 0;
function trailClear() { trHead = 0; trN = 0; }
function trailGrow() {
  const nc = trCap * 2, nx = new Float64Array(nc), ny = new Float64Array(nc), nt = new Float64Array(nc), njx = new Float64Array(nc), njy = new Float64Array(nc);
  for (let i = 0; i < trN; i++) { const j = (trHead + i) & (trCap - 1); nx[i] = trX[j]; ny[i] = trY[j]; nt[i] = trT[j]; njx[i] = trJx[j]; njy[i] = trJy[j]; }
  trX = nx; trY = ny; trT = nt; trJx = njx; trJy = njy; trCap = nc; trHead = 0;
}
function pushTrail() {
  if (trN === trCap) trailGrow();
  const i = (trHead + trN) & (trCap - 1);
  trX[i] = P.x; trY[i] = P.y; trT[i] = time; trJx[i] = rand(-9, 9); trJy[i] = rand(-9, 9); trN++;
  while (trN > 0 && time - trT[trHead] > CFG.TRAIL_LEN) { trHead = (trHead + 1) & (trCap - 1); trN--; }
}
function updateParts(dt) {
  for (let i = partN - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt;
    if (p.life <= 0) { const last = --partN; parts[i] = parts[last]; parts[last] = p; continue; }     // swap-remove; the spent object is parked for reuse
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.rot += p.vr * dt;
    if (p.kind !== 'shard') { const d = Math.pow(0.15, dt); p.vx *= d; p.vy *= d; }
  }
  for (let i = popN - 1; i >= 0; i--) {
    const p = pops[i]; p.life -= dt; p.y -= 38 * dt;
    if (p.life <= 0) dropPop(i);
  }
}
function updateFx(dt) {
  updateParts(dt);
  pushTrail();
  P.target = (!P.anchor && state === 'playing') ? lookAheadAnchor(dt) : null;
  updateWellHint();      // the ring: the anchor the next grab takes (see lookAheadAnchor)
  const sk = curSkin();
  const fxMul = Q.profile.particleMul;
  if (sk.id === 'solar' && state === 'playing' && Math.hypot(P.vx, P.vy) > 120 && Math.random() < 0.7 * fxMul && partN < Q.profile.maxParts) {
    const p = newPart();
    p.x = P.x + rand(-4, 4); p.y = P.y + rand(-4, 4); p.vx = rand(-40, 40) - P.vx * 0.1; p.vy = rand(-40, 40) - P.vy * 0.1; p.life = 0.5; p.max = 0.5;
    p.size = rand(3, 6); p.color = Math.random() < 0.5 ? '#ff7a1a' : '#ffe066'; p.kind = 'spark'; p.rot = 0; p.vr = 0; p.g = 80;
  }
  if (P.od > 0 && Math.random() < 0.6 * fxMul && partN < Q.profile.maxParts) {
    const p = newPart();
    p.x = P.x + rand(-5, 5); p.y = P.y + rand(-5, 5); p.vx = rand(-30, 30); p.vy = rand(-30, 30); p.life = 0.4; p.max = 0.4;
    p.size = rand(3, 6); p.color = '#ffd24a'; p.kind = 'spark'; p.rot = 0; p.vr = 0; p.g = 0;
  }
  // cleanup
  if (anchors.length > 40 || barriers.length > 30 || gems.length > 60) {
    const lim = voidY + 500;
    anchors = anchors.filter(a => !a.dead && a.y < lim);
    anchorDied = false;
    barriers = barriers.filter(b => (b.kind === 'gate' ? b.y : b.y + b.h) < lim && (b.kind !== 'glass' || b.alive));
    gems = gems.filter(g => !g.got && g.y < lim);
    zones = zones.filter(z => z.y0 < lim);
    if (wells.length) wells = wells.filter(w => w.y - w.R < lim);
    if (switches.length) switches = switches.filter(s => s.y < lim);
    if (portals.length) portals = portals.filter(p => Math.min(p.a.y, p.b.y) - p.R < lim);   // (a pair is kept while either ring is still above the cut)
  } else if (anchorDied) {
    anchors = anchors.filter(a => !a.dead);
    anchorDied = false;
  }
}
let heartT = 0, stretchShown = false, tierShown = false;
function updateCamera(dt, snap) {
  const sp = Math.hypot(P.vx, P.vy);
  const tz = 1 - 0.15 * clamp((sp - 320) / 480, 0, 1);
  zoom += (tz - zoom) * (snap ? 1 : Math.min(1, dt * 2.2));
  const target = P.y - viewH() * 0.65;
  camY += (target - camY) * (snap ? 1 : Math.min(1, dt * 9));
  generate(camY - 700);
  /* music intensity follows level progress (0 at start, 1 near the finish) + a little heat from the live combo */
  const prog = cfg.bonus ? Math.min(1, 1 - bonusLeft / Math.max(1, cfg.time)) * 0.6 : clamp(-P.bestY / (cfg.free ? 60000 : Math.max(1, cfg.goal)), 0, 1);
  const heat = state === 'playing' ? Math.min(0.12, combo * 0.015) : 0;
  const dread = state === 'playing' ? clamp(1 - (voidY - P.y) / 380, 0, 1) : 0;
  Snd.setIntensity(state === 'playing' ? clamp(prog * 0.92 + heat + dread * 0.4, 0, 1) : 0);
  heartT = Math.max(0, heartT - dt);
  if (dread > 0.15 && heartT <= 0) {               // heartbeat: faster and louder as the Void closes in
    Snd.tone(75, 45, 0.11, 'sine', 0.25 + 0.25 * dread); Snd.tone(65, 40, 0.1, 'sine', 0.18 + 0.2 * dread, 0.14);
    heartT = 0.95 - 0.5 * dread;
  }
}
