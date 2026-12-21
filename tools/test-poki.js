'use strict';
/* Poki rules (docs/progress/poki-ready.md): nothing is loaded from other sites but the SDK, a commercial break before play goes on,
   no input or sound during an ad, gameplayStart only after the first press. Run: node tools/test-poki.js */
const assert = require('assert'), fs = require('fs'), path = require('path'), { load } = require('./harness');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

const urls = (read('index.html').match(/(?:src|href)="(?:https?:)?\/\/[^"]+"/g) || []);
assert.deepStrictEqual(urls, ['src="https://game-cdn.poki.com/scripts/v2/poki-sdk.js"'], 'only the Poki SDK may be external: ' + urls);
assert.ok(!/https?:\/\/|url\(\s*['"]?\/\//.test(read('src/style.css')), 'style.css loads something from another site');

const G = load();
const calls = () => JSON.parse(G('JSON.stringify(window.log.splice(0))'));
G(`window.log = []; window.PokiSDK = {
  gameplayStart() { window.log.push('start'); }, gameplayStop() { window.log.push('stop'); },
  commercialBreak(onStart) { window.log.push('break'); window.ad = onStart; return { then(ok) { window.end = ok; } }; },
  rewardedBreak() { window.log.push('rewarded'); return { then(ok) { ok(true); return { catch() {} }; } }; } };`);
const ev = o => Object.assign({ preventDefault() {}, stopped: false, stopImmediatePropagation() { this.stopped = true; } }, o);

/* first visit: the game boots straight into level 1, but play only counts from the first press */
assert.strictEqual(G('state'), 'playing');
assert.deepStrictEqual(calls(), []);
G.fire('window', 'pointerdown', ev({ pointerId: 1 }));
assert.deepStrictEqual(calls(), ['start'], 'gameplayStart on the first press, once');
G.fire('window', 'pointerdown', ev({ pointerId: 2 }));
assert.deepStrictEqual(calls(), []);

/* SDK not ready (blocked): the game goes straight on */
G('startRun(2)');
assert.deepStrictEqual(calls(), ['start']);
G('Portal.pokiReady = true');

/* a new run waits for the break, ignores a second press and all input, mutes only once the ad starts */
G('Portal.gameplayStop(); state = "dead"; window.log.length = 0; startRun(3); startRun(4)');
assert.deepStrictEqual(calls(), ['break']);
assert.ok(G('Portal.adActive && state === "dead" && seq === 2 && !Snd.adMuted'));
G('window.ad()');
assert.ok(G('Snd.adMuted'), 'muted while the ad plays');
const click = ev({});
G.fire('window', 'click', click);
assert.ok(click.stopped, 'clicks are swallowed during an ad');
G.fire('window', 'keydown', ev({ code: 'Space' }));
G('window.end()');
assert.deepStrictEqual(calls(), ['start']);
assert.ok(G('!Portal.adActive && !Snd.adMuted && state === "playing" && seq === 3'));

/* pause -> resume */
G('setPause(true); setPause(false)');
assert.deepStrictEqual(calls(), ['stop', 'break']);
G.fire('window', 'keydown', ev({ code: 'KeyP' }));
assert.strictEqual(G('state'), 'paused', 'P must not resume under the ad');
G('window.end()');
assert.deepStrictEqual(calls(), ['start']);
assert.strictEqual(G('state'), 'playing');

/* next level */
G('state = "clear"; nextStage()');
assert.deepStrictEqual(calls(), ['break']);
assert.strictEqual(G('seq'), 3);
G('window.end()');
assert.strictEqual(G('seq'), 4);
assert.deepStrictEqual(calls(), ['start']);

/* the rewarded revive is its own ad: no commercial break with it */
G('state = "dead"; Portal.rewarded(ok => { if (ok) revive(); })');
assert.deepStrictEqual(calls(), ['rewarded', 'start']);
console.log('OK: test-poki.js (no external assets, first press, commercial breaks, input and sound off during ads)');
