'use strict';
/* Turns two perf-check JSON files (--json) into the before -> after table used in tools/perf-baseline.md.
     node tools/perf-compare.js before.json after.json [--title "Step N: ..."] [--append tools/perf-baseline.md] */
const fs = require('fs'), path = require('path');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const [a, b] = process.argv.slice(2, 4).map(f => JSON.parse(fs.readFileSync(f, 'utf8')));
const f = (x, y, pct) => x + ' → ' + y + (pct && x ? ' (' + (y >= x ? '+' : '') + Math.round((y - x) / x * 100) + '%)' : '');
let md = '| scenario | quality | dpr | cpu | fps | avg ms | p95 ms | dropped | script ms/frame | alloc MB/s | GC/s | heap mean MB |\n|---|---|---|---|---|---|---|---|---|---|---|---|\n';
for (const r of a) {
  const q = b.find(x => x.scen === r.scen && x.quality === r.quality && x.dpr === r.dpr && x.thr === r.thr); if (!q) continue;
  md += `| ${r.scen} | ${r.quality} | ${r.dpr} | ${r.thr}x | ${f(r.fps, q.fps)} | ${f(r.avg, q.avg, 1)} | ${f(r.p95, q.p95)} | ${f(r.dropped, q.dropped)} | ${f(r.scriptMs, q.scriptMs, 1)} | ${f(r.allocMBs, q.allocMBs)} | ${f(r.gcPerS, q.gcPerS)} | ${f(r.heapMean, q.heapMean)} |\n`;
}
console.log(md);
if (arg('append', '')) fs.appendFileSync(path.resolve(__dirname, '..', arg('append', '')), '\n### ' + arg('title', 'before → after') + '\n\n' + md);
