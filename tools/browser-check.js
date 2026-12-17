'use strict';
/* Real-browser check of the finished game on a phone-sized and a desktop viewport (Chromium via Playwright).
   Needs Playwright (not a project dependency):  npm i --no-save playwright && npx playwright install chromium
   and a built game served by:                    npm run build && npx vite preview --port 4173
     node tools/browser-check.js replay     level-complete screen: Replay level (normal, bonus, daily)
     node tools/browser-check.js free       Free mode: menu, play, game over, revive, retry, best score
     node tools/browser-check.js best       best score / best height shown only in Free mode
   Screenshots go to $SHOTS (default /tmp/shots). */
const fs = require('fs'), path = require('path'), assert = require('assert');
const URL = process.env.GAME_URL || 'http://localhost:4173/';
const SHOTS = process.env.SHOTS || '/tmp/shots';
fs.mkdirSync(SHOTS, { recursive: true });
function playwright() { try { return require('playwright'); } catch (e) { return require(require.resolve('playwright', { paths: [process.env.PW_DIR || '/tmp/pw'] })); } }

const VIEWS = {
  phone:   { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 }
};
const visible = (page, id) => page.evaluate(i => { const e = document.getElementById(i); return !!e && !e.classList.contains('hide') && e.getBoundingClientRect().height > 0; }, id);
const text = (page, id) => page.evaluate(i => (document.getElementById(i) || {}).textContent || '', id);
async function tap(page, sel, view) { const b = page.locator(sel); await b.scrollIntoViewIfNeeded(); view === 'phone' ? await b.tap() : await b.click(); }
async function open(browser, name, seed, qs) {
  const ctx = await browser.newContext(VIEWS[name]); const page = await ctx.newPage();
  const errors = []; const noise = /fonts|poki|net::|Cross-Origin-Opener|sandboxed and lacks/i;   // third-party SDK / font noise, not the game
  page.on('pageerror', e => { if (!noise.test(String(e))) errors.push(String(e)); }); page.on('console', m => { if (m.type() === 'error' && !noise.test(m.text())) errors.push(m.text()); });
  await page.addInitScript(s => { if (!localStorage.getItem('pulseAnchor_v1')) localStorage.setItem('pulseAnchor_v1', JSON.stringify(s)); }, seed);
  await page.goto(URL + (qs || '?debug=1')); await page.waitForTimeout(600);
  return { ctx, page, errors };
}
const SEED = { tutDone: true, unlocked: 40, shards: 100, best: 12345, bestLevel: 5, stars: { 0: 3, 1: 2, 2: 3, 4: 1 }, heights: { 2: 50000 }, goals: {} };
const shot = (page, n) => page.screenshot({ path: path.join(SHOTS, n + '.png') });

const SCENES = {};
SCENES.replay = async (browser, view) => {
  const { ctx, page, errors } = await open(browser, view, Object.assign({}, SEED, { goals: { 2: 1 } }));
  for (const [label, start] of [['normal level', 'startRun(2)'], ['bonus round', 'startRun(3)'], ['daily challenge', 'startRun(-1)']]) {
    await page.evaluate(start); await page.waitForTimeout(300);
    const before = await page.evaluate(() => ({ seq, stars: Object.assign({}, save.stars), shards: save.shards, layout: JSON.stringify(anchors.slice(0, 6).map(a => [a.x, a.y])) }));
    await page.evaluate(() => { if (cfg.bonus) { runShards = 4; bonusLeft = 0.05; } else { runShards = 4; window.__PA.finishNow(); } });
    await page.waitForFunction(() => state === 'clear', null, { timeout: 8000 }); await page.waitForTimeout(1500);
    assert.ok(await visible(page, 'levelclear'), label + ': clear screen not shown');
    /* order and size of the buttons */
    const btns = await page.evaluate(() => ['btnNext', 'btnReplay', 'btnLcMenu'].map(id => { const e = document.getElementById(id), r = e.getBoundingClientRect(); return { id, shown: !e.classList.contains('hide') && r.height > 0, y: r.top, h: r.height, bottom: r.bottom, vh: innerHeight, txt: e.textContent.trim() }; }));
    const replay = btns.find(b => b.id === 'btnReplay'), next = btns[0], menu = btns[2];
    assert.ok(replay.shown && /REPLAY LEVEL/i.test(replay.txt), label + ': Replay level button missing');
    assert.ok(replay.h >= 44 && replay.bottom <= replay.vh, label + ': Replay button too small or off screen (' + JSON.stringify(replay) + ')');
    if (label !== 'daily challenge') assert.ok(next.shown && next.y < replay.y && replay.y < menu.y, label + ': button order is not Next / Replay / Level map');
    else assert.ok(!next.shown && replay.y < menu.y, label + ': daily should show Replay then Level map');
    await shot(page, `replay-${view}-${label.replace(' ', '-')}`);
    const shardsAtClear = await page.evaluate(() => save.shards);
    await tap(page, '#btnReplay', view); await page.waitForTimeout(400);
    const after = await page.evaluate(() => ({ state, seq, stars: Object.assign({}, save.stars), shards: save.shards, runShards, banked, score: Math.floor(score), lives, layout: JSON.stringify(anchors.slice(0, 6).map(a => [a.x, a.y])), clearHidden: document.getElementById('levelclear').classList.contains('hide') }));
    assert.strictEqual(after.state, 'playing', label + ': replay did not start playing');
    assert.strictEqual(after.seq, before.seq, label + ': replay changed level');
    assert.strictEqual(after.layout, before.layout, label + ': replay layout differs');
    assert.ok(after.clearHidden, label + ': clear screen still visible');
    assert.strictEqual(after.shards, shardsAtClear, label + ': replay changed banked shards');
    assert.ok(after.runShards === 0 && after.banked === 0 && after.score < 100 && after.lives === 3, label + ': replay carried over the old run ' + JSON.stringify(after));
    for (const k of Object.keys(before.stars)) assert.ok((after.stars[k] || 0) >= before.stars[k], label + ': stars lowered for ' + k);
    await shot(page, `replay-${view}-${label.replace(' ', '-')}-playing`);
    console.log(`  ${view} · ${label}: Replay level works (shards ${shardsAtClear} before and after, layout identical)`);
  }
  assert.deepStrictEqual(errors, [], 'page errors: ' + errors.join(' | '));
  await ctx.close();
};

(async () => {
  const which = process.argv[2] || 'replay', { chromium } = playwright();
  if (!SCENES[which]) { console.error('unknown scene ' + which + ' (' + Object.keys(SCENES).join(', ') + ')'); process.exit(2); }
  const browser = await chromium.launch();
  try { for (const view of Object.keys(VIEWS)) await SCENES[which](browser, view); console.log('OK: browser check "' + which + '" passed on phone and desktop'); }
  catch (e) { console.error('FAIL: ' + (e && e.message || e)); process.exitCode = 1; }
  finally { await browser.close(); }
})();
module.exports = { SCENES, VIEWS, open, SEED, shot, visible, text, tap };
