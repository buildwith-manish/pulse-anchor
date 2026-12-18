'use strict';
/* Real-browser check of the quality profile: canvas resolution per quality, HUD / tap targets unaffected, resize on every change.
     npm run build && node tools/quality-check.js [--dist dist]
   Phone viewport at device pixel ratio 3: High keeps the 2x cap, Low uses 1.25x; the Settings toggle, the reset button and the
   auto-downgrade all resize the canvas; the pause button and the settings buttons keep their position and size. */
const fs = require('fs'), path = require('path'), http = require('http'), assert = require('assert');
function playwright() { try { return require('playwright'); } catch (e) { return require(require.resolve('playwright', { paths: [process.env.PW_DIR || '/tmp/pw'] })); } }
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const DIST = path.resolve(path.join(__dirname, '..'), arg('dist', 'dist'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wav': 'audio/wav' };
(async () => {
  const srv = http.createServer((rq, rs) => {
    let p = decodeURIComponent(rq.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(DIST, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { rs.writeHead(404); rs.end(); return; }
    rs.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(rs);
  }).listen(0, '127.0.0.1'); await new Promise(r => srv.once('listening', r));
  const url = 'http://127.0.0.1:' + srv.address().port + '/';
  const browser = await playwright().chromium.launch();
  const open = async (save, vp) => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, vp || {})), page = await ctx.newPage();
    await ctx.route(/poki-sdk|fonts\.g/, r => r.abort());
    const errors = []; page.on('pageerror', e => errors.push(String(e)));
    await page.addInitScript(s => localStorage.setItem('pulseAnchor_v1', JSON.stringify(s)), Object.assign({ tutDone: true, unlocked: 40, sound: false, music: false }, save));
    await page.goto(url); await page.waitForTimeout(500);
    return { ctx, page, errors };
  };
  const cw = page => page.evaluate(() => [canvas.width, canvas.height, dpr]);
  const box = (page, sel) => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(v => Math.round(v * 10) / 10); }, sel);

  /* 1. High at dpr 3: capped at 2; Low: 1.25 */
  let { ctx, page, errors } = await open({ quality: 'high' });
  assert.deepStrictEqual(await cw(page), [780, 1688, 2], 'High must keep the 2x cap');
  const menuBtns = ['#btnPlay', '#btnGear'], before = {};
  for (const s of menuBtns) before[s] = await box(page, s);
  /* 2. Settings toggle: High -> Low -> High */
  await page.locator('#btnGear').click(); await page.waitForTimeout(200);
  await page.locator('#setQual button[data-v="low"]').click(); await page.waitForTimeout(200);
  assert.deepStrictEqual(await cw(page), [488, 1055, 1.25], 'Low via Settings: canvas must be 1.25x');
  assert.strictEqual(await page.evaluate(() => save.quality), 'low');
  await page.locator('#setQual button[data-v="high"]').click(); await page.waitForTimeout(200);
  assert.deepStrictEqual(await cw(page), [780, 1688, 2], 'High via Settings: canvas back to 2x');
  await page.locator('#setQual button[data-v="low"]').click(); await page.locator('#btnSetClose').click(); await page.waitForTimeout(200);
  for (const s of menuBtns) assert.deepStrictEqual(await box(page, s), before[s], s + ' moved when the quality changed');
  /* in play: HUD button position the same on both, CSS size of the canvas is the full viewport on both */
  await page.locator('#btnPlay').click(); await page.waitForTimeout(400);
  const lowHud = await box(page, '#btnPause'), lowCss = await page.evaluate(() => { const r = canvas.getBoundingClientRect(); return [r.width, r.height]; });
  await page.evaluate(() => { save.quality = 'high'; resize(); }); await page.waitForTimeout(200);
  assert.deepStrictEqual(await box(page, '#btnPause'), lowHud, 'pause button moved');
  assert.deepStrictEqual(await page.evaluate(() => { const r = canvas.getBoundingClientRect(); return [r.width, r.height]; }), lowCss, 'canvas CSS size changed');
  assert.deepStrictEqual(lowCss, [390, 844]);
  /* a press anywhere on the canvas still works at Low (input does not depend on the canvas resolution) */
  await page.evaluate(() => { save.quality = 'low'; resize(); P.anchor = null; }); await page.waitForTimeout(100);
  await page.mouse.move(40, 700); await page.mouse.down(); await page.waitForTimeout(150);
  assert.ok(await page.evaluate(() => held), 'press not registered at Low'); await page.mouse.up();
  assert.deepStrictEqual(errors, [], errors.join(' | ')); await ctx.close();

  /* 3. a new save on a phone-like device defaults to Low and sizes the canvas for it at boot */
  ({ ctx, page, errors } = await open({}, null));          // (the save written above has no 'quality', so it counts as a returning save: High)
  assert.deepStrictEqual(await cw(page), [780, 1688, 2]);
  await ctx.close();
  const c2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }), p2 = await c2.newPage();
  await c2.route(/poki-sdk|fonts\.g/, r => r.abort()); await p2.goto(url); await p2.waitForTimeout(500);
  assert.strictEqual(await p2.evaluate(() => save.quality), 'low', 'a brand-new save on a small screen starts on Low');
  assert.deepStrictEqual(await cw(p2), [488, 1055, 1.25], 'brand-new Low save: canvas sized at boot');
  await c2.close();

  /* 4. auto-downgrade resizes (call the measurement the way the loop does) */
  ({ ctx, page, errors } = await open({ quality: 'high' }));
  assert.deepStrictEqual(await cw(page), [780, 1688, 2]);
  await page.evaluate(() => { Q._frozen = false; Q._checked = false; Q._slowFrames = 0; Q._ema = 60; for (let i = 0; i < 400 && save.quality === 'high'; i++) qualityMeasure(60); });
  assert.strictEqual(await page.evaluate(() => save.quality), 'low', 'auto-downgrade should have switched to Low');
  assert.deepStrictEqual(await cw(page), [488, 1055, 1.25], 'auto-downgrade: canvas resized');
  assert.deepStrictEqual(errors, [], errors.join(' | ')); await ctx.close();
  await browser.close(); srv.close();
  console.log('OK: High 2x cap, Low 1.25x; Settings toggle, boot default and auto-downgrade resize the canvas; HUD and tap targets unchanged');
})().catch(e => { console.error('FAIL: ' + (e && e.message || e)); process.exit(1); });
