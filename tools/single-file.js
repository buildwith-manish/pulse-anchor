'use strict';
/* Builds one self-contained HTML file from dist/ (CSS and every game script inlined, no Poki SDK script).
     npm run build && node tools/single-file.js [out.html]       default out: dist-single/index.html
   Used to re-host the game as an artifact and as the page the perf / smoke checks load. */
const fs = require('fs'), path = require('path');
const DIST = path.join(__dirname, '..', process.env.DIST || 'dist');
const out = process.argv[2] || path.join(__dirname, '..', 'dist-single', 'index.html');
let html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
html = html.replace(/<script[^>]*poki-sdk[^>]*><\/script>\s*/g, '');
html = html.replace(/<link[^>]*rel="stylesheet"[^>]*href="\.\/(assets\/[^"]+\.css)"[^>]*>/g, (m, f) => '<style>\n' + fs.readFileSync(path.join(DIST, f), 'utf8')
  .replace(/url\((?:\.\/)?([^)'"]+\.(woff2?))\)/g, (u, file, ext) => 'url(data:font/' + ext + ';base64,' + fs.readFileSync(path.join(DIST, path.dirname(f), file)).toString('base64') + ')') + '\n</style>');   // bundled fonts go inline too
html = html.replace(/<script src="\.\/(js\/[^"]+)"><\/script>/g, (m, f) => '<script>\n' + fs.readFileSync(path.join(DIST, f), 'utf8').replace(/<\/script/gi, '<\\/script') + '\n</script>');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log('single-file bundle: ' + path.relative(process.cwd(), out) + ' (' + (html.length / 1024).toFixed(0) + ' kB)');
