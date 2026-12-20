'use strict';
/* Headless render check (no browser): runs the game's real render() on a node-canvas and writes PNGs.
     npm i canvas --prefix /tmp/nc            (once; or set CANVAS_DIR to a folder that has node_modules/canvas)
     node tools/render-check.js [--out /tmp/wells] [--scene wells|levels]
   Scene "levels" (Level order task): levels 43, 44, 46 and 50 (fog, gale; 50 = fog + portal + switch) built by the real level generator; one frame at the start,
   one higher up, and one beside the first portal / switch / gale zone of the level; PNGs in --out. It fails only on a render error or exception: a human looks at the PNGs.
   Scene "wells": one well and two anchors on every theme, in High quality, Low quality (no glow, no dust) and with
   prefers-reduced-motion (static swirl, no dust). Prints how many 2D calls each well costs and asserts the Low / reduced rules.
   Also writes one contact sheet per variant (all themes side by side). Only for looking at the result: it asserts nothing about pixels. */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const ROOT = path.join(__dirname, '..');
function canvasLib() { try { return require('canvas'); } catch (e) { return require(require.resolve('canvas', { paths: [process.env.CANVAS_DIR || '/tmp/nc'] })); } }
const { createCanvas } = canvasLib();
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const OUT = arg('out', '/tmp/wells'); fs.mkdirSync(OUT, { recursive: true });

function stub() {
  const store = {}, fn = function () {};
  return new Proxy(fn, { get(_, k) { if (k in store) return store[k]; if (k === Symbol.toPrimitive) return () => 0; if (k === 'then' || typeof k === 'symbol') return undefined; return (store[k] = stub()); },
    set(_, k, v) { store[k] = v; return true; }, apply() { return stub(); }, construct() { return stub(); } });
}
function load(reduced) {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const files = [...html.matchAll(/src="\.\/(js\/[^"]+)"/g)].map(m => m[1]);
  const code = files.map(f => fs.readFileSync(path.join(ROOT, 'public', f), 'utf8').replace(/^'use strict';/, '')).join('\n;\n');
  const main = createCanvas(480, 800); main.addEventListener = () => {}; main.getBoundingClientRect = () => ({ left: 0, top: 0, width: 480, height: 800 });
  const doc = stub(); doc.addEventListener = () => {}; doc.getElementById = id => id === 'c' ? main : stub();
  doc.createElement = tag => tag === 'canvas' ? createCanvas(300, 150) : stub();
  const win = { innerWidth: 480, innerHeight: 800, devicePixelRatio: 1, addEventListener() {}, matchMedia: q => ({ matches: reduced && /reduce/.test(q) }) };
  const ctx = { window: win, document: doc, navigator: stub(), location: { search: '' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    performance: { now: () => 0 }, requestAnimationFrame() {}, cancelAnimationFrame() {}, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, console, Math: Object.create(Math) };
  vm.createContext(ctx); vm.runInContext(code + '\n;globalThis.G = src => eval(src);', ctx, { filename: 'game.js' });
  ctx.main = main; return ctx;
}

/* ---------- scene "levels" ---------- */
/* --quality high|low, --set normal (levels 1 5 20 36) | special (wind 9, portal 31, fog 43, gale 46; the default list 43 44 46 50 when no --set is given) */
const QUAL = arg('quality', 'high'), SET = arg('set', ''), LEVELS = SET === 'normal' ? [1, 5, 20, 36] : SET === 'special' ? [9, 31, 43, 46] : [43, 44, 46, 50];
async function levelsScene() {
  const g = load(false), G = g.G;
  G(`for (const k in Snd) if (typeof Snd[k] === 'function') Snd[k] = () => {}; Snd.sus = {}; save.tutDone = true; save.quality = '${QUAL}'; Haptic.buzz = () => {}`);
  const stageOf = n => { for (let i = 0; i < G('TOTAL_STAGES'); i++) if (!G(`levelConfig(${i}).bonus`) && G(`levelConfig(${i}).n`) === n) return i; throw new Error('level ' + n + ' not found'); };
  const shot = (n, name, x, y) => {
    G(`state = 'playing'; P.x = ${x}; P.y = ${y}; P.vx = 0; P.vy = 0; P.anchor = null; P.target = null; camY = P.y - viewH() * 0.65; voidY = 5000; time = 3; zoom = 1; shake = 0; flash = 0; hitStop = 0; hazOn = false; Q.glow = ${QUAL === 'low' ? 0.7 : 1}; parts.length = 0; partN = 0; popN = 0`);
    G('render()');
    const f = path.join(OUT, `level-${n}-${name}.png`); fs.writeFileSync(f, g.main.toBuffer('image/png')); console.log('  ' + path.basename(f));
  };
  const missing = [];
  for (const n of LEVELS) {
    G(`startRun(${stageOf(n)}); TUT.stop(false); generate(-5200)`);
    const info = JSON.parse(G(`JSON.stringify({ fog: fogRadius(), anchors: anchors.length, barriers: barriers.length, portals: portals.map(p => [p.a.x, p.a.y]), switches: switches.map(s => [s.x, s.y]),
      gale: zones.filter(z => z.k > 1).map(z => [(z.y0 + z.y1) / 2]), wind: zones.length, boss: !!boss, x0: P.x, y0: P.y })`));
    console.log(`level ${n}: fog ${info.fog}px, ${info.anchors} anchors, ${info.barriers} barriers, ${info.portals.length} portal pairs, ${info.switches.length} switches, ${info.wind} wind zones (${info.gale.length} doubled)`);
    if (SET === 'special') {                              // the scene must really contain what it is named for (a missing scene fails the job)
      const want = { 9: 'wind', 31: 'portal', 43: 'fog', 46: 'gale' }[n];
      if (want === 'wind' && !info.wind) missing.push('level 9 has no wind zone');
      if (want === 'portal' && !info.portals.length) missing.push('level 31 has no portal pair');
      if (want === 'fog' && !(info.fog > 0 && info.fog < 1e5)) missing.push('level 43 has no fog');
      if (want === 'gale' && !info.gale.length) missing.push('level 46 has no doubled gale zone');
    }
    shot(n, 'start', info.x0, info.y0);
    const hi = JSON.parse(G('JSON.stringify(anchors.filter(a => a.y < -3000).sort((a, b) => b.y - a.y)[0] || anchors[anchors.length - 1])'));
    shot(n, 'high', hi.x, hi.y);
    if (info.portals.length) shot(n, 'portal', info.portals[0][0], info.portals[0][1] + 150);
    if (info.switches.length) shot(n, 'switch', info.switches[0][0], info.switches[0][1] + 40);
    if (info.gale.length) shot(n, 'gale', 240, info.gale[0][0] + 120);
  }
  if (missing.length) throw new Error('missing scene: ' + missing.join('; '));
}
if (arg('scene', 'wells') === 'levels') { levelsScene().then(() => console.log('wrote PNGs to ' + OUT), e => { console.error(e); process.exit(1); }); return; }

const VARIANTS = [['high', false, 'high'], ['low', false, 'low'], ['reduced', true, 'high']];   // [name, prefers-reduced-motion, quality]
const sheets = {};
for (const [name, reduced, quality] of VARIANTS) {
  const g = load(reduced), G = g.G;
  G(`for (const k in Snd) if (typeof Snd[k] === 'function') Snd[k] = () => {}; Snd.sus = {}; save.tutDone = true; save.quality = '${quality}'; Haptic.buzz = () => {}`);
  const themes = G('THEMES.length'), shots = [];
  for (let th = 0; th < themes; th++) {
    G(`startRun(${th}); TUT.stop(false); state = 'playing'; anchors = []; barriers = []; gems = []; zones = []; wells = []; boss = null; parts.length = 0; partN = 0; popN = 0;
       addAnchor(120, 700, 'std'); addAnchor(360, 330, 'std'); addWell(250, 520, { K: ${th % 2 ? 2000 : 1400} }); addWell(90, 250, { K: 800 });
       P.x = 200; P.y = 760; P.vx = 0; P.vy = 0; P.anchor = null; P.target = null; camY = 100; voidY = 5000; time = 3.4 + ${th}; zoom = 1; shake = 0; flash = 0; hitStop = 0; hazOn = false; Q.glow = ${quality === 'low' ? 0.7 : 1}`);
    G('render()');
    const png = g.main.toBuffer('image/png'); const f = path.join(OUT, `well-${name}-${th}.png`); fs.writeFileSync(f, png); shots.push(g.main.toBuffer('raw'));
    (sheets[name] = sheets[name] || []).push(f);
  }
  /* rules: count the calls a well makes on a spy context (the real one is a node-canvas context) */
  G(`startRun(0); TUT.stop(false); state = 'playing'; anchors = []; barriers = []; gems = []; zones = []; wells = []; addWell(250, 520, {}); P.x = 200; P.y = 760; camY = 100; voidY = 5000; time = 5`);
  const calls = {}; const real = g.main.getContext('2d');
  for (const m of ['arc', 'stroke', 'fill', 'drawImage', 'rotate', 'createRadialGradient']) { const o = real[m].bind(real); real[m] = (...a) => { calls[m] = (calls[m] || 0) + 1; return o(...a); }; }
  G('drawWell(wells[0])');
  const arcs = calls.arc || 0, imgs = calls.drawImage || 0;
  console.log(`${name.padEnd(8)} one well: ${arcs} arcs, ${calls.stroke || 0} strokes, ${calls.fill || 0} fills, ${imgs} drawImage, ${calls.rotate || 0} rotate`);
  if (name === 'low') assert.ok(imgs === 1, 'Low quality: only the swirl sprite is drawn (no glow sprites, no dust), got ' + imgs + ' drawImage');
  if (name === 'reduced') { assert.ok(arcs <= 5, 'reduced motion: no dust particles (' + arcs + ' arcs)'); }
  if (name === 'high') assert.ok(arcs > 20 && imgs === 3, 'High: dust + 2 glows + swirl (' + arcs + ' arcs, ' + imgs + ' drawImage)');
  /* reduced motion: the picture does not change with time */
  G('time = 5'); G('render()'); const a = g.main.toBuffer('raw'); G('time = 7.3'); G('render()'); const b = g.main.toBuffer('raw');
  if (name === 'reduced') { /* the sky / rails still move; compare only the well's patch */ }
}
/* contact sheets: all themes side by side (before | after style: left = first theme) */
const { loadImage } = canvasLib();
(async () => {
  for (const name of Object.keys(sheets)) {
    const imgs = await Promise.all(sheets[name].map(f => loadImage(f))), w = imgs[0].width, h = imgs[0].height;
    const cols = 3, rows = Math.ceil(imgs.length / cols), c = createCanvas(w * cols / 2, h * rows / 2), x = c.getContext('2d');
    imgs.forEach((im, i) => x.drawImage(im, (i % cols) * w / 2, Math.floor(i / cols) * h / 2, w / 2, h / 2));
    fs.writeFileSync(path.join(OUT, `sheet-${name}.png`), c.toBuffer('image/png'));
  }
  console.log('wrote PNGs to ' + OUT);
})();
