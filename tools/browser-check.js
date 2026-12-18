'use strict';
/* Real-browser check of the finished game on a phone-sized and a desktop viewport (Chromium via Playwright).
   Needs Playwright (not a project dependency):  npm i --no-save playwright && npx playwright install chromium
   and a built game served by:                    npm run build && npx vite preview --port 4173
     node tools/browser-check.js replay     level-complete screen: Replay level (normal, bonus, daily)
     node tools/browser-check.js free       Free mode: menu, play, game over, revive, retry, best score
     node tools/browser-check.js best       best score / best height shown only in Free mode
     node tools/browser-check.js stats   hidden Level stats screen: long-press the version text, table, copy-as-text
     node tools/browser-check.js ring       anchor target ring: only while flying, grab == ring over 20 real presses, reduced motion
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
  await ctx.route('**/poki-sdk.js', r => r.abort());      // no portal SDK: with ?debug=1 the revive uses the 3 s placeholder ad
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

SCENES.free = async (browser, view) => {
  const { ctx, page, errors } = await open(browser, view, Object.assign({}, SEED));
  assert.ok(await visible(page, 'menu'), 'menu not shown');
  const fb = await page.evaluate(() => { const r = document.getElementById('btnFree').getBoundingClientRect(); return { h: r.height, top: r.top, bottom: r.bottom, vh: innerHeight, txt: document.getElementById('btnFree').textContent }; });
  assert.ok(/FREE MODE/i.test(fb.txt) && fb.h >= 44 && fb.top >= 0 && fb.bottom <= fb.vh, 'Free mode button missing / too small / off screen ' + JSON.stringify(fb));
  await shot(page, `free-${view}-menu`);
  await tap(page, '#btnFree', view); await page.waitForTimeout(700);
  const play = await page.evaluate(() => ({ state, free: !!cfg.free, lives, best: document.getElementById('bestLine').textContent, bestShown: !document.getElementById('bestLine').classList.contains('hide'), hearts: getComputedStyle(document.getElementById('lives')).display, prog: getComputedStyle(document.getElementById('progBar')).display, label: document.getElementById('lvlLabel').textContent }));
  assert.ok(play.state === 'playing' && play.free && play.lives === 1, 'Free mode did not start: ' + JSON.stringify(play));
  assert.ok(play.bestShown && /BEST/.test(play.best) && play.hearts === 'none' && play.prog === 'none' && /M$/.test(play.label), 'Free HUD wrong: ' + JSON.stringify(play));
  await shot(page, `free-${view}-playing`);
  const die = async () => { await page.evaluate(() => window.__PA.hurt('laser')); await page.waitForFunction(() => !document.getElementById('gameover').classList.contains('hide'), null, { timeout: 6000 }); await page.waitForTimeout(1200); };
  await die();
  const go = await page.evaluate(() => ({ cause: document.getElementById('goCause').textContent, causeShown: !document.getElementById('goCause').classList.contains('hide'), score: document.getElementById('goScore').textContent, height: document.getElementById('goHeight').textContent, heightShown: !document.getElementById('goTHeight').classList.contains('hide'), best: document.getElementById('goBest').textContent, revive: !document.getElementById('btnRevive').classList.contains('hide'), retryH: document.getElementById('btnRetry').getBoundingClientRect().height, retryBottom: document.getElementById('btnRetry').getBoundingClientRect().bottom, vh: innerHeight, freeBest: save.freeBest, oldBest: save.best }));
  assert.ok(go.causeShown && /LASER/.test(go.cause) && go.heightShown && go.score && go.best === String(go.freeBest) && go.freeBest > 0, 'game over content wrong: ' + JSON.stringify(go));
  assert.strictEqual(go.oldBest, SEED.best, 'old best score changed');
  assert.ok(go.revive && go.retryH >= 44 && go.retryBottom <= go.vh, 'revive / retry not usable: ' + JSON.stringify(go));
  await shot(page, `free-${view}-gameover`);
  /* revive once (debug placeholder ad, 3 s) */
  await tap(page, '#btnRevive', view); await page.waitForFunction(() => state === 'playing', null, { timeout: 9000 });
  assert.ok(await page.evaluate(() => revived), 'revive flag not set');
  await die();
  assert.ok(!(await visible(page, 'btnRevive')), 'a second revive was offered in the same run');
  await shot(page, `free-${view}-gameover-2`);
  /* retry is one tap */
  await tap(page, '#btnRetry', view); await page.waitForTimeout(400);
  const again = await page.evaluate(() => ({ state, free: !!cfg.free, revived, lives }));
  assert.ok(again.state === 'playing' && again.free && !again.revived && again.lives === 1, 'retry did not start a fresh Free run: ' + JSON.stringify(again));
  /* the normal menu button still goes back to the menu */
  await page.evaluate(() => window.__PA.hurt('void')); await page.waitForFunction(() => !document.getElementById('gameover').classList.contains('hide'), null, { timeout: 6000 }); await page.waitForTimeout(1200);
  await tap(page, '#btnMenu', view); await page.waitForTimeout(300);
  assert.ok(await visible(page, 'menu'), 'Menu button did not return to the menu');
  assert.deepStrictEqual(errors, [], 'page errors: ' + errors.join(' | '));
  console.log(`  ${view}: Free mode ok (cause "${go.cause}", score ${go.score}, height ${go.height} m, best ${go.best}; one revive; one-tap retry)`);
  await ctx.close();
};

SCENES.best = async (browser, view) => {
  const { ctx, page, errors } = await open(browser, view, Object.assign({}, SEED, { heights: { 2: 50000 }, dailyCh: { date: '2099-01-01', best: 999, plays: 1, height: 100, done: true } }));
  const BEST = /best/i;
  const seen = async (label) => { const t = await page.evaluate(() => document.body.innerText); assert.ok(!BEST.test(t), view + ' / ' + label + ': "best" is visible: ' + (t.match(/.{0,30}best.{0,30}/i) || [''])[0].replace(/\n/g, ' ')); };
  const play = async (label, start) => { await page.evaluate(start); await page.waitForTimeout(500); assert.ok(await page.evaluate(() => document.getElementById('bestLine').classList.contains('hide') && refBest === 0), label + ': best line / best-height marker active'); await seen(label + ' (playing)'); };
  await seen('menu');
  await page.evaluate("document.getElementById('daily').classList.add('hide')");
  await seen('menu (daily button)');
  await page.evaluate('openMap(); selectStage(2)'); await page.waitForTimeout(300); await seen('level map (stage with a saved best height)');
  await page.evaluate("document.getElementById('map').classList.add('hide')");
  for (const [label, start] of [['normal level', 'startRun(2)'], ['bonus round', 'startRun(3)'], ['daily challenge', 'startRun(-1)']]) {
    await play(label, start);
    await page.evaluate(() => { if (cfg.bonus) bonusLeft = 0.05; else window.__PA.finishNow(); });
    await page.waitForFunction(() => state === 'clear', null, { timeout: 8000 }); await page.waitForTimeout(1600);
    await seen(label + ' level complete'); await shot(page, `best-${view}-${label.replace(' ', '-')}-clear`);
  }
  for (const [label, start] of [['normal level', 'startRun(2)'], ['daily challenge', 'startRun(-1)']]) {
    await play(label, start);
    for (let i = 0; i < 3; i++) { await page.evaluate(() => window.__PA.hurt('laser')); await page.waitForTimeout(1400); if (await visible(page, 'gameover')) break; }
    await page.waitForFunction(() => !document.getElementById('gameover').classList.contains('hide'), null, { timeout: 6000 }); await page.waitForTimeout(1200);
    await seen(label + ' game over'); await shot(page, `best-${view}-${label.replace(' ', '-')}-gameover`);
    assert.ok(await page.evaluate(() => document.getElementById('goTBest').classList.contains('hide') && document.getElementById('goNew').classList.contains('hide')), label + ': best tile / NEW BEST shown');
  }
  /* Free mode is the one place a best score is shown */
  await page.evaluate('startRun(FREE.SEQ)'); await page.waitForTimeout(600);
  assert.ok(await page.evaluate(() => /BEST/.test(document.getElementById('bestLine').textContent) && !document.getElementById('bestLine').classList.contains('hide')), 'Free mode: best score missing in play');
  await page.evaluate(() => { save.freeBest = 5; window.__PA.hurt('laser'); }); await page.waitForFunction(() => !document.getElementById('gameover').classList.contains('hide'), null, { timeout: 6000 }); await page.waitForTimeout(1200);
  assert.ok(await page.evaluate(() => !document.getElementById('goTBest').classList.contains('hide')) && /best score/i.test(await page.evaluate(() => document.getElementById('gameover').innerText)), 'Free mode: best score missing on game over');
  await shot(page, `best-${view}-free-gameover`);
  /* old saved data is still there */
  const kept = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('pulseAnchor_v1')); return { best: s.best, h: s.heights && s.heights[2], bestLevel: s.bestLevel }; });
  assert.deepStrictEqual(kept, { best: SEED.best, h: 50000, bestLevel: SEED.bestLevel }, 'old saved data changed: ' + JSON.stringify(kept));
  assert.deepStrictEqual(errors, [], 'page errors: ' + errors.join(' | '));
  console.log(`  ${view}: no best score / best height anywhere except Free mode; saved best ${kept.best}, height ${kept.h} kept`);
  await ctx.close();
};

/* Hidden Level stats screen: long-press the version text, per-level table, Copy-as-text, live recording.
   Seed carries a few fake attempts so the table has known rows; nothing here uses the network. */
SCENES.stats = async (browser, view) => {
  const seed = Object.assign({}, SEED, { attempts: [
    { lv: 1, ok: 1, cause: '', h: 650, s: 61 }, { lv: 1, ok: 1, cause: '', h: 700, s: 66 },
    { lv: 5, ok: 0, cause: 'boss', h: 900, s: 77 }, { lv: 5, ok: 0, cause: 'laser', h: 950, s: 80 },
    { lv: 5, ok: 0, cause: 'laser', h: 1000, s: 84 }, { lv: 5, ok: 1, cause: '', h: 1050, s: 96 },
    { lv: 0, ok: 0, cause: 'void', h: 300, s: 31 }
  ] });
  const { ctx, page, errors } = await open(browser, view, seed);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate(() => document.getElementById('daily').classList.add('hide'));   // the daily popup covers the menu
  const ver = page.locator('#verTxt');
  await ver.scrollIntoViewIfNeeded();
  const box = await ver.boundingBox();
  assert.ok(box && box.height > 0, view + ': version text missing');
  /* long-press (real pointer events): 650 ms hold opens the hidden screen */
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down(); await page.waitForTimeout(680); await page.mouse.up();
  await page.waitForTimeout(250);
  assert.ok(await visible(page, 'levelstats'), view + ': long-press on the version text did not open Level stats');
  await shot(page, `stats-${view}-open`);
  /* a short tap must NOT open it */
  /* per-level table: seeded rows and a "no attempts" row */
  const table = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('#statsList table tbody tr')];
    return { n: rows.length, want: LEVEL_TABLE.length + 1, lv5: rows[4] ? rows[4].innerText.replace(/\s+/g, ' ').trim() : '', sub: document.getElementById('statsSub').textContent };
  });
  assert.strictEqual(table.n, table.want, view + ': expected every level row + daily');   // all levels + DAILY
  assert.ok(/5 4 1 4\.0 LASER x2/i.test(table.lv5), view + ': level 5 row wrong: "' + table.lv5 + '"');
  assert.ok(/device only/i.test(table.sub), view + ': "device only" note missing');
  /* copy as text */
  await tap(page, '#btnStatsCopy', view); await page.waitForTimeout(300);
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  assert.ok(/^PULSE ANCHOR PLAYER STATS/.test(copied), view + ': copied text header wrong');
  assert.ok(/^5\t4\t1\t4\.0/.test(copied.split('\n').find(l => l.indexOf('5\t') === 0) || ''), view + ': copied level 5 TSV row wrong');
  assert.ok(/^daily\t/.test(copied.split('\n').find(l => l.indexOf('daily\t') === 0) || ''), view + ': copied daily row missing');
  /* close (button), then a short tap on the version text does not reopen */
  await tap(page, '#btnStatsClose', view); await page.waitForTimeout(200);
  assert.ok(!(await visible(page, 'levelstats')), view + ': close button left the screen open');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down(); await page.waitForTimeout(120); await page.mouse.up(); await page.waitForTimeout(400);
  assert.ok(!(await visible(page, 'levelstats')), view + ': a short tap opened Level stats');
  /* a real cleared level adds exactly one record, live */
  await page.evaluate(() => startRun(2)); await page.waitForTimeout(300);
  await page.evaluate(() => window.__PA.finishNow());
  await page.waitForFunction(() => state === 'clear', null, { timeout: 8000 }); await page.waitForTimeout(900);
  const rec = await page.evaluate(() => save.attempts[save.attempts.length - 1]);
  assert.ok(rec && rec.lv === 3 && rec.ok === 1 && rec.h >= 600 && rec.s > 0, view + ': cleared level not recorded live: ' + JSON.stringify(rec));
  assert.ok(await visible(page, 'levelclear'), view + ': clear screen not shown');
  await shot(page, `stats-${view}-after-clear`);
  assert.deepStrictEqual(errors, [], 'page errors: ' + errors.join(' | '));
  console.log(`  ${view}: Level stats ok (${table.want} rows, copy-as-text, one record per clear, long-press only)`);
  await ctx.close();
};

SCENES.ring = async (browser, view) => {
  const { ctx, page, errors } = await open(browser, view, Object.assign({}, SEED));
  await page.evaluate('startRun(2)'); await page.waitForTimeout(400);
  /* a calm stretch: no hazards, no Void in the way; hook the frame update and the grab to remember what the ring showed */
  await page.evaluate(() => {
    barriers = []; boss = null; voidY = P.y + 5000; TUT.stop(false);
    window.__lastRing = -1; window.__grabs = [];
    const ufx = updateFx; updateFx = function (dt) { ufx(dt); window.__lastRing = ringTarget() ? anchors.indexOf(ringTarget()) : -1; };
    const lat = latch; latch = function (a, s) { window.__grabs.push({ grab: anchors.indexOf(a), ring: window.__lastRing }); return lat(a, s); };
    window.__place = () => { const a = anchors[3]; P.x = a.x + 40; P.y = a.y + 150; P.vx = -40; P.vy = -200; P.anchor = null; P.target = null; held = false; lastAnchor = null; lastAnchorT = -9; P.bestY = P.y; voidY = P.y + 5000; };
  });
  const canvas = await page.locator('canvas').first().boundingBox();
  const cx = canvas.x + canvas.width / 2, cy = canvas.y + canvas.height / 2;

  /* 1. flying: a ring is on the anchor findAnchor() picks (frozen frame so the screenshot is steady) */
  await page.evaluate(() => { window.__place(); updateFx(0.016); hitStop = 60; });
  await page.waitForTimeout(350);
  const fly = await page.evaluate(() => ({ ring: ringTarget() && anchors.indexOf(ringTarget()), pick: anchors.indexOf(findAnchor()), state }));
  assert.ok(fly.ring >= 0 && fly.ring === fly.pick && fly.state === 'playing', view + ': ring should be on findAnchor()\'s pick while flying: ' + JSON.stringify(fly));
  await shot(page, `ring-${view}-flying`);
  /* 2. paused: no ring */
  await page.evaluate(() => setPause(true)); await page.waitForTimeout(250);
  assert.strictEqual(await page.evaluate(() => ringTarget()), null, view + ': ring shown while paused');
  await shot(page, `ring-${view}-paused`);
  await page.evaluate(() => { setPause(false); hitStop = 0; });
  /* 3. 20 real presses from the same spot: the anchor grabbed is the one the ring showed on the frame before */
  await page.evaluate(() => { window.__grabs = []; });
  let shotAttached = false;
  for (let i = 0; i < 20; i++) {
    await page.evaluate(() => { window.__place(); updateFx(0.016); hitStop = 60; });      // ring drawn, frame frozen: the press lands on exactly this spot
    await page.mouse.move(cx, cy); await page.mouse.down();
    await page.evaluate(() => { hitStop = 0; });                                         // the next real frame: the ball moves, then the grab
    await page.waitForFunction(n => window.__grabs.length > n, i, { timeout: 3000 });
    if (!shotAttached) { await page.waitForTimeout(120); assert.strictEqual(await page.evaluate(() => ringTarget()), null, view + ': ring shown while attached'); await shot(page, `ring-${view}-attached`); shotAttached = true; }
    await page.mouse.up(); await page.waitForTimeout(30);
  }
  const g = await page.evaluate(() => window.__grabs);
  assert.strictEqual(g.length, 20, view + ': expected 20 grabs, got ' + g.length);
  for (const [i, x] of g.entries()) assert.strictEqual(x.grab, x.ring, view + ': press ' + i + ' grabbed ' + x.grab + ' but the ring showed ' + x.ring);
  assert.strictEqual(new Set(g.map(x => x.grab)).size, 1, view + ': 20 presses from the same spot should grab one anchor: ' + g.map(x => x.grab));
  /* 4. dead: no ring */
  await page.evaluate(() => { window.__place(); updateFx(0.016); window.__PA.hurt('laser'); }); await page.waitForTimeout(300);
  assert.strictEqual(await page.evaluate(() => ringTarget()), null, view + ': ring shown while dead');
  assert.deepStrictEqual(errors, [], 'page errors: ' + errors.join(' | '));
  console.log(`  ${view}: ring on the picked anchor while flying; none while paused / attached / dead; 20 real presses all grabbed anchor ${g[0].grab} = the ring`);
  await ctx.close();
  /* 5. reduced motion: the ring is still, not crawling */
  const saved = VIEWS[view]; VIEWS[view] = Object.assign({}, saved, { reducedMotion: 'reduce' });
  try {
    const r = await open(browser, view, Object.assign({}, SEED));
    assert.ok(await r.page.evaluate(() => prefersReducedMotion), view + ': reduced motion not picked up');
    const offs = await r.page.evaluate(() => [0, 1.3, 9.9].map(t => targetRingStyle(t, prefersReducedMotion).offset));
    assert.deepStrictEqual(offs, [0, 0, 0], view + ': ring moves with reduced motion');
    await r.page.evaluate('startRun(2)'); await r.page.waitForTimeout(300);
    await r.page.evaluate(() => { barriers = []; boss = null; const a = anchors[3]; P.x = a.x + 40; P.y = a.y + 150; P.vx = -40; P.vy = -200; P.anchor = null; updateFx(0.016); hitStop = 60; });
    await r.page.waitForTimeout(300); await shot(r.page, `ring-${view}-reduced-motion`);
    console.log(`  ${view}: reduced motion: ring dash offset stays ${offs[0]}`);
    await r.ctx.close();
  } finally { VIEWS[view] = saved; }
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
