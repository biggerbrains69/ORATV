/* ORATV — visual effects: the living galaxy, the opening animation, wallpapers, app launch splash */
'use strict';
(function () {
  const ORA = window.ORA, h = ORA.h, $ = ORA.$;
  const FX = (ORA.FX = {});

  const TAU = Math.PI * 2;
  const ease = t => 1 - Math.pow(1 - ORA.clamp(t, 0, 1), 3);
  const easeIO = t => { t = ORA.clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const rnd = (a, b) => a + Math.random() * (b - a);
  function gauss() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); }
  function hexRgb(hex) { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return [255, 196, 107]; const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  FX.hexRgb = hexRgb;

  function sprite(rgb, size = 64) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'); const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(0.18, `rgba(${rgb},.55)`); gr.addColorStop(0.5, `rgba(${rgb},.12)`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, size, size); return c;
  }

  /* ================= Galaxy renderer ================= */
  class Galaxy {
    constructor(canvas) {
      this.c = canvas; this.g = canvas.getContext('2d', { alpha: true });
      this.pos = { x: 0.5, y: 0.47, s: 1.15, a: 1 };
      this.tween = null;
      this.rot = 0; this.spin = 0.018; this.scroll = 0; this.scrollT = 0;
      this.tint = [255, 214, 150]; this.tintTarget = [255, 214, 150];
      this.mode = 'galaxy'; this.paused = false; this.running = false;
      this.fps = 30; this.last = 0; this.time = 0;
      this.bootStart = null; this.flash = 0; this.coreBoost = 1;
      this.sprites = { pink: sprite('255,150,215'), cyan: sprite('140,220,255'), warm: sprite('255,226,170'), violet: sprite('160,120,255') };
      this.build();
      this.resize();
      window.addEventListener('resize', () => { this.resize(); this.drawOnce(); });
      document.addEventListener('visibilitychange', () => { if (!document.hidden) this.kick(); });
    }
    build() {
      const P = [];
      const N = 2600, bT = 0.27, tMin = 0.35, tMax = 9.2, eMax = Math.exp(bT * tMax) - 1, eMin = Math.exp(bT * tMin) - 1;
      for (let i = 0; i < N; i++) {
        const kind = Math.random();
        let r, ang, arm = -1;
        if (kind < 0.62) { // spiral arm
          arm = i % 2;
          const t = tMin + Math.pow(Math.random(), 0.85) * (tMax - tMin);
          r = (Math.exp(bT * t) - 1 - eMin) / (eMax - eMin);
          ang = t + arm * Math.PI;
          const spread = 0.022 + 0.07 * r;
          const off = gauss() * spread;
          ang += off / Math.max(r, 0.08) * 0.5; r += gauss() * spread * 0.45;
        } else if (kind < 0.86) { // diffuse disc
          r = Math.min(1.08, -Math.log(1 - Math.random() * 0.96) * 0.3); ang = Math.random() * TAU;
        } else { // bulge
          r = Math.abs(gauss()) * 0.09; ang = Math.random() * TAU;
        }
        r = Math.max(0.004, r);
        const warm = Math.max(0, 1 - r / 0.28);
        let col;
        if (warm > 0.55) col = 0; else if (arm === 0) col = r > 0.7 ? 3 : 1; else if (arm === 1) col = r > 0.7 ? 4 : 2; else col = Math.random() < 0.5 ? 1 : 2;
        if (warm > 0.2 && warm <= 0.55 && Math.random() < warm) col = 0;
        const size = Math.random() < 0.08 ? rnd(1.8, 3) : rnd(0.9, 1.9);
        const fa = Math.random() * TAU, fd = rnd(1.1, 1.9);
        P.push({ r, ang, col, size, base: rnd(0.5, 1) * (1 - r * 0.25), tw: rnd(0.6, 2.2), ph: Math.random() * TAU,
          glow: Math.random() < 0.1 && r > 0.06, fx: Math.cos(fa) * fd, fy: Math.sin(fa) * fd, delay: (1 - Math.min(r, 1)) * 0.35 + Math.random() * 0.45 });
      }
      P.sort((a, b) => a.col - b.col);
      this.parts = P;
      this.cols = ['255,233,196', '255,150,214', '140,214,255', '196,140,255', '110,150,255'];
      // nebula haze
      this.haze = [];
      for (let i = 0; i < 34; i++) {
        const arm = i % 2; const t = rnd(1.6, 8.6);
        const r = (Math.exp(bT * t) - 1 - eMin) / (eMax - eMin);
        this.haze.push({ r, ang: t + arm * Math.PI + gauss() * 0.15, s: rnd(0.16, 0.36) * (0.6 + r), a: rnd(0.08, 0.17), spr: arm ? (r > 0.6 ? 'violet' : 'cyan') : 'pink' });
      }
      // background stars
      this.bg = [];
      for (let i = 0; i < 420; i++) this.bg.push({ x: Math.random(), y: Math.random(), s: Math.random() < 0.08 ? rnd(1.2, 2) : rnd(0.5, 1.1), a: rnd(0.2, 0.85), tw: rnd(0.3, 1.6), ph: Math.random() * TAU });
    }
    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      this.dpr = dpr; this.W = window.innerWidth; this.H = window.innerHeight;
      this.c.width = Math.round(this.W * dpr); this.c.height = Math.round(this.H * dpr);
      this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    setTint(hex) { this.tintTarget = hexRgb(hex); this.kick(); }
    setMode(m) { this.mode = m; this.c.style.display = m === 'none' ? 'none' : ''; this.kick(); }
    setScroll(px) { this.scrollT = px; this.kick(); }
    moveTo(p, dur = 1100) {
      if (ORA.reducedMotion() && !this.bootStart) dur = 0;
      this.tween = { from: { ...this.pos }, to: { ...this.pos, ...p }, start: performance.now(), dur };
      if (!dur) { this.pos = { ...this.tween.to }; this.tween = null; }
      this.kick();
    }
    kick() { if (!this.running) { this.running = true; requestAnimationFrame(t => this.frame(t)); } }
    drawOnce() { this.kick(); }
    frame(ts) {
      if (document.hidden || this.paused || this.mode === 'none') { this.running = false; return; }
      const calm = ORA.reducedMotion() && !this.bootStart;
      const booting = !!this.bootStart;
      const interval = booting ? 0 : 1000 / this.fps;
      if (ts - this.last < interval - 2) { requestAnimationFrame(t => this.frame(t)); return; }
      const dt = Math.min(0.1, (ts - (this.last || ts)) / 1000); this.last = ts;
      if (!calm) { this.time += dt; this.rot += this.spin * dt; }
      if (this.tween) {
        const k = easeIO((ts - this.tween.start) / this.tween.dur);
        for (const key in this.tween.to) this.pos[key] = this.tween.from[key] + (this.tween.to[key] - this.tween.from[key]) * k;
        if (k >= 1) this.tween = null;
      }
      for (let i = 0; i < 3; i++) this.tint[i] += (this.tintTarget[i] - this.tint[i]) * Math.min(1, dt * 4 + (calm ? 1 : 0));
      this.scroll += (this.scrollT - this.scroll) * Math.min(1, dt * 6 + (calm ? 1 : 0));
      this.draw(ts);
      const settling = this.tween || Math.abs(this.scroll - this.scrollT) > 0.5 || this.tint.some((v, i) => Math.abs(v - this.tintTarget[i]) > 1);
      if (calm && !settling) { this.running = false; return; }
      requestAnimationFrame(t => this.frame(t));
    }
    draw(ts) {
      const g = this.g, W = this.W, H = this.H, time = this.time;
      g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, W, H);
      g.globalCompositeOperation = 'lighter';
      const bootP = this.bootStart ? (ts - this.bootStart) / 1000 : 99;
      // background stars
      const starA = this.bootStart ? ease((bootP - 0.05) / 0.8) : 1;
      g.fillStyle = 'rgb(255,243,220)';
      for (const s of this.bg) {
        const a = s.a * (0.55 + 0.45 * Math.sin(time * s.tw + s.ph)) * starA;
        if (a < 0.03) continue;
        g.globalAlpha = a; g.fillRect(s.x * W, (s.y * H - this.scroll * 0.08 + H) % H, s.s, s.s);
      }
      if (this.mode !== 'galaxy') { g.globalAlpha = 1; return; }
      const pos = this.pos;
      const R = Math.min(W, H) * 0.36 * pos.s;
      const cx = pos.x * W, cy = pos.y * H - this.scroll * 0.35;
      const fade = pos.a * ORA.clamp(1 - this.scroll / (H * 0.9), 0.18, 1);
      if (cy < -R * 1.2) { g.globalAlpha = 1; return; }
      const tilt = 0.56, tiltA = -0.38, ca = Math.cos(tiltA), sa = Math.sin(tiltA);
      const spinBoost = this.bootStart ? 2.6 * (1 - ease(bootP / 2.4)) : 0;
      const rot = this.rot + spinBoost;
      const project = (r, ang) => {
        const gx = Math.cos(ang + rot) * r * R, gy = Math.sin(ang + rot) * r * R * tilt;
        return [cx + gx * ca - gy * sa, cy + gx * sa + gy * ca];
      };
      // haze
      const hazeA = this.bootStart ? ease((bootP - 0.6) / 1.2) : 1;
      for (const z of this.haze) {
        const [x, y] = project(z.r, z.ang); const s = z.s * R * 2;
        g.globalAlpha = z.a * fade * hazeA; g.drawImage(this.sprites[z.spr], x - s / 2, y - s / 2, s, s);
      }
      // particles
      let curCol = -1;
      for (const p of this.parts) {
        let [x, y] = project(p.r, p.ang);
        let a = p.base * (0.72 + 0.28 * Math.sin(time * p.tw + p.ph)) * fade;
        if (this.bootStart) {
          const k = ease((bootP - 0.15 - p.delay) / 1.25);
          if (k <= 0) continue;
          const fx = cx + p.fx * Math.max(W, H) * 0.6, fy = cy + p.fy * Math.max(W, H) * 0.6;
          x = fx + (x - fx) * k; y = fy + (y - fy) * k; a *= Math.min(1, k * 1.6);
        }
        if (a < 0.02) continue;
        if (p.glow) {
          const s = p.size * 9; g.globalAlpha = a * 0.55;
          g.drawImage(p.col === 2 || p.col === 4 ? this.sprites.cyan : p.col === 0 ? this.sprites.warm : this.sprites.pink, x - s / 2, y - s / 2, s, s);
        }
        if (p.col !== curCol) { curCol = p.col; g.fillStyle = `rgb(${this.cols[curCol]})`; }
        g.globalAlpha = a; g.fillRect(x - p.size / 2, y - p.size / 2, p.size, p.size);
      }
      // core glow (tinted)
      const t = this.tint.map(v => Math.round(v));
      const coreK = this.bootStart ? ease((bootP - 1.0) / 0.9) : 1;
      const pulse = 1 + 0.06 * Math.sin(time * 1.3);
      const cr = R * 0.34 * pulse * (0.4 + 0.6 * coreK);
      let gr = g.createRadialGradient(cx, cy, 0, cx, cy, cr);
      gr.addColorStop(0, `rgba(255,250,238,${0.55 * fade})`); gr.addColorStop(0.2, `rgba(${t},${0.38 * fade})`);
      gr.addColorStop(0.55, `rgba(${t},${0.12 * fade})`); gr.addColorStop(1, `rgba(${t},0)`);
      g.globalAlpha = coreK; g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, cr, 0, TAU); g.fill();
      // star flare
      let flareK = coreK, burst = 0;
      if (this.bootStart) { const f = (bootP - 1.85) / 0.55; flareK = f <= 0 ? coreK * 0.4 : 1; burst = f > 0 && f < 1.6 ? Math.sin(Math.min(f, 1) * Math.PI) * (1 - Math.max(0, f - 1)) : 0; }
      const L = R * (0.78 + 0.05 * Math.sin(time * 2.1)) * (1 + burst * 0.9) * flareK;
      const w = Math.max(1.4, R * 0.009) * (1 + burst);
      const ray = (ang, len, width, alpha) => {
        const lg = g.createLinearGradient(-len, 0, len, 0);
        lg.addColorStop(0, `rgba(${t},0)`); lg.addColorStop(0.3, `rgba(${t},${alpha * 0.22})`); lg.addColorStop(0.46, `rgba(255,246,228,${alpha * 0.75})`);
        lg.addColorStop(0.5, `rgba(255,255,255,${alpha})`); lg.addColorStop(0.54, `rgba(255,246,228,${alpha * 0.75})`); lg.addColorStop(0.7, `rgba(${t},${alpha * 0.22})`); lg.addColorStop(1, `rgba(${t},0)`);
        g.save(); g.translate(cx, cy); g.rotate(ang); g.fillStyle = lg; g.fillRect(-len, -width / 2, len * 2, width); g.restore();
      };
      g.globalAlpha = fade;
      ray(0, L, w, 0.7); ray(Math.PI / 2, L * 0.9, w, 0.7);
      // the ORATV star: a four-point glint at the heart of the galaxy
      const S = R * 0.27 * (1 + burst * 0.8) * flareK * (1 + 0.04 * Math.sin(time * 1.7));
      const star = (size, rot, alpha) => {
        const k = size * 0.1;
        const sg = g.createRadialGradient(0, 0, 0, 0, 0, size);
        sg.addColorStop(0, `rgba(255,255,255,${alpha})`); sg.addColorStop(0.28, `rgba(255,249,236,${alpha * 0.95})`);
        sg.addColorStop(0.62, `rgba(${t},${alpha * 0.6})`); sg.addColorStop(1, `rgba(${t},0)`);
        g.save(); g.translate(cx, cy); g.rotate(rot); g.fillStyle = sg; g.beginPath();
        g.moveTo(0, -size); g.quadraticCurveTo(k, -k, size, 0); g.quadraticCurveTo(k, k, 0, size); g.quadraticCurveTo(-k, k, -size, 0); g.quadraticCurveTo(-k, -k, 0, -size);
        g.fill(); g.restore();
      };
      star(S, 0, 1); star(S * 0.42, Math.PI / 4, 0.8);
      gr = g.createRadialGradient(cx, cy, 0, cx, cy, R * 0.05 * (1 + burst));
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R * 0.05 * (1 + burst), 0, TAU); g.fill();
      // boot flash ring
      if (this.bootStart && bootP > 1.85 && bootP < 3) {
        const f = (bootP - 1.85) / 1.1; const rr = R * 1.4 * ease(f);
        gr = g.createRadialGradient(cx, cy, rr * 0.86, cx, cy, rr);
        gr.addColorStop(0, `rgba(${t},0)`); gr.addColorStop(0.7, `rgba(255,240,215,${0.09 * (1 - f) * (1 - f)})`); gr.addColorStop(1, `rgba(${t},0)`);
        g.globalAlpha = 1; g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, rr, 0, TAU); g.fill();
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
  }

  /* ================= placement per screen ================= */
  const PLACES = {
    home: { x: 0.74, y: 0.34, s: 1.12, a: 1 },
    other: { x: 0.9, y: 0.92, s: 0.75, a: 0.4 },
    center: { x: 0.5, y: 0.46, s: 1.15, a: 1 }
  };
  FX.place = function (name, dur, force) {
    if (!FX.galaxy || (ORA.bootActive && !force)) return;
    FX.galaxy.moveTo(PLACES[name] || PLACES.other, dur);
  };

  FX.init = function () {
    const c = $('#sky');
    FX.galaxy = new Galaxy(c);
    FX.galaxy.pos = { ...PLACES.home };
  };

  /* ================= opening animation ================= */
  FX.boot = function (mode) {
    return new Promise(resolve => {
      const gx = FX.galaxy, boot = $('#boot'), word = $('#boot .boot-word');
      if (mode === 'off' || !gx) { boot.remove(); document.body.classList.add('ready'); resolve(); return; }
      ORA.bootActive = true;
      let finished = false;
      const timers = [];
      const at = (ms, fn) => timers.push(setTimeout(fn, ms));
      const finish = () => {
        if (finished) return; finished = true;
        timers.forEach(clearTimeout);
        gx.bootStart = null; gx.tween = null;
        ORA.bootActive = false;
        boot.classList.add('gone'); document.body.classList.add('ready');
        FX.place(ORA.Screens.tabName === 'home' ? 'home' : 'other', 900, true);
        setTimeout(() => boot.remove(), 700);
        resolve();
      };
      const off = ORA.on('boot-skip', () => { off(); finish(); });
      gx.tween = null; gx.pos = { ...PLACES.center };
      boot.classList.add('run');
      if (mode === 'short') {
        gx.bootStart = performance.now() - 1700;
        at(80, () => word.classList.add('show'));
        at(1050, () => { boot.classList.add('lift'); gx.bootStart = null; FX.place('home', 900, true); document.body.classList.add('ready'); });
        at(1500, () => { off(); finish(); });
      } else {
        gx.bootStart = performance.now();
        gx.kick();
        at(2050, () => word.classList.add('show'));
        at(3350, () => { boot.classList.add('lift'); gx.bootStart = null; FX.place('home', 1300, true); document.body.classList.add('ready'); });
        at(4300, () => { off(); finish(); });
      }
      gx.kick();
    });
  };

  /* ================= wallpapers ================= */
  FX.setWallpaper = function (kind) {
    const wall = $('#wall');
    wall.className = 'wall wall-' + kind;
    wall.textContent = '';
    if (kind === 'aurora') {
      for (let i = 1; i <= 4; i++) wall.append(h('i', { class: 'blob b' + i }));
    }
    if (kind === 'photos') {
      wall.append(h('img', { class: 'wp a', alt: '' }), h('img', { class: 'wp b', alt: '' }));
      FX.photoWall.start();
    } else FX.photoWall.stop();
    if (FX.galaxy) FX.galaxy.setMode(kind === 'galaxy' ? 'galaxy' : (kind === 'plain' ? 'none' : 'stars'));
  };
  FX.photoWall = {
    timer: null, flip: false,
    async next() {
      const wall = $('#wall'); if (!wall || !wall.classList.contains('wall-photos')) return;
      const url = ORA.Media && await ORA.Media.randomPhotoURL();
      if (!url) { wall.classList.add('empty'); return; }
      wall.classList.remove('empty');
      const imgs = wall.querySelectorAll('img.wp'); if (imgs.length < 2) return;
      const show = imgs[this.flip ? 1 : 0], hide = imgs[this.flip ? 0 : 1];
      show.onload = () => { show.classList.add('on'); hide.classList.remove('on'); setTimeout(() => { if (hide.src && hide.src.startsWith('blob:')) URL.revokeObjectURL(hide.src); }, 2500); };
      show.src = url; this.flip = !this.flip;
    },
    start() { this.stop(); this.next(); this.timer = setInterval(() => this.next(), 20000); },
    stop() { clearInterval(this.timer); this.timer = null; }
  };

  /* ================= app launch splash ================= */
  FX.launch = function (app) {
    return new Promise(resolve => {
      const el = h('div', { class: 'launch', style: { '--c1': app.c1, '--c2': app.c2, '--fg': app.fg || '#fff' } },
        h('div', { class: 'launch-glow' }),
        h('div', { class: 'launch-inner' },
          h('div', { class: 'launch-star', html: ORA.icon.star }),
          h('div', { class: 'launch-name', text: app.name }),
          h('div', { class: 'launch-sub', text: 'Opening ' + app.name }),
          h('div', { class: 'launch-hint' }, 'Press ', h('b', { text: 'Back' }), ' on your remote to return to ORATV')));
      const L = ORA.Layers.open(el, { opaque: true, focus: false, name: 'launch', onBack: () => true });
      setTimeout(() => resolve(L), ORA.reducedMotion() ? 250 : 950);
    });
  };
})();
