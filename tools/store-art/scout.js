'use strict';
/* Finds good moments to film: plays levels with the bot (virtual clock, no screenshots) and prints a timeline.
     node tools/store-art/scout.js [firstStage] [lastStage] [botSeeds]   */
const L = require('./lib');
const a = process.argv, from = +(a[2] || 0), to = +(a[3] || 8), seeds = +(a[4] || 3);

(async () => {
  const b = await L.playwright().chromium.launch();
  for (let stage = from; stage <= to; stage++) {
    for (let bs = 1; bs <= seeds; bs++) {
      const { page, ctx, errors } = await L.open(b, { w: 1080, h: 1080, seed: 7 });
      const info = await page.evaluate(s => { const c = levelConfig(s); return { bonus: !!c.bonus, n: c.n, theme: c.theme && c.theme.name }; }, stage);
      if (info.bonus) { await ctx.close(); break; }
      await L.startLevel(page, stage, { botSeed: bs, quiet: true, fast: true });
      const tl = await page.evaluate(() => {
        const ev = []; let lastLives = lives, lastGlass = lv.glass, lastOd = lv.od, lastSkim = lv.skim, t = 0;
        for (let i = 0; i < 60 * 50 && state !== 'finish' && state !== 'clear'; i++) {
          window.__bot(1 / 60); window.__advance(1000 / 60); t += 1 / 60;
          if (lives < lastLives) ev.push([+t.toFixed(1), 'DEATH']); lastLives = lives;
          if (lv.glass > lastGlass) ev.push([+t.toFixed(1), 'glass']); lastGlass = lv.glass;
          if (lv.od > lastOd) ev.push([+t.toFixed(1), 'od']); lastOd = lv.od;
          if (lv.skim > lastSkim) ev.push([+t.toFixed(1), 'skim']); lastSkim = lv.skim;
        }
        return { ev, t: +t.toFixed(1), state, height: Math.round(-P.bestY / 10), goal: cfg.goal / 10 };
      });
      console.log(`stage ${stage} L${info.n} ${info.theme} bot${bs}: ${tl.state} t=${tl.t}s ${tl.height}/${tl.goal}m  ` + tl.ev.map(e => e[0] + ':' + e[1]).join(' '));
      if (errors.length) console.log('  errors', errors);
      await ctx.close();
    }
  }
  await b.close();
})();
