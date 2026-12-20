'use strict';
/* ======================================================================
   2. UTILITIES
   ====================================================================== */
const $ = id => document.getElementById(id);
/* alpha:false — the canvas is opaque (drawBackground fills it every frame), so the browser can skip
   per-pixel alpha compositing against the page. Same pixels, cheaper paint, especially on phones. */
const canvas = $('c'), ctx = canvas.getContext('2d', { alpha: false });
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rand = (a, b) => a + Math.random() * (b - a);
const OS_REDUCED_MQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
/* The effective reduced-motion value that the whole game reads. It starts as the phone's setting; applyMotion() (03-save.js) replaces it with the
   Reduced motion choice from Settings: Auto = follow the phone, On = reduced, Off = full motion. */
let prefersReducedMotion = !!(OS_REDUCED_MQ && OS_REDUCED_MQ.matches);
const DEBUG = /[?&]debug=1(?:&|$)/.test(location.search || '');   // hidden debug mode, URL-gated

/* persistent audio nodes that may need a cooldown-safe teardown (ad overlay etc.) */
let adTimer = null;   // interval id of the placeholder ad; cleared on reset/quit
let saveExistedAtBoot = false;   // runtime-only: true when a save was already in storage when the page loaded

/* ---------- Seeded randomness (world generation only, so each layout is identical every run) ---------- */
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hashStr(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
let genRng = Math.random;                         // swapped for a seeded generator when a level is built
const gr = () => genRng();                        // generation-only random in [0,1)
const grand = (a, b) => a + gr() * (b - a);
