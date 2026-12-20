'use strict';
/* Which anchor the ball grabs. Run: node tools/test-anchor.js   (also run by tools/test.js)
     - consistent:  same position + velocity + world = same anchor, every time; no randomness; ties go to the earlier anchor
     - the ring:    the highlighted anchor is the anchor that is grabbed (20 presses from one spot, sweeps, jitter, moving anchors, cooldown)
   Everything goes through pickAnchor() / findAnchor(), the same functions the grab, the bot and the target ring use. */
const assert = require('assert'), G = require('./harness').load();
const pick = G('pickAnchor');
const A = (x, y, extra) => Object.assign({ x, y, type: 'normal', dead: false, r: 14 }, extra);
const ball = (x, y, vx = 0, vy = 0) => ({ x, y, vx, vy });
const env = (extra) => Object.assign({ last: null, lastT: -9, now: 10, barriers: [], boss: null, r: 9 }, extra);
const idx = (list, a) => list.indexOf(a);

/* ---------- consistent: no randomness, no side effects, ties by anchor order ---------- */
{
  const list = [A(120, -40), A(300, -150), A(200, -220), A(60, -90), A(330, 60)];
  const b = ball(200, 0, 90, -300), e = env();
  const before = JSON.stringify([b, list, e]);
  G('globalThis.__rnd = Math.random');
  G('Math.random = () => { throw new Error("the picker must not use randomness"); }');
  try {
    const first = pick(b, list, e);
    assert.ok(first, 'expected an anchor in range');
    for (let i = 0; i < 1000; i++) assert.strictEqual(pick(b, list, e), first, 'same input, different anchor on call ' + i);
    /* a fresh copy of the same world (different objects, same numbers) picks the same slot */
    const copy = JSON.parse(JSON.stringify(list));
    assert.strictEqual(idx(copy, pick(JSON.parse(JSON.stringify(b)), copy, JSON.parse(JSON.stringify(e)))), idx(list, first), 'copy of the world picked another slot');
    assert.strictEqual(JSON.stringify([b, list, e]), before, 'the picker changed its input');
  } finally { G('Math.random = globalThis.__rnd'); }
}
{
  /* exact tie: two anchors mirrored about the ball, ball at rest -> identical score -> the first one in the list wins */
  const L = A(140, -120), R = A(260, -120), b = ball(200, 0);
  assert.strictEqual(pick(b, [L, R], env()), L, 'tie must go to the first anchor in the list');
  assert.strictEqual(pick(b, [R, L], env()), R, 'tie must go to the first anchor in the list (reversed list)');
  /* three-way tie, with a dead anchor first and one out of range in between */
  const dead = A(200, -100, { dead: true }), far = A(200, -900), c1 = A(140, -120), c2 = A(260, -120), c3 = A(140, -120);
  assert.strictEqual(pick(b, [dead, far, c2, c1, c3], env()), c2, 'dead / out-of-range anchors are skipped, then the earliest of the tied wins');
}
{
  /* the game's own findAnchor(): repeated calls on a live level give one answer and leave the game untouched */
  G('save.tutDone = true; TUT.stop(false); startRun(2); generate(-3600); state = "playing"; P.x = anchors[3].x + 40; P.y = anchors[3].y + 130; P.vx = 120; P.vy = -280; P.anchor = null');
  const snap = () => G('JSON.stringify([P.x, P.y, P.vx, P.vy, anchors.map(a => [a.x, a.y, a.dead, a.latched]), lastAnchor && lastAnchor.x, lastAnchorT, time])');
  const s0 = snap(), first = G('anchors.indexOf(findAnchor())');
  assert.ok(first >= 0, 'findAnchor found nothing on a live level');
  for (let i = 0; i < 500; i++) assert.strictEqual(G('anchors.indexOf(findAnchor())'), first, 'findAnchor changed its answer with no input change');
  assert.strictEqual(snap(), s0, 'findAnchor changed the game state');
}
console.log('OK: anchor picking is consistent (1000 identical calls, no randomness, ties by anchor order)');

/* ---------- the rule: nearest, unless a higher anchor is almost as near and the ball moves toward it ---------- */
{
  const R = G('CFG.NEAR_RATIO'), e = env();
  /* the reported case (screenshot): ball moving down-left, purple (moving) anchor 129 px away below, blue 218 px away above (1.69x farther) */
  const purple = A(489, 432, { type: 'moving' }), blue = A(501, 141), b = ball(583, 343, -180, 150);
  assert.strictEqual(pick(b, [purple, blue], e), purple, 'the nearer anchor must win in the reported case');
  assert.strictEqual(pick(b, [blue, purple], e), purple, 'same, other list order');
  /* nearest wins when nothing above is close enough */
  const rest = ball(200, 0), near = A(330, 0), highFar = A(200, -(130 * R + 12));
  assert.strictEqual(pick(rest, [highFar, near], e), near, 'an anchor above but clearly farther must lose');
  /* a higher anchor wins inside the ratio (ball at rest, or moving toward it) */
  const level = A(330, 0), higher = A(200 + Math.sqrt(150 * 150 - 100 * 100), -100);       // 150 px vs 130 px: inside 1.5x
  assert.strictEqual(pick(rest, [level, higher], e), higher, 'inside the ratio, the higher anchor must win (ball at rest)');
  assert.strictEqual(pick(ball(200, 0, 40, -300), [level, higher], e), higher, 'moving toward the higher one: it must win');
  /* ...but not when the ball is flying away from it */
  assert.strictEqual(pick(ball(200, 0, 150, 260), [level, higher], e), level, 'flying away from the higher anchor: the nearer one must win');
  /* among several higher anchors in range, the highest wins; a lower one never beats the nearest */
  const h1 = A(230, -100), h2 = A(260, -140), below = A(200, 100);
  assert.strictEqual(pick(rest, [h1, h2, level], e), h2, 'the highest anchor inside the ratio must win');
  assert.strictEqual(pick(rest, [below, level], e), below, 'nothing above: the nearest wins, even if it is below');
  /* the anchor just released: skipped during the cooldown, then counts as 1.3x farther */
  const last = A(200, -60), other = A(200 + 70, 0);
  assert.strictEqual(pick(rest, [last, other], env({ last, lastT: 9.9, now: 10 })), other, 'cooldown: the just-released anchor is skipped');
  assert.strictEqual(pick(rest, [last, other], env({ last, lastT: 5, now: 10 })), last, 'after the cooldown a clearly nearer last anchor can be grabbed again');
  /* no randomness: the same input gives the same anchor */
  for (let i = 0; i < 200; i++) assert.strictEqual(pick(b, [purple, blue], e), purple);
  assert.ok(R >= 1.3 && R <= 2, 'NEAR_RATIO should stay between 1.3 and 2');
}
console.log('OK: anchor rule (nearest wins unless a higher one is almost as near and ahead of the ball)');

const at = (b, dist, deg, extra) => A(b.x + dist * Math.cos(deg * Math.PI / 180), b.y - dist * Math.sin(deg * Math.PI / 180), extra);
/* ---------- the highlighted anchor is the grabbed anchor ----------
   The grab keeps its old timing (inside step(), right after the ball has moved); the ring is computed at the end of the frame from a
   one-step look-ahead (updateFx -> lookAheadAnchor), through the same pickAnchor(). Each trial: put the ball somewhere, run a frame's
   updateFx (the ring appears), press, run the next step (the grab), and compare. */
G(`(() => {
  for (const k in Snd) if (typeof Snd[k] === 'function') Snd[k] = () => {};
  Snd.sus = {}; burst = ringFx = pop = () => {}; Haptic.buzz = () => {};
  save.tutDone = true; TUT.stop(false); startRun(2); generate(-3600); state = 'playing';
  globalThis.__trial = (ax, dx, dy, vx, vy, dt, dt2) => {          // dt2: the length of the next frame's step if it is not the same          // ball at anchor #ax + (dx, dy); returns [ring index, grabbed index]
    state = 'playing'; barriers = []; boss = null; awaitPress = false; hitStop = 0; held = false;
    const a = anchors[ax]; P.x = a.x + dx; P.y = a.y + dy; P.vx = vx; P.vy = vy; P.anchor = null; P.target = null; P.boosted = false; P.bestY = P.y;
    voidY = P.y + 5000; lastAnchor = null; lastAnchorT = -9; for (const q of anchors) { q.latched = false; q.dead = false; }
    const sdt = dt / Math.max(1, Math.ceil(dt / 0.0167));          // the main loop splits a long frame into steps of this length
    updateFx(dt);                                                 // the frame ends: the ring is drawn from this
    const ring = ringTarget() ? anchors.indexOf(ringTarget()) : -1;
    held = true;                                                  // the press arrives between frames
    step(dt2 === undefined ? sdt : dt2);                          // the next frame's first step: ball moves, then the grab
    const grab = P.anchor ? anchors.indexOf(P.anchor) : -1;
    const stillGrabbable = ring >= 0 && anchorEligible(anchors[ring], P, { last: null, lastT: -9, now: time });   // checked where the ball is now
    held = false; if (P.anchor) releaseTether(true);
    return [ring, grab, state, stillGrabbable];
  };
})()`);
const trial = (...a) => G('__trial(' + a.join(',') + ')');
{
  /* a. 20 presses from the same spot: the same anchor every time, and it is the one the ring showed */
  const seen = [];
  for (let i = 0; i < 20; i++) { const [ring, grab, st] = trial(3, 40, 150, -40, -200, 1 / 60); assert.strictEqual(st, 'playing'); assert.ok(ring >= 0, 'no ring on press ' + i); assert.strictEqual(grab, ring, 'press ' + i + ' grabbed #' + grab + ' but the ring showed #' + ring); seen.push(grab); }
  assert.strictEqual(new Set(seen).size, 1, '20 presses from one spot must all grab the same anchor: ' + seen);
  /* b. a sweep of positions and velocities, over several anchors and several frame lengths */
  let n = 0, withRing = 0, noRingNoGrab = 0;
  for (const dt of [1 / 60, 1 / 120, 1 / 30, 1 / 45])
    for (const ax of [2, 5, 9, 14])
      for (let dx = -220; dx <= 220; dx += 44) for (let dy = -120; dy <= 280; dy += 40)
        for (const [vx, vy] of [[0, 0], [160, -260], [-300, -420], [90, 380], [-60, 120], [420, -80]]) {
          const [ring, grab, st] = trial(ax, dx, dy, vx, vy, dt); if (st !== 'playing') continue;
          n++; if (ring >= 0) withRing++; else if (grab < 0) noRingNoGrab++;
          assert.strictEqual(grab, ring, `sweep: anchor #${ax} dx ${dx} dy ${dy} v (${vx},${vy}) dt ${dt.toFixed(4)}: grabbed #${grab}, ring #${ring}`);
        }
  assert.ok(withRing > 400, 'the sweep should exercise many rings (' + withRing + ' of ' + n + ')');
  console.log(`OK: ring == grab: 20 presses from one spot, and a sweep of ${n} positions / speeds / step lengths (${withRing} with a ring, ${noRingNoGrab} with neither)`);
}
{
  /* b2. the next step is not the length the ring guessed (frame-time jitter, a 120 Hz screen, slow motion): the anchor on the ring is
     still the one grabbed, unless that step carried the ball out of its reach (the ring sat on an anchor at the very edge of reach) */
  let n = 0, edge = 0;
  for (const [d1, d2] of [[1 / 60, 1 / 50], [1 / 60, 1 / 75], [1 / 60, 1 / 40], [1 / 120, 1 / 60], [1 / 60, 1 / 120]])
    for (const ax of [2, 9]) for (let dx = -220; dx <= 220; dx += 22) for (let dy = -120; dy <= 280; dy += 20)
      for (const [vx, vy] of [[160, -260], [-300, -420], [90, 380], [420, -80]]) {
        const [ring, grab, st, ok] = JSON.parse(G(`JSON.stringify(__trial(${ax}, ${dx}, ${dy}, ${vx}, ${vy}, ${d1}, ${d2}))`)); if (st !== 'playing') continue; n++;
        if (ring >= 0 && ok) assert.strictEqual(grab, ring, `jitter: anchor #${ax} dx ${dx} dy ${dy} v (${vx},${vy}) dt ${d1.toFixed(4)}/${d2.toFixed(4)}: grabbed #${grab}, ring #${ring}`);
        else if (ring >= 0) edge++;
      }
  assert.ok(edge / n < 0.01, 'too many rings that end up out of reach: ' + edge + ' of ' + n);
  console.log(`OK: ring == grab when the next step has another length (${n} trials; ${edge} where that step carried the ringed anchor out of reach)`);
}
{
  /* c. moving anchors, wind zones and the side rails are part of the look-ahead too: the ring still equals the grab */
  G('startRun(6); generate(-7000); state = "playing"');
  const kinds = JSON.parse(G('JSON.stringify([anchors.filter(a => a.type === "moving").length, zones.length])'));
  let n = 0;
  for (let ax = 0; ax < Math.min(30, G('anchors.length')); ax++)
    for (let dx = -200; dx <= 200; dx += 50) for (const [vx, vy] of [[0, -200], [300, -300], [-420, 100]]) {
      const [ring, grab, st] = trial(ax, dx, 120, vx, vy, 1 / 60); if (st !== 'playing') continue; n++;
      assert.strictEqual(grab, ring, `level 20: anchor #${ax} dx ${dx} v (${vx},${vy}): grabbed #${grab}, ring #${ring}`);
    }
  console.log(`OK: ring == grab on a level with ${kinds[0]} moving anchors and ${kinds[1]} wind zones (${n} trials)`);
}
{
  /* c2. a MOVING anchor just released is on its 0.3 s cooldown: the look-ahead moves anchors on copies, the cooldown must still hold */
  G('startRun(6); generate(-7000); state = "playing"');
  const movers = JSON.parse(G('JSON.stringify(anchors.map((a, i) => a.type === "moving" ? i : -1).filter(i => i >= 0))'));
  assert.ok(movers.length > 0, 'test set-up: level 6 has moving anchors (beat 4, level beats task)'); let n = 0;
  for (const m of movers) for (const [dx, dy] of [[30, 60], [-50, 90], [10, 130], [70, 40]]) {
    const r = JSON.parse(G(`(() => { const dt = 1 / 60, a = anchors[${m}]; state = 'playing'; barriers = []; boss = null; awaitPress = false; hitStop = 0; held = false;
      for (const q of anchors) { q.latched = false; q.dead = false; } P.anchor = null; P.boosted = false; P.x = a.x + ${dx}; P.y = a.y + ${dy}; P.vx = 40; P.vy = -150; P.bestY = P.y; voidY = P.y + 5000;
      lastAnchor = a; lastAnchorT = time;                          // released this very moment
      updateFx(dt); const ring = ringTarget() ? anchors.indexOf(ringTarget()) : -1; held = true; step(dt);
      const grab = P.anchor ? anchors.indexOf(P.anchor) : -1; held = false; if (P.anchor) releaseTether(true); return JSON.stringify([ring, grab, state]); })()`));
    if (r[2] !== 'playing') continue; n++;
    assert.notStrictEqual(r[0], m, `the ring sat on the anchor #${m} that was just released`); assert.notStrictEqual(r[1], m, `grabbed the anchor #${m} that was just released`);
    assert.strictEqual(r[1], r[0], `moving anchor #${m} on cooldown: grabbed #${r[1]}, ring #${r[0]}`);
  }
  assert.ok(n >= 8, 'too few cooldown trials ran: ' + n);
  console.log(`OK: a just-released moving anchor is skipped by both the ring and the grab (${n} trials)`);
}
{
  /* d. the ring is only drawn while flying in play */
  G('startRun(2); generate(-3600); state = "playing"; barriers = []; boss = null; P.anchor = null; P.target = anchors[0]');
  assert.strictEqual(G('ringTarget() === anchors[0]'), true, 'ring should show while flying in play');
  for (const st of ['paused', 'dead', 'finish', 'menu', 'map', 'clear']) { G(`state = "${st}"`); assert.strictEqual(G('ringTarget()'), null, 'no ring in state ' + st); }
  G('state = "playing"; P.anchor = anchors[0]'); assert.strictEqual(G('ringTarget()'), null, 'no ring while attached');
  G('P.anchor = null');
  const st = G('JSON.stringify([targetRingStyle(1, false), targetRingStyle(9.7, false), targetRingStyle(1, true), targetRingStyle(9.7, true)])'), [m1, m2, r1, r2] = JSON.parse(st);
  assert.ok(m1.alpha <= 0.45 && m1.width <= 2, 'the ring must be faint and thin'); assert.notStrictEqual(m1.offset, m2.offset, 'the dashes crawl normally');
  assert.deepStrictEqual([r1.offset, r2.offset, r1.alpha], [0, 0, m1.alpha], 'under reduced motion the ring stands still');
  console.log('OK: ring only while flying in play; faint; static with reduced motion');
}

/* ---------- startRun() must not throw ----------
   'use strict' turns an assignment to an undeclared name into a ReferenceError, which killed every run start once (anchorDied was used in 12-flow.js but not declared). */
{
  assert.strictEqual(G('anchorDied'), false, 'anchorDied must be declared (a ReferenceError here means startRun() crashes)');
  G('startRun(2)');
  console.log('OK: startRun() runs without a ReferenceError');
}
