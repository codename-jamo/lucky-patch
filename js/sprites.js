// ============================================================
//  SPRITES — every clover, flower and the grass texture is drawn
//  here with code, once, into little off-screen canvases.
//  To use real art later, replace these canvases with images.
// ============================================================

const SPR_RES = 3;      // sprite pixels per world pixel (sharp when zoomed)
const SPR_HALF = 26;    // half-size of a clover sprite in world pixels
const LEAF_LEN = 13;    // leaflet length in world pixels

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// A single heart-shaped clover leaflet pointing "up" from (0,0).
function leafPath(ctx, L, W) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-W * 0.55, -L * 0.2, -W * 1.05, -L * 0.75, -W * 0.62, -L * 1.0);
  ctx.bezierCurveTo(-W * 0.3, -L * 1.15, -W * 0.06, -L * 1.0, 0, -L * 0.84);
  ctx.bezierCurveTo(W * 0.06, -L * 1.0, W * 0.3, -L * 1.15, W * 0.62, -L * 1.0);
  ctx.bezierCurveTo(W * 1.05, -L * 0.75, W * 0.55, -L * 0.2, 0, 0);
  ctx.closePath();
}

function drawLeaf(ctx, angle, L, W, tone, opts = {}) {
  const [h, s, l] = tone;
  ctx.save();
  ctx.rotate(angle);
  leafPath(ctx, L, W);
  const g = ctx.createLinearGradient(0, 0, 0, -L);
  g.addColorStop(0, U.hsl(h, s, l - 10));
  g.addColorStop(0.55, U.hsl(h, s, l));
  g.addColorStop(1, U.hsl(h - 4, s - 4, l + 7));
  ctx.fillStyle = g;
  ctx.fill();
  // outline
  ctx.lineWidth = 0.55;
  ctx.strokeStyle = U.hsl(h, s, l - 18, 0.7);
  ctx.stroke();
  // pale chevron watermark that real white clover has
  ctx.save();
  leafPath(ctx, L, W);
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(-W * 0.7, -L * 0.72);
  ctx.quadraticCurveTo(0, -L * 0.38, W * 0.7, -L * 0.72);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = U.hsl(h - 10, s - 20, Math.min(92, l + 30), opts.night ? 0.25 : 0.42);
  ctx.stroke();
  ctx.restore();
  // mid vein
  ctx.beginPath();
  ctx.moveTo(0, -0.5);
  ctx.lineTo(0, -L * 0.8);
  ctx.lineWidth = 0.45;
  ctx.strokeStyle = U.hsl(h, s, l - 16, 0.45);
  ctx.stroke();
  // little highlight
  ctx.beginPath();
  ctx.ellipse(-W * 0.38, -L * 0.82, W * 0.18, L * 0.1, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fill();
  ctx.restore();
}

// Build one clover sprite.
// kind: 'normal' | 'split' | 'overlap'
function makeClover({ leaves, tone, seed, kind = 'normal', night = false }) {
  const r = U.rng(seed);
  const S = SPR_HALF * 2 * SPR_RES;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  ctx.translate(S / 2, S / 2);
  ctx.scale(SPR_RES, SPR_RES);

  const L = LEAF_LEN * (0.95 + r() * 0.1);
  const W = L * (leaves <= 4 ? 0.64 : 0.64 * Math.pow(4 / leaves, 0.85));

  // soft drop shadow
  ctx.save();
  ctx.filter = 'blur(2.5px)';
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(2, 3, L * 1.05, L * 0.95, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // stem peeking out
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(L * 0.2, L * 0.6, L * 0.55, L * 1.05);
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = U.hsl(tone[0], tone[1] - 10, tone[2] - 12);
  ctx.stroke();

  const start = r() * Math.PI * 2;
  const step = (Math.PI * 2) / (kind === 'normal' ? leaves : 3);

  // a stray leaflet from a neighbour, tucked into a gap (drawn underneath)
  if (kind === 'overlap') {
    const a = start + step * 0.5;
    ctx.save();
    ctx.translate(Math.sin(a) * L * 1.75, -Math.cos(a) * L * 1.75);
    drawLeaf(ctx, a + Math.PI + (r() - 0.5) * 0.3, L * 0.95, W * 0.95,
      [tone[0] + 4, tone[1], tone[2] - 3], { night });
    ctx.restore();
  }

  const n = kind === 'normal' ? leaves : 3;
  for (let i = 0; i < n; i++) {
    const a = start + step * i + (r() - 0.5) * 0.16;
    const len = L * (0.93 + r() * 0.12);
    if (kind === 'split' && i === 0) {
      // one leaflet torn into two narrow halves: reads like "four" at a glance
      drawLeaf(ctx, a - 0.3, len * 0.96, W * 0.52, tone, { night });
      drawLeaf(ctx, a + 0.3, len * 0.96, W * 0.52, tone, { night });
    } else {
      drawLeaf(ctx, a, len, W, tone, { night });
    }
  }
  // centre
  ctx.beginPath();
  ctx.arc(0, 0, 1.1, 0, Math.PI * 2);
  ctx.fillStyle = U.hsl(tone[0], tone[1], tone[2] - 14);
  ctx.fill();
  return withMips(c);
}

// Pre-shrunk copies (½ and ¼ size). Drawing a small copy is much faster
// than squashing the big one every frame when zoomed out.
function withMips(c) {
  const half = makeCanvas(c.width / 2, c.height / 2), q = makeCanvas(c.width / 4, c.height / 4);
  let g = half.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, half.width, half.height);
  g = q.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(half, 0, 0, q.width, q.height);
  c.mips = [c, half, q];
  return c;
}

function makeFlower(color, seed) {
  const r = U.rng(seed);
  const S = 16 * 2 * SPR_RES;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  ctx.translate(S / 2, S / 2);
  ctx.scale(SPR_RES, SPR_RES);
  const petals = 6 + Math.floor(r() * 5);
  ctx.save();
  ctx.filter = 'blur(1.5px)';
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.arc(1.5, 2, 7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  for (let i = 0; i < petals; i++) {
    ctx.save();
    ctx.rotate((i / petals) * Math.PI * 2);
    ctx.beginPath();
    ctx.ellipse(0, -4.2, 1.8, 4, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 0.4;
    ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
  ctx.fillStyle = '#f2b51b'; ctx.fill();
  return c;
}

function makeMushroom(seed) {
  const r = U.rng(seed);
  const S = 16 * 2 * SPR_RES;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  ctx.translate(S / 2, S / 2);
  ctx.scale(SPR_RES, SPR_RES);
  const rad = 6 + r() * 3;
  ctx.save();
  ctx.filter = 'blur(2px)';
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.arc(2, 2.5, rad, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  const g = ctx.createRadialGradient(-2, -2, 1, 0, 0, rad);
  const hue = r() < 0.5 ? 345 : 280;
  g.addColorStop(0, U.hsl(hue, 70, 70));
  g.addColorStop(1, U.hsl(hue, 60, 42));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 5; i++) {
    const a = r() * Math.PI * 2, d = r() * rad * 0.7;
    ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 0.8 + r() * 0.9, 0, Math.PI * 2); ctx.fill();
  }
  return c;
}

// Repeating ground texture (soil + grass blades) for a meadow.
function makeGround(m) {
  const S = 256;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  const r = U.rng(m.seed * 7);
  ctx.fillStyle = m.ground[2];
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 900; i++) {
    const x = r() * S, y = r() * S;
    const len = 4 + r() * 9, a = -Math.PI / 2 + (r() - 0.5) * 1.2;
    ctx.strokeStyle = m.ground[r() < 0.5 ? 0 : 1];
    ctx.globalAlpha = 0.5 + r() * 0.5;
    ctx.lineWidth = 0.8 + r() * 1.2;
    for (const ox of [0, -S, S]) for (const oy of [0, -S, S]) {
      ctx.beginPath();
      ctx.moveTo(x + ox, y + oy);
      ctx.lineTo(x + ox + Math.cos(a) * len, y + oy + Math.sin(a) * len);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  return c;
}

// Full sprite set for one meadow.
function buildSpriteSet(m) {
  const set = { normal: [], lucky: {}, golden: {}, split: [], overlap: [], flowers: [], mushrooms: [] };
  let seed = m.seed * 1000;
  m.leaves.forEach((tone, ti) => {
    for (let j = 0; j < 4; j++) set.normal.push(makeClover({ leaves: 3, tone, seed: seed++, night: m.night }));
    set.split.push(makeClover({ leaves: 3, tone, seed: seed++, kind: 'split', night: m.night }));
    set.overlap.push(makeClover({ leaves: 3, tone, seed: seed++, kind: 'overlap', night: m.night }));
  });
  for (const n of BOOK_LEAVES) {
    set.lucky[n] = m.leaves.map(tone => makeClover({ leaves: n, tone, seed: seed++, night: m.night }));
    set.golden[n] = makeClover({ leaves: n, tone: [46, 88, 54], seed: seed++ });
  }
  m.flowers.forEach((col, i) => { for (let k = 0; k < 2; k++) set.flowers.push(makeFlower(col, seed++)); });
  if (m.magic) for (let k = 0; k < 4; k++) set.mushrooms.push(makeMushroom(seed++));
  set.ground = makeGround(m);
  return set;
}

// Icons for the Clover Book (data URLs, cached).
const _iconCache = {};
function cloverIcon(leaves, mod) {
  const key = leaves + mod;
  if (_iconCache[key]) return _iconCache[key];
  const tone = mod === 'golden' ? [46, 88, 54] : mod === 'shiny' ? [150, 60, 48] : [118, 52, 40];
  const c = makeClover({ leaves, tone, seed: 77 + leaves });
  return (_iconCache[key] = c.toDataURL());
}
