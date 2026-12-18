'use strict';
/* JS-only micro benchmark of the per-frame effect code (no drawing), run inside the built game in headless Chromium.
   The full-game numbers of perf-check.js are dominated by pixel fill in a software rasteriser, so allocation work (pooling, ring buffer,
   allocation-free anchor pick) hides in them. This runs N iterations of: two bursts + a ring + a pop, updateFx-style particle update, trail push,
   lookAheadAnchor (the target ring pick) on level 36, and reports ms per iteration and the number of V8 GCs (CDP trace).
     node tools/perf-micro.js [--dist dist|file.html] [--iters 4000] [--throttle 4]
   Works on any build that has burst / ringFx / pop / updateParts / pushTrail / lookAheadAnchor (old and new). */
const fs = require('fs'), path = require('path'), http = require('http');
function playwright() { try { return require('playwright'); } catch (e) { return require(require.resolve('playwright', { paths: [process.env.PW_DIR || '/tmp/pw'] })); } }
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const DIST = path.resolve(path.join(__dirname, '..'), arg('dist', 'dist')), ITERS = +arg('iters', 4000), THR = +arg('throttle', 4);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wav': 'audio/wav', '.png': 'image/png' };
(async () => {
  const single = fs.statSync(DIST).isFile(), base = single ? path.dirname(DIST) : DIST;
  const srv = http.createServer((rq, rs) => {
    let p = decodeURIComponent(rq.url.split('?')[0]); if (p.endsWith('/')) p += single ? path.basename(DIST) : 'index.html';
    const f = path.join(base, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { rs.writeHead(404); rs.end(); return; }
    rs.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(rs);
  }).listen(0, '127.0.0.1'); await new Promise(r => srv.once('listening', r));
  const browser = await playwright().chromium.launch({ args: ['--js-flags=--expose-gc', '--enable-precise-memory-info'] });
  const out = [];
  for (const quality of ['high', 'low']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const page = await ctx.newPage(); await ctx.route(/poki-sdk|fonts\.g/, r => r.abort());
    await page.addInitScript(q => localStorage.setItem('pulseAnchor_v1', JSON.stringify({ tutDone: true, unlocked: 40, shards: 100, quality: q, sound: false, music: false, vibrate: false })), quality);
    await page.goto('http://127.0.0.1:' + srv.address().port + '/' + (single ? path.basename(DIST) : '')); await page.waitForTimeout(700);
    await page.evaluate(() => { Q._checked = true; Q._frozen = true; let s = 0; for (; s < 60; s++) { const c = levelConfig(s); if (!c.bonus && c.n === 36) break; } startRun(s); TUT.stop(false); });
    await page.waitForTimeout(500);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: THR });
    await cdp.send('Tracing.start', { categories: 'v8', transferMode: 'ReturnAsStream' });
    const ms = await page.evaluate(n => {
      state = 'playing'; window.gc && window.gc();
      const t0 = performance.now();
      for (let i = 0; i < n; i++) {
        P.x = 195 + Math.sin(i * 0.05) * 120; P.y = -300 - i * 0.2; P.vx = 120; P.vy = -300; time += 1 / 60;
        burst(P.x, P.y, 40, '#ffd24a', 420, 0.9, 8); burst(P.x + 20, P.y - 40, 30, '#ff6bd6', 300, 0.8, 7, 'shard', 400); ringFx(P.x, P.y, '#7ff0ff', 80, 0.5);
        if (i % 20 === 0) pop(P.x, P.y - 30, 'COMBO ' + i, '#ffe27a', 18, true);
        updateParts(1 / 60); pushTrail(); lookAheadAnchor(1 / 60);
      }
      return performance.now() - t0;
    }, ITERS);
    const done = new Promise(r => cdp.once('Tracing.tracingComplete', r)); await cdp.send('Tracing.end'); const { stream } = await done;
    let txt = ''; for (;;) { const c = await cdp.send('IO.read', { handle: stream }); txt += c.data; if (c.eof) break; }
    let gc = 0; const re = /"name":"(MinorGC|MajorGC)"/g; while (re.exec(txt)) gc++;
    out.push({ quality, iters: ITERS, msPerIter: +(ms / ITERS).toFixed(4), gc });
    await ctx.close();
  }
  await browser.close(); srv.close();
  for (const r of out) console.log(JSON.stringify(r));
})().catch(e => { console.error(e); process.exit(1); });
