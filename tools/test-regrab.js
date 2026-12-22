'use strict';
/* Re-grab lock. Run: node tools/test-regrab.js   (also run by tools/test.js)
   When the anchor the ball hangs on falls apart (amber fragile fuse, or a blink anchor fading out) while the button is still down, the ball must not
   snap to the next anchor by itself: it grabs again only after the player lifts the finger and presses again. */
const assert = require('assert'), G = require('./harness').load();

G(`(() => {
  for (const k in Snd) if (typeof Snd[k] === 'function') Snd[k] = () => {};
  Snd.sus = {}; burst = ringFx = pop = () => {}; Haptic.buzz = () => {};
  save.tutDone = true; TUT.stop(false); startRun(0);
  globalThis.__scene = type => {
    state = 'playing'; anchors = []; barriers = []; gems = []; zones = []; boss = null; wells = []; held = false; awaitPress = false; hitStop = 0;
    voidY = 1e9; lastAnchor = null; lastAnchorT = -9; lives = 3; time = 0; deathsThisLevel = 0; regrabLock = false;
    const a = addAnchor(240, 500, type); a.type = type; a.seed = 0;      // blink anchor: solid for 1.6 s from time 0, then faded
    addAnchor(300, 380, 'std');                                  // a ready replacement, well within reach of the falling ball
    P.x = 160; P.y = 520; P.vx = 0; P.vy = 0; P.bestY = 500; P.od = 0; P.anchor = null; P.target = null;
    held = true; latch(a, true);
    return a;
  };
})()`);

for (const type of ['fragile', 'shrink']) {
  G(`__scene('${type}')`);
  let gone = false, steps = 0;
  while (steps++ < 60 * 12 && !gone) { G('step(1 / 60)'); gone = type === 'fragile' ? G('anchors[0].dead') : !G('!!P.anchor'); }      // fragile: it breaks; blink: it fades and lets the ball go (it stays alive)
  assert.ok(gone, type + ' anchor lets go of the ball while held');
  assert.strictEqual(G('!!P.anchor'), false, type + ': the ball is free the moment the anchor is gone');
  G('P.x = 290; P.y = 400; P.vx = 0; P.vy = 0');                  // park the ball right beside the replacement anchor (the old code grabbed it at once)
  for (let i = 0; i < 20; i++) { G('P.vx = 0; P.vy = 0; step(1 / 60)'); assert.strictEqual(G('!!P.anchor'), false, type + ': holding on must NOT grab the next anchor'); }
  G('held = false; step(1 / 60)');                                // lift the finger: arms the next grab
  G('P.x = 290; P.y = 395; P.vx = 0; P.vy = 0; held = true');     // press again next to the replacement
  let grabbed = false;
  for (let i = 0; i < 20 && !grabbed; i++) { G('step(1 / 60)'); grabbed = G('!!P.anchor'); }
  assert.ok(grabbed, type + ': a fresh press grabs again');
}
console.log('OK: test-regrab.js (fragile + blink anchor: no automatic re-grab while the button stays down, a fresh press grabs)');
