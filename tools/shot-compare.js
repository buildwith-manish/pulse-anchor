'use strict';
/* Deterministic canvas screenshots of a few levels / skins / quality settings, and a pixel diff between two builds.
   The game is driven by a fixed script (seeded Math.random, fixed steps, scripted presses), then render() is called once and the
   canvas is saved, so two builds with the same simulation give frames that can be compared pixel by pixel.
     node tools/shot-compare.js capture --dist /tmp/dist-a --out /tmp/shots-a [--quality high|low|both]
     node tools/shot-compare.js diff /tmp/shots-a /tmp/shots-b [--tol 6] [--max-bad 0.02]
   diff prints per scene: % of pixels whose largest channel differs by more than --tol (of 255), max difference, and exits 1
   when any scene has more than --max-bad percent differing pixels. */
const fs = require('fs'), path = require('path'), http = require('http');
function playwright() { try { return require('playwright'); } catch (e) { return require(require.resolve('playwright', { paths: [process.env.PW_DIR || '/tmp/pw'] })); } }
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wav': 'audio/wav' };
/* [name, stage, skin, viewport] */
const SCENES = [
  ['l01-core-phone', 0, 'core', 'phone'], ['l05-boss-core-phone', 5, 'core', 'phone'], ['l12-rotors-nova-phone', 14, 'nova', 'phone'],
  ['l30-boss-prism-phone', 38, 'prism', 'phone'], ['l32-mines-void-phone', 41, 'void', 'phone'], ['l33-glass-emerald-phone', 42, 'emerald', 'phone'],
  ['l36-solar-phone', 46, 'solar', 'phone'], ['l29-wind-gold-desktop', 37, 'gold', 'desktop'], ['bonus-core-desktop', 3, 'core', 'desktop']
];
const VIEWS = { phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, desktop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 } };

async function capture() {
  const DIST = path.resolve(arg('dist', 'dist')), out = path.resolve(arg('out', '/tmp/shots')); fs.mkdirSync(out, { recursive: true });
  const qs = arg('quality', 'both') === 'both' ? ['high', 'low'] : [arg('quality', 'high')];
  const srv = http.createServer((rq, rs) => {
    let p = decodeURIComponent(rq.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(DIST, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { rs.writeHead(404); rs.end(); return; }
    rs.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(rs);
  }).listen(0, '127.0.0.1'); await new Promise(r => srv.once('listening', r));
  const url = 'http://127.0.0.1:' + srv.address().port + '/';
  const browser = await playwright().chromium.launch();
  const only = arg('scene', '');
  for (const q of qs) for (const [name, stage, skin, view] of SCENES) {
    if (only && !name.includes(only)) continue;
    const ctx = await browser.newContext(VIEWS[view]), page = await ctx.newPage();
    await ctx.route(/poki-sdk|fonts\.g/, r => r.abort());
    page.on('pageerror', e => console.log('PAGE ERROR', name, String(e)));
    await page.addInitScript(([q, skin]) => { localStorage.setItem('pulseAnchor_v1', JSON.stringify({ tutDone: true, unlocked: 60, shards: 100, quality: q, skin, owned: ['core', skin], sound: false, music: false })); }, [q, skin]);
    await page.goto(url); await page.waitForTimeout(500);
    const png = await page.evaluate(([stage]) => {
      Q._checked = true; Q._frozen = true; Q.glow = save.quality === 'low' ? 0.7 : 1;
      window.requestAnimationFrame = () => 0;                      // stop the live loop; this script drives the frames
      let s = 12345; Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      for (const st of stars) { st.x = Math.random(); st.y = Math.random(); st.z = 0.1 + Math.random() * 0.6; st.s = 1 + Math.random() * 1.6; st.a = 0.3 + Math.random() * 0.7; st.tw = 1 + Math.random() * 3; }   // the background stars are random at load
      startRun(stage); TUT.stop(false);
      for (let i = 0; i < 420 && state === 'playing'; i++) {
        if (i % 40 === 0) pressInput(); if (i % 40 === 17) releaseInput();
        step(1 / 60); if (state === 'playing') updateFx(1 / 60); updateCamera(1 / 60, false);
        if (voidY < P.y + 300) voidY = P.y + 300;                   // keep the scene alive; the Void is drawn wherever it is
      }
      burst(P.x, P.y - 60, 24, '#ffd24a', 300, 0.9, 7); burst(P.x + 40, P.y - 120, 12, '#ff6bd6', 300, 0.9, 7, 'shard', 300); ringFx(P.x, P.y - 30, '#7ff0ff', 70, 0.5);
      pop(P.x, P.y - 80, '+250', '#ffe27a', 22, true); updateParts(0.12); time = 7.5; shake = 0; flash = 0; wallFlash = 0.4; slowT = 0;
      render(); return canvas.toDataURL('image/png');
    }, [stage]);
    fs.writeFileSync(path.join(out, q + '-' + name + '.png'), Buffer.from(png.split(',')[1], 'base64'));
    await ctx.close();
  }
  await browser.close(); srv.close(); console.log('captured ' + qs.length * SCENES.length + ' scenes in ' + out);
}

async function diff() {
  const [a, b] = process.argv.slice(3).filter(x => !x.startsWith('--') && fs.existsSync(x) && fs.statSync(x).isDirectory());
  const tol = +arg('tol', 6), maxBad = +arg('max-bad', 0.02);
  const browser = await playwright().chromium.launch(), page = await browser.newPage();
  let fail = 0;
  for (const f of fs.readdirSync(a).filter(f => f.endsWith('.png')).sort()) {
    if (!fs.existsSync(path.join(b, f))) { console.log('MISSING ' + f); fail++; continue; }
    const r = await page.evaluate(async ([x, y, tol]) => {
      const load = u => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = u; });
      const [ia, ib] = await Promise.all([load(x), load(y)]);
      const get = i => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; };
      const da = get(ia), db = get(ib); let bad = 0, max = 0, sum = 0;
      for (let i = 0; i < da.length; i += 4) { const d = Math.max(Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]), Math.abs(da[i + 2] - db[i + 2])); sum += d; if (d > max) max = d; if (d > tol) bad++; }
      return { w: ia.width, h: ia.height, bad: 100 * bad / (da.length / 4), max, mean: sum / (da.length / 4) };
    }, ['data:image/png;base64,' + fs.readFileSync(path.join(a, f)).toString('base64'), 'data:image/png;base64,' + fs.readFileSync(path.join(b, f)).toString('base64'), tol]);
    const ok = r.bad <= maxBad; if (!ok) fail++;
    console.log((ok ? 'ok   ' : 'DIFF ') + f.padEnd(34) + ' differing px ' + r.bad.toFixed(3) + '%  max ' + r.max + '  mean ' + r.mean.toFixed(3));
  }
  await browser.close(); process.exit(fail ? 1 : 0);
}
(process.argv[2] === 'diff' ? diff : capture)().catch(e => { console.error(e); process.exit(1); });
