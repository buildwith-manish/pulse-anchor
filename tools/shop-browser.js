'use strict';
/* Real-browser check of the SHOP screen (Chromium via Playwright), task "shop" of the Verify workflow (job "shop in a browser").
   Opens the real shop at 390x844 (phone, touch) and 1280x800 (desktop), visits every tab, and
     - fails on any page error / console error,
     - fails on any canvas that covers more than the viewport (the game's own canvas#c is exactly the viewport and is allowed),
     - fails on a card canvas (canvas.sMini) with zero size, one that leaves its tile, one with position:fixed or touch-action:none (computed style),
       because the game has a global  canvas{position:fixed;inset:0;width:100%;height:100%;touch-action:none}  rule that must never reach a card,
     - takes a screenshot of every tab with the live stage masked (the stage is the animated game canvas) -> $SHOTS (default out/shop),
     - reports the frame time of the open shop with the heaviest trail + effect + rope + ball equipped (report only, CI machines have no GPU).
   Needs Playwright (not a project dependency):  npm i --no-save playwright && npx playwright install --with-deps chromium
   and the built game served by:                  npm run build && npx vite preview --port 4173
   Run: node tools/shop-browser.js     (GAME_URL, SHOTS, PW_DIR are optional) */
const fs = require('fs'), path = require('path');
const URL = process.env.GAME_URL || 'http://localhost:4173/';
const OUT = process.env.SHOTS || 'out/shop';
fs.mkdirSync(OUT, { recursive: true });
function playwright() { try { return require('playwright'); } catch (e) { return require(require.resolve('playwright', { paths: [process.env.PW_DIR || '/tmp/pw'] })); } }

const VIEWS = {
  '390x844': { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  '1280x800': { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 }
};
const TABS = ['ball', 'trail', 'rope', 'fx', 'bundle'];
const NOISE = /fonts|poki|net::|Cross-Origin-Opener|sandboxed and lacks|Failed to load resource/i;       // third-party SDK / font noise, not the game
const SEED = { tutDone: true, unlocked: 40, shards: 100, best: 12345, bestLevel: 5, stars: { 0: 3, 1: 2, 2: 3, 4: 1 }, goals: {},
  shop: { v: 1, gems: 900, owned: ['b_neon', 'b_glass', 't_comet', 'r_beam', 'f_shatter', 'f_ripple'], equipped: { ball: 'b_neon' } } };

/* runs in the page: every canvas, the card canvases in detail */
function audit() {
  const vw = innerWidth, vh = innerHeight, problems = [], info = { canvases: 0, cards: 0 };
  for (const c of document.querySelectorAll('canvas')) {
    const r = c.getBoundingClientRect(), cs = getComputedStyle(c), name = c.id ? '#' + c.id : 'canvas.' + (c.className || '?');
    info.canvases++;
    if (r.width > vw + 1 || r.height > vh + 1) problems.push(name + ' covers more than the viewport: ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' in ' + vw + 'x' + vh);
    if (c.classList.contains('sMini')) {
      info.cards++;
      if (cs.position === 'fixed') problems.push(name + ' (' + (c.dataset.id || '?') + ') has position:fixed');
      if (cs.touchAction === 'none') problems.push(name + ' (' + (c.dataset.id || '?') + ') has touch-action:none');
      const card = c.closest('.sTh'), shown = !card || card.getClientRects().length > 0;
      if (shown && (r.width < 1 || r.height < 1 || c.width < 1 || c.height < 1)) problems.push(name + ' (' + (c.dataset.id || '?') + ') has zero size: css ' + Math.round(r.width) + 'x' + Math.round(r.height) + ', bitmap ' + c.width + 'x' + c.height);
      const tile = c.closest('.tile');
      if (tile && shown) { const t = tile.getBoundingClientRect(); if (r.left < t.left - 1 || r.right > t.right + 1 || r.top < t.top - 1 || r.bottom > t.bottom + 1) problems.push(name + ' (' + (c.dataset.id || '?') + ') leaves its tile'); }
    } else if (c.id !== 'c' && r.width * r.height > 0.9 * vw * vh) problems.push(name + ' is as big as the screen (' + Math.round(r.width) + 'x' + Math.round(r.height) + ') and is not the game canvas');
  }
  return { problems, info };
}
function frames() {                                          // 120 animation frames of the open shop
  return new Promise(res => { const d = []; let last = performance.now(); const f = t => { d.push(t - last); last = t; d.length < 121 ? requestAnimationFrame(f) : res(d.slice(1)); }; requestAnimationFrame(f); });
}

(async () => {
  const { chromium } = playwright(), browser = await chromium.launch(), failures = [], report = [];
  for (const [name, opts] of Object.entries(VIEWS)) {
    const ctx = await browser.newContext(opts), page = await ctx.newPage(), errors = [], touch = !!opts.hasTouch;
    await ctx.route('**/poki-sdk.js', r => r.abort());
    page.on('pageerror', e => { if (!NOISE.test(String(e))) errors.push('pageerror: ' + String(e)); });
    page.on('console', m => { if (m.type() === 'error' && !NOISE.test(m.text())) errors.push('console: ' + m.text()); });
    await page.addInitScript(s => { if (!localStorage.getItem('pulseAnchor_v1')) localStorage.setItem('pulseAnchor_v1', JSON.stringify(s)); }, SEED);
    await page.goto(URL); await page.waitForTimeout(900);
    try { const b = page.locator('#btnShop'); touch ? await b.tap({ timeout: 6000 }) : await b.click({ timeout: 6000 }); }
    catch (e) { report.push(name + ': the Shop button could not be pressed (' + String(e).split('\n')[0] + '); opened with openShop()'); await page.evaluate(() => openShop()); }
    try { await page.waitForSelector('#shop:not(.hide)', { timeout: 5000 }); } catch (e) { failures.push(name + ': the shop did not open'); }
    await page.waitForTimeout(900);
    for (const tab of TABS) {
      try { const t = page.locator('#shopTabs [data-tab="' + tab + '"]'); touch ? await t.tap({ timeout: 4000 }) : await t.click({ timeout: 4000 }); }
      catch (e) { failures.push(name + ' / ' + tab + ': the tab could not be pressed'); continue; }
      await page.waitForTimeout(800);
      const a = await page.evaluate(audit);
      if (!a.info.cards) failures.push(name + ' / ' + tab + ': no card canvas (canvas.sMini) on the screen');
      for (const p of a.problems) failures.push(name + ' / ' + tab + ': ' + p);
      report.push(name + ' / ' + tab + ': ' + a.info.cards + ' card canvases, ' + a.info.canvases + ' canvases, ' + a.problems.length + ' problems');
      await page.screenshot({ path: path.join(OUT, 'shop-' + name + '-' + tab + '.png'), mask: [page.locator('#shopStageWrap')], maskColor: '#ff00ff' });
    }
    /* the heaviest look equipped, then 120 frames */
    await page.evaluate(() => { for (const id of ['b_plasma', 't_electric', 't_ribbon', 'f_confetti', 'r_chain']) if (!save.shop.owned.includes(id)) save.shop.owned.push(id);
      Object.assign(save.shop.equipped, { ball: 'b_plasma', trail: 't_electric', rope: 'r_chain', fx: 'f_confetti' }); shopRender(); });
    await page.waitForTimeout(700);
    const d = (await page.evaluate(frames)).sort((x, y) => x - y), med = d[Math.floor(d.length / 2)], p95 = d[Math.floor(d.length * 0.95)];
    report.push(name + ': frame time with b_plasma + t_electric + r_chain + f_confetti equipped: median ' + med.toFixed(1) + ' ms, p95 ' + p95.toFixed(1) + ' ms (report only; software rendering)');
    if (!(d.length >= 100)) failures.push(name + ': the shop produced no animation frames');
    const a2 = await page.evaluate(audit); for (const p of a2.problems) failures.push(name + ' / after equipping: ' + p);
    await page.locator('#btnShopClose').click({ timeout: 4000 }).catch(() => {}); await page.waitForTimeout(400);
    const a3 = await page.evaluate(audit); for (const p of a3.problems) failures.push(name + ' / shop closed: ' + p);
    for (const e of errors) failures.push(name + ': ' + e);
    await ctx.close();
  }
  await browser.close();
  const md = '### Shop in a browser\n\n' + report.map(l => '- ' + l).join('\n') + '\n\n' + (failures.length ? '**FAIL**\n\n' + failures.map(l => '- ' + l).join('\n') : '**PASS**: no page error, no canvas bigger than the viewport, no card canvas with zero size or position:fixed') + '\n';
  console.log(md); fs.writeFileSync(path.join(OUT, 'shop-browser.md'), md);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  process.exit(failures.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
