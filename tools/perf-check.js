'use strict';
/* Frame-time / heap / GC measurement of the built game in headless Chromium, with CPU throttling.
   Needs Playwright (not a project dependency):  npm i --no-save playwright && npx playwright install chromium
   and a build:  npm run build
     node tools/perf-check.js [--dist dist] [--scenarios boss,dense] [--qualities high,low] [--dprs 1,2,3] [--throttles 4,6]
                              [--secs 20] [--label NAME] [--append tools/perf-baseline.md] [--json out.json]
   --dist can also be a single-file bundle (a .html file).
   Scenarios (real mouse input: press and hold, release, repeat; the run restarts when the ball dies):
     boss    level 30 (boss gate), the ball is put in front of the boss gate at every start and every 8 s
     dense   level 36 (grand finale, many anchors / hazards) plus two particle bursts every 300 ms
   L<N>    level N like dense (e.g. L35, the longest level of the beat engine)
   Reported per run: average / p95 / p99 frame time (rAF to rAF), dropped frames (missed 60 Hz slots), script ms/frame (CDP ScriptDuration per delivered frame; the part of a frame that is JS, which is what pooling / caching changes), main-thread busy %
   (CDP Performance TaskDuration / wall time), JS heap used (mean / max), allocation rate (MB/s, sum of heap growth between
   samples), GC count (V8 MinorGC + MajorGC trace events).
   The auto quality downgrade is frozen so a run measures the quality it asked for. */
const fs = require('fs'), path = require('path'), http = require('http');
function playwright() { try { return require('playwright'); } catch (e) { return require(require.resolve('playwright', { paths: [process.env.PW_DIR || '/tmp/pw'] })); } }
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const list = (k, d) => String(arg(k, d)).split(',').map(s => s.trim()).filter(Boolean);
const ROOT = path.join(__dirname, '..');
const DIST = path.resolve(ROOT, arg('dist', 'dist'));
const SECS = +arg('secs', 20), WARM = 2000;
const SCEN = list('scenarios', 'boss,dense'), QUAL = list('qualities', 'high,low');
const DPRS = list('dprs', '1,2,3').map(Number), THR = list('throttles', '4,6').map(Number);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wav': 'audio/wav', '.png': 'image/png', '.json': 'application/json' };

function serve() {
  const single = fs.statSync(DIST).isFile(), base = single ? path.dirname(DIST) : DIST;
  return new Promise(res => {
    const srv = http.createServer((rq, rs) => {
      let p = decodeURIComponent(rq.url.split('?')[0]); if (p.endsWith('/')) p += single ? path.basename(DIST) : 'index.html';
      const f = path.join(base, p);
      if (!f.startsWith(base) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rs.writeHead(404); rs.end(); return; }
      rs.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(f).pipe(rs);
    }).listen(0, '127.0.0.1', () => res(srv));
  });
}
const pct = (a, p) => a.length ? a[Math.min(a.length - 1, Math.floor(a.length * p))] : 0;
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function gcCount(cdp, stop) {
  if (!stop) { await cdp.send('Tracing.start', { categories: 'v8', transferMode: 'ReturnAsStream' }); return 0; }
  const done = new Promise(r => cdp.once('Tracing.tracingComplete', r));
  await cdp.send('Tracing.end'); const { stream } = await done;
  let txt = ''; for (;;) { const c = await cdp.send('IO.read', { handle: stream }); txt += c.data; if (c.eof) break; }
  await cdp.send('IO.close', { handle: stream });
  let n = 0; const re = /"name":"(MinorGC|MajorGC)"/g; while (re.exec(txt)) n++;
  return n;
}

async function one(browser, url, scen, quality, dpr, thr) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await ctx.route(/poki-sdk|fonts\.g/, r => r.abort());
  const errors = [], noise = /fonts|poki|net::|Cross-Origin-Opener|sandboxed and lacks/i;
  page.on('pageerror', e => { if (!noise.test(String(e))) errors.push(String(e)); });
  await page.addInitScript(q => {
    if (!localStorage.getItem('pulseAnchor_v1')) localStorage.setItem('pulseAnchor_v1', JSON.stringify({ tutDone: true, unlocked: 40, shards: 100, quality: q, sound: false, music: false, vibrate: false, best: 12345, bestLevel: 5 }));
  }, quality);
  await page.goto(url); await page.waitForTimeout(700);
  const lv = /^L(\d+)$/.exec(scen), n = lv ? +lv[1] : scen === 'boss' ? 30 : 36;     // 'L35' = level 35 played like the dense scene (the longest level)
  await page.evaluate(([n, scen]) => {
    Q._checked = true; Q._frozen = true;                                  // no auto-downgrade while measuring
    window.__stage = (() => { for (let s = 0; s < 60; s++) { const c = levelConfig(s); if (!c.bonus && c.n === n) return s; } })();
    window.__go = () => { startRun(window.__stage); TUT.stop(false); if (boss && window.__scen === 'boss') window.__toBoss(); };
    window.__toBoss = () => { P.y = boss.y + 520; P.x = W / 2; P.vx = 0; P.vy = -300; P.anchor = null; P.bestY = Math.min(P.bestY, P.y); camY = P.y - viewH() * 0.65; voidY = P.y + 900; };
    window.__scen = scen === 'boss' ? 'boss' : 'dense';
    window.__go();
  }, [n, scen]);
  await page.waitForTimeout(600);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: thr });
  await cdp.send('Performance.enable');
  /* frame sampler: its own rAF loop, so the numbers are what the compositor delivered */
  await page.evaluate(() => {
    const d = [], h = []; window.__perf = { d, h, on: false }; let last = 0, k = 0;
    (function f(ts) { requestAnimationFrame(f); if (window.__perf.on) { if (last) d.push(ts - last); if (++k % 6 === 0 && performance.memory) h.push(performance.memory.usedJSHeapSize); } last = ts; })(0);
  });
  await sleep(WARM);
  await gcCount(cdp, false);
  const m0 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  await page.evaluate(() => { window.__perf.on = true; });
  const t0 = Date.now(); let last8 = t0, lastBurst = t0, press = false, nextAt = t0;
  const box = { x: 195, y: 500 };
  while (Date.now() - t0 < SECS * 1000) {
    const now = Date.now();
    if (now >= nextAt) {                                                    // press and hold, release, repeat (real mouse events)
      press = !press;
      await page.mouse.move(box.x + (Math.random() - 0.5) * 80, box.y); if (press) await page.mouse.down(); else await page.mouse.up();
      nextAt = now + (press ? 350 + Math.random() * 300 : 180 + Math.random() * 200);
    }
    if ((scen === 'dense' || /^L\d+$/.test(scen)) && now - lastBurst > 300) { lastBurst = now; await page.evaluate(() => { burst(P.x, P.y, 40, '#ffd24a', 420, 0.9, 8); burst(P.x + 20, P.y - 40, 30, '#ff6bd6', 300, 0.8, 7, 'shard', 400); ringFx(P.x, P.y, '#7ff0ff', 80, 0.5); }); }
    if (now - last8 > 1000) { last8 = now; await page.evaluate(s => { if (state !== 'playing') { if (state === 'dead' || state === 'clear' || state === 'finish' || state === 'menu' || state === 'map') { if (state === 'dead' && lives > 0) return; window.__go(); } } else if (s === 'boss' && Math.floor(Date.now() / 1000) % 8 === 0) window.__toBoss(); }, scen); }
    await sleep(20);
  }
  if (press) await page.mouse.up();
  const wall = (Date.now() - t0) / 1000;
  const m1 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  const gc = await gcCount(cdp, true);
  const r = await page.evaluate(() => { window.__perf.on = false; return { d: window.__perf.d, h: window.__perf.h }; });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const info = await page.evaluate(() => ({ state, seq, quality: save.quality, dpr, w: canvas.width, h: canvas.height, parts: typeof partN !== 'undefined' ? partN : parts.length }));
  const blank = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d'); g.drawImage(canvas, 0, 0, 64, 64); const px = g.getImageData(0, 0, 64, 64).data; let s = 0; for (let i = 0; i < px.length; i += 4) s += px[i] + px[i + 1] + px[i + 2]; return s === 0; });
  await ctx.close();
  const d = r.d.slice().sort((a, b) => a - b), mean = r.d.reduce((a, b) => a + b, 0) / Math.max(1, r.d.length);
  let dropped = 0; for (const x of r.d) if (x > 25) dropped += Math.max(1, Math.round(x / 16.667) - 1);
  let alloc = 0; for (let i = 1; i < r.h.length; i++) if (r.h[i] > r.h[i - 1]) alloc += r.h[i] - r.h[i - 1];
  const hm = r.h.length ? r.h.reduce((a, b) => a + b, 0) / r.h.length / 1048576 : 0;
  return {
    scen, quality, dpr, thr, frames: r.d.length, fps: +(r.d.length / wall).toFixed(1), avg: +mean.toFixed(1), p95: +pct(d, 0.95).toFixed(1), p99: +pct(d, 0.99).toFixed(1),
    dropped, scriptMs: +(1000 * (m1.ScriptDuration - m0.ScriptDuration) / Math.max(1, r.d.length)).toFixed(2), busy: +(100 * (m1.TaskDuration - m0.TaskDuration) / (m1.Timestamp - m0.Timestamp)).toFixed(0), heapMean: +hm.toFixed(1),
    heapMax: +(Math.max(0, ...r.h) / 1048576).toFixed(1), allocMBs: +(alloc / 1048576 / wall).toFixed(2), gc, gcPerS: +(gc / wall).toFixed(2),
    canvas: info.w + 'x' + info.h, blank, errors
  };
}

(async () => {
  const srv = await serve(), port = srv.address().port;
  const url = 'http://127.0.0.1:' + port + '/' + (fs.statSync(DIST).isFile() ? path.basename(DIST) : '');
  const browser = await playwright().chromium.launch({ args: ['--enable-precise-memory-info', '--js-flags=--expose-gc', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
  const rows = [], label = arg('label', path.basename(DIST));
  for (const scen of SCEN) for (const q of QUAL) for (const dpr of DPRS) for (const thr of THR) {
    const r = await one(browser, url, scen, q, dpr, thr); rows.push(r);
    console.log(JSON.stringify(r));
    if (r.errors.length) console.log('  PAGE ERRORS: ' + r.errors.join(' | '));
  }
  await browser.close(); srv.close();
  const hdr = '| scenario | quality | dpr | cpu | canvas | fps | avg ms | p95 ms | p99 ms | dropped | script ms/frame | busy % | heap mean / max MB | alloc MB/s | GC (per s) |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|\n';
  const md = hdr + rows.map(r => `| ${r.scen} | ${r.quality} | ${r.dpr} | ${r.thr}x | ${r.canvas} | ${r.fps} | ${r.avg} | ${r.p95} | ${r.p99} | ${r.dropped} | ${r.scriptMs} | ${r.busy} | ${r.heapMean} / ${r.heapMax} | ${r.allocMBs} | ${r.gc} (${r.gcPerS}) |`).join('\n') + '\n';
  console.log('\n### ' + label + '\n' + md);
  if (arg('json', '')) fs.writeFileSync(arg('json', ''), JSON.stringify(rows, null, 1));
  if (arg('append', '')) fs.appendFileSync(path.resolve(ROOT, arg('append', '')), '\n### ' + label + ' (' + SECS + ' s per run, ' + new Date().toISOString().slice(0, 10) + ')\n\n' + md);
  const bad = rows.filter(r => r.errors.length || r.blank);
  if (bad.length) { console.log('FAIL: page errors or blank canvas in ' + bad.length + ' run(s)'); process.exit(1); }
})().catch(e => { console.error(e); process.exit(1); });
