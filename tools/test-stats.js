'use strict';
/* Player stats (the hidden Level stats screen and its local play log). Rules under test:
     - every level / daily attempt ends in exactly one record: cleared, died (with cause) or quit
     - bonus rounds and Free mode are never recorded; a mid-run death with lives left is not the attempt's end
     - a rewarded-ad revive takes the game-over record back out (the attempt goes on and is recorded at its real end)
     - the log keeps only the latest CFG.ATTEMPTS_MAX (2000) records
     - statsByLevel() aggregates per level (attempts, clears, deaths), statsText() is parseable TSV
   Run: node tools/test-stats.js   (also run by tools/test.js) */
const assert = require('assert'), load = require('./harness').load;
const G = load();
G('document.querySelectorAll = () => []');
G('save.tutDone = true; save.unlocked = 99; save.shards = 50; save.attempts = []; save.stars = {}; save.goals = {}');
const last = () => JSON.parse(G('JSON.stringify(save.attempts[save.attempts.length - 1])'));
const nAtt = () => G('save.attempts.length');

/* ---- 1. a cleared level records ok=1, level number, height and seconds ---- */
G('startRun(2); TUT.stop(false)');                       // level 3
assert.strictEqual(G('cfg.n'), 3, 'seq 2 is level 3');
G('time = 63; P.bestY = -7050; startFinish(); levelComplete()');
let rec = last();
assert.deepStrictEqual([rec.lv, rec.ok, rec.cause], [3, 1, ''], 'clear record fields');
assert.ok(rec.h >= 704 && rec.h <= 706, 'height reached is 705 m, got ' + rec.h);
assert.strictEqual(rec.s, 63, 'attempt seconds');

/* ---- 2. game over records the death cause; the same attempt is never recorded twice ---- */
const before = nAtt();
G('startRun(4); TUT.stop(false); lives = 1; die("mine"); showGameOver()');   // level 4, last life
rec = last();
assert.deepStrictEqual([rec.lv, rec.ok, rec.cause], [4, 0, 'mine'], 'death record fields');
assert.strictEqual(nAtt(), before + 1, 'one record for the attempt');
G('showGameOver()');                                     // frame loop safety: shown again
assert.strictEqual(nAtt(), before + 1, 'showing game over twice does not record twice');
G('openMap()');                                          // leaving via LEVEL MAP after game over
assert.strictEqual(nAtt(), before + 1, 'leaving after game over does not add a quit record');

/* ---- 3. quitting a run mid-play records cause "quit"; the menu at boot never does ---- */
G('startRun(4); TUT.stop(false); state = "paused"; openMap()');
rec = last();
assert.deepStrictEqual([rec.lv, rec.ok, rec.cause], [4, 0, 'quit'], 'quit record fields (level run -> level map)');
G('toMenu()');                                           // map back button: no run open any more
assert.strictEqual(nAtt(), before + 2, 'going back from the map records nothing');
G('startRun(-1); TUT.stop(false); state = "paused"; toMenu()');      // the daily challenge quits to the menu
assert.deepStrictEqual([last().lv, last().cause], [0, 'quit'], 'daily quit records lv 0');
G('openMap(); openMap()');                               // opening the map from the menu: no phantom attempt
assert.strictEqual(nAtt(), before + 3, 'no phantom attempt from the menu');

/* ---- 4. a revive takes the death record back out; the attempt's real end is recorded ---- */
G('startRun(6); TUT.stop(false)');                       // level 6
const base = nAtt();
G('lives = 1; die("laser"); showGameOver()');
assert.strictEqual(nAtt(), base + 1, 'game over recorded');
G('revive()');
assert.strictEqual(nAtt(), base, 'revive removed the game-over record');
G('P.bestY = -cfg.goal - 5; startFinish(); levelComplete()');
rec = last();
assert.deepStrictEqual([rec.lv, rec.ok, rec.cause, nAtt()], [6, 1, '', base + 1], 'the continued attempt is recorded as cleared, once');
G('startRun(6); TUT.stop(false); lives = 1; die("boss"); showGameOver(); revive(); lives = 0; die("void"); showGameOver()');
rec = last();
assert.deepStrictEqual([rec.lv, rec.ok, rec.cause], [6, 0, 'void'], 'die again after revive: one record, final cause');

/* ---- 5. dying with lives left is not the attempt's end (respawn continues the attempt) ---- */
G('startRun(8); TUT.stop(false); die("glass")');         // level 7, 2 lives left
assert.strictEqual(nAtt(), base + 2, 'a mid-run death alone records nothing');
G('respawn(); lives = 0; die("void"); showGameOver()');
assert.deepStrictEqual([last().lv, last().ok, last().cause], [7, 0, 'void'], 'the attempt ends at the final death');

/* ---- 6. bonus rounds and Free mode are never recorded; the daily challenge is lv 0 ---- */
G('startRun(3); TUT.stop(false); state = "playing"; P.bestY = -500; startFinish(); levelComplete()');
assert.strictEqual(nAtt(), base + 3, 'bonus round not recorded');
assert.strictEqual(G('!!cfg.bonus'), true, 'seq 3 is the bonus round');
G('startRun(FREE.SEQ); TUT.stop(false); state = "playing"; toMenu()');
assert.strictEqual(nAtt(), base + 3, 'free mode not recorded');
G('localDateKey = () => "2025-01-15"; startRun(-1); TUT.stop(false); time = 40; P.bestY = -6100; startFinish(); levelComplete()');
rec = last();
assert.deepStrictEqual([rec.lv, rec.ok, rec.h], [0, 1, 610], 'daily challenge recorded as lv 0');

/* ---- 7. the log is capped at the latest CFG.ATTEMPTS_MAX records ---- */
G('save.attempts = []; for (let i = 0; i < 2050; i++) pushAttempt({ lv: 1, ok: 1, cause: "", h: i, s: 5 })');
assert.strictEqual(nAtt(), G('CFG.ATTEMPTS_MAX'), 'capped at CFG.ATTEMPTS_MAX');
assert.strictEqual(G('save.attempts[0].h'), 50, 'oldest records dropped');
assert.strictEqual(G('save.attempts[save.attempts.length - 1].h'), 2049, 'newest records kept');

/* ---- 8. aggregation and the copyable text ---- */
G(`save.attempts = [
  { lv: 5, ok: 1, cause: "", h: 900, s: 60 }, { lv: 5, ok: 0, cause: "laser", h: 400, s: 30 },
  { lv: 5, ok: 0, cause: "laser", h: 500, s: 40 }, { lv: 5, ok: 0, cause: "void", h: 200, s: 20 },
  { lv: 0, ok: 0, cause: "quit", h: 100, s: 10 }]`);
let rows = JSON.parse(G('JSON.stringify(statsByLevel())'));
assert.deepStrictEqual([rows[5].attempts, rows[5].clears], [4, 1], 'level 5: 4 tries, 1 clear');
assert.strictEqual(rows[5].avgH, 500, 'average height');
const top5 = JSON.parse(G('JSON.stringify(statsTopDeath(statsByLevel()[5]))'));
assert.deepStrictEqual(top5, { cause: 'LASER', n: 2 }, 'most common death');
assert.strictEqual(G('typeof statsText()'), 'string');
const lines = G('statsText()').split('\n');
const lv5 = lines.find(l => /^5\t/.test(l));
assert.ok(lv5, 'statsText has a level 5 row');
assert.deepStrictEqual(lv5.split('\t').slice(0, 4), ['5', '4', '1', '4.0'], 'TSV row: lv, attempts, clears, per-clear');
assert.ok(/laser\(2\)/.test(lv5), 'TSV row carries the top death');
assert.ok(/^daily\t/.test(lines.find(l => /^daily\t/.test(l))), 'daily row labelled');
assert.ok(/^#/.test(lines[1]) && lines[0].indexOf('PULSE ANCHOR') === 0, 'header lines start with # / text');

console.log('OK: player stats (attempts, revive rollback, quit, cap ' + G('CFG.ATTEMPTS_MAX') + ', aggregation, TSV)');
