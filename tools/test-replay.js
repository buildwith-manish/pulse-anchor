'use strict';
/* "Replay level" on the level-complete screen. Rules under test, for a normal level, a bonus round and the daily challenge:
     - the same level restarts with exactly the same layout, as a fresh run (score 0, full lives, nothing carried over)
     - the best star rating is kept and never lowered
     - the level goal reward is paid once, never again on a replay
     - the run's shards are banked once: replaying, quitting or clearing again never banks the old run a second time
   Run: node tools/test-replay.js   (also run by tools/test.js) */
const assert = require('assert'), load = require('./harness').load;

const LAYOUT = 'JSON.stringify([anchors.map(a=>[a.x,a.y,a.type]), barriers, gems, zones])';
const cases = [
  { name: 'normal level', stage: 3 - 1 },        // level 3 (seq 2)
  { name: 'bonus round',  stage: 3 },            // seq 3 is the first bonus round
  { name: 'daily challenge', stage: -1 }
];

for (const c of cases) {
  const tag = `[${c.name}] `;
  const G = load(); G('document.querySelectorAll = () => []');
  G('localDateKey = () => "2025-01-15"; save.tutDone = true; save.unlocked = 99; save.shards = 50; save.stars = {}; save.goals = {}');
  G('globalThis.reward = 0; { const add = shopAddGems; globalThis.shopAddGems = shopAddGems = n => { globalThis.reward += n; return add(n); }; }');   // clear / daily rewards share the balance
  const layoutAfter = frames => { G(`generate(-cfg.goal - 400)`); return G(LAYOUT); };
  const fresh = (() => { const g = load(); g('localDateKey = () => "2025-01-15"; save.tutDone = true'); g(`startRun(${c.stage}); generate(-cfg.goal - 400)`); return g(LAYOUT); })();

  /* ---- run 1: collect a few shards, finish the level ---- */
  G(`startRun(${c.stage}); TUT.stop(false)`);
  assert.strictEqual(layoutAfter(), fresh, tag + 'set-up layout differs from a fresh start');
  G('state = "playing"; runShards = 13; deathsThisLevel = 0; laserHits = 0; lives = 3');
  const daily = G('!!cfg.daily'), bonus = G('!!cfg.bonus');
  if (!bonus && !daily) G('Object.assign(lv, { peak: 99, shards: 999, glass: 99, od: 99, voidEsc: 99, skim: 99 }); checkTask()');          // goal reached in run 1 (pays once)
  const goalPaid = G('runShards') - 13;
  if (!bonus && !daily) assert.strictEqual(goalPaid, G('CFG.GOAL_SHARDS'), tag + 'first goal did not pay');
  const bestStarsRun1 = G('(state = "playing", P.bestY = -cfg.goal - 5, startFinish(), levelComplete(), (save.stars[seq] || 0))');
  assert.strictEqual(G('state'), 'clear', tag + 'did not reach the clear screen');
  const bankedAfterClear = G('save.shards'), runAtClear = G('runShards');
  assert.strictEqual(bankedAfterClear, 50 + runAtClear + G('globalThis.reward'), tag + 'clear did not bank the whole run exactly once');
  G('bankRun(); bankRun()');
  assert.strictEqual(G('save.shards'), bankedAfterClear, tag + 'banking twice added shards');
  if (!daily) assert.ok(bestStarsRun1 >= (bonus ? 1 : 1), tag + 'no stars recorded');
  const stars1 = G('save.stars[seq] || 0'), seqBefore = G('seq');

  /* ---- Replay ---- */
  G('replayLevel()');
  assert.strictEqual(G('state'), 'playing', tag + 'replay did not start a run');
  assert.strictEqual(G('seq'), seqBefore, tag + 'replay changed the level');
  assert.strictEqual(G('JSON.stringify([score, runShards, banked, lives])'), '[0,0,0,3]', tag + 'replay is not a fresh run');
  assert.strictEqual(G('save.shards'), bankedAfterClear, tag + 'starting the replay changed the shard total');
  G('TUT.stop(false)');
  assert.strictEqual(layoutAfter(), fresh, tag + 'replay layout differs from the original layout');

  /* ---- run 2: worse result, collect 5 shards, hit the goal again ---- */
  G('state = "playing"; runShards = 5; deathsThisLevel = 2; laserHits = 1; lives = 1');
  if (!bonus && !daily) {
    G('Object.assign(lv, { peak: 99, shards: 999, glass: 99, od: 99, voidEsc: 99, skim: 99 }); checkTask()');
    assert.strictEqual(G('runShards'), 5, tag + 'goal reward was paid a second time');
  }
  G('P.bestY = -cfg.goal - 5; startFinish(); levelComplete()');
  assert.strictEqual(G('state'), 'clear', tag + 'replay did not reach the clear screen');
  assert.ok((G('save.stars[seq] || 0')) >= stars1, tag + 'replay lowered the best stars');
  const extra2 = (!bonus && !daily) ? 3 + G('cfg.n') : 0;                    // the per-clear bonus is not the goal reward
  const expected = 50 + runAtClear + G('runShards') + G('globalThis.reward');
  assert.strictEqual(G('save.shards'), expected, tag + 'run 2 shards were not banked exactly once (' + G('save.shards') + ' vs ' + expected + ')');
  G('bankRun()'); G('bankRun()');
  assert.strictEqual(G('save.shards'), expected, tag + 'banking again changed the total');
  assert.ok(G('runShards') >= 5, tag + 'run 2 lost its own shards');
  void extra2;

  /* ---- quitting from the clear screen after a replay banks nothing more ---- */
  G('replayLevel(); state = "playing"; bankRun()');
  assert.strictEqual(G('save.shards'), expected, tag + 'starting another replay re-banked an old run');
  console.log('OK: replay [' + c.name + ']: same layout, stars ' + stars1 + ' kept, goal paid once, shards banked once');
}

/* ---- NEXT after a clear starts the next level with full hearts (lives lost in the cleared level do not carry over) ---- */
for (const stage of [0, 2, 3]) {                                  // level 1, level 3, and a bonus round
  const G = load(); G('document.querySelectorAll = () => []');
  G('save.tutDone = true; save.unlocked = 99; save.stars = {}; save.goals = {}');
  G(`startRun(${stage}); TUT.stop(false)`);
  G('state = "playing"; deathsThisLevel = 2; laserHits = 0; lives = 1; P.bestY = -cfg.goal - 5; startFinish(); levelComplete()');
  assert.strictEqual(G('state'), 'clear', 'next-level lives: did not reach the clear screen');
  G('nextStage()');
  assert.strictEqual(G('state'), 'playing', 'next-level lives: NEXT did not start the next level');
  assert.strictEqual(G('lives'), G('MAX_LIVES'), 'next-level lives: hearts carried over from the previous level (stage ' + stage + ')');
}
console.log('OK: NEXT starts every level with full hearts');
