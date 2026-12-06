// ============================================================
//  GAME — state, economy, input, main loop, saving.
// ============================================================

const SAVE_KEY = 'luckypatch_save_v1';

function freshState() {
  return {
    version: 1,
    luck: 0, runLuck: 0, seeds: 0, prestiges: 0,
    upgrades: {}, critters: {}, unlocked: { backyard: true }, meadow: 'backyard',
    book: {}, achievements: {},
    stats: { found: 0, clicks: 0, misses: 0, bestStreak: 0, critterFound: 0, lifetimeLuck: 0, playTime: 0 },
    settings: { sfx: 0.6, ambient: 0.4, motion: true, lens: true },
    critterRate: 0, lastSave: Date.now(),
  };
}

const Game = {
  s: null, field: null, critters: [],
  canvas: null, ctx: null, w: 0, h: 0, dpr: 1,
  cam: { cx: 0, cy: 0, zoom: 1.3 },
  mouse: { x: -999, y: -999, down: false, dragging: false, sx: 0, sy: 0, inside: false },
  keys: {},
  t: 0, particles: [], floaters: [], clouds: [], motes: [],
  streak: 0, streakT: 0, senseCD: 0, pings: [],
  critterLog: [], started: false,

  // ---------- derived numbers ----------
  lv(id) { return this.s.upgrades[id] || 0; },
  meadow() { return MEADOWS.find(m => m.id === this.s.meadow); },
  bookMilestones() {
    let n = 0;
    for (const k in this.s.book) for (const ms of BOOK_MILESTONES) if (this.s.book[k] >= ms) n++;
    return n;
  },
  achCount() { return Object.keys(this.s.achievements).length; },
  valueMult() {
    return (1 + 0.25 * this.lv('value')) * this.meadow().mult
      * (1 + BOOK_BONUS * this.bookMilestones()) * (1 + 0.01 * this.achCount()) * (1 + 0.1 * this.s.seeds);
  },
  rarityMult() { return (1 + 0.15 * this.lv('thumb')) * this.meadow().rarity * (1 + 0.02 * this.s.seeds); },
  streakMult() { return 1 + Math.min(streakCap(this.lv('streak')), 0.1 * Math.max(0, this.streak - 1)); },
  critterSpeedMult() { return 1 + 0.15 * this.lv('crSpeed'); },
  critterSenseMult() { return 1 + 0.15 * this.lv('crSense'); },
  luckyTarget() { return this.meadow().lucky + this.lv('soil'); },
  cost(item, level) { return Math.ceil(item.base * Math.pow(item.growth, level)); },
  cloverValue(info) { return VARIANTS[info.leaves].value * MODIFIERS[info.mod].mult * this.valueMult(); },

  rollLucky() {
    const rm = this.rarityMult(), r = Math.random();
    let leaves = 4;
    if (r < VARIANTS[7].chance * rm) leaves = 7;
    else if (r < (VARIANTS[7].chance + VARIANTS[6].chance) * rm) leaves = 6;
    else if (r < (VARIANTS[7].chance + VARIANTS[6].chance + VARIANTS[5].chance) * rm) leaves = 5;
    const q = Math.random();
    const mod = q < MODIFIERS.golden.chance ? 'golden' : q < MODIFIERS.golden.chance + MODIFIERS.shiny.chance ? 'shiny' : 'normal';
    return { leaves, mod };
  },

  // ---------- setup ----------
  init() {
    this.canvas = document.getElementById('game');
    this.ctx = this.canvas.getContext('2d');
    this.load();
    SFX.settings = this.s.settings;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.bindInput();
    this.enterMeadow(this.s.meadow, true);
    UI.init();
    this.applyOffline();
    setInterval(() => this.save(), 15000);
    window.addEventListener('beforeunload', () => this.save());
    let last = performance.now();
    const frame = now => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      this.update(dt);
      this.render();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  },

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth; this.h = window.innerHeight;
    this.canvas.width = this.w * this.dpr; this.canvas.height = this.h * this.dpr;
    this.canvas.style.width = this.w + 'px'; this.canvas.style.height = this.h + 'px';
  },

  enterMeadow(id, first) {
    this.s.meadow = id;
    const m = this.meadow();
    this.field = new Field(m);
    SFX.night = !!m.night;
    this.cam.cx = m.w / 2; this.cam.cy = m.h / 2;
    for (let i = 0; i < this.luckyTarget(); i++) this.field.spawnLucky(this.rollLucky(), first ? null : this.viewRect());
    this.critters = [];
    for (const T of CRITTERS) for (let i = 0; i < (this.s.critters[T.id] || 0); i++) this.critters.push(new Critter(T, this.field));
    this.clouds = Array.from({ length: Math.ceil(m.w * m.h / 900000) }, () => ({
      x: Math.random() * m.w, y: Math.random() * m.h, r: 250 + Math.random() * 350, sx: 0.6 + Math.random() * 0.8,
    }));
    this.pings = []; this.particles = []; this.floaters = [];
    this.streak = 0;
    document.body.classList.toggle('night', !!m.night);
  },

  viewRect(pad = 40) {
    const z = this.cam.zoom;
    return {
      x0: this.cam.cx - this.w / 2 / z - pad, x1: this.cam.cx + this.w / 2 / z + pad,
      y0: this.cam.cy - this.h / 2 / z - pad, y1: this.cam.cy + this.h / 2 / z + pad,
    };
  },
  screenToWorld(x, y) { return { x: (x - this.w / 2) / this.cam.zoom + this.cam.cx, y: (y - this.h / 2) / this.cam.zoom + this.cam.cy }; },
  worldToScreen(x, y) { return { x: (x - this.cam.cx) * this.cam.zoom + this.w / 2, y: (y - this.cam.cy) * this.cam.zoom + this.h / 2 }; },

  // ---------- input ----------
  // Mouse: click = pick, drag = pan, wheel = zoom, the lens follows the cursor.
  // Touch: tap = pick, drag = pan, pinch = zoom, press-and-hold = magnifier (release to pick).
  bindInput() {
    const cv = this.canvas, M = this.mouse, pts = new Map();
    let pinch = null;
    cv.addEventListener('pointerdown', e => {
      SFX.init();
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* not capturable; fine */ }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      M.touch = e.pointerType === 'touch' || e.pointerType === 'pen';
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: this.cam.zoom, cx: this.cam.cx, cy: this.cam.cy,
          mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
        M.dragging = true; M.holding = false; clearTimeout(M.holdTimer);
        return;
      }
      if (pts.size > 2) return;
      M.down = true; M.dragging = false; M.holding = false;
      M.sx = M.x = e.clientX; M.sy = M.y = e.clientY;
      M.camX = this.cam.cx; M.camY = this.cam.cy;
      if (M.touch) {
        M.inside = false;
        clearTimeout(M.holdTimer);
        M.holdTimer = setTimeout(() => { if (M.down && !M.dragging && pts.size === 1) M.holding = true; }, 220);
      }
    });
    cv.addEventListener('pointermove', e => {
      if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pts.size >= 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y) || 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        // keep the world point that was under the fingers under the fingers
        const wx = pinch.cx + (pinch.mx - this.w / 2) / pinch.z, wy = pinch.cy + (pinch.my - this.h / 2) / pinch.z;
        this.cam.zoom = U.clamp(pinch.z * d / pinch.d, 0.6, 2.8);
        this.cam.cx = wx - (mx - this.w / 2) / this.cam.zoom;
        this.cam.cy = wy - (my - this.h / 2) / this.cam.zoom;
        return;
      }
      M.x = e.clientX; M.y = e.clientY;
      M.touch = e.pointerType === 'touch' || e.pointerType === 'pen';
      if (!M.touch) M.inside = true;
      if (M.down && !M.holding) {
        const dx = e.clientX - M.sx, dy = e.clientY - M.sy, thr = M.touch ? 100 : 36;
        if (!M.dragging && dx * dx + dy * dy > thr) { M.dragging = true; clearTimeout(M.holdTimer); document.body.classList.add('dragging'); }
        if (M.dragging) {
          this.cam.cx = M.camX - dx / this.cam.zoom;
          this.cam.cy = M.camY - dy / this.cam.zoom;
        }
      }
    });
    const end = e => {
      pts.delete(e.pointerId);
      clearTimeout(M.holdTimer);
      if (pinch) {
        if (pts.size < 2) pinch = null;
        M.down = false; M.dragging = false; M.holding = false;
        return;
      }
      if (e.type === 'pointerup' && M.down && !M.dragging) {
        const p = this.lensActive() ? this.lensPos() : { x: e.clientX, y: e.clientY };
        this.click(p.x, p.y);
      }
      M.down = false; M.dragging = false; M.holding = false;
      document.body.classList.remove('dragging');
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.addEventListener('pointerleave', () => { if (!M.touch) M.inside = false; });
    // save and quiet the sound when the app goes to the background (phones)
    document.addEventListener('visibilitychange', () => {
      this.save();
      if (SFX.ctx) document.hidden ? SFX.ctx.suspend() : SFX.ctx.resume();
    });
    cv.addEventListener('wheel', e => {
      e.preventDefault();
      this.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015));
    }, { passive: false });
    window.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      this.keys[e.key.toLowerCase()] = true;
      if (e.code === 'Space') { e.preventDefault(); this.sense(); }
      if (e.key === 'm' || e.key === 'M') this.toggleLens();
      if (e.key === '+' || e.key === '=' || e.key === 'e') this.zoomAt(this.w / 2, this.h / 2, 1.2);
      if (e.key === '-' || e.key === 'q') this.zoomAt(this.w / 2, this.h / 2, 1 / 1.2);
    });
    window.addEventListener('keyup', e => { this.keys[e.key.toLowerCase()] = false; });
  },

  zoomAt(sx, sy, f) {
    const before = this.screenToWorld(sx, sy);
    this.cam.zoom = U.clamp(this.cam.zoom * f, 0.6, 2.8);
    const after = this.screenToWorld(sx, sy);
    this.cam.cx += before.x - after.x;
    this.cam.cy += before.y - after.y;
  },

  toggleLens() {
    if (!this.lv('lens')) return;
    this.s.settings.lens = !this.s.settings.lens;
    UI.toast(this.s.settings.lens ? 'Magnifier on' : 'Magnifier off');
  },

  // Find the lucky clover under the cursor (the magnifier makes this generous).
  click(sx, sy) {
    if (!this.started) return;
    this.s.stats.clicks++;
    let p = this.screenToWorld(sx, sy);
    const lensOn = this.lensActive();
    if (lensOn) {
      // through the lens, the world is magnified around the mouse
      const mag = 1.8, lp = this.lensPos();
      p = this.screenToWorld(lp.x + (sx - lp.x) / mag, lp.y + (sy - lp.y) / mag);
    }
    const effZoom = this.cam.zoom * (lensOn ? 1.8 : 1);
    const reach = this.lv('reach') * 4 + 5 / effZoom;
    let best = null, bd = Infinity, touchedAny = false;
    this.field.query(p.x, p.y, 40, c => {
      const d = Math.sqrt(U.dist2(c.x, c.y, p.x, p.y));
      if (d < 13 * c.s) touchedAny = true;
      if (c.lucky && d < 11 * c.s + reach && d < bd) { bd = d; best = c; }
    });
    if (best) {
      if (this.t - this.streakT <= streakWindow(this.lv('streak')) && this.streak > 0) this.streak++;
      else this.streak = 1;
      this.streakT = this.t;
      this.s.stats.bestStreak = Math.max(this.s.stats.bestStreak, this.streak);
      this.collect(best, null);
    } else if (touchedAny) {
      this.s.stats.misses++;
      if (this.streak > 1) UI.toast('Streak lost!', 'bad');
      this.streak = 0;
      SFX.miss();
      for (let i = 0; i < 4; i++) this.particles.push({
        x: p.x, y: p.y, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60,
        life: 0.5, max: 0.5, kind: 'leaf', color: '#6c9a3c', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10,
      });
    }
  },

  collect(c, critter) {
    const info = c.lucky;
    if (!info) return;
    let v = this.cloverValue(info);
    if (!critter) v *= this.streakMult();
    this.addLuck(v);
    this.s.stats.found++;
    if (critter) { this.s.stats.critterFound++; this.critterLog.push({ t: this.t, v }); }
    const key = info.leaves + '_' + info.mod;
    const firstTime = !this.s.book[key];
    this.s.book[key] = (this.s.book[key] || 0) + 1;
    // feedback
    const big = info.leaves > 4 || info.mod !== 'normal';
    const col = info.mod === 'golden' ? '#ffd54a' : info.mod === 'shiny' ? '#aef7ff' : '#c8ff8a';
    const n = critter ? 6 : 14 + (big ? 20 : 0);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 30 + Math.random() * (big ? 160 : 90);
      this.particles.push({ x: c.x, y: c.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20,
        life: 0.9, max: 0.9, kind: Math.random() < 0.5 ? 'leaf' : 'spark', color: col, rot: a, vr: (Math.random() - 0.5) * 12 });
    }
    const label = (MODIFIERS[info.mod].name ? MODIFIERS[info.mod].name + ' ' : '') + (info.leaves > 4 ? info.leaves + '-leaf! ' : '');
    this.floaters.push({ x: c.x, y: c.y - 8, text: label + '+' + U.fmt(v), life: big ? 2 : 1.3, max: big ? 2 : 1.3,
      color: col, big, small: !!critter });
    if (!critter || this.onScreen(c.x, c.y)) SFX.find(info.leaves - 4, info.mod, critter ? 0 : this.streak);
    if (firstTime) UI.discovery(info);
    this.pings = this.pings.filter(p => p.c !== c);
    this.field.pick(c, this.viewRect());
    this.field.spawnLucky(this.rollLucky(), this.viewRect());
    UI.dirty = true;
  },

  addLuck(v) {
    this.s.luck += v; this.s.runLuck += v; this.s.stats.lifetimeLuck += v;
  },

  onScreen(x, y) { const r = this.viewRect(0); return x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1; },

  sense() {
    if (!this.lv('sense') || this.senseCD > 0 || !this.started) return;
    // nearest un-pinged lucky clover to the view centre
    let best = null, bd = Infinity;
    for (const c of this.field.lucky) {
      if (this.pings.some(p => p.c === c)) continue;
      const d = U.dist2(c.x, c.y, this.cam.cx, this.cam.cy);
      if (d < bd) { bd = d; best = c; }
    }
    if (!best) return;
    this.senseCD = senseCooldown(this.lv('sense'));
    this.pings.push({ c: best, t: 0 });
    SFX.ping();
  },

  lensActive() {
    const M = this.mouse;
    if (!this.lv('lens') || !this.s.settings.lens || M.dragging) return false;
    return M.touch ? !!M.holding : M.inside;
  },
  lensRadius() { return Math.min(lensRadius(this.lv('lens')), Math.min(this.w, this.h) * 0.3); },
  // where the lens is centred: on the cursor, or just above the finger on touch screens
  lensPos() {
    const M = this.mouse;
    if (!M.touch) return { x: M.x, y: M.y };
    const R = this.lensRadius();
    return { x: M.x, y: Math.max(R + 8, M.y - R - 40) };
  },

  // ---------- shop ----------
  buyUpgrade(id) {
    const u = UPGRADES.find(u => u.id === id), l = this.lv(id);
    if (l >= u.max) return;
    const c = this.cost(u, l);
    if (this.s.luck < c) { SFX.deny(); return; }
    this.s.luck -= c;
    this.s.upgrades[id] = l + 1;
    SFX.buy();
    if (id === 'soil') this.field.spawnLucky(this.rollLucky(), this.viewRect());
    if (id === 'lens' && l === 0) UI.toast(IS_TOUCH ? 'Magnifier ready! Press and hold on the field, then let go to pick.' : 'Magnifier ready! Hover over the field. Press M to toggle.', 'tip', 6000);
    if (id === 'sense' && l === 0) UI.toast(IS_TOUCH ? 'Clover Sense unlocked! Tap ✨ to ping.' : 'Clover Sense unlocked! Press Space to ping.', 'tip', 5000);
    UI.dirty = true;
  },

  buyCritter(id) {
    const T = CRITTERS.find(c => c.id === id), n = this.s.critters[id] || 0, c = this.cost(T, n);
    if (this.s.luck < c) { SFX.deny(); return; }
    this.s.luck -= c;
    this.s.critters[id] = n + 1;
    const cr = new Critter(T, this.field);
    // new critters appear near the camera so you see them arrive
    cr.x = U.clamp(this.cam.cx + (Math.random() - 0.5) * 200, 0, this.field.m.w);
    cr.y = U.clamp(this.cam.cy + (Math.random() - 0.5) * 200, 0, this.field.m.h);
    this.critters.push(cr);
    SFX.buy();
    UI.dirty = true;
  },

  unlockMeadow(id) {
    const m = MEADOWS.find(m => m.id === id);
    if (this.s.unlocked[id]) { if (this.s.meadow !== id) { this.enterMeadow(id); UI.dirty = true; } return; }
    if (this.s.luck < m.cost) { SFX.deny(); return; }
    this.s.luck -= m.cost;
    this.s.unlocked[id] = true;
    SFX.fanfare();
    this.enterMeadow(id);
    UI.banner(m.name, m.desc);
    UI.dirty = true;
  },

  replant() {
    const gain = seedsFor(this.s.runLuck);
    if (this.s.runLuck < REPLANT_MIN || gain < 1) return;
    const keep = this.s;
    const s = freshState();
    s.seeds = keep.seeds + gain;
    s.prestiges = keep.prestiges + 1;
    s.book = keep.book; s.achievements = keep.achievements; s.stats = keep.stats; s.settings = keep.settings;
    this.s = s;
    this.enterMeadow('backyard');
    SFX.fanfare();
    UI.banner('A fresh start', `You gathered ${gain} Seed${gain > 1 ? 's' : ''}. Every clover is now worth more.`);
    this.save();
    UI.dirty = true;
  },

  // ---------- update ----------
  update(dt) {
    this.t += dt;
    if (this.started) this.s.stats.playTime += dt;
    const k = this.keys, sp = 700 / this.cam.zoom * dt;
    if (k['w'] || k['arrowup']) this.cam.cy -= sp;
    if (k['s'] || k['arrowdown']) this.cam.cy += sp;
    if (k['a'] || k['arrowleft']) this.cam.cx -= sp;
    if (k['d'] || k['arrowright']) this.cam.cx += sp;
    const m = this.field.m, z = this.cam.zoom;
    const mx = Math.max(0, m.w / 2 - (this.w / 2 / z) + 120), my = Math.max(0, m.h / 2 - (this.h / 2 / z) + 120);
    this.cam.cx = U.clamp(this.cam.cx, m.w / 2 - mx, m.w / 2 + mx);
    this.cam.cy = U.clamp(this.cam.cy, m.h / 2 - my, m.h / 2 + my);

    // streak timeout
    if (this.streak > 0 && this.t - this.streakT > streakWindow(this.lv('streak'))) this.streak = 0;

    // sense
    if (this.senseCD > 0) this.senseCD = Math.max(0, this.senseCD - dt);
    if (this.lv('intuition') && this.senseCD === 0 && this.started) this.sense();
    for (const p of this.pings) p.t += dt;
    this.pings = this.pings.filter(p => p.t < 8 && p.c.lucky);

    for (const c of this.critters) c.update(dt, this);

    // keep the right number of lucky clovers
    while (this.field.lucky.size < this.luckyTarget()) if (!this.field.spawnLucky(this.rollLucky(), this.viewRect())) break;

    for (const p of this.particles) {
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; p.rot += p.vr * dt;
    }
    this.particles = this.particles.filter(p => p.life > 0);
    for (const f of this.floaters) { f.life -= dt; f.y -= 18 * dt; }
    this.floaters = this.floaters.filter(f => f.life > 0);
    for (const c of this.clouds) { c.x += 14 * c.sx * dt; if (c.x - c.r > m.w) c.x = -c.r; }

    // critter income rate (for offline progress)
    this.critterLog = this.critterLog.filter(e => this.t - e.t < 120);
    const span = Math.min(120, this.t);
    this.s.critterRate = span > 20 ? this.critterLog.reduce((a, e) => a + e.v, 0) / span : this.s.critterRate;

    // achievements (cheap, twice a second)
    this._achT = (this._achT || 0) - dt;
    if (this._achT <= 0) {
      this._achT = 0.5;
      for (const a of ACHIEVEMENTS) if (!this.s.achievements[a.id] && a.check(this.s)) {
        this.s.achievements[a.id] = Date.now();
        UI.achievement(a);
      }
    }
    UI.update(dt);
  },

  // ---------- render ----------
  render() {
    const ctx = this.ctx, d = this.dpr;
    const view = { cx: this.cam.cx, cy: this.cam.cy, zoom: this.cam.zoom * d, w: this.w * d, h: this.h * d };
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = this.field.m.night ? '#0b1714' : '#1e3318';
    ctx.fillRect(0, 0, view.w, view.h);

    const visibleLucky = [];
    const opts = { eyes: this.lv('eyes'), motion: this.s.settings.motion, visibleLucky };
    this.field.render(ctx, view, this.t, opts);
    this.drawWorldExtras(ctx, view, visibleLucky);

    // magnifier lens
    if (this.lensActive()) {
      const lp = this.lensPos();
      const R = this.lensRadius() * d, mx = lp.x * d, my = lp.y * d, mag = 1.8;
      const wp = this.screenToWorld(lp.x, lp.y);
      const lv = { cx: wp.x - (mx - view.w / 2) / (view.zoom * mag), cy: wp.y - (my - view.h / 2) / (view.zoom * mag),
        zoom: view.zoom * mag, w: view.w, h: view.h };
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.save();
      ctx.beginPath(); ctx.arc(mx, my, R, 0, Math.PI * 2); ctx.clip();
      this.field.render(ctx, lv, this.t, { eyes: opts.eyes, motion: opts.motion, clip: { x: mx - R, y: my - R, w: R * 2, h: R * 2 } });
      this.drawWorldExtras(ctx, lv, null, true);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const g = ctx.createRadialGradient(mx, my, R * 0.7, mx, my, R);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.18)');
      ctx.fillStyle = g; ctx.fillRect(mx - R, my - R, R * 2, R * 2);
      ctx.restore();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.beginPath(); ctx.arc(mx, my, R, 0, Math.PI * 2);
      ctx.lineWidth = 5 * d; ctx.strokeStyle = 'rgba(70,45,20,0.9)'; ctx.stroke();
      ctx.lineWidth = 2 * d; ctx.strokeStyle = 'rgba(255,230,170,0.8)'; ctx.stroke();
    }

    this.drawScreenOverlay(ctx, view);
  },

  drawWorldExtras(ctx, view, visibleLucky, inLens) {
    const z = view.zoom, ox = view.w / 2 - view.cx * z, oy = view.h / 2 - view.cy * z, t = this.t;
    ctx.setTransform(z, 0, 0, z, ox, oy);

    // twinkles on shiny / golden lucky clovers
    if (visibleLucky) for (const c of visibleLucky) {
      if (c.lucky.mod === 'normal') continue;
      const ph = (t * 1.3 + c.ph) % 3;
      if (ph < 0.6) {
        const a = Math.sin((ph / 0.6) * Math.PI), sz = 5 * a;
        ctx.save(); ctx.translate(c.x + 5, c.y - 5); ctx.rotate(t);
        ctx.fillStyle = c.lucky.mod === 'golden' ? `rgba(255,230,120,${a})` : `rgba(220,255,255,${a})`;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) { const r = i % 2 ? sz * 0.25 : sz; const an = (i / 8) * Math.PI * 2; ctx.lineTo(Math.cos(an) * r, Math.sin(an) * r); }
        ctx.fill(); ctx.restore();
      }
    }

    // critters
    for (const c of this.critters) c.draw(ctx);
    ctx.setTransform(z, 0, 0, z, ox, oy);

    // pings
    for (const p of this.pings) {
      for (let i = 0; i < 3; i++) {
        const tt = (p.t * 0.9 + i / 3) % 1;
        ctx.beginPath(); ctx.arc(p.c.x, p.c.y, 6 + tt * 60, 0, Math.PI * 2);
        ctx.lineWidth = 2.5 / (z / this.dpr); ctx.strokeStyle = `rgba(255,250,200,${(1 - tt) * 0.8 * Math.min(1, (8 - p.t))})`;
        ctx.stroke();
      }
    }

    // particles
    for (const p of this.particles) {
      const a = p.life / p.max;
      ctx.globalAlpha = a;
      if (p.kind === 'leaf') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.color; ctx.beginPath(); ctx.ellipse(0, 0, 3, 1.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      } else {
        ctx.fillStyle = '#fffbe0'; ctx.beginPath(); ctx.arc(p.x, p.y, 1.4 * a + 0.4, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    if (inLens) return;
    // cloud shadows
    const m = this.field.m;
    const vr = this.viewRect(0);
    for (const c of this.clouds) {
      if (c.x + c.r < vr.x0 || c.x - c.r > vr.x1 || c.y + c.r < vr.y0 || c.y - c.r > vr.y1) continue;
      const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r);
      const a = m.night ? 0.12 : 0.16;
      g.addColorStop(0, `rgba(10,25,20,${a})`); g.addColorStop(0.6, `rgba(10,25,20,${a * 0.6})`); g.addColorStop(1, 'rgba(10,25,20,0)');
      ctx.fillStyle = g; ctx.fillRect(c.x - c.r, c.y - c.r, c.r * 2, c.r * 2);
    }
    // field edge shadow
    ctx.lineWidth = 30; ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.strokeRect(-15, -15, m.w + 30, m.h + 30);

    // floating numbers
    ctx.textAlign = 'center';
    for (const f of this.floaters) {
      const a = Math.min(1, f.life / f.max * 2);
      const size = (f.big ? 22 : f.small ? 12 : 16) / (z / this.dpr);
      ctx.font = `800 ${size}px Nunito, "Segoe UI", sans-serif`;
      ctx.globalAlpha = a;
      ctx.lineWidth = size * 0.25; ctx.strokeStyle = 'rgba(20,40,10,0.85)'; ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  },

  drawScreenOverlay(ctx, view) {
    const d = this.dpr, t = this.t, m = this.field.m;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (m.night) {
      ctx.fillStyle = 'rgba(15,25,70,0.32)'; ctx.fillRect(0, 0, view.w, view.h);
    }
    // ambient motes: pollen by day, fireflies at night, sparkles in the fairy ring
    if (this.motes.length < 40) this.motes.push({ x: Math.random(), y: Math.random(), p: Math.random() * 10, s: 0.5 + Math.random() });
    for (const mo of this.motes) {
      mo.x += 0.004 * Math.sin(t * 0.3 + mo.p) / 60 + 0.00015; mo.y += 0.003 * Math.cos(t * 0.25 + mo.p) / 60;
      if (mo.x > 1.05) mo.x = -0.05;
      const x = mo.x * view.w, y = (mo.y % 1) * view.h;
      if (m.night || m.magic) {
        const a = 0.4 + 0.6 * Math.max(0, Math.sin(t * 1.5 + mo.p * 3));
        const r = 10 * mo.s * d;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        const col = m.magic ? '200,170,255' : '220,255,140';
        g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      } else {
        ctx.fillStyle = `rgba(255,250,220,${0.35 * mo.s})`;
        ctx.beginPath(); ctx.arc(x, y, 1.3 * mo.s * d, 0, Math.PI * 2); ctx.fill();
      }
    }
    // vignette
    const g = ctx.createRadialGradient(view.w / 2, view.h / 2, Math.min(view.w, view.h) * 0.45, view.w / 2, view.h / 2, Math.max(view.w, view.h) * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, m.night ? 'rgba(0,0,15,0.6)' : 'rgba(0,15,0,0.4)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, view.w, view.h);

    // arrows to off-screen pings
    for (const p of this.pings) {
      if (this.onScreen(p.c.x, p.c.y)) continue;
      const s = this.worldToScreen(p.c.x, p.c.y);
      const cx = this.w / 2, cy = this.h / 2, ang = Math.atan2(s.y - cy, s.x - cx);
      const pad = 60, rx = this.w / 2 - pad, ry = this.h / 2 - pad;
      const k = Math.min(rx / Math.abs(Math.cos(ang) || 1e-6), ry / Math.abs(Math.sin(ang) || 1e-6));
      const ax = (cx + Math.cos(ang) * k) * d, ay = (cy + Math.sin(ang) * k) * d;
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang);
      const pulse = 1 + Math.sin(t * 8) * 0.1;
      ctx.scale(d * pulse, d * pulse);
      ctx.fillStyle = 'rgba(255,248,200,0.95)'; ctx.strokeStyle = 'rgba(60,40,0,0.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-8, -12); ctx.lineTo(-3, 0); ctx.lineTo(-8, 12); ctx.closePath();
      ctx.fill(); ctx.stroke(); ctx.restore();
    }
  },

  // ---------- save / load ----------
  save() {
    if (!this.s) return;
    this.s.lastSave = Date.now();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.s)); } catch (e) { /* storage full / blocked */ }
  },
  load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { s = null; }
    const f = freshState();
    if (s && s.version === 1) {
      this.s = Object.assign(f, s);
      this.s.stats = Object.assign(freshState().stats, s.stats);
      this.s.settings = Object.assign(freshState().settings, s.settings);
      this.hadSave = true;
    } else this.s = f;
  },
  exportSave() { this.save(); return btoa(unescape(encodeURIComponent(JSON.stringify(this.s)))); },
  importSave(str) {
    const s = JSON.parse(decodeURIComponent(escape(atob(str.trim()))));
    if (!s || s.version !== 1) throw new Error('bad save');
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
    location.reload();
  },
  hardReset() { localStorage.removeItem(SAVE_KEY); this.s = null; location.reload(); },

  applyOffline() {
    if (!this.hadSave) return;
    const away = (Date.now() - this.s.lastSave) / 1000;
    if (away < 60 || this.s.critterRate <= 0) return;
    const l = this.lv('offline'), capped = Math.min(away, offlineCapH(l) * 3600);
    const gain = capped * this.s.critterRate * offlineEff(l);
    if (gain <= 0) return;
    this.addLuck(gain);
    UI.welcomeBack(away, gain);
  },
};

window.addEventListener('load', () => Game.init());
