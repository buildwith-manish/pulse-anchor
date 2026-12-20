'use strict';
/* Demo video (CI only): the test bot plays real levels in the headless game, every 2nd simulation step is drawn with the game's own render() on a node-canvas
   and written as a PNG frame (30 fps). ffmpeg (in the workflow) turns the frames into an mp4.
     node tools/demo-video.js --out /tmp/frames --levels 7,17,31 --secs 14 [--react 80]
   Needs the npm package canvas (CANVAS_DIR or /tmp/nc). */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
function canvasLib() { try { return require('canvas'); } catch (e) { return require(require.resolve('canvas', { paths: [process.env.CANVAS_DIR || '/tmp/nc'] })); } }
const { createCanvas } = canvasLib();
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const OUT = arg('out', '/tmp/frames'), LEVELS = arg('levels', '7,17,31').split(',').map(Number), SECS = +arg('secs', 14), REACT = +arg('react', 80) / 1000;
fs.mkdirSync(OUT, { recursive: true });
function stub() {
  const store = {}, fn = function () {};
  return new Proxy(fn, { get(_, k) { if (k in store) return store[k]; if (k === Symbol.toPrimitive) return () => 0; if (k === 'then' || typeof k === 'symbol') return undefined; return (store[k] = stub()); },
    set(_, k, v) { store[k] = v; return true; }, apply() { return stub(); }, construct() { return stub(); } });
}
function load() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const files = [...html.matchAll(/src="\.\/(js\/[^"]+)"/g)].map(m => m[1]);
  const code = files.map(f => fs.readFileSync(path.join(ROOT, 'public', f), 'utf8').replace(/^'use strict';/, '')).join('\n;\n');
  const main = createCanvas(480, 800); main.addEventListener = () => {}; main.getBoundingClientRect = () => ({ left: 0, top: 0, width: 480, height: 800 });
  const doc = stub(); doc.addEventListener = () => {}; doc.getElementById = id => id === 'c' ? main : stub();
  doc.createElement = tag => tag === 'canvas' ? createCanvas(300, 150) : stub();
  const win = { innerWidth: 480, innerHeight: 800, devicePixelRatio: 1, addEventListener() {}, matchMedia: () => ({ matches: false }) };
  const ctx = { window: win, document: doc, navigator: stub(), location: { search: '' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    performance: { now: () => 0 }, requestAnimationFrame() {}, cancelAnimationFrame() {}, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, console, Math: Object.create(Math) };
  vm.createContext(ctx); vm.runInContext(code + '\n;globalThis.G = src => eval(src);', ctx, { filename: 'game.js' });
  ctx.main = main; return ctx;
}
const g = load(), G = g.G;
G(require('./planner'));
G(`for (const k in Snd) if (typeof Snd[k] === 'function') Snd[k] = () => {}; Snd.sus = {}; save.tutDone = true; save.quality = 'high'; Haptic.buzz = () => {}`);
let frame = 0;
g.__frame = () => { fs.writeFileSync(path.join(OUT, 'f' + String(frame++).padStart(5, '0') + '.png'), g.main.toBuffer('image/png')); };
function play(stage, secs, react) {              // runs inside the game: the bot of tools/bot.js, drawing every 2nd step
  const rnd = mulberry32(1 + stage * 104729); Math.random = mulberry32(2 + stage * 104729);
  startRun(stage); TUT.stop(false);
  const dt = 1 / 60, { safeSwing, safeRelease } = makePlanner();
  let releaseIn = -1, pressIn = -1, held_ = 0, last = null, t = 0, k = 0;
  while (t < secs) {
    if (state === 'dead') { if (lives <= 0) break; respawn(); releaseIn = pressIn = -1; }
    if (state !== 'playing' && state !== 'dead') break;
    if (state === 'playing' && P.anchor) {
      held_ += dt; pressIn = -1;
      const urgent = anchorFuse(P.anchor) > 0 && P.anchor.crack > anchorFuse(P.anchor) - 0.2;
      if (releaseIn < 0) {
        const danger = !safeSwing(P.anchor, P.x, P.y, P.vx, P.vy, 0, 0.22, P.charge);
        if (danger && safeRelease(true)) releaseIn = 0;
        const ready = P.charge >= OD_T || urgent || held_ > 2.5;
        if (releaseIn < 0 && ((ready && safeRelease(held_ > 3.5)) || held_ > 7)) releaseIn = rnd() * react;
      } else releaseIn -= dt;
      if (releaseIn >= 0 && releaseIn < dt) { last = P.anchor; releaseInput(); releaseIn = -1; }
    } else if (state === 'playing') {
      held_ = 0; releaseIn = -1;
      const n = findAnchor();
      const want = n && (!last || n.y < last.y - 40 || P.vy > 250) && (safeSwing(n, P.x, P.y, P.vx, P.vy, 0, 0.5, 0) || P.y > voidY - 90);
      if (want && !held) { if (pressIn < 0) pressIn = rnd() * react; pressIn -= dt; if (pressIn <= 0) { pressInput(); pressIn = -1; } } else if (!want) held = false;
    }
    step(dt); t += dt;
    if (state === 'playing') updateFx(dt);
    updateCamera(dt, false);
    if (++k % 2 === 0) { render(); __frame(); }
  }
  return { t, state };
}
const run = G('(' + play + ')');
const stageOf = n => { for (let i = 0; i < G('TOTAL_STAGES'); i++) if (!G(`levelConfig(${i}).bonus`) && G(`levelConfig(${i}).n`) === n) return i; throw new Error('level ' + n + ' not found'); };
for (const n of LEVELS) { const f0 = frame, r = run(stageOf(n), SECS, REACT); console.log('level ' + n + ': ' + (frame - f0) + ' frames, simulated ' + r.t.toFixed(1) + ' s, ended ' + r.state); }
console.log('frames: ' + frame);
if (!frame) { console.error('no frames'); process.exit(1); }
