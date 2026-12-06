// ============================================================
//  UI — the panels, buttons and pop-ups around the field.
// ============================================================

const $ = sel => document.querySelector(sel);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

const UI = {
  tab: 'shop', dirty: true, timer: 0, overPanel: false, sig: '', mmTimer: 0,

  init() {
    // title screen
    const logo = $('#title-clover');
    logo.src = cloverIcon(4, 'normal');
    $('#version').textContent = 'Test build ' + GAME_VERSION;
    $('#play-btn').textContent = Game.hadSave ? 'Continue' : 'Start hunting';
    $('#play-btn').onclick = () => {
      SFX.init();
      Game.started = true;
      $('#title').classList.add('hide');
      if (this.pending) { setTimeout(this.pending, 400); this.pending = null; }
      if (!Game.hadSave) setTimeout(() => this.toast('Look for clovers with <b>four</b> leaves. ' + (IS_TOUCH ? 'Tap' : 'Click') + ' to pick them!', 'tip', 7000), 600);
    };
    // tabs
    // phones: the panel is a bottom sheet that starts closed; tapping a tab opens it,
    // tapping the open tab again closes it
    if (IS_NARROW()) document.body.classList.add('panel-closed');
    if (IS_TOUCH) document.body.classList.add('touch');
    // Android back button: close the sheet / pop-up first (called by the app shell)
    window.androidBack = () => {
      if ($('#modal').classList.contains('show')) { $('#modal').classList.remove('show'); return true; }
      if (IS_NARROW() && !document.body.classList.contains('panel-closed')) { document.body.classList.add('panel-closed'); return true; }
      Game.save();
      return false;
    };
    document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => {
      if (IS_NARROW()) {
        const closed = document.body.classList.contains('panel-closed');
        if (!closed && this.tab === b.dataset.tab) { document.body.classList.add('panel-closed'); return; }
        document.body.classList.remove('panel-closed');
      }
      this.tab = b.dataset.tab; this.sig = ''; this.dirty = true;
      document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('active', x === b));
    });
    $('#sense-btn').onclick = () => Game.sense();
    $('#lens-btn').onclick = () => Game.toggleLens();
    $('#zin').onclick = () => Game.zoomAt(Game.w / 2, Game.h / 2, 1.25);
    $('#zout').onclick = () => Game.zoomAt(Game.w / 2, Game.h / 2, 0.8);
    $('#panel-toggle').onclick = () => document.body.classList.toggle('panel-closed');
    // minimap
    const mm = $('#minimap');
    const mmMove = e => {
      const r = mm.getBoundingClientRect(), m = Game.field.m;
      Game.cam.cx = (e.clientX - r.left) / r.width * m.w;
      Game.cam.cy = (e.clientY - r.top) / r.height * m.h;
    };
    mm.addEventListener('pointerdown', e => { mm.setPointerCapture(e.pointerId); mm._down = true; mmMove(e); });
    mm.addEventListener('pointermove', e => { if (mm._down) mmMove(e); });
    mm.addEventListener('pointerup', () => { mm._down = false; });
  },

  // ---------- per-frame ----------
  update(dt) {
    const s = Game.s;
    // HUD (every frame, cheap)
    $('#luck').textContent = U.fmt(s.luck);
    this.timer -= dt;
    if (this.timer <= 0 || this.dirty) {
      this.timer = 0.2;
      $('#mult').textContent = '×' + U.fmt(Game.valueMult()) + ' per clover';
      $('#rate').textContent = Game.critters.length ? `🐾 ~${U.fmt(s.critterRate)}/s from critters` : '';
      $('#meadow-name').textContent = Game.meadow().name;
      this.renderTab();
      this.dirty = false;
    }
    // streak
    const sw = streakWindow(Game.lv('streak'));
    const st = $('#streak');
    if (Game.streak > 1) {
      st.classList.add('show');
      $('#streak-text').textContent = `🔥 ${Game.streak} streak · ×${Game.streakMult().toFixed(1)}`;
      $('#streak-bar').style.width = (100 * Math.max(0, 1 - (Game.t - Game.streakT) / sw)) + '%';
    } else st.classList.remove('show');
    // action bar
    const sb = $('#sense-btn');
    sb.classList.toggle('locked', !Game.lv('sense'));
    const cd = Game.lv('sense') ? Game.senseCD / senseCooldown(Game.lv('sense')) : 1;
    sb.style.setProperty('--cd', (cd * 360) + 'deg');
    sb.classList.toggle('ready', Game.lv('sense') > 0 && Game.senseCD === 0);
    const lb = $('#lens-btn');
    lb.classList.toggle('locked', !Game.lv('lens'));
    lb.classList.toggle('on', Game.lv('lens') > 0 && s.settings.lens);
    document.body.classList.toggle('lens-cursor', Game.lensActive());
    // minimap
    this.mmTimer -= dt;
    if (this.mmTimer <= 0) { this.mmTimer = 0.1; this.drawMinimap(); }
  },

  drawMinimap() {
    const cv = $('#minimap'), m = Game.field.m, W = cv.clientWidth || 200, H = Math.round(W * m.h / m.w);
    if (cv.width !== W * 2 || cv.height !== H * 2) { cv.width = W * 2; cv.height = H * 2; cv.style.height = H + 'px'; this._mmBg = null; }
    const ctx = cv.getContext('2d'), sx = cv.width / m.w, sy = cv.height / m.h;
    if (!this._mmBg || this._mmBg.m !== m) {
      const bg = makeCanvas(cv.width, cv.height), g = bg.getContext('2d');
      g.fillStyle = m.ground[1]; g.fillRect(0, 0, bg.width, bg.height);
      g.fillStyle = U.hsl(...m.leaves[0]);
      for (let i = 0; i < Game.field.clovers.length; i += 7) { const c = Game.field.clovers[i]; g.fillRect(c.x * sx, c.y * sy, 1.2, 1.2); }
      g.fillStyle = m.flowers[0];
      for (const d of Game.field.decor) g.fillRect(d.x * sx, d.y * sy, 1.5, 1.5);
      this._mmBg = bg; bg.m = m;
    }
    ctx.drawImage(this._mmBg, 0, 0);
    const col = { ladybug: '#ff5040', bunny: '#f3e6d8', bee: '#ffd23f' };
    for (const c of Game.critters) { ctx.fillStyle = col[c.type.id]; ctx.fillRect(c.x * sx - 2, c.y * sy - 2, 4, 4); }
    for (const p of Game.pings) {
      ctx.fillStyle = '#fff8c0'; ctx.beginPath(); ctx.arc(p.c.x * sx, p.c.y * sy, 4 + Math.sin(Game.t * 8) * 1.5, 0, 7); ctx.fill();
    }
    const r = Game.viewRect(0);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2;
    ctx.strokeRect(r.x0 * sx, r.y0 * sy, (r.x1 - r.x0) * sx, (r.y1 - r.y0) * sy);
  },

  // ---------- tabs ----------
  renderTab() {
    const body = $('#tab-body');
    const fn = this['tab_' + this.tab];
    const { sig, build, refresh } = fn.call(this);
    if (sig !== this.sig) { this.sig = sig; body.innerHTML = ''; build(body); }
    refresh(body);
  },

  costButton(cost, label) {
    const ok = Game.s.luck >= cost;
    return `<span class="cost ${ok ? 'ok' : ''}">🍀 ${U.fmt(cost)}</span>`;
  },

  tab_shop() {
    const s = Game.s;
    const vis = []; let teaser = null;
    for (const u of UPGRADES) {
      const l = Game.lv(u.id);
      const reqOk = !u.req || Game.lv(u.req) > 0;
      if (reqOk && (l > 0 || s.runLuck >= u.base * 0.4 || s.prestiges > 0)) vis.push(u);
      else if (!teaser) teaser = u;
    }
    return {
      sig: 'shop:' + vis.map(u => u.id).join(',') + (teaser ? '|' + teaser.id : ''),
      build: body => {
        for (const u of vis) {
          const b = el('button', 'item', `<div class="ic">${u.icon}</div><div class="mid"><div class="nm">${u.name} <span class="lvl"></span></div><div class="ds"></div></div><div class="rt"></div>`);
          b.dataset.id = u.id;
          b.onclick = () => Game.buyUpgrade(u.id);
          body.appendChild(b);
        }
        if (teaser) body.appendChild(el('div', 'item teaser', `<div class="ic">❔</div><div class="mid"><div class="nm">???</div><div class="ds">Keep hunting to reveal more upgrades.</div></div>`));
      },
      refresh: body => body.querySelectorAll('.item[data-id]').forEach(b => {
        const u = UPGRADES.find(x => x.id === b.dataset.id), l = Game.lv(u.id), max = l >= u.max;
        b.querySelector('.lvl').textContent = u.max > 1 ? `Lv ${l}${u.max < 100 ? '/' + u.max : ''}` : (l ? '✓' : '');
        b.querySelector('.ds').textContent = u.desc(l);
        const c = Game.cost(u, l);
        b.querySelector('.rt').innerHTML = max ? '<span class="cost max">MAX</span>' : this.costButton(c);
        b.classList.toggle('afford', !max && s.luck >= c);
        b.classList.toggle('maxed', max);
      }),
    };
  },

  tab_critters() {
    const s = Game.s;
    const vis = CRITTERS.filter((c, i) => i === 0 || (s.critters[CRITTERS[i - 1].id] || 0) > 0 || (s.critters[c.id] || 0) > 0 || s.runLuck >= c.base * 0.5);
    return {
      sig: 'cr:' + vis.map(c => c.id).join(','),
      build: body => {
        body.appendChild(el('p', 'hint', 'Critters roam the meadow and pick lucky clovers they sense nearby. They keep working while you are away (at reduced efficiency).'));
        for (const T of vis) {
          const b = el('button', 'item', `<div class="ic big">${T.icon}</div><div class="mid"><div class="nm">${T.name} <span class="lvl"></span></div><div class="ds">${T.desc}<br><small>Speed ${T.speed} · Sense ${T.sense}px</small></div></div><div class="rt"></div>`);
          b.dataset.id = T.id;
          b.onclick = () => Game.buyCritter(T.id);
          body.appendChild(b);
        }
        if (vis.length < CRITTERS.length) body.appendChild(el('div', 'item teaser', `<div class="ic">❔</div><div class="mid"><div class="nm">???</div><div class="ds">Hire more critters to attract new friends.</div></div>`));
      },
      refresh: body => body.querySelectorAll('.item[data-id]').forEach(b => {
        const T = CRITTERS.find(x => x.id === b.dataset.id), n = s.critters[T.id] || 0, c = Game.cost(T, n);
        b.querySelector('.lvl').textContent = '×' + n;
        b.querySelector('.rt').innerHTML = this.costButton(c);
        b.classList.toggle('afford', s.luck >= c);
      }),
    };
  },

  tab_meadows() {
    const s = Game.s;
    const vis = MEADOWS.filter((m, i) => i === 0 || s.unlocked[MEADOWS[i - 1].id] || s.unlocked[m.id]);
    return {
      sig: 'md:' + vis.map(m => m.id + (s.unlocked[m.id] ? 1 : 0)).join(',') + s.meadow,
      build: body => {
        for (const m of vis) {
          const here = s.meadow === m.id, un = s.unlocked[m.id];
          const sw = `linear-gradient(135deg, ${m.ground[0]}, ${U.hsl(...m.leaves[0])} 60%, ${m.ground[2]})`;
          const b = el('button', 'meadow' + (here ? ' here' : ''), `
            <div class="sw" style="background:${sw}">${m.night ? '🌙' : m.magic ? '🍄' : '🌿'}</div>
            <div class="mid"><div class="nm">${m.name}</div><div class="ds">${m.desc}</div>
            <div class="tags"><span>Luck ×${U.fmt(m.mult)}</span><span>Rarity ×${m.rarity}</span><span>${m.lucky} lucky</span>${m.decoy ? '<span>Decoys</span>' : ''}</div></div>
            <div class="rt">${here ? '<span class="cost max">HERE</span>' : un ? '<span class="cost ok">Travel</span>' : ''}</div>`);
          b.dataset.id = m.id;
          b.onclick = () => Game.unlockMeadow(m.id);
          body.appendChild(b);
        }
        const nextIdx = vis.length;
        if (nextIdx < MEADOWS.length) body.appendChild(el('div', 'item teaser', `<div class="ic">🗺️</div><div class="mid"><div class="nm">???</div><div class="ds">Unlock the last meadow to discover what lies beyond.</div></div>`));
      },
      refresh: body => body.querySelectorAll('.meadow').forEach(b => {
        const m = MEADOWS.find(x => x.id === b.dataset.id);
        if (!s.unlocked[m.id]) {
          b.querySelector('.rt').innerHTML = this.costButton(m.cost);
          b.classList.toggle('afford', s.luck >= m.cost);
        }
      }),
    };
  },

  tab_book() {
    const s = Game.s;
    return {
      sig: 'book:' + Object.keys(s.book).length,
      build: body => {
        body.appendChild(el('div', 'book-head', `<div>Clover Book</div><small id="book-bonus"></small>`));
        const grid = el('div', 'book');
        for (const mod of BOOK_MODS) for (const lv of BOOK_LEAVES) {
          const key = lv + '_' + mod, n = s.book[key] || 0;
          const name = (MODIFIERS[mod].name ? MODIFIERS[mod].name + ' ' : '') + lv + '-leaf';
          const card = el('div', 'card ' + mod + (n ? '' : ' unknown'), `
            <img src="${cloverIcon(lv, mod)}"><div class="nm">${n ? name : '???'}</div>
            <div class="cnt"></div><div class="pips"></div>`);
          card.dataset.key = key;
          card.title = n ? `${name}: worth ${U.fmt(VARIANTS[lv].value * MODIFIERS[mod].mult)} base Luck` : 'Not yet discovered';
          grid.appendChild(card);
        }
        body.appendChild(grid);
        body.appendChild(el('p', 'hint', `Each milestone (${BOOK_MILESTONES.join(' / ')} found) gives +${BOOK_BONUS * 100}% Luck permanently. The book is kept when you Replant.`));
      },
      refresh: body => {
        $('#book-bonus').textContent = `${Game.bookMilestones()} milestones · +${(Game.bookMilestones() * BOOK_BONUS * 100).toFixed(0)}% Luck`;
        body.querySelectorAll('.card').forEach(c => {
          const n = s.book[c.dataset.key] || 0;
          c.querySelector('.cnt').textContent = n ? U.fmt(n) + ' found' : '';
          c.querySelector('.pips').innerHTML = BOOK_MILESTONES.map(ms => `<i class="${n >= ms ? 'on' : ''}"></i>`).join('');
        });
      },
    };
  },

  tab_awards() {
    const s = Game.s;
    return {
      sig: 'aw:' + Game.achCount(),
      build: body => {
        body.appendChild(el('div', 'book-head', `<div>Achievements ${Game.achCount()}/${ACHIEVEMENTS.length}</div><small>+1% Luck each</small>`));
        for (const a of ACHIEVEMENTS) {
          const got = !!s.achievements[a.id];
          body.appendChild(el('div', 'ach' + (got ? ' got' : ''), `<div class="ic">${got ? '🏆' : '🔒'}</div><div><div class="nm">${a.name}</div><div class="ds">${a.desc}</div></div>`));
        }
      },
      refresh: () => {},
    };
  },

  tab_garden() {
    const s = Game.s;
    const canReplant = s.runLuck >= REPLANT_MIN && seedsFor(s.runLuck) >= 1;
    return {
      sig: 'gd:' + canReplant + s.prestiges,
      build: body => {
        body.innerHTML = `
          <div class="section"><h3>💬 Feedback</h3>
            <div class="btns"><button id="b-feedback" class="big-btn">💬 Send feedback</button></div>
            <div class="btns"><button id="b-copystats">Copy my playtest stats</button></div>
            <p class="hint">Feedback opens the game's GitHub page with your stats already filled in. You'll need a free GitHub account. No account? Copy your stats and text them instead.</p>
            <p class="hint" id="copy-note"></p>
          </div>
          <div class="section"><h3>🌰 Replant</h3>
            <p class="hint">Start the garden over: Luck, upgrades, critters and meadows reset. You earn <b>Seeds</b>: each gives +10% Luck and +2% rarity forever. Your Clover Book and achievements are kept.</p>
            <div class="row"><span>Seeds owned</span><b id="g-seeds"></b></div>
            <div class="row"><span>Seeds on replant</span><b id="g-gain"></b></div>
            <button id="replant" class="big-btn" ${canReplant ? '' : 'disabled'}></button>
          </div>
          <div class="section"><h3>📊 Stats</h3><div id="g-stats"></div></div>
          <div class="section"><h3>⚙️ Settings</h3>
            <label class="row">Sound effects <input type="range" id="s-sfx" min="0" max="1" step="0.05"></label>
            <label class="row">Ambience <input type="range" id="s-amb" min="0" max="1" step="0.05"></label>
            <label class="row">Wind sway (motion) <input type="checkbox" id="s-motion"></label>
          </div>
          <div class="section"><h3>💾 Save</h3>
            <div class="btns"><button id="b-save">Save now</button><button id="b-export">Export</button><button id="b-import">Import</button><button id="b-reset" class="danger">Reset</button></div>
            <p class="hint">The game autosaves every 15 seconds.</p>
          </div>`;
        $('#replant').onclick = () => this.confirm('Replant your garden?', `You will gain <b>${seedsFor(s.runLuck)}</b> Seeds. Luck, upgrades, critters and meadows reset.`, () => Game.replant());
        const sfx = $('#s-sfx'), amb = $('#s-amb'), mo = $('#s-motion');
        sfx.value = s.settings.sfx; amb.value = s.settings.ambient; mo.checked = s.settings.motion;
        sfx.oninput = () => { s.settings.sfx = +sfx.value; SFX.apply(); };
        amb.oninput = () => { s.settings.ambient = +amb.value; SFX.apply(); };
        mo.onchange = () => { s.settings.motion = mo.checked; };
        $('#b-feedback').onclick = () => { Game.save(); openExternal(feedbackLink(playtestReport())); };
        $('#b-copystats').onclick = () => copyText(playtestReport(), $('#copy-note'));
        $('#b-save').onclick = () => { Game.save(); this.toast('Saved!'); };
        $('#b-export').onclick = () => this.modal('Export save', `<p class="hint">Copy this text somewhere safe.</p><textarea readonly>${Game.exportSave()}</textarea>`, [{ label: 'Close' }]);
        $('#b-import').onclick = () => this.modal('Import save', `<p class="hint">Paste a save string. This replaces your current progress.</p><textarea id="imp"></textarea>`,
          [{ label: 'Cancel' }, { label: 'Import', fn: () => { try { Game.importSave($('#imp').value); } catch (e) { this.toast('That save could not be read.', 'bad'); } } }]);
        $('#b-reset').onclick = () => this.confirm('Erase everything?', 'This deletes your save completely. It cannot be undone.', () => Game.hardReset());
      },
      refresh: () => {
        $('#g-seeds').textContent = s.seeds;
        $('#g-gain').textContent = '+' + seedsFor(s.runLuck);
        $('#replant').textContent = canReplant ? 'Replant' : `Earn ${U.fmt(REPLANT_MIN)} Luck this run (${U.fmt(s.runLuck)})`;
        const st = s.stats;
        $('#g-stats').innerHTML = [
          ['Lucky clovers found', U.fmt(st.found)], ['…by critters', U.fmt(st.critterFound)], ['Misclicks', U.fmt(st.misses)],
          ['Best streak', st.bestStreak], ['Lifetime Luck', U.fmt(st.lifetimeLuck)], ['Replants', s.prestiges], ['Time played', U.fmtTime(st.playTime)],
        ].map(([a, b]) => `<div class="row"><span>${a}</span><b>${b}</b></div>`).join('');
      },
    };
  },

  // ---------- pop-ups ----------
  toast(html, kind = '', ms = 3000) {
    const t = el('div', 'toast ' + kind, /<(img|div|span class="ti")/.test(html) ? html : `<span>${html}</span>`);
    $('#toasts').appendChild(t);
    setTimeout(() => t.classList.add('out'), ms);
    setTimeout(() => t.remove(), ms + 500);
  },
  achievement(a) {
    this.toast(`<span class="ti">🏆</span><div><b>${a.name}</b><br><small>${a.desc}</small></div>`, 'ach', 4500);
    SFX.fanfare();
    this.dirty = true;
  },
  discovery(info) {
    const name = (MODIFIERS[info.mod].name ? MODIFIERS[info.mod].name + ' ' : '') + info.leaves + '-leaf clover';
    this.toast(`<img src="${cloverIcon(info.leaves, info.mod)}"><div><b>New discovery!</b><br><small>${name} added to your Clover Book</small></div>`, 'disc ' + info.mod, 4500);
  },
  banner(title, sub) {
    const b = $('#banner');
    b.innerHTML = `<div class="b1">${title}</div><div class="b2">${sub}</div>`;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  },
  modal(title, html, buttons) {
    const m = $('#modal');
    m.innerHTML = `<div class="box"><h2>${title}</h2>${html}<div class="btns"></div></div>`;
    const bb = m.querySelector('.btns');
    for (const b of buttons) {
      const x = el('button', b.cls || '', b.label);
      x.onclick = () => { m.classList.remove('show'); if (b.fn) b.fn(); };
      bb.appendChild(x);
    }
    m.classList.add('show');
  },
  confirm(title, html, fn) { this.modal(title, `<p>${html}</p>`, [{ label: 'Cancel' }, { label: 'Yes', fn, cls: 'danger' }]); },
  welcomeBack(away, gain) {
    if (!Game.started) { this.pending = () => this.welcomeBack(away, gain); return; }
    this.modal('Welcome back!', `<p>You were away for <b>${U.fmtTime(away)}</b>.</p><p>Your critters gathered <b class="gold">🍀 ${U.fmt(gain)}</b> Luck.</p>`, [{ label: 'Lovely' }]);
  },
};
