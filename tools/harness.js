'use strict';
/* Loads the real game scripts into a headless sandbox (no browser needed). */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');

function stub() {
  const store = {};
  const fn = function () {};
  return new Proxy(fn, {
    get(_, k) {
      if (k in store) return store[k];
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === 'then' || typeof k === 'symbol') return undefined;
      return (store[k] = stub());
    },
    set(_, k, v) { store[k] = v; return true; },
    apply() { return stub(); },
    construct() { return stub(); }
  });
}

function load() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const files = [...html.matchAll(/src="\.\/(js\/[^"]+)"/g)].map(m => m[1]);
  const code = files.map(f => fs.readFileSync(path.join(ROOT, 'public', f), 'utf8').replace(/^'use strict';/, '')).join('\n;\n');
  /* record event listeners so tests can fire real events at the game's handlers: G.fire('window', 'keydown', {...}) */
  const listeners = {};
  const on = target => (type, fn) => { (listeners[target + ':' + type] = listeners[target + ':' + type] || []).push(fn); };
  const canvasStub = stub(); canvasStub.addEventListener = on('canvas');
  const doc = stub(); doc.addEventListener = on('document');
  doc.getElementById = id => id === 'c' ? canvasStub : stub();
  const win = { innerWidth: 480, innerHeight: 800, devicePixelRatio: 1, addEventListener: on('window'), matchMedia: () => ({ matches: false }) };
  const ctx = {
    window: win, document: doc, navigator: stub(), location: { search: '' },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    performance: { now: () => 0 }, requestAnimationFrame() {}, cancelAnimationFrame() {}, setTimeout: () => 0, clearTimeout() {},
    setInterval: () => 0, clearInterval() {}, console, Math: Object.create(Math)
  };
  vm.createContext(ctx);
  vm.runInContext(code + '\n;globalThis.G = src => eval(src);', ctx, { filename: 'game.js' });
  ctx.G.fire = (target, type, ev) => (listeners[target + ':' + type] || []).forEach(fn => fn(ev));
  if (process.env.MOTION) ctx.G('MOTION_ON = true');      // moving gates: only tools and CI switch them on
  return ctx.G;                       // G('expression') evaluates inside the game
}
module.exports = { load };
