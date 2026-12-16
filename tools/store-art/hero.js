'use strict';
/* The hero scene: the real game renderer, posed by hand. Used for the static thumbnail (frame 0) and as the opening
   of the animated thumbnail (the orb keeps swinging from the same pose, so the hover starts on the static art).
     node tools/store-art/hero.js --still out.png
     node tools/store-art/hero.js --out /tmp/hero_frames --secs 1.2                                             */
const L = require('./lib');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };

/* runs inside the game. f = frame number (60 per second) */
function pose(f, o) {
  const dt = 1 / 60, s0 = baseScale * o.zoom;
  zoom = o.zoom;
  const cx = W / 2, ax = cx + o.ax, ay = o.ay, R = o.R, om = o.omega;
  const th = o.theta0 + om * f * dt;
  time = 5 + f * dt;
  anchors = []; gems = []; barriers = []; zones = []; parts = []; pops = [];
  addAnchor(ax, ay, 'std'); const A = anchors[0]; A.latched = true;
  addAnchor(cx + o.bx, o.by, 'fragile'); const B = anchors[1];
  addGem(cx + o.g1[0], o.g1[1]); addGem(cx + o.g2[0], o.g2[1]);
  camY = 0; voidY = 1e6; boss = null; flash = 0; shake = 0;
  const at = a => [ax + Math.cos(a) * R, ay + Math.sin(a) * R];
  const [px, py] = at(th);
  const v = om * R;
  Object.assign(P, { x: px, y: py, vx: -Math.sin(th) * v, vy: Math.cos(th) * v, anchor: A, R: o.ring ? R : 0, charge: o.charge, od: 0, target: B });
  P.trail = [];
  for (let k = Math.ceil(CFG.TRAIL_LEN / dt); k >= 0; k--) {
    const [x, y] = at(th - om * k * dt);
    P.trail.push({ x, y, t: time - k * dt, jx: 0, jy: 0 });
  }
  render();
}

const OPT = { zoom: 4.6, ax: 10, ay: 94, R: 52, omega: 7.2, theta0: 2.45, charge: 0.7, bx: -54, by: 26, g1: [64, 30], g2: [42, 160], ring: false };
module.exports = { pose, OPT };

if (require.main === module) (async () => {
  const b = await L.playwright().chromium.launch();
  const { page, errors } = await L.open(b, { w: 1080, h: 1080, dpr: 1, seed: 7 });
  await page.addStyleTag({ content: '#hud,#toasts,#blockHint{display:none!important}' });
  await L.startLevel(page, 0, { quiet: true });
  const o = Object.assign({}, OPT, JSON.parse(arg('opt', '{}')));
  await page.evaluate(`window.__pose = ${pose.toString()}; state = 'playing'; window.__o = ${JSON.stringify(o)};`);
  const still = arg('still', '');
  if (still) {
    await page.evaluate('__pose(0, __o)');
    await page.screenshot({ path: still, type: 'png' });
    console.log('wrote', still);
  } else {
    const out = arg('out', '/tmp/hero_frames'), n = Math.round(+arg('secs', 1.2) * 60);
    L.fs.rmSync(out, { recursive: true, force: true }); L.fs.mkdirSync(out, { recursive: true });
    for (let i = 0; i < n; i++) {
      await page.evaluate(`__pose(${i}, __o)`);
      L.fs.writeFileSync(L.path.join(out, String(i).padStart(5, '0') + '.jpg'), await page.screenshot({ type: 'jpeg', quality: 94 }));
    }
    console.log('wrote', n, 'frames to', out);
  }
  if (errors.length) console.log('PAGE ERRORS', errors);
  await b.close();
})();
