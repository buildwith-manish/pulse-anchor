'use strict';
/* Which anchor the ball grabs. Run: node tools/test-anchor.js   (also run by tools/test.js)
     - consistent:  same position + velocity + world = same anchor, every time; no randomness; ties go to the earlier anchor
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
  G('save.tutDone = true; TUT.stop(false); startRun(2); generate(-3000); state = "playing"; P.x = anchors[3].x + 40; P.y = anchors[3].y + 130; P.vx = 120; P.vy = -280; P.anchor = null');
  const snap = () => G('JSON.stringify([P.x, P.y, P.vx, P.vy, anchors.map(a => [a.x, a.y, a.dead, a.latched]), lastAnchor && lastAnchor.x, lastAnchorT, time])');
  const s0 = snap(), first = G('anchors.indexOf(findAnchor())');
  assert.ok(first >= 0, 'findAnchor found nothing on a live level');
  for (let i = 0; i < 500; i++) assert.strictEqual(G('anchors.indexOf(findAnchor())'), first, 'findAnchor changed its answer with no input change');
  assert.strictEqual(snap(), s0, 'findAnchor changed the game state');
}
console.log('OK: anchor picking is consistent (1000 identical calls, no randomness, ties by anchor order)');
