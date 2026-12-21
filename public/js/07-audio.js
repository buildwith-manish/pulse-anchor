'use strict';
/* ======================================================================
   7. AUDIO  (WebAudio; generated sounds, with optional samples in public/sfx)
   ----------------------------------------------------------------------
   Graph:  voices -> sfxBus  -> master -> compressor -> out
                    -> humBus  -> master        (tether hum + drone)
                    -> musicBus-> master        (background music)
   Each bus has its own reverb return (2.6 s generated impulse) and a
   tempo-synced feedback delay, so sound/music toggles stay independent.
   ====================================================================== */
const Portal = {
  ads: false,              // TEMPORARY: ads are off while testing. Set to true before publishing.
  pokiReady: false,        // window.PokiSDK.init() has finished successfully (it fails when the SDK is blocked, e.g. by an ad blocker)
  adActive: false,         // a video ad is on screen or being asked for: the game ignores all input until it ends
  touched: false,          // the player has pressed something: until then gameplayStart is held back (Poki counts play from the first input)
  startHeld: false,
  /* call once at boot. Safe when no SDK is on the page. */
  init() {
    try {
      if (window.PokiSDK && window.PokiSDK.init) {
        const loaded = () => { try { window.PokiSDK.gameLoadingFinished(); } catch (e) {} };
        window.PokiSDK.init().then(() => { Portal.pokiReady = true; loaded(); }).catch(() => { Portal.pokiReady = false; loaded(); });
      }
    } catch (e) {}
  },
  /* is there a real rewarded-ad provider right now? When this is false the "Watch ad" button is hidden.
     (?debug=1 keeps the old placeholder countdown so the flow can be tested locally.) */
  hasRewarded() {
    if (!this.ads) return !!DEBUG;          // ?debug=1 keeps the fake countdown for tests
    if (window.PokiSDK && window.PokiSDK.rewardedBreak && this.pokiReady) return true;
    const ad = window.CrazyGames && window.CrazyGames.SDK && window.CrazyGames.SDK.ad;
    if (ad && ad.requestAd) return true;
    return !!DEBUG;
  },
  firstPress() {
    if (this.touched) return;
    this.touched = true;
    if (this.startHeld) { this.startHeld = false; this.gameplayStart(); }
  },
  gameplayStart() {
    if (!this.touched) { this.startHeld = true; return; }
    try { if (window.PokiSDK && window.PokiSDK.gameplayStart) window.PokiSDK.gameplayStart(); } catch (e) {}
    try { const g = window.CrazyGames && window.CrazyGames.SDK && window.CrazyGames.SDK.game; if (g && g.gameplayStart) g.gameplayStart(); } catch (e) {}
  },
  gameplayStop() {
    if (this.startHeld) { this.startHeld = false; return; }        // never started, so there is nothing to stop
    try { if (window.PokiSDK && window.PokiSDK.gameplayStop) window.PokiSDK.gameplayStop(); } catch (e) {}
    try { const g = window.CrazyGames && window.CrazyGames.SDK && window.CrazyGames.SDK.game; if (g && g.gameplayStop) g.gameplayStop(); } catch (e) {}
  },
  /* Poki commercial break, asked for before play goes on. Poki decides whether an ad is due; with no SDK, next() runs at once.
     Sound is muted only if an ad really starts. A second press while one is pending is ignored. */
  commercial(next) {
    if (this.adActive) return;
    const sdk = window.PokiSDK;
    if (!this.ads || !this.pokiReady || !sdk || !sdk.commercialBreak) { next(); return; }
    this.adActive = true; dropInput();
    const done = () => { this.adActive = false; Snd.adMuted = false; Snd.vol(); next(); };
    try { sdk.commercialBreak(() => { Snd.adMuted = true; Snd.vol(); }).then(done, done); } catch (e) { done(); }
  },
  rewarded(cb) {
    if (!this.hasRewarded()) { cb(false); return; }
    Snd.adMuted = true; Snd.vol(); this.adActive = true;
    const done = ok => { Portal.adActive = false; Snd.adMuted = false; Snd.vol(); cb(!!ok); };
    try {
      if (this.ads && window.PokiSDK && window.PokiSDK.rewardedBreak && this.pokiReady) { window.PokiSDK.rewardedBreak().then(done).catch(() => done(false)); return; }
      const ad = window.CrazyGames && window.CrazyGames.SDK && window.CrazyGames.SDK.ad;
      if (this.ads && ad && ad.requestAd) { ad.requestAd('rewarded', { adStarted() {}, adFinished: () => done(true), adError: () => done(false) }); return; }
    } catch (e) { done(false); return; }
    /* debug-only placeholder: fake 3s ad for local testing */
    const ov = $('adOverlay'), cnt = $('adCount'); let n = 3;
    ov.classList.remove('hide'); cnt.textContent = n;
    adTimer = setInterval(() => {
      n--; cnt.textContent = Math.max(n, 0);
      if (n <= 0) { clearInterval(adTimer); adTimer = null; ov.classList.add('hide'); done(true); }
    }, 1000);
  },
  cancelAd() {   // called when resetting progress / quitting so timers never leak
    if (adTimer) { clearInterval(adTimer); adTimer = null; }
    $('adOverlay').classList.add('hide');
    this.adActive = false;
    Snd.adMuted = false; Snd.vol();
  }
};

/* music theory helpers: note names -> Hz (A4 = 440) */
const NOTE = (() => { const m = {}; const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  for (let o = 0; o <= 8; o++) names.forEach((n, i) => { m[n + o] = 440 * Math.pow(2, (o - 4) + (i - 9) / 12); });
  return m; })();

const Snd = {
  /* --- audio graph --- */
  ctx: null, master: null, comp: null, sfxBus: null, humBus: null, musicBus: null,
  sfxRev: null, musRev: null, sfxDly: null, musDly: null, nbuf: null,
  /* --- state --- */
  muted: !!save.muted, adMuted: false,
  soundOn: save.sound !== false, musicOn: save.music !== false,
  hum: null, sus: {},           // live sustained voices (tether hum, Overdrive drone)
  mus: null,                    // music scheduler state
  intensity: 0,                 // 0..1, raised with level progress
  last: {},                     // per-sound rate limit

  init() {
    if (this.ctx) { if (this.ctx.state !== 'running') { try { this.ctx.resume(); } catch (e) {} } return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const c = this.ctx = new AC();
      /* master chain: bus -> master -> compressor -> speakers */
      this.master = c.createGain();
      this.comp = c.createDynamicsCompressor();
      this.comp.threshold.value = -14; this.comp.knee.value = 18; this.comp.ratio.value = 5; this.comp.attack.value = 0.004; this.comp.release.value = 0.22;
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 28;
      const lim = c.createDynamicsCompressor();
      lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.12;
      this.comp.ratio.value = 3;
      this.master.connect(hp); hp.connect(this.comp); this.comp.connect(lim); lim.connect(c.destination);
      this.sfxBus = c.createGain(); this.sfxBus.connect(this.master);
      this.humBus = c.createGain(); this.humBus.connect(this.master);
      this.musicBus = c.createGain();
      this.duckG = c.createGain(); this.musicBus.connect(this.duckG); this.duckG.connect(this.master);
      /* white-noise buffer (2 s) reused by every noise voice */
      const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0);
      for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
      this.nbuf = nb;
      /* FX sends: generated-impulse reverb + feedback delay, one of each per bus */
      this.sfxRev = this._buildReverb(this.sfxBus); this.musRev = this._buildReverb(this.musicBus);
      this.sfxDly = this._buildDelay(this.sfxBus, 0.30, 0.28, 2400); this.musDly = this._buildDelay(this.musicBus, 0.44, 0.34, 1900);
      this.vol();
      this.loadSfx();
      if (this.wantMusic()) this.startMusic();   // first gesture unlocks audio; music starts right away
    } catch (e) { this.ctx = null; }
  },

  /* a short synthetic impulse response for the ConvolverNode: decaying, darkening noise, stereo */
  _buildReverb(dest) {
    const c = this.ctx, sr = c.sampleRate, len = Math.floor(sr * 2.6), buf = c.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch); let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len, w = Math.random() * 2 - 1;
        lp += (w - lp) * (0.32 - 0.22 * t);                 // one-pole lowpass that darkens over time
        d[i] = lp * Math.pow(1 - t, 2.4) * (i < sr * 0.004 ? i / (sr * 0.004) : 1);
      }
    }
    const conv = c.createConvolver(); conv.buffer = buf;
    const input = c.createGain(), out = c.createGain(); out.gain.value = 0.7;
    input.connect(conv); conv.connect(out); out.connect(dest);
    return input;
  },
  /* tempo-synced feedback delay with a darkening filter in the loop */
  _buildDelay(dest, time, fb, damp) {
    const c = this.ctx, input = c.createGain(), d = c.createDelay(1.2), f = c.createBiquadFilter(), g = c.createGain(), out = c.createGain();
    d.delayTime.value = time; f.type = 'lowpass'; f.frequency.value = damp; f.Q.value = 0.4;
    g.gain.value = fb; out.gain.value = 0.6;
    input.connect(d); d.connect(f); f.connect(g); g.connect(d);      // feedback loop
    f.connect(out); out.connect(dest);
    return input;
  },

  vol() {
    if (!this.master) return;
    const t = this.ctx.currentTime;
    const set = (p, v) => { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, 0.02); };
    set(this.master.gain, (this.muted || this.adMuted) ? 0 : 0.66);
    set(this.sfxBus.gain, this.soundOn ? 1 : 0);
    set(this.humBus.gain, this.soundOn ? 1 : 0);
    set(this.musicBus.gain, (this.musicOn && !(this.mus && this.mus.paused)) ? 1 : 0);
  },
  /* dip the music briefly so big effects cut through */
  duck(depth, hold) {
    if (!this.duckG || !this.sfxAllowed()) return;
    const t = this.ctx.currentTime, p = this.duckG.gain;
    p.cancelScheduledValues(t);
    p.setTargetAtTime(1 - depth, t, 0.015);
    p.setTargetAtTime(1, t + hold, 0.28);
  },
  /* route a node through a stereo position (-1..1) */
  _pan(node, x) {
    if (!x || !this.ctx.createStereoPanner) return node;
    const p = this.ctx.createStereoPanner(); p.pan.value = x; node.connect(p); return p;
  },
  sfxAllowed() { return this.soundOn && !this.muted && !this.adMuted; },
  once(key, minGap) {               // simple rate limiter for very frequent sounds
    const now = performance.now();
    if (this.last[key] && now - this.last[key] < minGap) return false;
    this.last[key] = now; return true;
  },

  /* ---------- low-level voice builders ---------- */
  /* generic routed voice: node -> [auto bus gain] -> (bus | hum) + optional reverb/delay sends */
  _out(node, opt) {
    const c = this.ctx;
    node = this._pan(node, opt && opt.pan);
    node.connect(opt && opt.hum ? this.humBus : opt && opt.music ? this.musicBus : this.sfxBus);
    if (opt && opt.rev) { const s = c.createGain(); s.gain.value = opt.rev; node.connect(s); s.connect(opt.music ? this.musRev : this.sfxRev); }
    if (opt && opt.dly) { const s = c.createGain(); s.gain.value = opt.dly; node.connect(s); s.connect(opt.music ? this.musDly : this.sfxDly); }
  },
  /* oscillator with pitch glide + exponential decay envelope */
  tone(f0, f1, dur, type, vol, delay, opt) {
    const c = this.ctx; if (!c || !this.sfxAllowed()) return;
    type = type || 'sine'; vol = vol === undefined ? 0.2 : vol; delay = delay || 0; opt = opt || {};
    const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    const atk = opt.attack === undefined ? 0.006 : opt.attack;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let last = o;
    if (opt.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = opt.lp; f.Q.value = opt.q || 0.7; o.connect(f); last = f; }
    last.connect(g); this._out(g, opt);
    o.start(t); o.stop(t + dur + 0.06);
  },
  /* filtered noise burst; opt.to sweeps the filter, opt.q sets resonance */
  noise(dur, vol, ftype, freq, delay, opt) {
    const c = this.ctx; if (!c || !this.sfxAllowed()) return;
    delay = delay || 0; opt = opt || {};
    const t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.nbuf; s.loop = true;
    s.playbackRate.value = opt.rate || 1;
    f.type = ftype || 'lowpass'; f.frequency.setValueAtTime(freq, t); f.Q.value = opt.q || 0.8;
    if (opt.to) f.frequency.exponentialRampToValueAtTime(Math.max(20, opt.to), t + dur);
    const atk = opt.attack === undefined ? 0.004 : opt.attack;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); this._out(g, opt);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.06);
  },
  /* soft bell: sine fundamental + quiet inharmonic partial, long tail */
  bell(freq, delay, vol, dur, opt) {
    const c = this.ctx; if (!c || !this.sfxAllowed()) return;
    delay = delay || 0; vol = vol || 0.12; dur = dur || 0.5;
    this.tone(freq, freq, dur, 'sine', vol, delay, opt);
    this.tone(freq * 2.76, freq * 2.76, dur * 0.45, 'sine', vol * 0.22, delay, opt);
    this.tone(freq * 0.5, freq * 0.5, dur * 0.8, 'triangle', vol * 0.25, delay, opt);
  },
  /* sub kick: pitch-dropping sine + click */
  kick(delay, vol, f0, f1, dur) {
    const c = this.ctx; if (!c || !this.sfxAllowed()) return;
    delay = delay || 0; vol = vol === undefined ? 0.4 : vol; f0 = f0 || 150; f1 = f1 || 44; dur = dur || 0.2;
    this.tone(f0, f1, dur, 'sine', vol, delay, { attack: 0.004 });
    this.noise(0.02, vol * 0.18, 'highpass', 3000, delay);
  },

  /* ---------- sustained tether hum (pitch + filter open up with charge) ---------- */
  startHum() {
    const c = this.ctx; if (!c || this.hum) return;
    const t = c.currentTime;
    const g = c.createGain(); g.gain.value = 0.0001;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; f.Q.value = 0.5;
    const o1 = c.createOscillator(); o1.type = 'sine'; o1.frequency.value = 196;
    const o2 = c.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 294;
    const whine = c.createOscillator(); whine.type = 'sine'; whine.frequency.value = 392;
    const wg = c.createGain(); wg.gain.value = 0.0001;
    const vib = c.createOscillator(); vib.type = 'sine'; vib.frequency.value = 5.4;
    const vg = c.createGain(); vg.gain.value = 0;                      // vibrato depth grows with charge
    vib.connect(vg); vg.connect(o1.frequency); vg.connect(o2.frequency);
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(this.humBus);
    whine.connect(wg); wg.connect(this.humBus);
    [o1, o2, whine, vib].forEach(o => o.start(t));
    this.hum = { o1, o2, whine, wg, f, g, vg, vib };
    this.setHum(0);
  },
  setHum(ch) {
    const h = this.hum; if (!h) return;
    const t = this.ctx.currentTime, gate = this.sfxAllowed() ? 1 : 0;
    const fr = 196 * Math.pow(2, ch);                                  // gentle one-octave rise
    h.o1.frequency.setTargetAtTime(fr, t, 0.08);
    h.o2.frequency.setTargetAtTime(fr * 1.5, t, 0.08);                 // clean fifth
    h.vg.gain.setTargetAtTime(0, t, 0.08);                             // no wobble
    h.f.frequency.setTargetAtTime(500 + ch * 700, t, 0.08);
    h.g.gain.setTargetAtTime(gate * (0.018 + ch * 0.022), t, 0.12);    // soft, sits under the effects
    h.whine.frequency.setTargetAtTime(fr * 2, t, 0.08);
    h.wg.gain.setTargetAtTime(gate * ch * ch * 0.006, t, 0.12);
  },
  stopHum() {
    this.stopSus('od');                                                // any Overdrive drone dies with the tether/round
    const h = this.hum; if (!h) return; this.hum = null;
    const t = this.ctx.currentTime;
    h.g.gain.cancelScheduledValues(t); h.g.gain.setTargetAtTime(0.0001, t, 0.035);
    h.wg.gain.cancelScheduledValues(t); h.wg.gain.setTargetAtTime(0.0001, t, 0.035);
    try { h.o1.stop(t + 0.3); h.o2.stop(t + 0.3); h.whine.stop(t + 0.3); h.vib.stop(t + 0.3); } catch (e) {}
  },

  /* ---------- sustained drone while Overdrive is active ('od') ---------- */
  startSus(key) {
    const c = this.ctx; if (!c || this.sus[key]) return;
    const t = c.currentTime;
    const g = c.createGain(); g.gain.value = 0.0001;
    g.gain.setTargetAtTime(this.sfxAllowed() ? 0.055 : 0.0001, t, 0.12);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; f.Q.value = 3.5;
    const lfo = c.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 0.7;
    const lg = c.createGain(); lg.gain.value = 380;
    lfo.connect(lg); lg.connect(f.frequency);
    const oscs = [lfo];
    /* detuned saw pair (root + fifth) + soft octave shimmer */
    [[NOTE.C3, -6, 'sawtooth'], [NOTE.C3, 7, 'sawtooth'], [NOTE.G3, 3, 'sawtooth'], [NOTE.C5, 0, 'sine']].forEach(([fr, det, ty], i) => {
      const o = c.createOscillator(); o.type = ty; o.frequency.value = fr; o.detune.value = det;
      const og = c.createGain(); og.gain.value = i === 3 ? 0.22 : 0.42;
      o.connect(og); og.connect(f); o.start(t); oscs.push(o);
    });
    const trem = c.createOscillator(), tg = c.createGain();            // gentle tremolo
    trem.type = 'sine'; trem.frequency.value = 6.5; tg.gain.value = 0.02;
    trem.connect(tg); tg.connect(g.gain); trem.start(t); oscs.push(trem);
    f.connect(g); g.connect(this.humBus);
    this.sus[key] = { g, oscs };
  },
  stopSus(key) {
    const s = this.sus[key]; if (!s) return; delete this.sus[key];
    const t = this.ctx.currentTime;
    s.g.gain.cancelScheduledValues(t); s.g.gain.setTargetAtTime(0.0001, t, 0.09);
    s.oscs.forEach(o => { try { o.stop(t + 0.45); } catch (e) {} });
  },

  /* ---------- one-shot SFX ---------- */
  latch() {
    const j = 0.97 + Math.random() * 0.06;
    this.tone(520 * j, 990 * j, 0.085, 'triangle', 0.085);
    this.tone(1568, 1568, 0.05, 'sine', 0.045, 0.012);
    this.noise(0.03, 0.05, 'bandpass', 3200, 0, { q: 2 });
  },
  ready() {                                   // charge full: bright two-bell cue
    this.bell(NOTE.A5, 0, 0.1, 0.34, { rev: 0.25 });
    this.bell(NOTE.E6, 0.09, 0.085, 0.4, { rev: 0.3 });
  },
  switchOn() {                               // a gold switch was touched: a short rising click, then a soft 'gate open' bell
    this.tone(660, 1320, 0.07, 'triangle', 0.08);
    this.bell(NOTE.E6, 0.05, 0.08, 0.32, { rev: 0.22 });
    this.bell(NOTE.B6, 0.12, 0.06, 0.34, { rev: 0.25 });
  },
  vanish() {                                 // a shrinking anchor has shrunk away: a short falling tone and a soft puff (no blast)
    this.tone(1180, 240, 0.2, 'sine', 0.11);
    this.noise(0.12, 0.06, 'bandpass', 2600, 0, { to: 900, q: 1.2 });
  },
  release(charged) {
    if (charged) {
      this.noise(0.26, 0.22, 'bandpass', 500, 0, { to: 4200, q: 1.1, rev: 0.18 });
      this.tone(165, 38, 0.3, 'sine', 0.42);
      this.tone(NOTE.C4 * 2, NOTE.G5 * 2, 0.2, 'sawtooth', 0.075, 0.01, { lp: 2400, dly: 0.3 });
      this.kick(0, 0.3, 130, 40, 0.24);
    } else {
      this.noise(0.15, 0.15, 'bandpass', 700, 0, { to: 2600, q: 1.0 });
      this.tone(175, 62, 0.15, 'sine', 0.3);
    }
  },
  shatter() {                                 // layered glass: cascade of bright pings + airy burst
    this.noise(0.32, 0.22, 'highpass', 3600, 0, { rev: 0.28 });
    const ping = [1568, 1976, 2349, 2637, 3136, 3520, 3951, 4699];
    for (let i = 0; i < 9; i++) {
      const f = ping[i % ping.length] * (1 + Math.random() * 0.04);
      this.tone(f, f * 0.96, 0.28 + Math.random() * 0.2, 'sine', 0.05 + Math.random() * 0.03, i * 0.018 + Math.random() * 0.02, { rev: 0.22, pan: Math.random() * 1.4 - 0.7 });
    }
    this.tone(130, 48, 0.16, 'sine', 0.3);
  },
  clink() {                                   // soft rail clink (no charge, no combo)
    if (!this.once('clink', 0.09)) return;
    this.tone(2100, 2050, 0.07, 'sine', 0.045);
    this.tone(3150, 3100, 0.05, 'sine', 0.03, 0.008);
  },
  shard(n) {                                  // musical bell that climbs a pentatonic ladder
    if (!this.once('shard', 0.045)) return;
    const scale = [NOTE.A5, NOTE.C6, NOTE.D6, NOTE.E6, NOTE.G6, NOTE.A6];
    const f = scale[Math.min(scale.length - 1, Math.floor(Math.max(0, n - 1) / 2))] * (1 + (Math.random() - 0.5) * 0.012);
    this.bell(f, 0, 0.07, 0.3, { rev: 0.16, pan: Math.random() * 0.7 - 0.35 });
    this.noise(0.035, 0.025, 'highpass', 7000, 0, { q: 1 });
  },
  crack() {
    if (!this.once('crack', 0.07)) return;
    this.noise(0.05, 0.09 + Math.random() * 0.05, 'bandpass', 1900 + Math.random() * 900, 0, { q: 5, rate: 0.8 + Math.random() * 0.4, pan: Math.random() - 0.5 });
  },
  boom() {                                    // amber anchor detonation
    this.noise(0.5, 0.3, 'lowpass', 950, 0, { to: 160, rev: 0.25 });
    this.tone(210, 40, 0.42, 'sawtooth', 0.13, 0, { lp: 700 });
    this.kick(0, 0.34, 110, 36, 0.3);
  },
  wall() {
    this.tone(255, 115, 0.08, 'triangle', 0.07);
    this.noise(0.06, 0.06, 'lowpass', 420, 0);
  },
  death() {
    this.tone(330, 30, 0.72, 'sawtooth', 0.17, 0, { lp: 900, rev: 0.25 });
    this.noise(0.62, 0.2, 'lowpass', 1000, 0, { to: 120, rev: 0.2 });
    this.kick(0, 0.4, 90, 30, 0.5);
    this.tone(NOTE.E4, NOTE.B2, 0.5, 'triangle', 0.08, 0.05);
  },
  revive() {                                  // reward arpeggio: C-E-G-C-E with echo
    [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6, NOTE.E6].forEach((f, i) => this.bell(f, i * 0.075, 0.11, 0.5, { rev: 0.3, dly: 0.22, pan: -0.4 + i * 0.2 }));
    this.tone(NOTE.C3, NOTE.C3, 0.6, 'triangle', 0.08, 0, { attack: 0.05, rev: 0.2 });
  },
  levelClear() {                              // fanfare: rising chord + sparkle tail
    const seq = [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6];
    seq.forEach((f, i) => this.bell(f, i * 0.085, 0.13, 0.55, { rev: 0.34, dly: 0.2, pan: -0.45 + i * 0.3 }));
    this.tone(NOTE.C4, NOTE.C4, 0.7, 'triangle', 0.085, 0, { attack: 0.06, rev: 0.3 });
    this.tone(NOTE.G4, NOTE.G4, 0.7, 'triangle', 0.06, 0.02, { attack: 0.08, rev: 0.3 });
    this.noise(0.5, 0.03, 'highpass', 6500, 0.3, { rev: 0.4 });
    [NOTE.G6, NOTE.C7, NOTE.E7].forEach((f, i) => this.tone(f, f, 0.3, 'sine', 0.035, 0.36 + i * 0.07, { rev: 0.4 }));
  },
  stageUnlock() {                             // different, brighter lift: D major sweep + whoosh
    [NOTE.D5, NOTE['F#5'], NOTE.A5, NOTE.D6, NOTE['F#6']].forEach((f, i) => this.bell(f, i * 0.065, 0.1, 0.5, { rev: 0.36, dly: 0.24 }));
    this.noise(0.3, 0.07, 'bandpass', 800, 0, { to: 5200, q: 1.2, rev: 0.3 });
    this.tone(NOTE.D3, NOTE.D3, 0.55, 'triangle', 0.09, 0, { attack: 0.04, rev: 0.25 });
  },
  bossWarn() {                                // two low horn blasts
    for (const d of [0, 0.3]) {
      this.tone(82, 80, 0.24, 'sawtooth', 0.16, d, { lp: 340, attack: 0.03, rev: 0.3 });
      this.tone(110, 108, 0.24, 'sawtooth', 0.11, d, { lp: 360, attack: 0.03, rev: 0.3 });
    }
  },
  bossPass() {
    this.noise(0.3, 0.12, 'bandpass', 600, 0, { to: 5000, q: 1.2, rev: 0.25 });
    [NOTE.G5, NOTE.B5, NOTE.D6, NOTE.G6].forEach((f, i) => this.bell(f, i * 0.06, 0.08, 0.4, { rev: 0.3 }));
  },
  bossHit() {                                 // electric zap
    this.tone(920, 110, 0.1, 'sawtooth', 0.16);
    this.tone(420, 70, 0.09, 'square', 0.1, 0.006);
    this.noise(0.08, 0.15, 'highpass', 2600, 0, { rev: 0.15 });
    this.tone(NOTE.A4, NOTE.A3, 0.28, 'triangle', 0.08, 0.03, { rev: 0.2 });
  },
  nearMiss(isVoid) {                          // sharp rising zing + low "time slows" thump
    this.tone(1400, 5200, 0.1, 'sawtooth', 0.1, 0, { lp: 6000, rev: 0.2 });
    this.tone(2800, 7800, 0.07, 'square', 0.04, 0.01);
    this.noise(0.12, 0.12, 'highpass', 5200, 0, { rev: 0.2 });
    this.tone(220, 70, 0.3, 'sine', 0.2, 0.02);
    if (isVoid) this.bell(NOTE.E6, 0.09, 0.08, 0.4, { rev: 0.3 });
  },
  graze() {                                   // tiny tick for a close pass (max about 3 per second; the big near-miss has its own sound)
    if (!this.once('graze', 330)) return;
    this.tone(2600, 3400, 0.035, 'triangle', 0.05, 0, { attack: 0.002 });
    this.noise(0.02, 0.025, 'highpass', 6000, 0);
  },
  goal() {                                    // level goal complete: bright rising arpeggio
    [NOTE.G5, NOTE.B5, NOTE.D6, NOTE.G6].forEach((f, i) => this.bell(f, i * 0.07, 0.1, 0.5, { rev: 0.32, dly: 0.18, pan: -0.3 + i * 0.2 }));
  },
  starEarn() { this.bell(NOTE.E6, 0, 0.09, 0.4, { rev: 0.3 }); this.bell(NOTE.A6, 0.07, 0.07, 0.45, { rev: 0.35 }); },
  levelStart() {                              // soft rising fifth when a level begins
    this.tone(NOTE.G4, NOTE.G4, 0.24, 'triangle', 0.07, 0, { attack: 0.03, rev: 0.3 });
    this.bell(NOTE.D5, 0.11, 0.08, 0.45, { rev: 0.35 });
  },
  finishSwell() {                             // crossing the line: shimmering rise into the fanfare
    this.noise(0.7, 0.1, 'bandpass', 500, 0, { to: 6000, q: 1.0, attack: 0.3, rev: 0.4 });
    [NOTE.C5, NOTE.G5, NOTE.E6].forEach((f, i) => this.tone(f, f, 0.9, 'sine', 0.055, i * 0.05, { attack: 0.25, rev: 0.5 }));
    this.bell(NOTE.C6, 0.35, 0.1, 0.6, { rev: 0.4 });
  },
  ui() {                                      // tiny button tick
    this.tone(1180, 1180, 0.028, 'sine', 0.035, 0, { attack: 0.003 });
    this.noise(0.018, 0.02, 'highpass', 5200, 0);
  },
  comboLost() { this.tone(392, 311, 0.14, 'triangle', 0.07, 0, { rev: 0.15 }); this.tone(311, 233, 0.18, 'triangle', 0.06, 0.09, { rev: 0.15 }); },
  count() { if (!this.once('count', 0.03)) return; this.tone(1150, 1150, 0.03, 'sine', 0.04); },
  deny() { this.tone(150, 105, 0.13, 'square', 0.06, 0, { lp: 500 }); },
  whoosh() { if (!this.once('whoosh', 0.2)) return; this.noise(0.22, 0.08, 'bandpass', 380, 0, { to: 2200, q: 0.9, rev: 0.2 }); },

  /* ---------- background music ----------
     64 BPM, 8th-note steps. Four 16-step chords (Cm9 -> Abmaj7 -> Ebmaj7 -> Bb9, ~30 s loop):
       pad   : detuned saw stack through a slowly breathing lowpass, crossfaded on chord change
       bass  : sine sub + triangle body on the root
       arp   : triangle plucks on a pentatonic pattern, with delay + reverb; slower at rest, busier as intensity rises
       perc  : hats / shaker / kick / rim fade in with intensity and with the live combo during a run
     Intensity (0..1) comes from setIntensity() (level progress) and the running combo. */
  wantMusic() { return this.musicOn && !this.muted && !this.adMuted; },
  startMusic() {
    const c = this.ctx; if (!c || this.mus) return;
    this.mus = { step: 0, nextT: c.currentTime + 0.12, stepDur: 60 / 64 / 2, pad: null, chordIdx: -1, timer: null, paused: false };
    this.mus.timer = setInterval(() => this.musicTick(), 55);
  },
  stopMusic() {
    const m = this.mus; if (!m) return;
    clearInterval(m.timer); this.mus = null;
    try {
      const t = this.ctx.currentTime;
      if (m.pad) { m.pad.g.gain.cancelScheduledValues(t); m.pad.g.gain.setTargetAtTime(0.0001, t, 0.1); m.pad.oscs.forEach(o => { try { o.stop(t + 0.6); } catch (e) {} }); }
    } catch (e) {}
  },
  setMusicPaused(p) {
    if (!this.mus) return;
    const t = this.ctx.currentTime;
    this.mus.nextT = Math.max(this.mus.nextT, t + 0.08);
    this.mus.paused = p;
    if (this.musicBus) this.musicBus.gain.setTargetAtTime(p ? 0.0001 : (this.musicOn ? 1 : 0.0001), t, 0.05);
  },
  setIntensity(x) {
    this.intensity = clamp(x, 0, 1);
    if (this.mus && this.mus.pad) {
      const t = this.ctx.currentTime;
      this.mus.pad.g.gain.setTargetAtTime(0.034 + this.intensity * 0.035, t, 0.3);
      this.mus.pad.f.frequency.setTargetAtTime(300 + this.intensity * 950, t, 0.4);
    }
  },
  musicTick() {
    const m = this.mus, c = this.ctx; if (!m || !c) return;
    if (m.paused || !this.wantMusic() || c.state !== 'running') { m.nextT = Math.max(m.nextT, c.currentTime + 0.08); return; }
    /* progress intensity + a little extra heat from the live combo during a run */
    const comboHeat = (typeof state !== 'undefined' && state === 'playing') ? Math.min(0.3, combo * 0.035) : 0;
    const I = clamp(this.intensity + comboHeat, 0, 1);
    const menuMood = (typeof state !== 'undefined') && (state === 'menu' || state === 'map');
    const PROG = [
      { root: NOTE.C2,  notes: [0, 3, 7, 10, 14] },   // Cm9
      { root: NOTE['G#1'], notes: [0, 4, 7, 11, 14] }, // Abmaj9
      { root: NOTE['D#2'], notes: [0, 4, 7, 11, 14] }, // Ebmaj9
      { root: NOTE['A#1'], notes: [0, 4, 7, 10, 14] }  // Bb9
    ];
    const ARP = [0, 2, 4, 2, 1, 3, 4, 3];
    while (m.nextT < c.currentTime + 0.3) {
      try {
      const s = m.step, t = m.nextT, sub = s % 16, bar = Math.floor(s / 16);
      const chord = PROG[bar % PROG.length];
      /* ---- chord change: crossfade the pad, re-tune bass root ---- */
      if (bar % PROG.length !== m.chordIdx) {
        m.chordIdx = bar % PROG.length;
        const g = c.createGain(); g.gain.value = 0.0001;
        const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300 + I * 950; f.Q.value = 0.8;
        const lfo = c.createOscillator(), lg = c.createGain();       // slow filter breathing
        lfo.type = 'sine'; lfo.frequency.value = 0.11; lg.gain.value = 220; lfo.connect(lg); lg.connect(f.frequency); lfo.start(t);
        const oscs = [lfo];
        [0, 1, 2].forEach(k => {                                     // root, fifth, ninth (one octave up), each detuned pair
          const fr = chord.root * 2 * Math.pow(2, chord.notes[[0, 2, 4][k]] / 12);
          [-7, 6].forEach(det => {
            const o = c.createOscillator(); o.type = k === 0 ? 'triangle' : 'sawtooth';
            o.frequency.value = fr; o.detune.value = det;
            const og = c.createGain(); og.gain.value = k === 0 ? 0.5 : 0.3;
            o.connect(og); this._pan(og, det < 0 ? -0.5 : 0.5).connect(f); o.start(t); oscs.push(o);
          });
        });
        f.connect(g);
        const bus = c.createGain(); bus.gain.value = 1; g.connect(bus);
        bus.connect(this.musicBus);
        const rs = c.createGain(); rs.gain.value = 0.5; bus.connect(rs); rs.connect(this.musRev);
        g.gain.setTargetAtTime(0.034 + I * 0.035, t, 0.9);           // slow swell in
        const old = m.pad; m.pad = { g, oscs, f };
        if (old) {
          old.g.gain.setTargetAtTime(0.0001, t, 0.5);
          setTimeout(() => old.oscs.forEach(o => { try { o.stop(); } catch (e) {} }), 2600);
        }
      }
      /* ---- bass: root on beats 1 and 3 (+ pickups when hot) ---- */
      if (sub === 0 || sub === 8 || (I > 0.45 && sub === 12) || (I > 0.8 && sub === 6)) {
        this.musBass(chord.root, t, (sub === 0 ? 0.125 : 0.095) + I * 0.02, sub === 0 ? 0.9 : 0.55);
      }
      /* ---- arp: quiet quarters at rest, eighths + octave leaps when intense ---- */
      const note = chord.notes[ARP[sub % ARP.length]];
      const pluck = (freq, vel, dlyMix) => this.musPluck(freq, t, vel, 0.34, dlyMix);
      if (sub % 2 === 0) {
        pluck(chord.root * 4 * Math.pow(2, note / 12), 0.075 + I * 0.035, 0.3 + I * 0.15);
      } else if (I > 0.3) {
        pluck(chord.root * 4 * Math.pow(2, note / 12) * (I > 0.65 ? 2 : 1), 0.045 + I * 0.03, 0.35);
      }
      /* ---- menu: one soft bell per chord, sparse and calm ---- */
      if (menuMood && sub === 0) this.musPluck(chord.root * 8 * Math.pow(2, chord.notes[4] / 12), t, 0.045, 0.5, 0.3, true);
      /* ---- percussion ladder ---- */
      if (!menuMood || I > 0) {
        if (I > 0.18) this.musHat(t, (sub % 2 === 0 ? 0.024 : 0.014) + I * 0.012, 0.04);
        if (I > 0.5 && (sub === 6 || sub === 14)) this.musHat(t, 0.028 + I * 0.01, 0.14);      // open hat
        if (I > 0.42 && (sub === 0 || sub === 8)) this.musKick(t, 0.07 + I * 0.04);
        if (I > 0.72 && sub === 11) this.musKick(t, 0.055);
        if (I > 0.55 && (sub === 4 || sub === 12)) this.musRim(t, 0.038 + I * 0.022);
        if (I > 0.3 && sub % 4 === 1) this.musShaker(t, 0.016 + I * 0.014);
      }
      } catch (e) { /* never let one bad step stop the loop */ }
      m.step++;
      m.nextT += m.stepDur * (I > 0.72 ? 0.5 : 1);                   // tempo doubles in the final stretch
    }
  },
  /* --- music instruments (always routed to the music bus, never gated by the SFX toggle) --- */
  musPluck(freq, t, vol, dur, dlyMix, soft) {
    const c = this.ctx; if (!c) return;
    const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
    o.type = 'triangle'; o.frequency.value = freq;
    o2.type = 'sine'; o2.frequency.value = freq * 2.005;
    f.type = 'lowpass'; f.frequency.value = soft ? 900 : 2600 + this.intensity * 2200;
    const g2 = c.createGain(); g2.gain.value = 0.22; o2.connect(g2); g2.connect(f); o.connect(f);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    f.connect(g); this.panSide = -(this.panSide || 1);
    this._pan(g, this.panSide * 0.3).connect(this.musicBus);
    if (dlyMix) { const ds = c.createGain(); ds.gain.value = dlyMix; g.connect(ds); ds.connect(this.musDly); }
    if (soft) { const rs = c.createGain(); rs.gain.value = 0.55; g.connect(rs); rs.connect(this.musRev); }
    o.start(t); o2.start(t); o.stop(t + dur + 0.08); o2.stop(t + dur + 0.08);
  },
  musBass(root, t, vol, dur) {
    const c = this.ctx; if (!c) return;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; f.Q.value = 0.6;
    const g = c.createGain();
    [[root / 2, 'sine', 1], [root, 'triangle', 0.5], [root * 2, 'triangle', 0.16]].forEach(([fr, ty, amt]) => {
      const o = c.createOscillator(); o.type = ty; o.frequency.value = fr;
      const og = c.createGain(); og.gain.value = amt; o.connect(og); og.connect(f); o.start(t); o.stop(t + dur + 0.1);
    });
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    f.connect(g); g.connect(this.musicBus);
  },
  musHat(t, vol, decay) {
    const c = this.ctx; if (!c || !this.nbuf) return;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.nbuf; s.loop = true;
    f.type = 'highpass'; f.frequency.value = 7600;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    s.connect(f); f.connect(g); this._pan(g, 0.25).connect(this.musicBus);
    s.start(t, Math.random() * 1.5); s.stop(t + decay + 0.05);
  },
  musShaker(t, vol) {
    const c = this.ctx; if (!c || !this.nbuf) return;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.nbuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 5200; f.Q.value = 1.6;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    s.connect(f); f.connect(g); this._pan(g, -0.35).connect(this.musicBus); s.start(t, Math.random()); s.stop(t + 0.1);
  },
  musKick(t, vol) {
    const c = this.ctx; if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(118, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.11);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
    o.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + 0.22);
  },
  musRim(t, vol) {
    const c = this.ctx; if (!c || !this.nbuf) return;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.nbuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 1.1;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    s.connect(f); f.connect(g); g.connect(this.musicBus); s.start(t, Math.random()); s.stop(t + 0.12);
    this.musPluck(590, t, vol * 0.5, 0.05, 0);                       // woody tone on top
  }
};
/* ---------- Kenney CC0 samples (public/sfx) ----------
   Each effect below plays its sample once decoded. Until then, or if the file
   fails to load, the generated sound above plays instead. The tether hum,
   Overdrive drone and music are always generated. */
const SFX = {
  /* method: [file, gain (level-matched to the generated sound), reverb send, pitch jitter] */
  latch:      ['latch', 0.14, 0, 0.03],
  release:    ['release', 0.25],
  releaseHot: ['release-charged', 0.37, 0.18],
  shatter:    ['smash', 0.77, 0.25, 0.04],
  boom:       ['boom', 0.5, 0.25],
  wall:       ['wall', 0.063, 0, 0.04],
  ui:         ['ui', 0.059],
  levelClear: ['level-clear', 0.16, 0.3]
};
Snd.buf = {};
/* relative URLs, so they resolve under /pulse-anchor/ on GitHub Pages */
const sfxFiles = Object.keys(SFX).map(key => [key, typeof fetch !== 'function' ? Promise.resolve(null) :
  fetch('./sfx/' + SFX[key][0] + '.wav').then(r => r.ok ? r.arrayBuffer() : null).catch(() => null)]);
Snd.loadSfx = function () {
  sfxFiles.forEach(([key, file]) => file.then(data => {
    if (data) this.ctx.decodeAudioData(data, b => { this.buf[key] = b; }, () => {});
  }).catch(() => {}));
};
Snd.sample = function (key) {
  const b = this.buf[key], c = this.ctx;
  if (!b || !c) return false;
  if (!this.sfxAllowed()) return true;
  const [, vol, rev, jitter] = SFX[key], s = c.createBufferSource(), g = c.createGain();
  s.buffer = b; g.gain.value = vol;
  if (jitter) s.playbackRate.value = 1 + (Math.random() * 2 - 1) * jitter;
  s.connect(g); this._out(g, { rev });
  s.start();
  return true;
};
['latch', 'release', 'shatter', 'boom', 'wall', 'ui', 'levelClear'].forEach(name => {
  const synth = Snd[name];
  Snd[name] = function (...args) {
    if (!this.sample(name === 'release' && args[0] ? 'releaseHot' : name)) synth.apply(this, args);
  };
});
/* the rail clink is part of the generated wall hit, so it stays silent when the sample is used */
const synthClink = Snd.clink;
Snd.clink = function () { if (!this.buf.wall) synthClink.call(this); };

[['release', 0.3, 0.12], ['shatter', 0.35, 0.2], ['boom', 0.55, 0.3], ['death', 0.75, 0.8], ['bossWarn', 0.5, 0.55],
 ['bossHit', 0.35, 0.15], ['levelClear', 0.6, 0.9], ['stageUnlock', 0.55, 0.7], ['revive', 0.5, 0.6]].forEach(([name, depth, hold]) => {
  const play = Snd[name];
  Snd[name] = function (...args) { this.duck(depth, hold); return play.apply(this, args); };
});
