'use strict';
/* Sets the `len` column of LEVEL_TABLE from the beat count of each script (text only, the game is not run):
     len = round50(START 380 + (beats - 1) * 1456 + last cell)   last cell = FIN 1000, BOSS 2450     (1456 px = 7 s at the measured 208 px/s)
   Levels 1-2 keep their length (the brief: they stay as they are). `node tools/beat-len.js` prints, `--write` edits public/js/08a-levels.js. */
const fs = require('fs'), path = require('path');
const beatsFile = path.join(__dirname, '..', 'public/js/08b-beats.js'), lvFile = path.join(__dirname, '..', 'public/js/08a-levels.js');
const scripts = {};
for (const m of fs.readFileSync(beatsFile, 'utf8').matchAll(/^  (\d+): '([^']*)'/gm)) scripts[+m[1]] = m[2].split(',').map(s => s.trim()).filter(Boolean);
let lv = fs.readFileSync(lvFile, 'utf8'), changed = 0;
for (const n of Object.keys(scripts).map(Number).filter(n => n >= 3)) {
  const L = scripts[n], len = Math.round((380 + (L.length - 1) * 1456 + (L[L.length - 1] === 'BOSS' ? 2450 : 1000)) / 50) * 50;
  const re = new RegExp('(\\n  \\[)(\\d+)(, [^\\]]*\\],? // ' + n + '  )');
  const m = re.exec(lv); if (!m) throw new Error('row ' + n + ' not found');
  console.log('L' + n + ': ' + L.length + ' beats, len ' + m[2] + ' -> ' + len + ' (' + Math.round(len / 208) + ' s)');
  if (+m[2] !== len) { changed++; lv = lv.replace(re, '$1' + len + '$3'); }
}
if (process.argv.includes('--write')) { fs.writeFileSync(lvFile, lv); console.log('wrote ' + changed + ' rows'); }
