// ============================================================
//  CRITTERS — little helpers that wander the field and pick
//  lucky clovers they sense nearby.
// ============================================================

class Critter {
  constructor(type, field) {
    this.type = type;
    this.x = Math.random() * field.m.w;
    this.y = Math.random() * field.m.h;
    this.angle = Math.random() * Math.PI * 2;
    this.tx = this.x; this.ty = this.y;
    this.target = null;   // lucky clover we're heading for
    this.pause = Math.random();
    this.scanT = Math.random() * 0.3;
    this.anim = Math.random() * 10;
    this.newWander(field);
  }

  newWander(field) {
    const m = field.m;
    if (Math.random() < 0.3) { this.tx = Math.random() * m.w; this.ty = Math.random() * m.h; }
    else {
      this.tx = U.clamp(this.x + (Math.random() - 0.5) * 600, 10, m.w - 10);
      this.ty = U.clamp(this.y + (Math.random() - 0.5) * 600, 10, m.h - 10);
    }
  }

  update(dt, game) {
    const field = game.field, T = this.type;
    const speed = T.speed * game.critterSpeedMult();
    const sense = T.sense * game.critterSenseMult();
    this.anim += dt;

    if (this.target && (!this.target.lucky || this.target.claim !== this)) this.target = null;

    if (this.pause > 0) {
      this.pause -= dt;
      if (this.pause <= 0 && this.target) {
        game.collect(this.target, this);
        this.target = null;
        this.newWander(field);
      }
      return;
    }

    // look for lucky clovers
    this.scanT -= dt;
    if (!this.target && this.scanT <= 0) {
      this.scanT = 0.3;
      let best = null, bd = sense * sense;
      for (const c of field.lucky) {
        if (c.claim) continue;
        const d = U.dist2(c.x, c.y, this.x, this.y);
        if (d < bd) { bd = d; best = c; }
      }
      if (best) { best.claim = this; this.target = best; }
    }

    const tx = this.target ? this.target.x : this.tx, ty = this.target ? this.target.y : this.ty;
    const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
    if (d < 4) {
      if (this.target) this.pause = T.pause;
      else { this.newWander(field); this.pause = Math.random() * 0.8; }
      return;
    }
    let want = Math.atan2(dy, dx);
    if (T.fly) want += Math.sin(this.anim * 3) * 0.6;
    let diff = ((want - this.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    this.angle += U.clamp(diff, -6 * dt, 6 * dt);
    let v = speed;
    if (T.hop) { const s = Math.sin(this.anim * 7); v *= s > 0 ? s * 3.2 : 0; }
    const step = Math.min(v * dt, d);
    this.x += Math.cos(this.angle) * step;
    this.y += Math.sin(this.angle) * step;
  }

  draw(ctx) {
    const T = this.type;
    ctx.save();
    ctx.translate(this.x, this.y);
    if (T.id === 'ladybug') drawLadybug(ctx, this);
    else if (T.id === 'bunny') drawBunny(ctx, this);
    else if (T.id === 'bee') drawBee(ctx, this);
    ctx.restore();
  }
}

function shadow(ctx, rx, ry, oy = 2, a = 0.3) {
  ctx.fillStyle = `rgba(0,0,0,${a})`;
  ctx.beginPath(); ctx.ellipse(1.5, oy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}

function drawLadybug(ctx, c) {
  shadow(ctx, 6, 5);
  ctx.rotate(c.angle + Math.PI / 2);
  ctx.fillStyle = '#1b1b1b';
  ctx.beginPath(); ctx.arc(0, -5, 2.8, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createRadialGradient(-1.5, -2, 0.5, 0, 0, 6);
  g.addColorStop(0, '#ff6b5b'); g.addColorStop(1, '#c8191b');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(0, 0.5, 5, 5.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1b1b1b'; ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(0, 6); ctx.stroke();
  ctx.fillStyle = '#1b1b1b';
  for (const [x, y] of [[-2.4, -1], [2.4, -1], [-2.6, 2.6], [2.6, 2.6]]) { ctx.beginPath(); ctx.arc(x, y, 1, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.ellipse(-2, -2.6, 1.2, 0.7, -0.5, 0, Math.PI * 2); ctx.fill();
}

function drawBunny(ctx, c) {
  const s = Math.sin(c.anim * 7), lift = c.pause > 0 ? 0 : Math.max(0, s) * 4;
  shadow(ctx, 9 - lift * 0.5, 6 - lift * 0.4, 3, 0.3);
  ctx.translate(0, -lift);
  ctx.rotate(c.angle + Math.PI / 2);
  // body
  const g = ctx.createRadialGradient(-2, -2, 1, 0, 2, 10);
  g.addColorStop(0, '#f1e6da'); g.addColorStop(1, '#b59b84');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(0, 3, 6.5, 8, 0, 0, Math.PI * 2); ctx.fill();
  // tail
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(0, 11, 2.6, 0, Math.PI * 2); ctx.fill();
  // head
  ctx.fillStyle = '#e8dccf';
  ctx.beginPath(); ctx.ellipse(0, -6, 4.6, 4.2, 0, 0, Math.PI * 2); ctx.fill();
  // ears
  const ear = c.pause > 0 ? Math.sin(c.anim * 14) * 0.15 : 0;
  for (const sd of [-1, 1]) {
    ctx.save(); ctx.translate(sd * 2, -8); ctx.rotate(sd * (0.25 + ear));
    ctx.fillStyle = '#e0d2c3';
    ctx.beginPath(); ctx.ellipse(0, -5, 1.6, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2b8c0';
    ctx.beginPath(); ctx.ellipse(0, -5, 0.7, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#2a1d18';
  ctx.beginPath(); ctx.arc(-2, -7, 0.8, 0, Math.PI * 2); ctx.arc(2, -7, 0.8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e08a9a';
  ctx.beginPath(); ctx.arc(0, -9.6, 0.9, 0, Math.PI * 2); ctx.fill();
}

function drawBee(ctx, c) {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(6, 10, 4, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(c.angle + Math.PI / 2);
  // wings
  const f = 0.6 + Math.abs(Math.sin(c.anim * 40)) * 0.4;
  ctx.fillStyle = 'rgba(230,245,255,0.75)';
  for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sd * 4, -1, 3.6 * f, 2.2, sd * 0.5, 0, Math.PI * 2); ctx.fill(); }
  const g = ctx.createLinearGradient(0, -5, 0, 5);
  g.addColorStop(0, '#ffd23f'); g.addColorStop(1, '#e8a200');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(0, 1, 3.4, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b2116';
  ctx.fillRect(-3.3, 0, 6.6, 1.2); ctx.fillRect(-3, 2.6, 6, 1.2);
  ctx.beginPath(); ctx.arc(0, -4.5, 2.2, 0, Math.PI * 2); ctx.fill();
}
