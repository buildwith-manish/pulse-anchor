'use strict';
/* Real-browser smoke test of the built game (Chromium via Playwright). Catches startup crashes that the headless unit tests miss
   (a strict-mode ReferenceError blanks the canvas without failing any rule test).
     npm run build && node tools/smoke-check.js [--dist dist|file.html] [--secs 6]
   For phone + desktop x High + Low: no page errors, start a run (PLAY button), play with real mouse input, the ball moves,
   the canvas is not blank (screenshot saved to $SHOTS, default /tmp/shots). */
const fs = require('fs'), path = require('path'), http = require('http'), assert = require('assert');
function playwright() { try { return require('playwright'); } catch (e) { return require(require.resolve('playwright', { paths: [process.env.PW_DIR || '/tmp/pw'] })); } }
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const DIST = path.resolve(path.join(__dirname, '..'), arg('dist', 'dist')), SECS = +arg('secs', 6), SHOTS = process.env.SHOTS || '/tmp/shots';
fs.mkdirSync(SHOTS, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wav': 'audio/wav' };
const VIEWS = { phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, desktop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 } };
(async () => {
  const single = fs.statSync(DIST).isFile(), base = single ? path.dirname(DIST) : DIST;
  const srv = http.createServer((rq, rs) => {
    let p = decodeURIComponent(rq.url.split('?')[0]); if (p.endsWith('/')) p += single ? path.basename(DIST) : 'index.html';
    const f = path.join(base, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { rs.writeHead(404); rs.end(); return; }
    rs.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(rs);
  }).listen(0, '127.0.0.1');
  await new Promise(r => srv.once('listening', r));
  const url = 'http://127.0.0.1:' + srv.address().port + '/' + (single ? path.basename(DIST) : '');
  const browser = await playwright().chromium.launch();
  let fails = 0;
  for (const view of Object.keys(VIEWS)) for (const quality of ['high', 'low']) {
    const tag = view + '/' + quality;
    try {
      const ctx = await browser.newContext(VIEWS[view]), page = await ctx.newPage();
      await ctx.route(/poki-sdk|fonts\.g/, r => r.abort());
      const errors = [], noise = /fonts|poki|net::|Cross-Origin-Opener|sandboxed and lacks/i;
      page.on('pageerror', e => { if (!noise.test(String(e))) errors.push(String(e)); });
      page.on('console', m => { if (m.type() === 'error' && !noise.test(m.text())) errors.push(m.text()); });
      await page.addInitScript(q => { localStorage.setItem('pulseAnchor_v1', JSON.stringify({ tutDone: true, unlocked: 40, shards: 100, quality: q, sound: false, music: false })); }, quality);
      await page.goto(url); await page.waitForTimeout(600);
      await page.evaluate(() => { Q._checked = true; Q._frozen = true; });      // the slow software renderer must not auto-downgrade High mid-test
      await page.locator('#btnPlay').click(); await page.waitForTimeout(500);
      assert.strictEqual(await page.evaluate(() => state), 'playing', tag + ': PLAY did not start a run');
      const y0 = await page.evaluate(() => P.y);
      const box = await page.locator('canvas').first().boundingBox();
      const t0 = Date.now(); let i = 0;
      while (Date.now() - t0 < SECS * 1000) {
        await page.mouse.move(box.x + box.width / 2 + (i % 3 - 1) * 30, box.y + box.height * 0.6);
        await page.mouse.down(); await page.waitForTimeout(380 + (i % 4) * 90); await page.mouse.up(); await page.waitForTimeout(200); i++;
        if (await page.evaluate(() => state) !== 'playing') await page.evaluate(() => { if (state === 'dead' && lives > 0) return; startRun(seq); });
      }
      await page.screenshot({ path: path.join(SHOTS, 'smoke-' + view + '-' + quality + '.png') });
      const r = await page.evaluate(() => {
        const c = document.createElement('canvas'); c.width = 96; c.height = 96; const g = c.getContext('2d'); g.drawImage(canvas, 0, 0, 96, 96);
        const px = g.getImageData(0, 0, 96, 96).data, seen = new Set(); let lum = 0;
        for (let i = 0; i < px.length; i += 4) { seen.add((px[i] >> 4) << 8 | (px[i + 1] >> 4) << 4 | px[i + 2] >> 4); lum += px[i] + px[i + 1] + px[i + 2]; }
        return { colours: seen.size, lum, y: P.y, bestY: P.bestY, q: save.quality, w: canvas.width, h: canvas.height };
      });
      assert.deepStrictEqual(errors, [], tag + ': page errors: ' + errors.join(' | '));
      assert.ok(r.lum > 0 && r.colours >= 8, tag + ': canvas looks blank ' + JSON.stringify(r));
      assert.ok(r.bestY < -20 || r.y !== y0, tag + ': the ball never moved');
      console.log('OK ' + tag + ': no page errors, canvas ' + r.w + 'x' + r.h + ', ' + r.colours + ' colours, climbed ' + Math.round(-r.bestY / 10) + ' m with real mouse input');
      await ctx.close();
    } catch (e) { fails++; console.log('FAIL ' + tag + ': ' + (e && e.message || e)); }
  }
  await browser.close(); srv.close();
  if (fails) process.exit(1);
})();
