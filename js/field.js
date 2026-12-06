// ============================================================
//  FIELD — generates a meadow full of clovers, keeps track of
//  which ones are lucky, and draws the visible part each frame.
// ============================================================

const CELL = 64;          // spatial grid cell size (world px)
const CHUNK = 512;        // tile size for the zoomed-out cache (world px)
const CHUNK_SCALE = 1;    // tile resolution (screen px per world px)
const CHUNK_ZOOM = 1.0;   // below this zoom (screen px per world px) tiles are used

class Field {
  constructor(meadow) {
    this.m = meadow;
    this.spr = buildSpriteSet(meadow);
    this.cols = Math.ceil(meadow.w / CELL);
    this.rows = Math.ceil(meadow.h / CELL);
    this.grid = Array.from({ length: this.cols * this.rows }, () => []);
    this.clovers = [];
    this.lucky = new Set();
    this.decor = [];
    this.rand = U.rng(meadow.seed * 31 + Date.now() % 100000);
    this.generate();
    this.glow = this.makeGlow();
  }

  makeGlow() {
    const c = makeCanvas(64, 64), g = c.getContext('2d');
    const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, 'rgba(255,255,190,1)');
    rg.addColorStop(1, 'rgba(255,255,190,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
    return c;
  }

  cellIndex(x, y) {
    const cx = U.clamp((x / CELL) | 0, 0, this.cols - 1);
    const cy = U.clamp((y / CELL) | 0, 0, this.rows - 1);
    return cy * this.cols + cx;
  }

  generate() {
    const m = this.m, r = U.rng(m.seed);
    // a few overlapping sine waves = cheap "noise" for clumps and bare patches
    const waves = Array.from({ length: 5 }, () => ({
      fx: 0.002 + r() * 0.006, fy: 0.002 + r() * 0.006, p: r() * 10, a: 0.5 + r(),
    }));
    const noise = (x, y) => waves.reduce((s, w) => s + Math.sin(x * w.fx + w.p) * Math.cos(y * w.fy - w.p) * w.a, 0) / 3;
    const sp = m.spacing;
    for (let y = 8; y < m.h - 8; y += sp * 0.82) {
      for (let x = 8; x < m.w - 8; x += sp) {
        const n = noise(x, y);
        if (n < -0.42 && r() < 0.85) continue; // bare patch
        const px = U.clamp(x + (r() - 0.5) * sp * 1.1, 6, m.w - 6);
        const py = U.clamp(y + (r() - 0.5) * sp * 1.1, 6, m.h - 6);
        this.addClover(px, py, r, n);
        if (n > 0.35 && r() < 0.5) this.addClover(px + (r() - 0.5) * sp, py + (r() - 0.5) * sp, r, n); // thick clump
      }
    }
    // flowers & mushrooms
    const count = (m.w * m.h * m.flowerRate) / 400;
    for (let i = 0; i < count; i++) {
      this.decor.push({ x: r() * m.w, y: r() * m.h, rot: r() * 6.28, s: 0.7 + r() * 0.5,
        img: this.spr.flowers[(r() * this.spr.flowers.length) | 0] });
    }
    if (m.magic) {
      // mushroom fairy rings
      for (let k = 0; k < 14; k++) {
        const cx = 200 + r() * (m.w - 400), cy = 200 + r() * (m.h - 400), rad = 60 + r() * 90;
        const n = 10 + ((r() * 10) | 0);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + r() * 0.2;
          this.decor.push({ x: cx + Math.cos(a) * rad, y: cy + Math.sin(a) * rad, rot: r() * 6.28, s: 0.8 + r() * 0.5,
            img: this.spr.mushrooms[(r() * this.spr.mushrooms.length) | 0] });
        }
      }
    }
    this.markCovered();
  }

  // clovers hidden under flowers/mushrooms never become lucky (that would be unfair)
  markCovered() {
    for (const d of this.decor) this.query(d.x, d.y, 16, c => {
      if (U.dist2(c.x, c.y, d.x, d.y) < 196) c.covered = true;
    });
  }

  addClover(x, y, r, n) {
    const m = this.m;
    const tone = (r() * m.leaves.length) | 0;
    const c = {
      x, y, rot: r() * Math.PI * 2, s: 0.8 + r() * 0.4 + Math.max(0, n) * 0.15, ph: r() * 6.28,
      tone, kind: 'n', lucky: null, claim: null, img: null,
    };
    const d = r();
    if (d < m.decoy) { c.kind = d < m.decoy / 2 ? 'split' : 'overlap'; c.img = this.spr[c.kind][tone]; }
    else c.img = this.spr.normal[tone * 4 + ((r() * 4) | 0)];
    this.clovers.push(c);
    this.grid[this.cellIndex(x, y)].push(c);
  }

  moveClover(c, x, y) {
    const from = this.grid[this.cellIndex(c.x, c.y)];
    const i = from.indexOf(c);
    if (i >= 0) from.splice(i, 1);
    this.invalidate(c.x, c.y);
    c.x = x; c.y = y;
    this.invalidate(x, y);
    this.grid[this.cellIndex(x, y)].push(c);
  }

  inRect(x, y, rect) {
    return rect && x > rect.x0 && x < rect.x1 && y > rect.y0 && y < rect.y1;
  }

  // Turn a random ordinary clover (outside `avoid` rect) into a lucky one.
  spawnLucky(info, avoid) {
    for (let tries = 0; tries < 200; tries++) {
      const c = this.clovers[(this.rand() * this.clovers.length) | 0];
      if (c.kind !== 'n' || c.lucky || c.covered) continue;
      if (tries < 150 && this.inRect(c.x, c.y, avoid)) continue;
      this.setLucky(c, info);
      return c;
    }
    return null;
  }

  setLucky(c, info) {
    c.lucky = info;
    c.claim = null;
    c.s = Math.max(c.s, 1.0);
    // draw it last in its cell so neighbours don't completely bury it
    const cell = this.grid[this.cellIndex(c.x, c.y)];
    const i = cell.indexOf(c);
    if (i >= 0) { cell.splice(i, 1); cell.push(c); }
    this.invalidate(c.x, c.y);
    c.img = info.mod === 'golden' ? this.spr.golden[info.leaves] : this.spr.lucky[info.leaves][c.tone];
    this.lucky.add(c);
  }

  // Picked: the clover becomes an ordinary 3-leaf somewhere off-screen.
  pick(c, avoid) {
    this.lucky.delete(c);
    c.lucky = null; c.claim = null;
    c.img = this.spr.normal[c.tone * 4 + ((this.rand() * 4) | 0)];
    let x, y, tries = 0;
    do {
      x = 10 + this.rand() * (this.m.w - 20);
      y = 10 + this.rand() * (this.m.h - 20);
    } while (this.inRect(x, y, avoid) && ++tries < 30);
    this.moveClover(c, x, y);
  }

  // All clovers in cells touching the circle.
  query(x, y, rad, fn) {
    const c0 = U.clamp(((x - rad) / CELL) | 0, 0, this.cols - 1), c1 = U.clamp(((x + rad) / CELL) | 0, 0, this.cols - 1);
    const r0 = U.clamp(((y - rad) / CELL) | 0, 0, this.rows - 1), r1 = U.clamp(((y + rad) / CELL) | 0, 0, this.rows - 1);
    for (let ry = r0; ry <= r1; ry++)
      for (let cx = c0; cx <= c1; cx++)
        for (const c of this.grid[ry * this.cols + cx]) fn(c);
  }

  sway(c, t, motion) {
    if (!motion) return c.rot;
    const gust = Math.sin(t * 0.8 - (c.x + c.y * 0.5) * 0.003);
    const g = gust > 0 ? gust * gust * 2.4 : 0;
    return c.rot + this.m.sway * (Math.sin(t * 1.7 + c.ph) * 0.6 + g);
  }

  // ---------- tile cache for zoomed-out views ----------
  // When zoomed out, thousands of clovers are on screen. Instead of drawing each one
  // every frame, we pre-draw big 512px tiles once and redraw a tile only when a clover in it changes.
  invalidate(x, y) {
    if (!this.chunks) return;
    const p = SPR_HALF + 2;
    for (const [px, py] of [[x - p, y - p], [x + p, y - p], [x - p, y + p], [x + p, y + p]]) {
      this.chunks.delete(((px / CHUNK) | 0) + ',' + ((py / CHUNK) | 0));
    }
  }

  bakeChunk(ci, cj) {
    const S = CHUNK_SCALE, size = Math.ceil(CHUNK * S);
    const cv = this.chunkPool.pop() || makeCanvas(size, size);
    const g = cv.getContext('2d');
    const x0 = ci * CHUNK, y0 = cj * CHUNK, x1 = x0 + CHUNK, y1 = y0 + CHUNK;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, size, size);
    g.setTransform(S, 0, 0, S, -x0 * S, -y0 * S);
    g.fillStyle = g.createPattern(this.spr.ground, 'repeat');
    g.fillRect(x0, y0, Math.min(CHUNK, this.m.w - x0), Math.min(CHUNK, this.m.h - y0));
    const lvl = 1, res = SPR_RES / 2, half = SPR_HALF * res, base = S / res;
    const c0 = U.clamp(((x0 - SPR_HALF) / CELL) | 0, 0, this.cols - 1), c1 = U.clamp(((x1 + SPR_HALF) / CELL) | 0, 0, this.cols - 1);
    const r0 = U.clamp(((y0 - SPR_HALF) / CELL) | 0, 0, this.rows - 1), r1 = U.clamp(((y1 + SPR_HALF) / CELL) | 0, 0, this.rows - 1);
    for (let ry = r0; ry <= r1; ry++) for (let cx = c0; cx <= c1; cx++) {
      for (const c of this.grid[ry * this.cols + cx]) {
        if (c.x < x0 - SPR_HALF || c.x > x1 + SPR_HALF || c.y < y0 - SPR_HALF || c.y > y1 + SPR_HALF) continue;
        const k = c.s * base, co = Math.cos(c.rot) * k, si = Math.sin(c.rot) * k;
        g.setTransform(co, si, -si, co, (c.x - x0) * S, (c.y - y0) * S);
        g.drawImage(c.img.mips[lvl], -half, -half);
      }
    }
    const fh = 16 * SPR_RES, fb = S / SPR_RES;
    for (const d of this.decor) {
      if (d.x < x0 - 20 || d.x > x1 + 20 || d.y < y0 - 20 || d.y > y1 + 20) continue;
      const k = d.s * fb, co = Math.cos(d.rot) * k, si = Math.sin(d.rot) * k;
      g.setTransform(co, si, -si, co, (d.x - x0) * S, (d.y - y0) * S);
      g.drawImage(d.img, -fh, -fh);
    }
    return cv;
  }

  renderChunks(ctx, view, opts) {
    const { cx, cy, zoom, w, h } = view;
    if (!this.chunks) { this.chunks = new Map(); this.chunkPool = []; }
    const ox = w / 2 - cx * zoom, oy = h / 2 - cy * zoom;
    const i0 = Math.max(0, Math.floor(-ox / zoom / CHUNK)), i1 = Math.min(Math.ceil(this.m.w / CHUNK) - 1, Math.floor((w - ox) / zoom / CHUNK));
    const j0 = Math.max(0, Math.floor(-oy / zoom / CHUNK)), j1 = Math.min(Math.ceil(this.m.h / CHUNK) - 1, Math.floor((h - oy) / zoom / CHUNK));
    const sc = zoom / CHUNK_SCALE;
    ctx.setTransform(sc, 0, 0, sc, ox, oy);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const key = i + ',' + j;
      let cv = this.chunks.get(key);
      if (cv) this.chunks.delete(key); // refresh LRU order
      else cv = this.bakeChunk(i, j);
      this.chunks.set(key, cv);
      ctx.drawImage(cv, i * CHUNK * CHUNK_SCALE, j * CHUNK * CHUNK_SCALE);
    }
    while (this.chunks.size > 60) {
      const oldest = this.chunks.keys().next().value;
      this.chunkPool.push(this.chunks.get(oldest));
      this.chunks.delete(oldest);
    }
    // lucky-clover extras (glow, twinkles) still need to know which are on screen
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const glowA = opts.eyes * 0.035;
    for (const c of this.lucky) {
      const sx = c.x * zoom + ox, sy = c.y * zoom + oy;
      if (sx < -30 || sy < -30 || sx > w + 30 || sy > h + 30) continue;
      if (opts.visibleLucky) opts.visibleLucky.push(c);
      if (glowA > 0) {
        const gs = 34 * zoom * c.s;
        ctx.globalAlpha = glowA * 0.6;
        ctx.drawImage(this.glow, sx - gs / 2, sy - gs / 2, gs, gs);
        ctx.globalAlpha = 1;
      }
    }
  }

  // Draw the field. view = {cx, cy, zoom, w, h}. clip = optional screen rect to limit work.
  render(ctx, view, t, opts) {
    if (!opts.clip && view.zoom < CHUNK_ZOOM) return this.renderChunks(ctx, view, opts);
    const { cx, cy, zoom, w, h } = view;
    const clip = opts.clip || { x: 0, y: 0, w, h };
    const ox = w / 2 - cx * zoom, oy = h / 2 - cy * zoom;
    const wx0 = (clip.x - ox) / zoom - SPR_HALF, wy0 = (clip.y - oy) / zoom - SPR_HALF;
    const wx1 = (clip.x + clip.w - ox) / zoom + SPR_HALF, wy1 = (clip.y + clip.h - oy) / zoom + SPR_HALF;
    const m = this.m;

    // ground
    ctx.setTransform(zoom, 0, 0, zoom, ox, oy);
    if (!this.pattern) this.pattern = ctx.createPattern(this.spr.ground, 'repeat');
    ctx.fillStyle = this.pattern;
    const gx0 = Math.max(0, wx0), gy0 = Math.max(0, wy0);
    ctx.fillRect(gx0, gy0, Math.min(m.w, wx1) - gx0, Math.min(m.h, wy1) - gy0);

    const c0 = U.clamp((wx0 / CELL) | 0, 0, this.cols - 1), c1 = U.clamp((wx1 / CELL) | 0, 0, this.cols - 1);
    const r0 = U.clamp((wy0 / CELL) | 0, 0, this.rows - 1), r1 = U.clamp((wy1 / CELL) | 0, 0, this.rows - 1);
    // pick the sprite size closest to what's on screen
    const lvl = zoom > 1.6 ? 0 : zoom > 0.8 ? 1 : 2;
    const res = SPR_RES / (1 << lvl);
    const half = SPR_HALF * res;
    const base = zoom / res;
    const glowA = opts.eyes * 0.035;
    const visibleLucky = opts.visibleLucky;
    const motion = opts.motion;

    for (let ry = r0; ry <= r1; ry++) {
      for (let cx2 = c0; cx2 <= c1; cx2++) {
        const cell = this.grid[ry * this.cols + cx2];
        for (let i = 0; i < cell.length; i++) {
          const c = cell[i];
          const sx = c.x * zoom + ox, sy = c.y * zoom + oy;
          if (c.lucky) {
            if (visibleLucky) visibleLucky.push(c);
            if (glowA > 0) {
              const gs = 34 * zoom * c.s;
              ctx.setTransform(1, 0, 0, 1, 0, 0);
              ctx.globalAlpha = glowA;
              ctx.drawImage(this.glow, sx - gs / 2, sy - gs / 2, gs, gs);
              ctx.globalAlpha = 1;
            }
          }
          const a = this.sway(c, t, motion);
          const k = c.s * base;
          const co = Math.cos(a) * k, si = Math.sin(a) * k;
          ctx.setTransform(co, si, -si, co, sx, sy);
          ctx.drawImage(c.img.mips[lvl], -half, -half);
        }
      }
    }

    // flowers / mushrooms on top
    const fh = 16 * SPR_RES, fbase = zoom / SPR_RES;
    for (const d of this.decor) {
      if (d.x < wx0 || d.x > wx1 || d.y < wy0 || d.y > wy1) continue;
      const k = d.s * fbase;
      const a = d.rot + (motion ? Math.sin(t * 1.3 + d.x) * m.sway * 0.8 : 0);
      const co = Math.cos(a) * k, si = Math.sin(a) * k;
      ctx.setTransform(co, si, -si, co, d.x * zoom + ox, d.y * zoom + oy);
      ctx.drawImage(d.img, -fh, -fh);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
}
