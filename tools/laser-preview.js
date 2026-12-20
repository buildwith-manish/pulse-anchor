'use strict';
/* Laser preview stills (CI): gate (level 3), rotor (level 7) and boss gate (level 5) in three states: asleep, warming up (60%) and live.
     node tools/laser-preview.js --root <game folder> --out <folder> [--label before]   -> <out>/<label>-<scene>-<state>.png, plus a contact sheet via ImageMagick in the workflow */
const fs = require('fs'), path = require('path'), vm = require('vm');
function canvasLib() { try { return require('canvas'); } catch (e) { return require(require.resolve('canvas', { paths: [process.env.CANVAS_DIR || '/tmp/nc'] })); } }
const { createCanvas } = canvasLib();
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const ROOT = path.resolve(arg('root', path.join(__dirname, '..'))), OUT = arg('out', '/tmp/laser'), LABEL = arg('label', 'after');
fs.mkdirSync(OUT, { recursive: true });
function stub() { const store = {}, fn = function () {}; return new Proxy(fn, { get(_, k) { if (k in store) return store[k]; if (k === Symbol.toPrimitive) return () => 0; if (k === 'then' || typeof k === 'symbol') return undefined; return (store[k] = stub()); }, set(_, k, v) { store[k] = v; return true; }, apply() { return stub(); }, construct() { return stub(); } }); }
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const files = [...html.matchAll(/src="\.\/(js\/[^"]+)"/g)].map(m => m[1]);
const code = files.map(f => fs.readFileSync(path.join(ROOT, 'public', f), 'utf8').replace(/^'use strict';/, '')).join('\n;\n');
const main = createCanvas(480, 800); main.addEventListener = () => {}; main.getBoundingClientRect = () => ({ left: 0, top: 0, width: 480, height: 800 });
const doc = stub(); doc.addEventListener = () => {}; doc.getElementById = id => id === 'c' ? main : stub(); doc.createElement = tag => tag === 'canvas' ? createCanvas(300, 150) : stub();
const win = { innerWidth: 480, innerHeight: 800, devicePixelRatio: 1, addEventListener() {}, matchMedia: () => ({ matches: false }) };
const ctx = { window: win, document: doc, navigator: stub(), location: { search: '' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, performance: { now: () => 0 }, requestAnimationFrame() {}, cancelAnimationFrame() {}, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, console, Math: Object.create(Math) };
vm.createContext(ctx); vm.runInContext(code + '\n;globalThis.G = src => eval(src);', ctx, { filename: 'game.js' });
const G = ctx.G;
G(`for (const k in Snd) if (typeof Snd[k] === 'function') Snd[k] = () => {}; Snd.sus = {}; save.tutDone = true; save.quality = 'high'; Haptic.buzz = () => {}`);
const stageOf = n => { for (let i = 0; i < G('TOTAL_STAGES'); i++) if (!G(`levelConfig(${i}).bonus`) && G(`levelConfig(${i}).n`) === n) return i; throw new Error('level ' + n); };
const STATES = [['asleep', 0.0], ['warming', 0.6], ['live', null]];
for (const [scene, n, kind] of [['gate', 3, 'gate'], ['rotor', 7, 'spinner'], ['boss', 5, 'boss']]) {
  G(`startRun(${stageOf(n)}); TUT.stop(false); generate(-12000)`);
  const t = JSON.parse(G(`JSON.stringify((() => { if ('${kind}' === 'boss') return boss ? { x: boss.cx, y: boss.y } : null; const b = barriers.find(b => b.kind === '${kind}' && !b.safe && (b.kind !== 'gate' || b.gap > 0)); return b ? { x: b.cx !== undefined ? b.cx : 240, y: b.kind === 'spinner' ? b.cy : b.y } : null; })())`));
  if (!t) throw new Error('no ' + kind + ' on level ' + n);
  for (const [name, k] of STATES) {
    G(`state = 'playing'; for (const b of barriers) b.armT = ${k === null ? 'undefined' : k + ' * CFG.LASER_WARN_T'}; P.x = ${t.x}; P.y = ${t.y + 230}; P.vx = 0; P.vy = 0; P.anchor = null; P.target = null; camY = ${t.y} - viewH() * 0.45; voidY = 99999; time = 3; zoom = 1; shake = 0; flash = 0; hitStop = 0; parts.length = 0; partN = 0; popN = 0${kind === 'boss' ? '; boss.active = true; boss.passed = false; boss.banner = 0; switches.length = 0' : ''}`);
    G('render()');
    fs.writeFileSync(path.join(OUT, `${LABEL}-${scene}-${name}.png`), main.toBuffer('image/png'));
  }
}
G(`startRun(${stageOf(1)}); TUT.stop(false); generate(-3000)`);
for (const [name, off] of [['far', 260], ['near', 70]]) {
  G(`state = 'playing'; P.x = 240; P.y = -200; P.vx = 0; P.vy = 0; P.anchor = null; P.target = null; camY = P.y - viewH() * 0.65; voidY = P.y + ${off}; time = 3; zoom = 1; shake = 0; flash = 0; hitStop = 0; parts.length = 0; partN = 0; popN = 0`);
  G('render()');
  fs.writeFileSync(path.join(OUT, `${LABEL}-void-${name}.png`), main.toBuffer('image/png'));
}
console.log('wrote ' + fs.readdirSync(OUT).filter(f => f.startsWith(LABEL)).length + ' PNGs');
