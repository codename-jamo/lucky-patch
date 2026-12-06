// ============================================================
//  SOUND — every sound is synthesized live, no audio files.
//  (Swap in recorded sounds for the Steam release.)
// ============================================================

const SFX = {
  ctx: null, master: null, sfxGain: null, ambGain: null,
  settings: { sfx: 0.6, ambient: 0.4 },

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.connect(this.ctx.destination);
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.connect(this.master);
    this.ambGain = this.ctx.createGain();
    this.ambGain.connect(this.master);
    this.apply();
    this.startAmbient();
  },

  apply() {
    if (!this.ctx) return;
    this.sfxGain.gain.value = this.settings.sfx;
    this.ambGain.gain.value = this.settings.ambient;
  },

  tone(freq, when, dur, type = 'sine', gain = 0.2, dest) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(gain, when + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g); g.connect(dest || this.sfxGain);
    o.start(when); o.stop(when + dur + 0.05);
  },

  noise(dur) {
    const c = this.ctx, b = c.createBuffer(1, c.sampleRate * dur, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(); s.buffer = b; return s;
  },

  // tier 0..3 = 4..7 leaves; gold adds sparkle; streak raises pitch a little
  find(tier, mod, streak) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    const root = 587 * Math.pow(2, Math.min(streak, 12) / 48);
    const notes = 2 + tier + (mod !== 'normal' ? 2 : 0);
    for (let i = 0; i < notes; i++) {
      const f = root * Math.pow(2, scale[i] / 12);
      this.tone(f, t + i * 0.055, 0.5, 'triangle', 0.13);
      this.tone(f * 2, t + i * 0.055, 0.3, 'sine', 0.04);
    }
    if (mod === 'golden') for (let i = 0; i < 6; i++) this.tone(2000 + i * 300, t + 0.3 + i * 0.04, 0.25, 'sine', 0.05);
  },

  miss() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, n = this.noise(0.15), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 0.8;
    g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    n.connect(f); f.connect(g); g.connect(this.sfxGain); n.start(t);
  },

  buy() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(523, t, 0.12, 'square', 0.05); this.tone(784, t + 0.06, 0.18, 'square', 0.05);
  },

  deny() {
    if (!this.ctx) return;
    this.tone(180, this.ctx.currentTime, 0.15, 'sawtooth', 0.05);
  },

  ping() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(1800, t + 0.4);
    g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    o.connect(g); g.connect(this.sfxGain); o.start(t); o.stop(t + 1);
  },

  fanfare() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + i * 0.09, 0.7, 'triangle', 0.12));
  },

  // soft wind bed with gusts
  startAmbient() {
    const c = this.ctx, len = c.sampleRate * 4, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    const src = c.createBufferSource(); src.buffer = b; src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
    const g = c.createGain(); g.gain.value = 0.25;
    const lfo = c.createOscillator(), lg = c.createGain();
    lfo.frequency.value = 0.09; lg.gain.value = 0.15;
    lfo.connect(lg); lg.connect(g.gain);
    src.connect(f); f.connect(g); g.connect(this.ambGain);
    src.start(); lfo.start();
    // occasional bird chirps
    setInterval(() => {
      if (!this.ctx || Math.random() < 0.5 || SFX.night) return;
      const t = this.ctx.currentTime, base = 2200 + Math.random() * 1500;
      for (let i = 0; i < 2 + Math.random() * 3; i++) {
        const o = c.createOscillator(), gg = c.createGain(), w = t + i * 0.12;
        o.frequency.setValueAtTime(base, w); o.frequency.exponentialRampToValueAtTime(base * 1.4, w + 0.06);
        gg.gain.setValueAtTime(0, w); gg.gain.linearRampToValueAtTime(0.05, w + 0.01); gg.gain.exponentialRampToValueAtTime(0.001, w + 0.09);
        o.connect(gg); gg.connect(this.ambGain); o.start(w); o.stop(w + 0.1);
      }
    }, 4000);
    // crickets at night
    setInterval(() => {
      if (!this.ctx || !SFX.night) return;
      const t = this.ctx.currentTime;
      for (let i = 0; i < 3; i++) this.tone(4200, t + i * 0.05, 0.03, 'square', 0.012, this.ambGain);
    }, 700);
  },
  night: false,
};
