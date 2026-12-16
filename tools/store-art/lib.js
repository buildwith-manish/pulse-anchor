'use strict';
/* Shared helpers for the store-art tools: run the REAL game in a browser on a virtual clock, so every frame can be
   captured at an exact 1/60 s step (smooth 60 fps video, no dropped frames), with the repo's bot pressing and
   releasing the real input handlers.
   Needs Playwright (not a project dependency):  npm i --no-save playwright && npx playwright install chromium
   and a built game (npm run build) served by:    npx vite preview --port 4173 */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const URL = process.env.GAME_URL || 'http://127.0.0.1:4173/';

function playwright() {
  try { return require('playwright'); }
  catch (e) { return require(require.resolve('playwright', { paths: [process.env.PW_DIR || '/tmp/pw', ROOT] })); }
}

/* runs before the game scripts: virtual clock + seeded Math.random */
const CLOCK = seed => `(() => {
  let now = 0, cbs = [], s = ${seed} >>> 0;
  performance.now = () => now;
  window.requestAnimationFrame = cb => { cbs.push(cb); return cbs.length; };
  window.__advance = ms => { now += ms; const l = cbs; cbs = []; l.forEach(cb => cb(now)); };
  Math.random = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
})();`;

/* the bot's decision loop (same rules as tools/bot.js), one call per frame; runs inside the game */
const BOT = `(() => {
  const { safeSwing, safeRelease } = makePlanner();
  let rnd = mulberry32(__botSeed), releaseIn = -1, pressIn = -1, held_ = 0, last = null;
  window.__bot = dt => {
    if (state !== 'playing') { releaseIn = pressIn = -1; return; }
    const react = __botReact;
    if (P.anchor) {
      held_ += dt; pressIn = -1;
      const urgent = P.anchor.type === 'fragile' && P.anchor.crack > FRAGILE_T - 0.2;
      if (releaseIn < 0) {
        const danger = !safeSwing(P.anchor, P.x, P.y, P.vx, P.vy, 0, 0.22, P.charge);
        if (danger && safeRelease(true)) releaseIn = 0;
        const ready = P.charge >= OD_T || urgent || held_ > 2.5;
        if (releaseIn < 0 && ((ready && safeRelease(held_ > 3.5)) || held_ > 7)) releaseIn = rnd() * react;
      } else releaseIn -= dt;
      if (releaseIn >= 0 && releaseIn < dt) { last = P.anchor; releaseInput(); releaseIn = -1; }
    } else {
      held_ = 0; releaseIn = -1;
      const n = findAnchor();
      const want = n && (!last || n.y < last.y - 40 || P.vy > 250) && (safeSwing(n, P.x, P.y, P.vx, P.vy, 0, 0.5, 0) || P.y > voidY - 90);
      if (want && !held) {
        if (pressIn < 0) pressIn = rnd() * react;
        pressIn -= dt;
        if (pressIn <= 0) { pressInput(); pressIn = -1; }
      } else if (!want) held = false;
    }
  };
})()`;

/* a returning player's save (tutorial done, today's reward claimed, sound off) so nothing pops up over the game */
function returningSave(extra) {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return Object.assign({ best: 4200, unlocked: 6, bestLevel: 7, tutDone: true, shards: 40, sound: false, music: false, vibrate: false,
    daily: { last: d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()), streak: 3 } }, extra || {});
}

/* opens the game on a virtual clock. opts: w, h, dpr, seed, save */
async function open(browser, opts) {
  const ctx = await browser.newContext({ viewport: { width: opts.w, height: opts.h }, deviceScaleFactor: opts.dpr || 1 });
  await ctx.addInitScript(CLOCK(opts.seed || 1));
  await ctx.addInitScript(s => localStorage.setItem('pulseAnchor_v1', JSON.stringify(s)), opts.save || returningSave());
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(URL);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => { window.__advance(16.667); });
  await page.evaluate(require(path.join(ROOT, 'tools', 'planner')));
  return { page, ctx, errors };
}

/* start a level and attach the bot. opts.quiet hides canvas text pops. */
async function startLevel(page, stage, o) {
  o = o || {};
  await page.evaluate(({ stage, seed, react, quiet, fast }) => {
    window.__botSeed = seed; window.__botReact = react;
    TUT.stop(false);
    startRun(stage);
    TUT.stop(false);
    if (quiet) { pop = () => {}; }
    /* drawing gets its own random stream, so the simulation plays out identically with or without rendering */
    if (!window.__render0) {
      window.__render0 = render;
      let rs = 99991 >>> 0; const rr = () => { rs = (rs + 0x6D2B79F5) >>> 0; let t = rs; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      window.__setRender = on => { render = on ? () => { const m = Math.random; Math.random = rr; try { window.__render0(); } finally { Math.random = m; } } : () => {}; };
    }
    window.__setRender(!fast);
  }, { stage, seed: o.botSeed || 1, react: o.react == null ? 0.08 : o.react, quiet: !!o.quiet, fast: !!o.fast });
  await page.evaluate(BOT);
}

/* one 1/60 s tick: bot decides, then the real game frame runs */
const TICK = 'window.__bot(1/60); window.__advance(1000/60);';

module.exports = { fs, path, ROOT, URL, playwright, open, startLevel, returningSave, TICK, BOT };
