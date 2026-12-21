'use strict';
/* ======================================================================
   2a. ICONS  (one inline SVG set for every screen: 24x24 grid, round 2px strokes)
   The sprite is injected once at boot; markup uses <svg class="ic"><use href="#i-name"/></svg>.
   Nothing here needs the network, so icons always render (fonts or SDKs being blocked does not matter).
   ====================================================================== */
const ICONS = {
  gear: 'M12.2 2h-.4a2 2 0 0 0-2 2v.2a2 2 0 0 1-1 1.7l-.4.2a2 2 0 0 1-2 0l-.2-.1a2 2 0 0 0-2.7.7l-.2.4a2 2 0 0 0 .7 2.7l.2.1a2 2 0 0 1 1 1.7v.5a2 2 0 0 1-1 1.8l-.2.1a2 2 0 0 0-.7 2.7l.2.4a2 2 0 0 0 2.7.7l.2-.1a2 2 0 0 1 2 0l.4.3a2 2 0 0 1 1 1.7v.2a2 2 0 0 0 2 2h.4a2 2 0 0 0 2-2v-.2a2 2 0 0 1 1-1.7l.4-.3a2 2 0 0 1 2 0l.2.1a2 2 0 0 0 2.7-.7l.2-.4a2 2 0 0 0-.7-2.7l-.2-.1a2 2 0 0 1-1-1.8v-.5a2 2 0 0 1 1-1.7l.2-.1a2 2 0 0 0 .7-2.7l-.2-.4a2 2 0 0 0-2.7-.7l-.2.1a2 2 0 0 1-2 0l-.4-.2a2 2 0 0 1-1-1.7V4a2 2 0 0 0-2-2zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  shard: 'M6 4h12l3.5 5L12 21 2.5 9z',                  // shard and gem are ONE icon: the pink faceted gem (silhouette here, facet lines in ICON_FACETS)
  star: 'M12 2.6L14.53 9.32L21.7 9.65L16.09 14.13L18 21.05L12 17.1L6 21.05L7.91 14.13L2.3 9.65L9.47 9.32z',      // faceted crystal star (animated_stars_and_hearts.svg, symbol sA)
  pause: 'M7 5h3v14H7zM14 5h3v14h-3z',
  play: 'M7.5 4.8v14.4a.6.6 0 0 0 .9.5l11-7.2a.6.6 0 0 0 0-1L8.4 4.3a.6.6 0 0 0-.9.5z',
  heart: 'M12 20.6L3.4 11.2V8.2L6.2 5.4H9.8L12 7.8L14.2 5.4H17.8L20.6 8.2V11.2z',     // the gem heart: same cut as the shard (facet lines in ICON_FACETS)
  spark: 'M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  x: 'M6 6l12 12M18 6L6 18',
  back: 'M19 12H5M11 6l-6 6 6 6',
  up: 'M12 19V5M6 11l6-6 6 6',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  trophy: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 4 0 0 0 3 5M17 6h3a3 4 0 0 1-3 5M12 14v5M8 20h8',
  sound: 'M4 9.5v5h3.5l4.5 4v-13l-4.5 4zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11',
  mute: 'M4 9.5v5h3.5l4.5 4v-13l-4.5 4zM16 9.5l5 5M21 9.5l-5 5',
  target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2z',
  alert: 'M12 3.5L2.5 20h19zM12 10v4.5M12 17.3v.2',
  skull: 'M12 3a8 8 0 0 0-8 8c0 2.6 1.2 4.4 3 5.6V20h10v-3.4c1.8-1.2 3-3 3-5.6a8 8 0 0 0-8-8zM9.5 10.5a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8zM14.5 10.5a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8zM10 20v-2.5M14 20v-2.5',
  rocket: 'M12 3c3.5 2 5 5.5 5 9l-2 3H9l-2-3c0-3.5 1.5-7 5-9zM9 15l-2.5 4.5L10 18M15 15l2.5 4.5L14 18M12 8.5a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2z',
  bolt: 'M13 3L5 13.5h6L10 21l8-10.5h-6z',
  shield: 'M12 3l7.5 3v5.5c0 4.5-3.2 8.2-7.5 9.5-4.3-1.3-7.5-5-7.5-9.5V6z',
  flame: 'M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.2 2-4.2.2 1.4.9 2.2 1.8 2.5C10.5 8.5 11 5.5 12 3z',
  burst: 'M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8',
  gem: 'M6 4h12l3.5 5L12 21 2.5 9z',
  infinity: 'M7.5 8a4 4 0 1 0 0 8c4.5 0 4.5-8 9-8a4 4 0 1 1 0 8c-4.5 0-4.5-8-9-8z',
  replay: 'M4 12a8 8 0 1 0 2.6-5.9M4 4.5v4.6h4.6',
  home: 'M3.5 11.5L12 4l8.5 7.5M6 10v10h12V10M10 20v-5.5h4V20',
  eye: 'M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z'
};
/* these are drawn as solid shapes; everything else is an outline. Add class "ic-o" to draw a filled icon as an outline. */
const ICON_FACETS = { heart: 'M3.4 11.2L12 7.8L20.6 11.2M12 7.8V20.2', shard: 'M2.5 9h19M9 4L7 9l5 12 5-12-2-5', gem: 'M2.5 9h19M9 4L7 9l5 12 5-12-2-5' };       // light facet lines drawn over the silhouette
/* the crystal star: five light and five dark facets over the silhouette (white 24 pct / black 16 pct), plus a shine band that sweeps across it now and then.
   The facets and the shine read CSS custom properties that inherit into the <use> copy: --fl / --fd (facet strength, 0 on outline stars), --shine (0 = no shine),
   --shineDur / --shineDelay, --shinePlay (html.rm sets it to paused, so reduced motion shows the still crystal). */
const STAR_FACETS = { light: 'M12 12.8L12 2.6L14.53 9.32zM12 12.8L21.7 9.65L16.09 14.13zM12 12.8L18 21.05L12 17.1zM12 12.8L6 21.05L7.91 14.13zM12 12.8L2.3 9.65L9.47 9.32z', dark: 'M12 12.8L14.53 9.32L21.7 9.65zM12 12.8L16.09 14.13L18 21.05zM12 12.8L12 17.1L6 21.05zM12 12.8L7.91 14.13L2.3 9.65zM12 12.8L9.47 9.32L12 2.6z' };
const ICON_FILLED = { gem: 1, shard: 1, star: 1, play: 1, pause: 1, heart: 1, spark: 1 };

/* markup for one icon: ico('star') or ico('star', 'sm') */
function ico(name, cls) {
  const fill = ICON_FILLED[name] && !(cls && /(^| )ic-o( |$)/.test(cls));
  return '<svg class="ic' + (fill ? ' ic-f' : '') + (cls ? ' ' + cls : '') + '" aria-hidden="true" focusable="false"><use href="#i-' + name + '"/></svg>';
}
/* "{shard}" tokens inside a text string become inline icons (HTML). Only use with our own strings. */
function rich(s) { return String(s).replace(/\{([a-z-]+)\}/g, (m, n) => ICONS[n] ? ico(n, 'in') : m); }

/* ---- the same icons on the canvas (Path2D from the same path data), so floating labels match the DOM ---- */
const _p2d = {};
function drawIcon(c, name, cx, cy, size, color, halo, haloPx) {
  const d = ICONS[name]; if (!d || typeof Path2D === 'undefined') return;   // no Path2D: skip the icon, the text still draws
  const p = _p2d[name] || (_p2d[name] = new Path2D(d)), k = size / 24, f = !!ICON_FILLED[name], px = Math.max(1.5, size / 9);
  c.save(); c.translate(cx - size / 2, cy - size / 2); c.scale(k, k);
  c.lineJoin = 'round'; c.lineCap = 'round';
  if (halo) { c.strokeStyle = halo; c.lineWidth = (px + 2 * (haloPx || 2)) / k; c.stroke(p); if (f) c.fill(p); }
  c.strokeStyle = color; c.lineWidth = px / k;
  if (f) { c.fillStyle = color; c.fill(p); }
  c.stroke(p);
  if (name === 'star' && f) { for (const [key, col] of [['light', 'rgba(255,255,255,.24)'], ['dark', 'rgba(0,0,0,.16)']]) { const q = _p2d['star#' + key] || (_p2d['star#' + key] = new Path2D(STAR_FACETS[key])); c.fillStyle = col; c.fill(q); } }
  if (ICON_FACETS[name]) { const q = _p2d[name + '#f'] || (_p2d[name + '#f'] = new Path2D(ICON_FACETS[name])); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = Math.max(1, px * 0.7) / k; c.stroke(q); }
  c.restore();
}
/* text with {icon} tokens: the caller sets font, lineWidth (outline), strokeStyle (outline colour) and textAlign first */
const _richSplit = t => t.split(/(\{[a-z-]+\})/).filter(Boolean).map(s => s[0] === '{' && ICONS[s.slice(1, -1)] ? { ic: s.slice(1, -1) } : { t: s });
function richWidth(c, text, size) {
  if (text.indexOf('{') < 0) return c.measureText(text).width;
  let w = 0; for (const p of _richSplit(text)) w += p.ic ? size : c.measureText(p.t).width; return w;
}
function drawRich(c, text, x, y, size, color) {
  if (text.indexOf('{') < 0) { c.strokeText(text, x, y); c.fillStyle = color; c.fillText(text, x, y); return; }
  const align = c.textAlign, halo = c.strokeStyle, hw = c.lineWidth / 2, w = richWidth(c, text, size);
  let cx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  c.textAlign = 'left'; c.fillStyle = color;
  for (const p of _richSplit(text)) {
    if (p.ic) { drawIcon(c, p.ic, cx + size / 2, y - size * 0.36, size * 0.88, color, halo, hw); cx += size; c.strokeStyle = halo; c.lineWidth = hw * 2; c.fillStyle = color; }
    else { c.strokeText(p.t, cx, y); c.fillText(p.t, cx, y); cx += c.measureText(p.t).width; }
  }
  c.textAlign = align;
}

(function injectSprite() {
  let s = '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>';
  s += '<style>@keyframes crystalShine{0%,54%{transform:translateX(0);fill-opacity:0}60%,78%{fill-opacity:.65}86%,100%{transform:translateX(38px);fill-opacity:0}}</style><clipPath id="i-star-clip"><path d="' + ICONS.star + '"/></clipPath>';
  for (const k in ICONS) if (k === 'star') s += '<symbol id="i-star" viewBox="0 0 24 24"><path d="' + ICONS.star + '"/><path d="' + STAR_FACETS.light + '" fill="#fff" stroke="none" style="fill-opacity:var(--fl,.24)"/><path d="' + STAR_FACETS.dark + '" fill="#000" stroke="none" style="fill-opacity:var(--fd,.16)"/><g clip-path="url(#i-star-clip)"><path d="M-7 0h5l7 24h-5z" fill="#fff" stroke="none" fill-opacity="0" style="opacity:var(--shine,1);animation:crystalShine var(--shineDur,3.4s) ease-in-out var(--shineDelay,0s) infinite;animation-play-state:var(--shinePlay,running)"/></g></symbol>'; else s += '<symbol id="i-' + k + '" viewBox="0 0 24 24"><path d="' + ICONS[k] + '"' + (ICON_FACETS[k] ? ' fill="currentColor" stroke="currentColor" stroke-width="1.2"' : '') + '/>' + (ICON_FACETS[k] ? '<path d="' + ICON_FACETS[k] + '" fill="none" stroke="rgba(255,255,255,.8)" stroke-width="1"/>' : '') + '</symbol>';
  s += '</defs></svg>';
  if (document.body && document.body.insertAdjacentHTML) document.body.insertAdjacentHTML('afterbegin', s);
})();
