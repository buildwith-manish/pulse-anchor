'use strict';
/* Films the real game, one exact 1/60 s step per frame, into numbered JPEGs.
     node tools/store-art/capture.js --out /tmp/frames --stage 8 --bot 1 --from 4.6 --secs 2 --w 540 --h 960 --dpr 2 \
          [--clip x,y,w,h] [--hide-ui] [--seed 7]
   --from   game seconds to fast-forward before filming (not rendered, so it is quick)
   --clip   screenshot only this CSS-pixel rectangle (used to cut a square out of a phone-shaped view)
   --hide-ui  hides HUD/toasts and the canvas text pops (for the thumbnail) */
const L = require('./lib');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const flag = k => process.argv.includes('--' + k);

(async () => {
  const out = arg('out', '/tmp/frames'), stage = +arg('stage', 8), bot = +arg('bot', 1), from = +arg('from', 0), secs = +arg('secs', 2);
  const w = +arg('w', 540), h = +arg('h', 960), dpr = +arg('dpr', 2), fps = 60, hide = flag('hide-ui');
  const clip = arg('clip', '') && arg('clip', '').split(',').map(Number);
  L.fs.rmSync(out, { recursive: true, force: true }); L.fs.mkdirSync(out, { recursive: true });
  const b = await L.playwright().chromium.launch();
  const { page, errors } = await L.open(b, { w, h, dpr, seed: +arg('seed', 7) });
  if (hide) await page.addStyleTag({ content: '#hud,#toasts,#blockHint{display:none!important}' });
  await L.startLevel(page, stage, { botSeed: bot, quiet: hide, fast: true });
  // fast-forward without drawing
  const lost = await page.evaluate(n => { const l0 = lives; for (let i = 0; i < n; i++) { window.__bot(1 / 60); window.__advance(1000 / 60); } return l0 - lives; }, Math.round(from * fps));
  await page.evaluate(() => window.__setRender(true));
  const n = Math.round(secs * fps), t0 = Date.now();
  for (let i = 0; i < n; i++) {
    await page.evaluate(L.TICK);
    const buf = await page.screenshot({ type: 'jpeg', quality: 94, clip: clip ? { x: clip[0], y: clip[1], width: clip[2], height: clip[3] } : undefined });
    L.fs.writeFileSync(L.path.join(out, String(i).padStart(5, '0') + '.jpg'), buf);
  }
  const end = await page.evaluate(() => ({ state, lives, height: Math.round(-P.bestY / 10) }));
  console.log(`captured ${n} frames to ${out} in ${((Date.now() - t0) / 1000).toFixed(0)}s; deaths before start: ${lost}; end: ${JSON.stringify(end)}`);
  if (errors.length) console.log('PAGE ERRORS', errors);
  await b.close();
})();
