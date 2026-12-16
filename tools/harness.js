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
  const win = { innerWidth: 480, innerHeight: 800, devicePixelRatio: 1, addEventListener() {}, matchMedia: () => ({ matches: false }) };
  const ctx = {
    window: win, document: stub(), navigator: stub(), location: { search: '' },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    performance: { now: () => 0 }, requestAnimationFrame() {}, setTimeout: () => 0, clearTimeout() {},
    setInterval: () => 0, clearInterval() {}, console, Math: Object.create(Math)
  };
  vm.createContext(ctx);
  vm.runInContext(code + '\n;globalThis.G = src => eval(src);', ctx, { filename: 'game.js' });
  return ctx.G;                       // G('expression') evaluates inside the game
}
module.exports = { load };
