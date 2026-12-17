'use strict';
/* ======================================================================
   2a. ICONS  (one inline SVG set for every screen: 24x24 grid, round 2px strokes)
   The sprite is injected once at boot; markup uses <svg class="ic"><use href="#i-name"/></svg>.
   Nothing here needs the network, so icons always render (fonts or SDKs being blocked does not matter).
   ====================================================================== */
const ICONS = {
  gear: 'M12.2 2h-.4a2 2 0 0 0-2 2v.2a2 2 0 0 1-1 1.7l-.4.2a2 2 0 0 1-2 0l-.2-.1a2 2 0 0 0-2.7.7l-.2.4a2 2 0 0 0 .7 2.7l.2.1a2 2 0 0 1 1 1.7v.5a2 2 0 0 1-1 1.8l-.2.1a2 2 0 0 0-.7 2.7l.2.4a2 2 0 0 0 2.7.7l.2-.1a2 2 0 0 1 2 0l.4.3a2 2 0 0 1 1 1.7v.2a2 2 0 0 0 2 2h.4a2 2 0 0 0 2-2v-.2a2 2 0 0 1 1-1.7l.4-.3a2 2 0 0 1 2 0l.2.1a2 2 0 0 0 2.7-.7l.2-.4a2 2 0 0 0-.7-2.7l-.2-.1a2 2 0 0 1-1-1.8v-.5a2 2 0 0 1 1-1.7l.2-.1a2 2 0 0 0 .7-2.7l-.2-.4a2 2 0 0 0-2.7-.7l-.2.1a2 2 0 0 1-2 0l-.4-.2a2 2 0 0 1-1-1.7V4a2 2 0 0 0-2-2zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  shard: 'M12 2.8l7 9.2-7 9.2-7-9.2z',
  star: 'M12 2.8l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.6l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z',
  pause: 'M7 5h3v14H7zM14 5h3v14h-3z',
  play: 'M7.5 4.8v14.4a.6.6 0 0 0 .9.5l11-7.2a.6.6 0 0 0 0-1L8.4 4.3a.6.6 0 0 0-.9.5z'
};
/* these are drawn as solid shapes; everything else is an outline */
const ICON_FILLED = { shard: 1, star: 1, play: 1, pause: 1 };

/* markup for one icon: ico('star') or ico('star', 'sm') */
function ico(name, cls) {
  return '<svg class="ic' + (ICON_FILLED[name] ? ' ic-f' : '') + (cls ? ' ' + cls : '') + '" aria-hidden="true" focusable="false"><use href="#i-' + name + '"/></svg>';
}
(function injectSprite() {
  let s = '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>';
  for (const k in ICONS) s += '<symbol id="i-' + k + '" viewBox="0 0 24 24"><path d="' + ICONS[k] + '"/></symbol>';
  s += '</defs></svg>';
  if (document.body && document.body.insertAdjacentHTML) document.body.insertAdjacentHTML('afterbegin', s);
})();
