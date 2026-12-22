'use strict';
/* Pause -> Resume -> hold. Fires real events at the game's own handlers (touch pointer, mouse pointer, Space).
   Rules under test:
     - a pause never launches the ball (button, P key, tab switch / blur), and drops every press that was down
       (a press still held when the game resumes from P / Esc carries on; after a tab switch it is dropped)
     - Space pressed to resume and kept held starts the swing on its first key repeat
     - the Resume tap / key is never a game press or release
     - the first fresh press after Resume registers immediately, and holding it works
     - a ball resumed on an anchor waits (frozen) for that press instead of carrying on without the player
   Run: node tools/test-pause.js   (also run by tools/test.js) */
const assert = require('assert'), load = require('./harness').load;

const ev = (o = {}) => Object.assign({ preventDefault() {}, repeat: false }, o);
const INPUTS = {
  touch: { down: G => { G.fire('window', 'pointerdown', ev({ pointerId: 7 })); G.fire('canvas', 'pointerdown', ev({ pointerId: 7 })); }, up: G => G.fire('window', 'pointerup', ev({ pointerId: 7 })) },
  mouse: { down: G => { G.fire('window', 'pointerdown', ev({ pointerId: 1 })); G.fire('canvas', 'pointerdown', ev({ pointerId: 1 })); }, up: G => G.fire('window', 'pointerup', ev({ pointerId: 1 })) },
  space: { down: G => G.fire('window', 'keydown', ev({ code: 'Space' })), up: G => G.fire('window', 'keyup', ev({ code: 'Space' })) }
};
/* the Resume button tap: a pointer that never touched the canvas (pointerup, then click), or Space on the pause screen */
const tapResume = (G, kind) => {
  if (kind === 'space') { G.fire('window', 'keydown', ev({ code: 'Space' })); G.fire('window', 'keyup', ev({ code: 'Space' })); }
  else { G.fire('window', 'pointerup', ev({ pointerId: 99 })); G('setPause(false)'); }
};
const PAUSE = {
  button: G => { G.fire('window', 'pointerup', ev({ pointerId: 98 })); G('setPause(true)'); },   // tap on the HUD pause button
  key: G => G.fire('window', 'keydown', ev({ code: 'KeyP' })),
  tab: G => G.fire('window', 'blur', ev())
};

function fresh(ball) {
  const G = load();
  G('save.tutDone = true; TUT.stop(false); startRun(2); state = "playing"; voidY = 99999; lives = 9; hitStop = 0');
  if (ball === 'anchor') G('{ const a = anchors[0]; P.x = a.x - 100; P.y = a.y; P.vx = 0; P.vy = 0; latch(a); }');
  else G('{ const a = anchors[0]; P.x = a.x - 60; P.y = a.y + 90; P.vx = 0; P.vy = -40; P.anchor = null; }');
  return G;
}
let clock = 1000;
const run = (G, frames) => { for (let i = 0; i < frames; i++) { clock += 16; G(`frame(${clock})`); } };
const S = G => G('({ state, held, awaitPress, anchor: !!P.anchor, charge: P.charge, x: P.x, y: P.y, ptrs: pointers.size })');

let n = 0;
for (const kind of Object.keys(INPUTS)) {
  const input = INPUTS[kind];
  for (const how of Object.keys(PAUSE)) {
    const tag = `[${kind} / ${how}]`;

    /* ---- ball on an anchor (player is holding) ---- */
    {
      const G = fresh('anchor');
      input.down(G); run(G, 20);
      assert.ok(S(G).held && S(G).anchor, tag + ' set-up: holding on an anchor');
      PAUSE[how](G);
      let s = S(G);
      assert.strictEqual(s.state, 'paused', tag + ' pause did not pause');
      assert.ok(s.anchor, tag + ' pausing launched the ball off its anchor');
      assert.ok(!s.held && s.ptrs === 0, tag + ' pause kept input state');
      const at = s.charge;
      input.up(G);                                                   // finger/key lifts during the pause
      assert.ok(S(G).anchor, tag + ' lifting during the pause launched the ball');
      tapResume(G, kind);
      s = S(G);
      assert.strictEqual(s.state, 'playing', tag + ' did not resume');
      assert.ok(s.anchor, tag + ' Resume launched the anchored ball');
      assert.ok(!s.held && s.ptrs === 0, tag + ' Resume counted as a press');
      assert.ok(s.awaitPress, tag + ' anchored ball should wait for a press');
      run(G, 40);                                                    // 0.64 s of nobody touching anything
      s = S(G);
      assert.ok(s.anchor && s.charge === at, tag + ' ball carried on without a press (' + at + ' -> ' + s.charge + ')');
      input.down(G);                                                 // first fresh press
      s = S(G);
      assert.ok(s.held && !s.awaitPress, tag + ' first press after Resume did not register immediately');
      run(G, 30);
      s = S(G);
      assert.ok(s.anchor && s.charge > at, tag + ' holding after Resume did not carry on (' + at + ' -> ' + s.charge + ')');
      input.up(G);
      s = S(G);
      assert.ok(!s.anchor && !s.held, tag + ' release after Resume did not launch');
      n++;
    }

    /* ---- ball in free flight (not holding) ---- */
    {
      const G = fresh('fly');
      run(G, 2);
      PAUSE[how](G);
      assert.strictEqual(S(G).state, 'paused', tag + ' (flying) pause did not pause');
      tapResume(G, kind);
      let s = S(G); const y0 = s.y;
      assert.ok(s.state === 'playing' && !s.held && !s.awaitPress, tag + ' (flying) resume state');
      run(G, 5);
      assert.notStrictEqual(S(G).y, y0, tag + ' (flying) ball should keep flying after Resume');
      G('{ const a = anchors[0]; P.x = a.x - 60; P.y = a.y + 90; P.vx = 0; P.vy = -40; P.anchor = null; }');
      input.down(G);
      assert.ok(S(G).held, tag + ' (flying) first press after Resume did not register immediately');
      run(G, 20);
      assert.ok(S(G).anchor, tag + ' (flying) holding after Resume did not latch');
      input.up(G);
      assert.ok(!S(G).anchor && !S(G).held, tag + ' (flying) release did not launch');
      n++;
    }
  }
}

/* ---- an input that stays physically down across the pause (P / Esc) simply carries on ---- */
for (const kind of Object.keys(INPUTS)) {
  const input = INPUTS[kind], tag = `[${kind} / carried over]`, G = fresh('anchor');
  input.down(G); run(G, 10);
  PAUSE.key(G);
  G.fire('window', 'keydown', ev({ code: 'KeyP' }));                 // resume with P, input still down
  const s = S(G);
  assert.ok(s.state === 'playing' && s.anchor && s.held && !s.awaitPress, tag + ' still-held input did not carry on');
  input.up(G);                                                       // the player lets go: that is a normal release
  assert.ok(!S(G).anchor, tag + ' lifting the held input did not launch the ball');
  input.down(G);
  input.up(G);
  n++;
}
/* ---- after a tab switch / focus loss nothing is carried over ---- */
for (const kind of Object.keys(INPUTS)) {
  const input = INPUTS[kind], tag = `[${kind} / focus loss]`, G = fresh('anchor');
  input.down(G); run(G, 10);
  PAUSE.tab(G);
  G.fire('window', 'keydown', ev({ code: 'KeyP' }));
  const s = S(G);
  assert.ok(s.state === 'playing' && s.anchor && !s.held && s.awaitPress, tag + ' resume state');
  input.up(G);
  assert.ok(S(G).anchor, tag + ' lifting the dropped input launched the ball');
  input.down(G); assert.ok(S(G).held, tag + ' fresh press failed'); input.up(G);
  n++;
}
/* ---- Space pressed to resume and kept held: the first key repeat starts the swing, the lift releases ---- */
{
  const tag = '[space / resume and keep holding]', G = fresh('anchor');
  PAUSE.key(G);
  G.fire('window', 'keydown', ev({ code: 'Space' }));                // resume
  assert.ok(!S(G).held && S(G).awaitPress, tag + ' the resume key counted as a press');
  G.fire('window', 'keydown', ev({ code: 'Space', repeat: true }));  // still held
  assert.ok(S(G).held && !S(G).awaitPress, tag + ' holding Space after Resume did not start');
  G.fire('window', 'keyup', ev({ code: 'Space' }));
  assert.ok(!S(G).anchor, tag + ' lifting Space did not release');
  n++;
}

/* ---- unrelated lifts never release a hold ---- */
{
  const G = fresh('fly');
  PAUSE.button(G); tapResume(G, 'touch');
  G.fire('canvas', 'pointerdown', ev({ pointerId: 4 }));
  G.fire('window', 'pointerup', ev({ pointerId: 123 }));            // some other pointer lifting must not release us
  assert.ok(S(G).held, 'foreign pointerup released the hold');
  G.fire('window', 'pointerup', ev({ pointerId: 4 }));
  assert.ok(!S(G).held, 'own pointerup did not release');
  n++;
}

/* ---- starting a new run never begins frozen ---- */
{
  const G = fresh('anchor');
  PAUSE.key(G); G.fire('window', 'keydown', ev({ code: 'KeyP' }));
  assert.ok(S(G).awaitPress);
  G('startRun(2)');
  assert.ok(!S(G).awaitPress, 'a new run must not start frozen');
  n++;
}

console.log('OK: pause / resume / hold (' + n + ' scenarios: touch, mouse, Space x button, P key, tab switch x anchored, flying)');
