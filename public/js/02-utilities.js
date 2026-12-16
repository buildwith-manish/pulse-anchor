'use strict';
/* ======================================================================
   2. UTILITIES
   ====================================================================== */
const $ = id => document.getElementById(id);
const canvas = $('c'), ctx = canvas.getContext('2d');
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rand = (a, b) => a + Math.random() * (b - a);
const prefersReducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const DEBUG = /[?&]debug=1(?:&|$)/.test(location.search || '');   // hidden debug mode, URL-gated

/* persistent audio nodes that may need a cooldown-safe teardown (ad overlay etc.) */
let adTimer = null;   // interval id of the placeholder ad; cleared on reset/quit
let saveExistedAtBoot = false;   // runtime-only: true when a save was already in storage when the page loaded
