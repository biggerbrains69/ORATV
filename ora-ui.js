/* ORATV — screens: header, home, apps, my media, search, settings, profiles, onboarding, screensaver, sleep timer */
'use strict';
(function () {
  const ORA = window.ORA, h = ORA.h, $ = ORA.$, $$ = ORA.$$, UI = ORA.ui, LS = ORA.LS, Media = ORA.Media;

  /* ================= themes, avatars, apps ================= */
  const THEMES = {
    starlight: { name: 'Starlight gold', a: '#FFC46B', b: '#FFE2A8' },
    nebula: { name: 'Nebula pink', a: '#F27CC4', b: '#FFC6E6' },
    glacier: { name: 'Glacier blue', a: '#6FD3FF', b: '#C8EFFF' },
    aurora: { name: 'Aurora green', a: '#5BE3B0', b: '#C4F7E3' },
    ember: { name: 'Ember orange', a: '#FF8F5E', b: '#FFCDB6' },
    moonstone: { name: 'Moonstone silver', a: '#D7DDEB', b: '#FFFFFF' }
  };
  const WALLS = {
    galaxy: { name: 'Living galaxy', desc: 'The ORATV galaxy, slowly turning' },
    stars: { name: 'Quiet stars', desc: 'Just the starfield, no galaxy' },
    aurora: { name: 'Aurora', desc: 'Soft moving colour' },
    photos: { name: 'My photos', desc: 'Photos from your media folder' },
    plain: { name: 'Plain night', desc: 'Still and fastest on older computers' }
  };
  const AVATARS = [['#FFC46B', '#FF7A59'], ['#F27CC4', '#7A4BFF'], ['#6FD3FF', '#3B5BFF'], ['#5BE3B0', '#1C7A6B'], ['#FF9A8B', '#C2185B'], ['#B8C6FF', '#5865F2'], ['#FFE08A', '#D99A00'], ['#C3F584', '#2F8F45']];
  const BUILTIN = [
    { id: 'youtube', name: 'YouTube', url: 'https://www.youtube.com/', tv: 'https://www.youtube.com/tv', search: 'https://www.youtube.com/results?search_query={q}', c1: '#FF3341', c2: '#8E0614', fg: '#FFFFFF' },
    { id: 'netflix', name: 'Netflix', url: 'https://www.netflix.com/browse', search: 'https://www.netflix.com/search?q={q}', c1: '#D8141F', c2: '#2E0205', fg: '#FFFFFF' },
    { id: 'prime', name: 'Prime Video', url: 'https://www.primevideo.com/', c1: '#2AA4FF', c2: '#0A2A5E', fg: '#FFFFFF' },
    { id: 'hotstar', name: 'JioHotstar', url: 'https://www.hotstar.com/in', c1: '#4A63FF', c2: '#140C52', fg: '#FFFFFF' },
    { id: 'sonyliv', name: 'SonyLIV', url: 'https://www.sonyliv.com/', c1: '#45434F', c2: '#0F0E15', fg: '#F6E5BF' },
    { id: 'zee5', name: 'ZEE5', url: 'https://www.zee5.com/', c1: '#A24BE8', c2: '#2B0B50', fg: '#FFFFFF' },
    { id: 'spotify', name: 'Spotify', url: 'https://open.spotify.com/', search: 'https://open.spotify.com/search/{q}', c1: '#22C760', c2: '#063A1B', fg: '#FFFFFF' },
    { id: 'ytmusic', name: 'YouTube Music', url: 'https://music.youtube.com/', search: 'https://music.youtube.com/search?q={q}', c1: '#34313A', c2: '#0C0B0E', fg: '#FF6B7D' },
    { id: 'jiosaavn', name: 'JioSaavn', url: 'https://www.jiosaavn.com/', c1: '#2DCBB7', c2: '#0A4843', fg: '#FFFFFF' },
    { id: 'gphotos', name: 'Google Photos', url: 'https://photos.google.com/', c1: '#F4F6FC', c2: '#C6D2EC', fg: '#1A2150' }
  ];
  const TILE_COLORS = [['#FF3341', '#8E0614'], ['#2AA4FF', '#0A2A5E'], ['#A24BE8', '#2B0B50'], ['#22C760', '#063A1B'], ['#FF8F3D', '#6A2200'], ['#2DCBB7', '#0A4843'], ['#F27CC4', '#5A0F3D'], ['#45434F', '#0F0E15'], ['#FFD25C', '#7A5200'], ['#F4F6FC', '#C6D2EC']];
  const GOOGLE = { id: 'google', name: 'Google', url: 'https://www.google.com/', search: 'https://www.google.com/search?q={q}', c1: '#F4F6FC', c2: '#C6D2EC', fg: '#1A2150' };

  ORA.themes = THEMES;
  const allApps = () => BUILTIN.concat(LS.get('customApps', []));
  const appById = id => allApps().find(a => a.id === id);
  function appsFor(p) {
    p = p || ORA.profile || {};
    const all = allApps(), order = p.order || [], hidden = p.hidden || [];
    const rank = a => { const i = order.indexOf(a.id); return i >= 0 ? i : 1000 + all.indexOf(a); };
    const sorted = all.slice().sort((a, b) => rank(a) - rank(b));
    return { visible: sorted.filter(a => !hidden.includes(a.id)), hidden: sorted.filter(a => hidden.includes(a.id)) };
  }
  function homeApps() {
    const { visible } = appsFor();
    const fav = (ORA.profile.pinned || []).map(appById).filter(a => a && visible.includes(a));
    return fav.concat(visible.filter(a => !fav.includes(a)));
  }

  /* ================= profiles ================= */
  const Profiles = (ORA.Profiles = {
    list() { return LS.get('profiles', []); },
    save(list) { LS.set('profiles', list); },
    get(id) { return this.list().find(p => p.id === id) || null; },
    create(name) {
      const list = this.list();
      const p = { id: ORA.uid(), name: name || 'Me', avatar: list.length % AVATARS.length, pin: null, theme: 'starlight', wallpaper: 'galaxy', pinned: [], order: [], hidden: [], recents: [], searches: [] };
      list.push(p); this.save(list); return p;
    },
    update(id, patch) {
      const list = this.list(); const p = list.find(x => x.id === id); if (!p) return;
      Object.assign(p, patch); this.save(list);
      if (ORA.profile && ORA.profile.id === id) { ORA.profile = p; applyLook(); }
      ORA.emit('profile');
    },
    remove(id) {
      this.save(this.list().filter(p => p.id !== id));
      LS.del('progress.' + id);
      if (ORA.profile && ORA.profile.id === id) this.use(this.list()[0].id);
      ORA.emit('profile');
    },
    use(id) {
      const p = this.get(id); if (!p) return;
      ORA.profile = p; LS.set('profile', id); applyLook(); ORA.emit('profile');
    }
  });
  const saveMe = patch => Profiles.update(ORA.profile.id, patch);

  function avatar(p, size = '') {
    const [c1, c2] = AVATARS[p.avatar % AVATARS.length];
    return h('span', { class: 'avatar ' + size, style: { '--a1': c1, '--a2': c2 }, 'aria-hidden': 'true' }, h('span', { class: 'av-ring' }), h('span', { class: 'av-letter', text: (p.name || '?').trim().charAt(0).toUpperCase() }));
  }

  function applyLook() {
    const p = ORA.profile || {};
    const th = THEMES[p.theme] || THEMES.starlight;
    const root = document.documentElement;
    root.style.setProperty('--accent', th.a); root.style.setProperty('--accent-2', th.b);
    root.style.setProperty('--ui-scale', ORA.S.uiScale || 1);
    root.classList.toggle('calm', ORA.S.motion === 'calm' || matchMedia('(prefers-reduced-motion: reduce)').matches);
    ORA.FX.setWallpaper(p.wallpaper || 'galaxy');
    if (ORA.FX.galaxy) ORA.FX.galaxy.setTint(th.a);
    ORA.accent = th.a;
    const av = $('#me-btn'); if (av && ORA.profile) { av.textContent = ''; av.append(avatar(ORA.profile, 'sm')); av.setAttribute('aria-label', 'Profile: ' + ORA.profile.name); }
  }
  ORA.applyLook = applyLook;

  /* ================= clock & weather ================= */
  ORA.clockText = (d = new Date()) => d.toLocaleTimeString(undefined, ORA.S.clock24 ? { hour: '2-digit', minute: '2-digit', hour12: false } : { hour: 'numeric', minute: '2-digit', hour12: true });
  const dateText = (d = new Date()) => d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  function greeting() {
    const hr = new Date().getHours();
    const part = hr < 5 ? 'Good night' : hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
    return part + (ORA.profile && ORA.profile.name ? ', ' + ORA.profile.name : '');
  }
  const WX = {
    0: ['Clear', 'sun', 'moonw'], 1: ['Mostly clear', 'cloudsun', 'cloudmoon'], 2: ['Partly cloudy', 'cloudsun', 'cloudmoon'], 3: ['Cloudy', 'cloud', 'cloud'],
    45: ['Foggy', 'fog', 'fog'], 48: ['Foggy', 'fog', 'fog'], 51: ['Light drizzle', 'rain', 'rain'], 53: ['Drizzle', 'rain', 'rain'], 55: ['Heavy drizzle', 'rain', 'rain'],
    56: ['Freezing drizzle', 'rain', 'rain'], 57: ['Freezing drizzle', 'rain', 'rain'], 61: ['Light rain', 'rain', 'rain'], 63: ['Rain', 'rain', 'rain'], 65: ['Heavy rain', 'rain', 'rain'],
    66: ['Freezing rain', 'rain', 'rain'], 67: ['Freezing rain', 'rain', 'rain'], 71: ['Light snow', 'snow', 'snow'], 73: ['Snow', 'snow', 'snow'], 75: ['Heavy snow', 'snow', 'snow'], 77: ['Snow', 'snow', 'snow'],
    80: ['Showers', 'rain', 'rain'], 81: ['Showers', 'rain', 'rain'], 82: ['Heavy showers', 'rain', 'rain'], 85: ['Snow showers', 'snow', 'snow'], 86: ['Snow showers', 'snow', 'snow'],
    95: ['Thunderstorm', 'storm', 'storm'], 96: ['Thunderstorm', 'storm', 'storm'], 99: ['Thunderstorm', 'storm', 'storm']
  };
  const Weather = (ORA.Weather = {
    data: LS.get('weatherCache', null),
    async refresh(force) {
      const W = ORA.S.weather; if (!W.show) { ORA.emit('weather'); return; }
      const fresh = this.data && this.data.lat === W.lat && this.data.unit === W.unit && Date.now() - this.data.at < 30 * 60000;
      if (fresh && !force) { ORA.emit('weather'); return; }
      try {
        const u = `https://api.open-meteo.com/v1/forecast?latitude=${W.lat}&longitude=${W.lon}&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1${W.unit === 'f' ? '&temperature_unit=fahrenheit' : ''}`;
        const r = await fetch(u); if (!r.ok) throw new Error(r.status);
        const j = await r.json();
        this.data = { at: Date.now(), lat: W.lat, unit: W.unit, temp: Math.round(j.current.temperature_2m), code: j.current.weather_code, day: j.current.is_day, hi: Math.round(j.daily.temperature_2m_max[0]), lo: Math.round(j.daily.temperature_2m_min[0]) };
        LS.set('weatherCache', this.data);
      } catch (e) { /* offline: keep last known */ }
      ORA.emit('weather');
    },
    info() {
      const d = this.data; if (!d || !ORA.S.weather.show || d.lat !== ORA.S.weather.lat) return null;
      const w = WX[d.code] || ['', 'cloud', 'cloud'];
      return { temp: d.temp + '°', text: w[0], icon: d.day ? w[1] : w[2], hi: d.hi + '°', lo: d.lo + '°', city: ORA.S.weather.name };
    }
  });

  /* ================= header ================= */
  const TABS = [['home', 'Home', 'home'], ['apps', 'Apps', 'apps'], ['media', 'My media', 'media'], ['search', 'Search', 'search']];
  function buildHeader() {
    const hd = $('#topbar');
    const tabs = h('nav', { class: 'tabs', 'aria-label': 'Main' }, TABS.map(([id, label, icon]) => h('button', { class: 'tab', f: 1, type: 'button', 'data-tab': id, onClick: () => ORA.Screens.tab(id, { focus: true }) }, ORA.ico(icon), h('span', { text: label }))));
    const wx = h('div', { class: 'hd-wx', 'aria-live': 'polite' });
    const sleep = h('div', { class: 'hd-sleep', hidden: true });
    const clock = h('div', { class: 'hd-clock' });
    const me = h('button', { class: 'hd-btn me', id: 'me-btn', f: 1, type: 'button', onClick: () => ORA.whoIsWatching() });
    const gear = h('button', { class: 'hd-btn', f: 1, type: 'button', 'aria-label': 'Settings', 'data-tab-settings': '', onClick: () => openSettings() }, ORA.ico('gear'));
    hd.append(h('div', { class: 'brand', 'aria-label': 'ORATV' }, h('img', { src: 'logo.svg', alt: '', class: 'brand-mark' }), h('span', { class: 'brand-word' }, 'ORA', h('span', { class: 'tv', text: 'TV' }))), tabs, h('div', { class: 'hd-spacer' }), sleep, wx, clock, me, gear);
    hd.setAttribute('data-row', '');
    const paintMe = () => { if (!ORA.profile) return; me.textContent = ''; me.append(avatar(ORA.profile, 'sm')); me.setAttribute('aria-label', 'Profile: ' + (ORA.profile.name || 'Me')); };
    paintMe(); ORA.on('profile', paintMe);
    const paintClock = () => { clock.textContent = ORA.clockText(); };
    paintClock(); setInterval(paintClock, 5000);
    const paintWx = () => {
      const i = Weather.info(); wx.textContent = '';
      if (i) wx.append(ORA.ico(i.icon), h('span', { text: i.temp }));
    };
    ORA.on('weather', paintWx); paintWx();
    ORA.on('settings', () => { paintClock(); paintWx(); });
    ORA.on('tab', name => {
      $$('.tab', hd).forEach(t => t.classList.toggle('active', t.dataset.tab === name));
      hd._last = $(`.tab[data-tab="${name}"]`, hd);
      ORA.FX.place(name === 'home' ? 'home' : 'other');
    });
    ORA.on('screen', name => { if (!TABS.some(t => t[0] === name)) ORA.FX.place('other'); else if (name === 'home') ORA.FX.place('home'); });
    ORA.on('sleep', () => {
      const s = ORA.Sleep; sleep.hidden = !s.end; sleep.textContent = '';
      if (s.end) sleep.append(ORA.ico('moon'), h('span', { text: Math.max(1, Math.ceil((s.end - Date.now()) / 60000)) + ' min' }));
    });
    // switch tabs when the remote rests on one
    let tabT = null;
    ORA.on('focus', (el, o) => {
      clearTimeout(tabT);
      if (el.classList.contains('tab') && !o.mouse) tabT = setTimeout(() => { if (ORA.Focus.cur === el && ORA.Screens.stack.length === 1) ORA.Screens.tab(el.dataset.tab, { focus: false }); }, 420);
    });
  }

  /* ================= shared tiles ================= */
  function appTile(app, o = {}) {
    const fav = (ORA.profile.pinned || []).includes(app.id);
    const el = h('button', {
      class: 'tile app-tile sparkle', f: 1, type: 'button', 'data-long': '', 'data-glow': app.c1, 'aria-label': app.name,
      style: { '--c1': app.c1, '--c2': app.c2, '--fg': app.fg || '#fff' }
    }, h('span', { class: 'tile-dust' }), app.icon ? h('img', { class: 'tile-icon', src: app.icon, alt: '', onError: e => e.target.remove() }) : null,
    h('span', { class: 'tile-name', text: app.name }), fav ? h('span', { class: 'tile-fav', html: ORA.icon.star, title: 'Favourite' }) : null);
    el.addEventListener('click', () => (o.onClick ? o.onClick(app) : launchApp(app)));
    el.addEventListener('longpress', () => appMenu(app, el));
    return el;
  }
  function epLabel(it) { return it.show ? `S${it.season} E${it.ep}` + (it.epTitle ? ' · ' + it.epTitle : '') : ''; }
  function mediaTile(item, o = {}) {
    const thumb = h('span', { class: 'mt-thumb' + (item.kind === 'audio' ? ' audio' : '') }, ORA.ico(item.kind === 'audio' ? 'music' : item.kind === 'image' ? 'photo' : (item.show ? 'tv' : 'film'), 'ico mt-ph'));
    if (o.thumbItem !== null) ORA.Thumbs.observe(thumb, o.thumbItem || item);
    const p = o.p;
    const pct = p && p.d ? ORA.clamp(p.t / p.d, 0, 1) : 0;
    if (pct > 0.01) thumb.append(h('span', { class: 'mt-prog' }, h('span', { style: { width: pct * 100 + '%' } })));
    if (o.badge) thumb.append(h('span', { class: 'mt-badge', text: o.badge }));
    const el = h('button', { class: 'mtile sparkle' + (o.cls ? ' ' + o.cls : ''), f: 1, type: 'button', 'data-long': o.long ? '' : null, 'aria-label': o.title || item.title },
      thumb,
      h('span', { class: 'mt-info' }, h('span', { class: 'mt-title', text: o.title || item.title }), (o.sub ?? (item.show ? epLabel(item) : (item.year || ''))) ? h('span', { class: 'mt-sub', text: o.sub ?? (item.show ? epLabel(item) : item.year) }) : null));
    el.addEventListener('click', () => (o.onClick ? o.onClick(item) : ORA.Player.open(item)));
    if (o.long) el.addEventListener('longpress', () => o.long(item, el));
    return el;
  }
  function actionTile(label, icon, onClick, o = {}) {
    return h('button', { class: 'tile action-tile sparkle' + (o.cls ? ' ' + o.cls : ''), f: 1, type: 'button', onClick, 'aria-label': label },
      h('span', { class: 'at-ico' }, ORA.ico(icon)), h('span', { class: 'at-label', text: label }), o.sub ? h('span', { class: 'at-sub', text: o.sub }) : null);
  }
  function row(id, title, tiles, o = {}) {
    const track = h('div', { class: 'row-track' + (o.cls ? ' ' + o.cls : ''), 'data-hscroll': '', 'data-row': '', 'data-rowid': id }, tiles);
    return h('section', { class: 'row', 'data-vanchor': '', 'data-vtop': o.top ? '' : null, 'data-rowid': id },
      h('div', { class: 'row-head' }, h('h2', { class: 'row-title', text: title }), o.note ? h('span', { class: 'row-note', text: o.note }) : null), track);
  }

  /* ================= launching apps ================= */
  async function launchApp(app, url) {
    const rec = (ORA.profile.recents || []).filter(id => id !== app.id); rec.unshift(app.id);
    saveMe({ recents: rec.slice(0, 12) });
    const target = url || (app.id === 'youtube' && ORA.S.ytTv ? app.tv : app.url);
    const L = await ORA.FX.launch(app);
    if (ORA.S.openMode === 'new') {
      const w = window.open(target, '_blank');
      ORA.Layers.close(L, 'done');
      if (!w) ORA.toast('Allow pop-ups for ORATV so apps can open in a new tab.');
    } else {
      location.assign(target);
      setTimeout(() => { if (ORA.Layers.stack.includes(L)) ORA.Layers.close(L, 'done'); }, 9000);
    }
  }
  ORA.launchApp = launchApp;
  window.addEventListener('pageshow', e => { if (e.persisted) { ORA.Layers.stack.filter(l => l.name === 'launch').forEach(l => ORA.Layers.close(l, 'done')); ORA.emit('activity'); } });

  async function appMenu(app, el) {
    const p = ORA.profile, fav = (p.pinned || []).includes(app.id), custom = !BUILTIN.some(b => b.id === app.id);
    const opts = [
      { label: 'Open ' + app.name, value: 'open', icon: 'play' },
      { label: fav ? 'Remove from favourites' : 'Add to favourites', desc: fav ? '' : 'Favourites come first on Home', value: 'fav', icon: 'star' },
      { label: 'Move left', value: 'left', icon: 'arrowL' },
      { label: 'Move right', value: 'right', icon: 'arrowR' },
      custom ? { label: 'Edit app', value: 'edit', icon: 'edit' } : null,
      { label: custom ? 'Delete app' : 'Hide app', value: custom ? 'delete' : 'hide', icon: custom ? 'trash' : 'eyeoff' }
    ].filter(Boolean);
    const v = await UI.choose(app.name, opts, null);
    if (!v) return;
    if (v === 'open') launchApp(app);
    else if (v === 'fav') { const pin = (p.pinned || []).filter(id => id !== app.id); if (!fav) pin.push(app.id); saveMe({ pinned: pin }); ORA.toast(fav ? app.name + ' removed from favourites' : app.name + ' added to favourites'); }
    else if (v === 'left' || v === 'right') {
      const list = appsFor().visible.map(a => a.id); const i = list.indexOf(app.id); const j = v === 'left' ? i - 1 : i + 1;
      if (j < 0 || j >= list.length) return;
      [list[i], list[j]] = [list[j], list[i]];
      const pin = (p.pinned || []).slice(); const pi = pin.indexOf(app.id);
      if (pi >= 0) { const pj = v === 'left' ? pi - 1 : pi + 1; if (pj >= 0 && pj < pin.length) [pin[pi], pin[pj]] = [pin[pj], pin[pi]]; }
      saveMe({ order: list.concat(appsFor().hidden.map(a => a.id)), pinned: pin });
      refocusApp(app.id);
    }
    else if (v === 'edit') editApp(app);
    else if (v === 'hide') { saveMe({ hidden: [...(p.hidden || []), app.id] }); ORA.toast(app.name + ' hidden. Find it again under Apps.'); }
    else if (v === 'delete') {
      if (await UI.confirm('Delete ' + app.name + '?', 'This removes the app tile from ORATV for every profile.', { ok: 'Delete', danger: true, safeFocus: true })) {
        LS.set('customApps', LS.get('customApps', []).filter(a => a.id !== app.id)); ORA.emit('apps'); ORA.emit('profile');
      }
    }
  }
  function refocusApp(id) {
    setTimeout(() => {
      const scr = ORA.Screens.current(); if (!scr) return;
      const t = $$('.app-tile', scr.el).find(x => x.getAttribute('aria-label') === (appById(id) || {}).name);
      if (t) ORA.Focus.set(t);
    }, 380);
  }

  async function editApp(app) {
    const isNew = !app;
    const d = app ? { ...app } : { id: 'c' + ORA.uid(), name: '', url: '', search: '', c1: TILE_COLORS[1][0], c2: TILE_COLORS[1][1], fg: '#FFFFFF' };
    let L;
    const rowBtn = (label, get, edit) => {
      const val = h('span', { class: 'fr-val' });
      const b = h('button', { class: 'form-row', f: 1, type: 'button', onClick: async () => { await edit(); paint(); } }, h('span', { class: 'fr-label', text: label }), val, ORA.ico('edit', 'ico fr-ico'));
      b._paint = () => { val.textContent = get() || 'Not set'; val.classList.toggle('muted', !get()); };
      return b;
    };
    const swatch = h('span', { class: 'fr-swatch' });
    const colorRow = h('button', { class: 'form-row', f: 1, type: 'button', onClick: async () => {
      const v = await UI.choose('Tile colour', TILE_COLORS.map((c, i) => ({ label: ['Red', 'Blue', 'Purple', 'Green', 'Orange', 'Teal', 'Pink', 'Graphite', 'Gold', 'Cloud'][i], value: i, swatch: `linear-gradient(135deg,${c[0]},${c[1]})` })), TILE_COLORS.findIndex(c => c[0] === d.c1));
      if (v != null) { d.c1 = TILE_COLORS[v][0]; d.c2 = TILE_COLORS[v][1]; d.fg = v === 9 ? '#1A2150' : '#FFFFFF'; paint(); }
    } }, h('span', { class: 'fr-label', text: 'Tile colour' }), swatch, ORA.ico('palette', 'ico fr-ico'));
    const rows = [
      rowBtn('Name', () => d.name, async () => { const v = await UI.prompt('App name', { value: d.name, placeholder: 'e.g. Aha' }); if (v) d.name = v; }),
      rowBtn('Website address', () => d.url, async () => { const v = await UI.prompt('Website address', { value: d.url || 'https://', url: true, text: 'The page that opens when you pick this app.' }); if (v) d.url = /^https?:\/\//i.test(v) ? v : 'https://' + v; }),
      rowBtn('Search link (optional)', () => d.search, async () => { const v = await UI.prompt('Search link', { value: d.search || '', url: true, allowEmpty: true, text: 'Put {q} where the search words go, e.g. https://example.com/search?q={q}' }); if (v != null) d.search = v.includes('{q}') ? v : ''; })
    ];
    const preview = h('div', { class: 'app-preview' });
    const paint = () => { rows.forEach(r => r._paint()); swatch.style.background = `linear-gradient(135deg,${d.c1},${d.c2})`; preview.textContent = ''; preview.append(appTile({ ...d, name: d.name || 'New app' }, { onClick: () => { } })); preview.firstChild.removeAttribute('data-f'); };
    paint();
    const save = UI.btn(isNew ? 'Add app' : 'Save', () => {
      if (!d.name || !d.url) { ORA.toast('Give the app a name and a website address.'); return; }
      const list = LS.get('customApps', []);
      const i = list.findIndex(a => a.id === d.id);
      if (i >= 0) list[i] = d; else list.push(d);
      LS.set('customApps', list); ORA.emit('apps'); ORA.emit('profile');
      ORA.Layers.close(L, 'done'); ORA.toast(isNew ? d.name + ' added' : d.name + ' saved');
    }, { primary: true, icon: 'check' });
    const el = h('div', { class: 'dialog-wrap' }, h('div', { class: 'dialog wide', role: 'dialog', 'aria-label': 'App' },
      h('h2', { class: 'dlg-title', text: isNew ? 'Add an app' : 'Edit ' + app.name }),
      h('div', { class: 'app-form' }, h('div', { class: 'form' }, rows, colorRow), preview),
      h('div', { class: 'dlg-actions' }, save, UI.btn('Cancel', () => ORA.Layers.close(L, 'back')))));
    L = ORA.Layers.open(el);
  }

  /* ================= HOME ================= */
  ORA.Screens.define('home', {
    build(el) {
      el.append(h('div', { class: 'scroll', 'data-vscroll': 'rows' }));
      this.render(el);
      const re = debounce(() => this.render(el, true), 250);
      ['media', 'progress', 'profile', 'apps', 'settings', 'music'].forEach(n => ORA.on(n, re));
      ORA.on('weather', () => this.paintHero(el));
      setInterval(() => this.paintHero(el), 60000);
      el.querySelector('.scroll').addEventListener('scroll', e => ORA.FX.galaxy && ORA.FX.galaxy.setScroll(e.target.scrollTop), { passive: true });
    },
    show(el) { this.paintHero(el); },
    backHome(el) {
      const first = el.querySelector('.row [data-f]');
      const sc = el.querySelector('.scroll');
      if (sc.scrollTop > 10 || (ORA.Focus.cur && !ORA.Focus.cur.closest('[data-rowid="apps"]'))) { if (first) ORA.Focus.set(el.querySelector('[data-rowid="apps"] [data-f]') || first); sc.scrollTo({ top: 0, behavior: 'smooth' }); return true; }
      return false;
    },
    paintHero(el) {
      const g = el.querySelector('.greet'); if (g) g.textContent = greeting();
      const m = el.querySelector('.hero-meta'); if (!m) return;
      const i = Weather.info();
      m.textContent = dateText() + '.' + (i ? ` ${i.text} and ${i.temp} in ${i.city}.` : '');
    },
    render(el, keepFocus) {
      const sc = el.querySelector('.scroll');
      let memo = null;
      if (keepFocus && ORA.Focus.cur && el.contains(ORA.Focus.cur)) {
        const r = ORA.Focus.cur.closest('[data-rowid]'), track = ORA.Focus.cur.closest('[data-row]');
        memo = { row: r && r.dataset.rowid, idx: track ? [...track.querySelectorAll('[data-f]')].indexOf(ORA.Focus.cur) : 0, top: sc.scrollTop };
      }
      const scrollLefts = {}; $$('.row-track', sc).forEach(t => { scrollLefts[t.dataset.rowid] = t.scrollLeft; });
      sc.textContent = '';
      const R = ORA.S.rows;
      // hero
      const cont = ORA.Progress.continueList();
      const heroBtns = [];
      if (cont.length) {
        const c = cont[0];
        heroBtns.push(UI.btn((c.upNext ? 'Play ' : 'Resume ') + (c.item.show ? `${c.item.show} S${c.item.season} E${c.item.ep}` : c.item.title), () => ORA.Player.open(c.item), { primary: true, icon: 'play' }));
      }
      if (Media.audio().length) heroBtns.push(UI.btn('Shuffle my music', () => ORA.Music.play(Media.audio(), 0, { shuffle: true }), { icon: 'shuffle', primary: !heroBtns.length }));
      if (Media.status === 'none') heroBtns.push(UI.btn('Connect your media', connectMedia, { icon: 'folder', primary: !heroBtns.length }));
      if (Media.status === 'locked') heroBtns.push(UI.btn('Reconnect your media', () => Media.ensureAccess(), { icon: 'folder', primary: !heroBtns.length }));
      heroBtns.push(UI.btn('Search', () => ORA.Screens.tab('search', { focus: true }), { icon: 'search' }));
      sc.append(h('section', { class: 'hero', 'data-vanchor': '', 'data-vtop': '' },
        h('div', { class: 'hero-text' },
          h('h1', { class: 'greet', text: greeting() }),
          h('p', { class: 'hero-meta' }),
          h('div', { class: 'hero-actions', 'data-row': '', 'data-rowid': 'hero' }, heroBtns))));
      this.paintHero(el);
      // apps
      const apps = homeApps();
      sc.append(row('apps', 'Your apps', [...apps.map(a => appTile(a)), actionTile('All apps', 'apps', () => ORA.Screens.tab('apps', { focus: true }), { cls: 'small' })], { top: true }));
      // continue watching
      if (R.continue && cont.length) {
        sc.append(row('continue', 'Continue watching', cont.map(c => {
          const left = c.p && c.p.d ? Math.max(1, Math.round((c.p.d - c.p.t) / 60)) + ' min left' : '';
          const sub = c.upNext ? 'Next: ' + epLabel(c.item) : (c.item.show ? epLabel(c.item) + (left ? ' · ' + left : '') : left);
          return mediaTile(c.item, { p: c.upNext ? null : c.p, title: c.item.show || c.item.title, sub, long: continueMenu });
        })));
      }
      if (Media.status !== 'none' && Media.items.length) {
        const recent = Media.recent(16);
        if (R.recent && recent.length) sc.append(row('recent', 'Recently added', recent.map(it => mediaTile(it, { title: it.show || it.title, sub: it.show ? epLabel(it) : (it.year || ''), onClick: x => x.show ? openShow(Media.showOf(x)) : ORA.Player.open(x) }))));
        if (R.recent && Media.shows.length) sc.append(row('shows', 'Your shows', Media.shows.slice(0, 20).map(s => mediaTile(s.eps[0], { title: s.name, sub: `${s.eps.length} episode${s.eps.length > 1 ? 's' : ''}`, onClick: () => openShow(s) }))));
        const albums = Media.albums();
        if (R.music && albums.length) sc.append(row('music', 'Your music', [
          actionTile('Shuffle all', 'shuffle', () => ORA.Music.play(Media.audio(), 0, { shuffle: true }), { cls: 'square', sub: Media.audio().length + ' songs' }),
          ...albums.slice(0, 20).map(a => mediaTile(a.cover, { cls: 'square', title: a.name, sub: a.artist || `${a.tracks.length} songs`, onClick: () => openAlbum(a) }))]));
        const photos = Media.photos();
        if (R.photos && photos.length) sc.append(row('photos', 'Photos', [
          actionTile('Slideshow', 'photo', () => ORA.Slideshow.open(shuffle(photos.slice())), { sub: photos.length + ' photos' }),
          ...photos.slice().sort((a, b) => b.mtime - a.mtime).slice(0, 20).map(p => mediaTile(p, { cls: 'photo', title: p.title, sub: '', onClick: () => { const f = Media.photoFolders().find(x => x.dir === (p.dir || '/')); const list = f ? f.list : [p]; ORA.Slideshow.open(list, list.indexOf(p)); } }))]));
      } else {
        sc.append(row('media-empty', 'My media', [
          Media.status === 'locked'
            ? actionTile('Reconnect your media', 'folder', () => Media.ensureAccess(), { cls: 'wide', sub: Media.rootName ? `Allow ORATV to read “${Media.rootName}” again` : 'Allow access again' })
            : actionTile('Connect your SSD or pen drive', 'folder', connectMedia, { cls: 'wide', sub: 'Your movies, shows, music and photos appear here' })]));
      }
      if (R.quick) {
        const q = [];
        if (ORA.Music.current()) q.push(actionTile('Now playing', 'music', () => ORA.Music.openNow(), { sub: ORA.Music.current().title }));
        q.push(actionTile('Sleep timer', 'moon', () => ORA.Sleep.choose(), { sub: ORA.Sleep.end ? 'On' : 'Off' }));
        q.push(actionTile('Screensaver', 'star', () => ORA.Saver.show(true)));
        q.push(actionTile('Full screen', 'full', () => ORA.toggleFullscreen(), { sub: 'or press F' }));
        if (Profiles.list().length > 1) q.push(actionTile('Switch profile', 'users', () => ORA.whoIsWatching()));
        q.push(actionTile('Remote guide', 'remote', () => ORA.emit('help')));
        q.push(actionTile('Settings', 'gear', () => openSettings()));
        sc.append(row('quick', 'Quick actions', q));
      }
      sc.append(h('div', { class: 'bottom-space' }));
      $$('.row-track', sc).forEach(t => { if (scrollLefts[t.dataset.rowid]) t.scrollLeft = scrollLefts[t.dataset.rowid]; });
      if (memo && memo.row) {
        sc.scrollTop = memo.top;
        const track = sc.querySelector(`[data-row][data-rowid="${memo.row}"]`) || sc.querySelector(`[data-rowid="${memo.row}"] [data-row]`);
        const items = track ? track.querySelectorAll('[data-f]') : [];
        const target = items[Math.min(memo.idx, items.length - 1)];
        if (target) ORA.Focus.set(target, { mouse: true });
        else if (ORA.Screens.current() && ORA.Screens.current().el === el && !ORA.Layers.top()) ORA.Focus.first(el);
      } else if (ORA.Focus.cur && !ORA.Focus.cur.isConnected && ORA.Screens.current() && ORA.Screens.current().el === el && !ORA.Layers.top()) ORA.Focus.first(el);
    }
  });
  function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  async function continueMenu(item) {
    const v = await UI.choose(item.show ? `${item.show} · ${epLabel(item)}` : item.title, [
      { label: 'Play from the start', value: 'start', icon: 'refresh' },
      item.show ? { label: 'Go to the show', value: 'show', icon: 'tv' } : null,
      { label: 'Remove from Continue watching', value: 'remove', icon: 'close' }].filter(Boolean), null);
    if (v === 'start') ORA.Player.open(item, { resume: false });
    else if (v === 'show') openShow(Media.showOf(item));
    else if (v === 'remove') { const all = ORA.Progress.all(); if (item.show) { const s = Media.showOf(item); s && s.eps.forEach(e => delete all[e.key]); } else delete all[item.key]; LS.set(ORA.Progress.k(), all); ORA.emit('progress'); }
  }

  async function connectMedia() {
    const offScan = ORA.on('media-scan', n => { if (n && n % 1000 === 0) ORA.toast(`Reading your media… ${n} files so far`, { icon: 'folder', ms: 1500 }); });
    const ok = await Media.connect();
    offScan();
    if (ok && !Media.supportsPicker) ORA.toast('Connected for this session. Chrome can remember the folder for next time.');
  }
  ORA.connectMedia = connectMedia;

  /* ================= APPS ================= */
  ORA.Screens.define('apps', {
    build(el) { el.append(h('div', { class: 'scroll page', 'data-vscroll': 'page' })); this.render(el); const re = debounce(() => { if (!el.hidden) this.render(el, true); else el._dirty = true; }, 200); ORA.on('profile', re); ORA.on('apps', re); },
    show(el) { if (el._dirty) { el._dirty = false; this.render(el); } },
    render(el, keep) {
      const sc = el.querySelector('.scroll');
      const focusName = keep && ORA.Focus.cur && el.contains(ORA.Focus.cur) ? ORA.Focus.cur.getAttribute('aria-label') : null;
      sc.textContent = '';
      const { visible, hidden } = appsFor();
      const recents = (ORA.profile.recents || []).map(appById).filter(a => a && visible.includes(a)).slice(0, 8);
      sc.append(h('div', { class: 'page-head', 'data-vanchor': '', 'data-vtop': '' },
        h('div', {}, h('h1', { class: 'page-title', text: 'Apps' }), h('p', { class: 'page-sub', text: 'Hold OK on an app to move it, add it to favourites, or hide it.' })),
        h('div', { class: 'page-actions', 'data-row': '' }, UI.btn('Add an app', () => editApp(null), { icon: 'plus', primary: true }))));
      if (recents.length > 1) sc.append(row('recents', 'Recently opened', recents.map(a => appTile(a))));
      sc.append(h('section', { class: 'grid-sec', 'data-vanchor': '' }, h('h2', { class: 'row-title', text: 'All apps' }),
        h('div', { class: 'grid apps-grid' }, visible.map(a => appTile(a)), actionTile('Add an app', 'plus', () => editApp(null)))));
      if (hidden.length) sc.append(h('section', { class: 'grid-sec', 'data-vanchor': '' }, h('h2', { class: 'row-title', text: 'Hidden apps' }), h('p', { class: 'page-sub', text: 'Pick one to show it again.' }),
        h('div', { class: 'grid apps-grid dim' }, hidden.map(a => appTile(a, { onClick: app => { saveMe({ hidden: (ORA.profile.hidden || []).filter(id => id !== app.id) }); ORA.toast(app.name + ' is back on Home'); } })))));
      sc.append(h('div', { class: 'bottom-space' }));
      if (focusName) { const t = $$('[data-f]', sc).find(x => x.getAttribute('aria-label') === focusName); if (t) ORA.Focus.set(t, { mouse: true }); }
    }
  });

  /* ================= MY MEDIA ================= */
  const MEDIA_TABS = [['movies', 'Movies', 'film'], ['shows', 'Shows', 'tv'], ['music', 'Music', 'music'], ['photos', 'Photos', 'photo']];
  ORA.Screens.define('media', {
    build(el) {
      el._tab = 'movies';
      el.append(h('div', { class: 'scroll page', 'data-vscroll': 'page' }));
      this.render(el);
      const re = debounce(() => { if (!el.hidden) this.render(el, true); else el._dirty = true; }, 300);
      ORA.on('media', re); ORA.on('progress', re);
    },
    show(el) { if (el._dirty) { el._dirty = false; this.render(el); } },
    render(el, keep) {
      const sc = el.querySelector('.scroll');
      const keepIdx = keep && ORA.Focus.cur && el.contains(ORA.Focus.cur) ? $$('[data-f]', sc).indexOf(ORA.Focus.cur) : -1;
      sc.textContent = '';
      const st = Media.status;
      const head = h('div', { class: 'page-head', 'data-vanchor': '', 'data-vtop': '' },
        h('div', {}, h('h1', { class: 'page-title', text: 'My media' }), h('p', { class: 'page-sub', text: st === 'none' ? 'Movies, shows, music and photos from your SSD, pen drive or any folder.' : `From “${Media.rootName}”` + (Media.scanning ? ' · reading files…' : '') })));
      sc.append(head);
      if (st === 'none' || (!Media.items.length && st !== 'locked')) {
        sc.append(h('section', { class: 'empty-panel', 'data-vanchor': '' },
          h('img', { src: 'logo.svg', alt: '', class: 'empty-mark' }),
          h('h2', { text: st === 'none' ? 'Connect your SSD or pen drive' : 'No media found in this folder' }),
          h('p', { text: 'Plug the drive into this computer, then pick the folder that holds your movies, songs and photos. ORATV only reads the files; nothing is uploaded anywhere.' }),
          h('div', { class: 'hero-actions', 'data-row': '' }, UI.btn(st === 'none' ? 'Choose a folder' : 'Choose a different folder', connectMedia, { primary: true, icon: 'folder', autofocus: true }), st !== 'none' ? UI.btn('Read the folder again', () => Media.rescan(), { icon: 'refresh' }) : null),
          !Media.supportsPicker ? h('p', { class: 'muted small', text: 'Tip: in Google Chrome, ORATV remembers your folder between visits.' }) : null));
        return;
      }
      if (st === 'locked') {
        sc.append(h('section', { class: 'notice', 'data-vanchor': '' }, ORA.ico('lock'), h('div', {}, h('strong', { text: 'ORATV needs your permission again' }), h('p', { text: `Chrome asks once per visit before reading “${Media.rootName}”. Is the drive plugged in?` })), UI.btn('Allow access', () => Media.ensureAccess(), { primary: true, autofocus: true })));
      }
      const tabs = h('div', { class: 'subtabs', 'data-row': '', 'data-vanchor': '', 'data-vtop': '' }, MEDIA_TABS.map(([id, label, icon]) => {
        const count = id === 'movies' ? Media.movies().length : id === 'shows' ? Media.shows.length : id === 'music' ? Media.audio().length : Media.photos().length;
        const b = h('button', { class: 'pill' + (el._tab === id ? ' active' : ''), f: 1, type: 'button', onClick: () => { el._tab = id; this.render(el); const nb = $(`.pill[data-id="${id}"]`, sc); if (nb) ORA.Focus.set(nb); }, 'data-id': id }, ORA.ico(icon), h('span', { text: label }), h('span', { class: 'pill-count', text: count }));
        b._nav = dir => { if ((dir === 'left' || dir === 'right')) { const all = $$('.pill', tabs); const i = all.indexOf(b) + (dir === 'left' ? -1 : 1); if (all[i]) { all[i].click(); } return true; } return false; };
        return b;
      }));
      sc.append(tabs);
      const body = h('div', { class: 'media-body' }); sc.append(body);
      const tab = el._tab;
      if (tab === 'movies') {
        const list = Media.movies();
        if (!list.length) body.append(emptyNote('No movies here yet. Video files that aren’t episodes (no S01E02 in the name) show up here.'));
        else chunkGrid(body, list, it => mediaTile(it, { p: ORA.Progress.get(it.key), badge: it.bad ? 'May not play' : null }), 'grid media-grid');
      } else if (tab === 'shows') {
        if (!Media.shows.length) body.append(emptyNote('No shows found. Name episodes like “Show Name S01E02.mp4” and they’re grouped into shows automatically.'));
        else chunkGrid(body, Media.shows, s => mediaTile(s.eps[0], { title: s.name, sub: `${s.seasons.length} season${s.seasons.length > 1 ? 's' : ''} · ${s.eps.length} episodes`, onClick: () => openShow(s) }), 'grid media-grid');
      } else if (tab === 'music') {
        const al = Media.albums();
        if (!al.length) body.append(emptyNote('No songs found. MP3, M4A, FLAC, WAV and OGG files show up here.'));
        else {
          body.append(h('div', { class: 'hero-actions', 'data-row': '', 'data-vanchor': '' },
            UI.btn('Shuffle all songs', () => ORA.Music.play(Media.audio(), 0, { shuffle: true }), { primary: true, icon: 'shuffle' }),
            UI.btn('Play all', () => ORA.Music.play(Media.albums().flatMap(a => a.tracks), 0), { icon: 'play' }),
            ORA.Music.current() ? UI.btn('Now playing', () => ORA.Music.openNow(), { icon: 'music' }) : null));
          chunkGrid(body, al, a => mediaTile(a.cover, { cls: 'square', title: a.name, sub: a.artist || `${a.tracks.length} songs`, onClick: () => openAlbum(a) }), 'grid music-grid');
        }
      } else {
        const folders = Media.photoFolders();
        if (!folders.length) body.append(emptyNote('No photos found. JPG, PNG, WEBP and GIF files show up here.'));
        else {
          body.append(h('div', { class: 'hero-actions', 'data-row': '', 'data-vanchor': '' },
            UI.btn('Slideshow of everything', () => ORA.Slideshow.open(shuffle(Media.photos().slice())), { primary: true, icon: 'photo' }),
            UI.btn(ORA.S.slideshow.music ? 'Music during slideshows: on' : 'Music during slideshows: off', e => { ORA.set('slideshow.music', !ORA.S.slideshow.music); this.render(el, true); }, { icon: 'music' })));
          for (const f of folders.slice(0, 40)) {
            body.append(row('pf-' + f.dir, f.name, [actionTile('Play folder', 'play', () => ORA.Slideshow.open(f.list, 0), { sub: f.list.length + ' photos' }),
              ...f.list.slice(-40).reverse().map(p => mediaTile(p, { cls: 'photo', title: p.title, sub: '', onClick: () => ORA.Slideshow.open(f.list, f.list.indexOf(p)) }))]));
          }
        }
      }
      sc.append(h('div', { class: 'bottom-space' }));
      if (keepIdx >= 0) { const all = $$('[data-f]', sc); const t = all[Math.min(keepIdx, all.length - 1)]; if (t) ORA.Focus.set(t, { mouse: true }); }
    }
  });
  function emptyNote(text) { return h('p', { class: 'empty-note', text }); }
  function chunkGrid(parent, list, make, cls, size = 60) {
    const grid = h('div', { class: cls, 'data-vanchor': '' }); parent.append(grid);
    let n = 0;
    const more = () => {
      const btn = grid.querySelector('.more-tile'); if (btn) btn.remove();
      list.slice(n, n + size).forEach(x => grid.append(make(x))); n += size;
      if (n < list.length) grid.append(actionTile(`Show ${Math.min(size, list.length - n)} more`, 'plus', () => { const idx = n; more(); const t = grid.querySelectorAll('[data-f]')[idx]; if (t) ORA.Focus.set(t); }, { cls: 'more-tile', sub: `${list.length - n} left` }));
    };
    more();
  }

  /* ---------- show & album screens ---------- */
  function openShow(show) { if (show) ORA.Screens.push('show', { show }); }
  ORA.Screens.define('show', {
    build(el, { show }) {
      el._season = (() => { const cont = ORA.Progress.continueList().find(c => c.item.show === show.name); return cont ? cont.item.season : show.seasons[0]; })();
      el.append(h('div', { class: 'scroll page', 'data-vscroll': 'page' }));
      this.render(el, show);
    },
    render(el, show) {
      const sc = el.querySelector('.scroll'); sc.textContent = '';
      const cont = ORA.Progress.continueList().find(c => c.item.show === show.name);
      const nextUp = cont ? cont.item : show.eps[0];
      const back = h('div', { class: 'show-backdrop' }); ORA.Thumbs.observe(back, show.eps[0]);
      sc.append(back, h('div', { class: 'show-head', 'data-vanchor': '', 'data-vtop': '' },
        h('h1', { class: 'page-title big', text: show.name }),
        h('p', { class: 'page-sub', text: `${show.seasons.length} season${show.seasons.length > 1 ? 's' : ''} · ${show.eps.length} episodes` }),
        h('div', { class: 'hero-actions', 'data-row': '' },
          UI.btn((cont ? (cont.upNext ? 'Play ' : 'Resume ') : 'Play ') + `S${nextUp.season} E${nextUp.ep}`, () => ORA.Player.open(nextUp), { primary: true, icon: 'play', autofocus: true }),
          UI.btn('Back', () => ORA.back(), { icon: 'back' }))));
      if (show.seasons.length > 1) {
        sc.append(h('div', { class: 'subtabs', 'data-row': '', 'data-vanchor': '' }, show.seasons.map(s => h('button', { class: 'pill' + (s === el._season ? ' active' : ''), f: 1, type: 'button', onClick: () => { el._season = s; this.render(el, show); const p = $$('.pill', el).find(x => x.textContent.startsWith('Season ' + s)); if (p) ORA.Focus.set(p); } }, h('span', { text: 'Season ' + s }), h('span', { class: 'pill-count', text: show.eps.filter(e => e.season === s).length })))));
      }
      const eps = show.eps.filter(e => e.season === el._season);
      sc.append(h('div', { class: 'grid media-grid', 'data-vanchor': '' }, eps.map(e => mediaTile(e, { title: `${e.ep}. ${e.epTitle || 'Episode ' + e.ep}`, sub: e.dur ? Math.round(e.dur / 60) + ' min' : '', p: ORA.Progress.get(e.key), badge: e.bad ? 'May not play' : null }))));
      sc.append(h('div', { class: 'bottom-space' }));
    }
  });
  function openAlbum(a) { if (a) ORA.Screens.push('album', { album: a }); }
  ORA.Screens.define('album', {
    build(el, { album }) {
      const sc = h('div', { class: 'scroll page', 'data-vscroll': 'page' }); el.append(sc);
      const art = h('div', { class: 'album-art' }, ORA.ico('music', 'ico mt-ph')); ORA.Thumbs.observe(art, album.cover);
      sc.append(h('div', { class: 'album-head', 'data-vanchor': '', 'data-vtop': '' }, art,
        h('div', {}, h('h1', { class: 'page-title big', text: album.name }), h('p', { class: 'page-sub', text: [album.artist, album.tracks.length + ' songs'].filter(Boolean).join(' · ') }),
          h('div', { class: 'hero-actions', 'data-row': '' },
            UI.btn('Play', () => ORA.Music.play(album.tracks, 0), { primary: true, icon: 'play', autofocus: true }),
            UI.btn('Shuffle', () => ORA.Music.play(album.tracks, Math.floor(Math.random() * album.tracks.length), { shuffle: true }), { icon: 'shuffle' })))),
      h('div', { class: 'tracklist', 'data-vanchor': '' }, album.tracks.map((t, i) => h('button', { class: 'track', f: 1, type: 'button', onClick: () => ORA.Music.play(album.tracks, i) },
        h('span', { class: 'tr-n', text: t.track || i + 1 }), h('span', { class: 'tr-t', text: t.title }), h('span', { class: 'tr-a', text: t.artist || '' }), h('span', { class: 'tr-d', text: t.dur ? ORA.fmtTime(t.dur) : '' })))),
      h('div', { class: 'bottom-space' }));
    }
  });

  /* ================= SEARCH ================= */
  ORA.Screens.define('search', {
    build(el) {
      const input = h('input', { class: 'field search-field', f: 1, type: 'text', placeholder: 'Search apps, your media and the web', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Search' });
      const results = h('div', { class: 'search-results scroll', 'data-vscroll': 'page' });
      const run = () => this.results(results, input.value.trim());
      input.addEventListener('input', debounce(run, 160));
      const submit = () => { const q = input.value.trim(); if (!q) return; remember(q); const first = results.querySelector('[data-f]'); if (first) ORA.Focus.set(first); };
      input.addEventListener('submit-input', submit);
      const kb = UI.osk(input, { onSubmit: submit, goLabel: 'Search' });
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      const mic = SR ? h('button', { class: 'btn icon-only mic', f: 1, type: 'button', 'aria-label': 'Voice search', onClick: () => voice(SR, input, mic, run) }, ORA.ico('mic')) : null;
      el.append(h('div', { class: 'search-wrap' },
        h('div', { class: 'search-left' }, h('h1', { class: 'page-title', text: 'Search' }), h('div', { class: 'field-row', 'data-row': '' }, input, mic), kb),
        results));
      el._input = input; el._results = results;
      run();
    },
    show(el) { this.results(el._results, el._input.value.trim()); },
    onKey(k, e, scr) {
      // typing anywhere on this screen goes into the search box
      if (k === 'char' && !e.ctrlKey && !e.metaKey && !e.altKey && document.activeElement !== scr.el._input) {
        const inp = scr.el._input; ORA.Focus.set(inp);
        inp.value += e.key; inp.dispatchEvent(new Event('input', { bubbles: true }));
        try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (err) { /* */ }
        return true;
      }
      return false;
    }
  });
  function remember(q) {
    const s = (ORA.profile.searches || []).filter(x => x.toLowerCase() !== q.toLowerCase()); s.unshift(q);
    ORA.Profiles.update(ORA.profile.id, { searches: s.slice(0, 8) });
  }
  ORA.Screens.defs.search.results = function (box, q) {
    box.textContent = '';
    if (!q) {
      const recent = ORA.profile.searches || [];
      box.append(h('div', { class: 'res-intro' }, h('h2', { class: 'row-title', text: recent.length ? 'Recent searches' : 'Find anything' }),
        recent.length ? h('div', { class: 'chips', 'data-row': '' }, recent.map(s => h('button', { class: 'chip', f: 1, type: 'button', onClick: () => { const inp = $('.search-field'); inp.value = s; inp.dispatchEvent(new Event('input')); } }, ORA.ico('search'), h('span', { text: s })))) :
          h('p', { class: 'page-sub', text: 'Type with the keyboard on the left or your own keyboard. Results cover your apps, your media, and searches on YouTube, Netflix, Spotify and Google.' })));
      return;
    }
    const ql = q.toLowerCase();
    const enc = encodeURIComponent(q);
    const providers = [GOOGLE, ...homeApps().filter(a => a.search)];
    box.append(h('section', { class: 'res-sec', 'data-vanchor': '' }, h('h2', { class: 'row-title', text: 'Search on' }),
      h('div', { class: 'grid res-grid' }, providers.map(p => {
        const t = appTile({ ...p, name: p.name }, { onClick: () => { remember(q); launchApp(p, p.search.replace('{q}', enc)); } });
        t.querySelector('.tile-name').after(h('span', { class: 'tile-q', text: '“' + q + '”' }));
        t.removeAttribute('data-long');
        return t;
      }))));
    const apps = appsFor().visible.filter(a => a.name.toLowerCase().includes(ql));
    if (apps.length) box.append(h('section', { class: 'res-sec', 'data-vanchor': '' }, h('h2', { class: 'row-title', text: 'Apps' }), h('div', { class: 'grid res-grid' }, apps.map(a => appTile(a)))));
    if (Media.items.length) {
      const words = ql.split(/\s+/).filter(Boolean);
      const hit = s => { s = (s || '').toLowerCase(); return words.every(w => s.includes(w)); };
      const movies = Media.movies().filter(m => hit(m.title + ' ' + (m.year || ''))).slice(0, 24);
      const shows = Media.shows.filter(s => hit(s.name)).slice(0, 12);
      const songs = Media.audio().filter(s => hit(s.title + ' ' + (s.artist || '') + ' ' + (s.album || ''))).slice(0, 24);
      if (shows.length || movies.length) box.append(h('section', { class: 'res-sec', 'data-vanchor': '' }, h('h2', { class: 'row-title', text: 'From my media' }),
        h('div', { class: 'grid res-grid' }, shows.map(s => mediaTile(s.eps[0], { title: s.name, sub: s.eps.length + ' episodes', onClick: () => openShow(s) })), movies.map(m => mediaTile(m, { p: ORA.Progress.get(m.key) })))));
      if (songs.length) box.append(h('section', { class: 'res-sec', 'data-vanchor': '' }, h('h2', { class: 'row-title', text: 'Songs' }),
        h('div', { class: 'tracklist' }, songs.map((s, i) => h('button', { class: 'track', f: 1, type: 'button', onClick: () => ORA.Music.play(songs, i) }, h('span', { class: 'tr-n', html: ORA.icon.music }), h('span', { class: 'tr-t', text: s.title }), h('span', { class: 'tr-a', text: s.artist || '' }), h('span', { class: 'tr-d', text: '' }))))));
    }
    box.append(h('div', { class: 'bottom-space' }));
  };
  function voice(SR, input, btn, run) {
    try {
      const r = new SR(); r.lang = navigator.language || 'en-IN'; r.interimResults = true; r.maxAlternatives = 1;
      btn.classList.add('listening'); ORA.toast('Listening… say what you want to find', { icon: 'mic', ms: 2500 });
      r.onresult = e => { input.value = [...e.results].map(x => x[0].transcript).join(''); run(); };
      r.onerror = e => { ORA.toast(e.error === 'not-allowed' ? 'Allow the microphone for ORATV to use voice search.' : 'Voice search isn’t available right now. Type instead.'); };
      r.onend = () => btn.classList.remove('listening');
      r.start();
    } catch (e) { btn.classList.remove('listening'); ORA.toast('Voice search isn’t available in this browser.'); }
  }

  /* ================= SETTINGS ================= */
  function openSettings(section) { ORA.Screens.push('settings', { section }); }
  ORA.openSettings = openSettings;
  const onOff = v => (v ? 'On' : 'Off');
  const SECTIONS = [
    ['profiles', 'Profiles', 'users'], ['look', 'Look and feel', 'palette'], ['home', 'Home screen', 'layout'], ['apps', 'Apps', 'apps'],
    ['media', 'My media', 'folder'], ['weather', 'Weather and clock', 'cloud'], ['saver', 'Screensaver and sleep', 'moon'],
    ['startup', 'Opening animation', 'star'], ['backup', 'Backup and reset', 'download'], ['about', 'About ORATV', 'info']
  ];
  ORA.Screens.define('settings', {
    build(el, params) {
      el._sec = (params && params.section) || 'profiles';
      const nav = h('nav', { class: 'set-nav', 'data-row': '', 'aria-label': 'Settings sections' });
      const panel = h('div', { class: 'set-panel scroll', 'data-vscroll': 'page' });
      el.append(h('div', { class: 'settings-wrap' }, h('div', { class: 'set-side' }, h('h1', { class: 'page-title', text: 'Settings' }), nav), panel));
      SECTIONS.forEach(([id, label, icon]) => {
        const b = h('button', { class: 'set-cat' + (id === el._sec ? ' active' : ''), f: 1, type: 'button', 'data-id': id, 'data-autofocus': id === el._sec ? '' : null, onClick: () => { this.open(el, id); const first = panel.querySelector('[data-f]'); if (first) ORA.Focus.set(first); } }, ORA.ico(icon), h('span', { text: label }));
        b._nav = dir => { if (dir === 'right') { const first = panel.querySelector('[data-f]'); if (first) { ORA.Focus.set(panel._last && panel._last.isConnected ? panel._last : first); return true; } } return false; };
        nav.append(b);
      });
      panel.setAttribute('data-row', '');
      el._nav = nav; el._panel = panel;
      this.open(el, el._sec);
      ORA.on('focus', f => { if (el.isConnected && f.classList.contains('set-cat') && f.closest('.screen') === el && f.dataset.id !== el._sec) this.open(el, f.dataset.id); });
      const re = () => { if (el.isConnected && !el.hidden) this.open(el, el._sec, true); };
      ['profile', 'settings', 'media', 'weather', 'sleep'].forEach(n => { const off = ORA.on(n, debounce(re, 120)); (el._offs = el._offs || []).push(off); });
    },
    destroy(el) { (el._offs || []).forEach(f => f()); },
    open(el, id, keep) {
      el._sec = id;
      $$('.set-cat', el._nav).forEach(b => b.classList.toggle('active', b.dataset.id === id));
      const panel = el._panel;
      const keepIdx = keep && ORA.Focus.cur && panel.contains(ORA.Focus.cur) ? $$('[data-f]', panel).indexOf(ORA.Focus.cur) : -1;
      panel.textContent = '';
      const sec = SECTIONS.find(s => s[0] === id);
      panel.append(h('h2', { class: 'set-title', text: sec[1] }));
      const list = h('div', { class: 'set-list' });
      panel.append(list);
      SETTINGS[id](list, el);
      panel.scrollTop = 0;
      if (keepIdx >= 0) { const all = $$('[data-f]', panel); const t = all[Math.min(keepIdx, all.length - 1)]; if (t) ORA.Focus.set(t, { mouse: true }); }
    }
  });
  function opt(label, value, onClick, o = {}) {
    const b = h('button', { class: 'set-row' + (o.danger ? ' danger' : ''), f: 1, type: 'button', onClick },
      o.icon ? ORA.ico(o.icon) : (o.avatar || null),
      h('span', { class: 'sr-text' }, h('span', { class: 'sr-label', text: label }), o.desc ? h('span', { class: 'sr-desc', text: o.desc }) : null),
      value != null ? (o.toggle != null ? h('span', { class: 'toggle' + (o.toggle ? ' on' : ''), role: 'switch', 'aria-checked': String(!!o.toggle) }, h('i')) : (o.swatch ? h('span', { class: 'swatch', style: { background: o.swatch } }) : h('span', { class: 'sr-val', text: value }))) : null,
      o.toggle == null && !o.noArrow ? ORA.ico('arrowR', 'ico sr-go') : null);
    return b;
  }
  const toggleOpt = (label, path, desc) => { const v = path.split('.').reduce((o, k) => o[k], ORA.S); return opt(label, '', () => ORA.set(path, !v), { toggle: v, desc }); };
  const chooseOpt = async (title, path, options) => { const cur = path.split('.').reduce((o, k) => o[k], ORA.S); const v = await UI.choose(title, options, cur); if (v != null) ORA.set(path, v); };

  const SETTINGS = {
    profiles(list) {
      Profiles.list().forEach(p => list.append(opt(p.name + (ORA.profile.id === p.id ? ' (you)' : ''), p.pin ? 'PIN on' : '', () => editProfile(p.id), { avatar: avatar(p, 'xs'), desc: THEMES[p.theme] ? THEMES[p.theme].name : '' })));
      list.append(opt('Add a profile', null, async () => { const n = await UI.prompt('Profile name', { placeholder: 'e.g. Mummy' }); if (n) { const p = Profiles.create(n); ORA.toast(n + ' added'); ORA.emit('profile'); editProfile(p.id); } }, { icon: 'plus' }));
      list.append(toggleOpt('Ask who’s watching when ORATV opens', 'askProfile', 'Only when there is more than one profile'));
    },
    look(list) {
      const p = ORA.profile;
      list.append(opt('Accent colour', THEMES[p.theme].name, async () => {
        const v = await UI.choose('Accent colour', Object.entries(THEMES).map(([k, t]) => ({ label: t.name, value: k, swatch: `radial-gradient(circle at 35% 35%, ${t.b}, ${t.a})` })), p.theme);
        if (v) saveMe({ theme: v });
      }, { swatch: THEMES[p.theme].a, desc: 'Used for focus glow, buttons and the galaxy’s star' }));
      list.append(opt('Wallpaper', WALLS[p.wallpaper || 'galaxy'].name, async () => {
        const v = await UI.choose('Wallpaper', Object.entries(WALLS).map(([k, w]) => ({ label: w.name, desc: w.desc, value: k })), p.wallpaper || 'galaxy');
        if (v) { if (v === 'photos' && !Media.photos().length) ORA.toast('Connect a media folder with photos first.'); saveMe({ wallpaper: v }); }
      }));
      list.append(opt('Text size', { 1: 'Normal', 1.12: 'Large', 1.25: 'Extra large' }[ORA.S.uiScale] || 'Normal', () => chooseOpt('Text size', 'uiScale', [{ label: 'Normal', value: 1 }, { label: 'Large', value: 1.12, desc: 'Good if you sit far from the TV' }, { label: 'Extra large', value: 1.25 }])));
      list.append(opt('Motion', ORA.S.motion === 'calm' ? 'Calm' : 'Full', () => chooseOpt('Motion', 'motion', [{ label: 'Full', value: 'full', desc: 'Moving galaxy and smooth animations' }, { label: 'Calm', value: 'calm', desc: 'Still background, fewer animations. Faster on older computers.' }])));
    },
    home(list) {
      list.append(toggleOpt('Continue watching', 'rows.continue'));
      list.append(toggleOpt('Recently added and shows', 'rows.recent'));
      list.append(toggleOpt('Your music', 'rows.music'));
      list.append(toggleOpt('Photos', 'rows.photos'));
      list.append(toggleOpt('Quick actions', 'rows.quick'));
    },
    apps(list) {
      list.append(opt('Open apps', ORA.S.openMode === 'new' ? 'In a new tab' : 'In this tab', () => chooseOpt('Open apps', 'openMode', [{ label: 'In this tab', value: 'same', desc: 'Press Back on the remote to return to ORATV' }, { label: 'In a new tab', value: 'new', desc: 'Close the tab to return' }])));
      list.append(toggleOpt('YouTube TV layout', 'ytTv', 'Big-screen YouTube. Needs a “YouTube for TV” extension in Chrome, otherwise YouTube shows its normal site.'));
      list.append(opt('Arrange, hide or add apps', null, () => { ORA.Screens.pop(); ORA.Screens.tab('apps', { focus: true }); }, { icon: 'apps' }));
      list.append(opt('Restore the original apps', null, async () => { if (await UI.confirm('Restore the original apps?', 'Hidden apps come back and the order resets for this profile. Apps you added stay.', { ok: 'Restore' })) { saveMe({ order: [], hidden: [], pinned: [] }); ORA.toast('Apps restored'); } }, { icon: 'refresh' }));
    },
    media(list) {
      const st = Media.status;
      list.append(opt('Folder', st === 'none' ? 'Not connected' : Media.rootName + (st === 'locked' ? ' (needs permission)' : ''), connectMedia, { icon: 'folder', desc: st === 'none' ? 'Pick your SSD, pen drive or any folder' : `${Media.videos().length} videos · ${Media.audio().length} songs · ${Media.photos().length} photos` }));
      if (st !== 'none') {
        if (st === 'locked') list.append(opt('Allow access again', null, () => Media.ensureAccess(), { icon: 'lock' }));
        list.append(opt('Read the folder again', Media.scanning ? 'Reading…' : '', () => Media.rescan(), { icon: 'refresh', desc: 'Do this after you add new files' }));
        list.append(opt('Forget this folder', null, async () => { if (await UI.confirm('Forget this folder?', 'Your files stay on the drive. ORATV just stops showing them.', { ok: 'Forget', danger: true, safeFocus: true })) Media.forget(); }, { icon: 'close' }));
      }
      list.append(toggleOpt('Subtitles on by default', 'player.subs', 'Uses .srt or .vtt files with the same name as the video'));
      list.append(toggleOpt('Play the next episode automatically', 'player.autoNext'));
      list.append(opt('Skip buttons jump', ORA.S.player.skip + ' seconds', () => chooseOpt('Skip buttons jump', 'player.skip', [10, 15, 30].map(v => ({ label: v + ' seconds', value: v })))));
      list.append(opt('Slideshow speed', ORA.S.slideshow.interval + ' seconds per photo', () => chooseOpt('Slideshow speed', 'slideshow.interval', [5, 8, 12, 20].map(v => ({ label: v + ' seconds per photo', value: v })))));
      list.append(toggleOpt('Music during slideshows', 'slideshow.music', 'Shuffles your songs while photos play'));
      list.append(opt('Clear saved thumbnails', null, async () => { await ORA.Thumbs.clear(); ORA.toast('Thumbnails cleared. They’re made again as you browse.'); ORA.emit('media'); }, { icon: 'trash' }));
    },
    weather(list) {
      const W = ORA.S.weather;
      list.append(toggleOpt('Show weather', 'weather.show'));
      list.append(opt('City', W.name, pickCity, { icon: 'globe' }));
      list.append(opt('Temperature', W.unit === 'f' ? 'Fahrenheit (°F)' : 'Celsius (°C)', async () => { await chooseOpt('Temperature', 'weather.unit', [{ label: 'Celsius (°C)', value: 'c' }, { label: 'Fahrenheit (°F)', value: 'f' }]); Weather.refresh(true); }));
      list.append(opt('Clock', ORA.S.clock24 ? '24-hour (21:30)' : '12-hour (9:30 PM)', () => chooseOpt('Clock', 'clock24', [{ label: '12-hour (9:30 PM)', value: false }, { label: '24-hour (21:30)', value: true }])));
      const i = Weather.info();
      if (i) list.append(h('p', { class: 'set-note', text: `Now in ${i.city}: ${i.text}, ${i.temp}. Today ${i.lo} to ${i.hi}. Weather by Open-Meteo.` }));
    },
    saver(list) {
      const a = ORA.S.saver.after;
      list.append(opt('Screensaver starts after', a ? a + ' minutes' : 'Never', () => chooseOpt('Screensaver starts after', 'saver.after', [{ label: 'Never', value: 0 }, ...[2, 5, 10, 15, 30].map(v => ({ label: v + ' minutes', value: v }))])));
      list.append(opt('Screensaver style', ORA.S.saver.style === 'photos' ? 'My photos' : 'Galaxy clock', () => chooseOpt('Screensaver style', 'saver.style', [{ label: 'Galaxy clock', value: 'galaxy', desc: 'The galaxy with a slowly drifting clock' }, { label: 'My photos', value: 'photos', desc: 'Your photos with the clock in the corner' }])));
      list.append(opt('Preview the screensaver', null, () => ORA.Saver.show(true), { icon: 'star' }));
      list.append(opt('Sleep timer', ORA.Sleep.end ? 'Ends at ' + ORA.clockText(new Date(ORA.Sleep.end)) : 'Off', () => ORA.Sleep.choose(), { icon: 'moon', desc: 'Pauses videos and music after a set time' }));
    },
    startup(list) {
      list.append(opt('Opening animation', { full: 'Full', short: 'Short', off: 'Off' }[ORA.S.boot], () => chooseOpt('Opening animation', 'boot', [{ label: 'Full', value: 'full', desc: 'The galaxy forms and the star lights up' }, { label: 'Short', value: 'short', desc: 'Just the star and the name' }, { label: 'Off', value: 'off' }])));
      list.append(opt('Watch it again now', null, () => { sessionStorage.setItem('oratv.replay', '1'); location.reload(); }, { icon: 'play' }));
    },
    backup(list) {
      list.append(opt('Save my setup to a file', null, exportSetup, { icon: 'download', desc: 'Profiles, apps, settings and watch progress' }));
      list.append(opt('Restore setup from a file', null, importSetup, { icon: 'upload' }));
      list.append(opt('Reset ORATV', null, resetAll, { icon: 'trash', danger: true, desc: 'Removes everything ORATV saved on this computer' }));
    },
    about(list) {
      list.append(h('div', { class: 'about-card' }, h('img', { src: 'logo.svg', alt: '', class: 'about-mark' }),
        h('div', {}, h('div', { class: 'brand-word big' }, 'ORA', h('span', { class: 'tv', text: 'TV' })), h('p', { class: 'muted', text: 'Version ' + ORA.VERSION }))));
      list.append(opt('Remote guide', null, () => ORA.emit('help'), { icon: 'remote' }));
      if (ORA.installPrompt) list.append(opt('Install ORATV as an app', null, async () => { ORA.installPrompt.prompt(); ORA.installPrompt = null; }, { icon: 'download', desc: 'Opens in its own window, without the browser bar' }));
      list.append(h('div', { class: 'set-note' },
        h('p', { text: 'For a true TV feel, press F11 in Chrome for full screen. To open ORATV full screen every time on Linux, start Chrome with: google-chrome --kiosk <your ORATV link>' }),
        h('p', { text: 'Weather data by Open-Meteo. Your media stays on your drive; ORATV never uploads it.' })));
      list.append(h('a', { class: 'credit', href: 'mailto:awasthysagar0@gmail.com', f: 1 }, 'Designed and built by Sagar'));
    }
  };
  async function editProfile(id) {
    const p = Profiles.get(id); if (!p) return;
    const v = await UI.choose(p.name, [
      ORA.profile.id !== id ? { label: 'Switch to ' + p.name, value: 'use', icon: 'user' } : null,
      { label: 'Rename', value: 'name', icon: 'edit' },
      { label: 'Avatar colour', value: 'avatar', icon: 'palette' },
      { label: p.pin ? 'Change PIN' : 'Lock with a PIN', value: 'pin', icon: 'lock' },
      p.pin ? { label: 'Remove PIN', value: 'nopin', icon: 'close' } : null,
      Profiles.list().length > 1 ? { label: 'Delete profile', value: 'del', icon: 'trash' } : null].filter(Boolean), null);
    if (v === 'use') { if (await unlock(p)) Profiles.use(id); }
    else if (v === 'name') { const n = await UI.prompt('Profile name', { value: p.name }); if (n) Profiles.update(id, { name: n }); }
    else if (v === 'avatar') { const a = await UI.choose('Avatar colour', AVATARS.map((c, i) => ({ label: ['Sunrise', 'Nebula', 'Ocean', 'Mint', 'Coral', 'Lavender', 'Gold', 'Lime'][i], value: i, swatch: `linear-gradient(135deg,${c[0]},${c[1]})` })), p.avatar); if (a != null) Profiles.update(id, { avatar: a }); }
    else if (v === 'pin') {
      if (p.pin && !(await unlock(p, 'Enter the current PIN'))) return;
      const a = await UI.pin('Choose a 4-digit PIN'); if (!a) return;
      const b = await UI.pin('Enter it again'); if (!b) return;
      if (a !== b) { ORA.toast('The PINs didn’t match. Try again.'); return; }
      Profiles.update(id, { pin: await ORA.sha(a) }); ORA.toast(p.name + ' is now locked with a PIN');
    }
    else if (v === 'nopin') { if (await unlock(p)) { Profiles.update(id, { pin: null }); ORA.toast('PIN removed'); } }
    else if (v === 'del') { if (await UI.confirm('Delete ' + p.name + '?', 'Their favourites, apps order and watch progress are removed.', { ok: 'Delete', danger: true, safeFocus: true }) && await unlock(p)) Profiles.remove(id); }
  }
  async function unlock(p, text) {
    if (!p.pin) return true;
    const r = await UI.pin(p.name, { text: text || 'Enter PIN', check: async v => (await ORA.sha(v)) === p.pin });
    return !!r;
  }
  async function pickCity() {
    const q = await UI.prompt('Which city?', { value: '', placeholder: 'e.g. Surat', go: 'Find' });
    if (!q) return;
    try {
      const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=8&language=en&name=' + encodeURIComponent(q));
      const j = await r.json();
      if (!j.results || !j.results.length) { ORA.toast('No city called “' + q + '” was found.'); return; }
      const v = await UI.choose('Pick your city', j.results.map((c, i) => ({ label: c.name, desc: [c.admin1, c.country].filter(Boolean).join(', '), value: i })), null);
      if (v == null) return;
      const c = j.results[v];
      ORA.S.weather = { ...ORA.S.weather, name: c.name, lat: +c.latitude.toFixed(4), lon: +c.longitude.toFixed(4) };
      ORA.saveSettings(); Weather.refresh(true);
    } catch (e) { ORA.toast('Couldn’t reach the weather service. Check the internet connection.'); }
  }
  function exportSetup() {
    const data = { app: 'ORATV', version: ORA.VERSION, at: new Date().toISOString(), store: {} };
    ORA.LS.keys().forEach(k => { if (k !== 'weatherCache') data.store[k] = ORA.LS.get(k); });
    const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: 'ORATV-setup-' + new Date().toISOString().slice(0, 10) + '.json' });
    document.body.append(a); a.click(); a.remove();
    ORA.toast('Setup saved to your Downloads folder');
  }
  function importSetup() {
    const inp = h('input', { type: 'file', accept: '.json,application/json', style: 'position:fixed;left:-9999px' });
    document.body.append(inp);
    inp.addEventListener('change', async () => {
      const f = inp.files[0]; inp.remove(); if (!f) return;
      try {
        const j = JSON.parse(await f.text());
        if (j.app !== 'ORATV' || !j.store) throw new Error('bad');
        if (!(await UI.confirm('Restore this setup?', 'It replaces the profiles, apps and settings on this computer.', { ok: 'Restore' }))) return;
        ORA.LS.keys().forEach(k => ORA.LS.del(k));
        Object.entries(j.store).forEach(([k, v]) => ORA.LS.set(k, v));
        location.reload();
      } catch (e) { ORA.toast('That file isn’t an ORATV setup file.'); }
    });
    inp.click();
  }
  async function resetAll() {
    if (!(await UI.confirm('Reset ORATV?', 'Profiles, apps, settings, watch progress and thumbnails are removed from this computer. Your media files are not touched.', { ok: 'Reset everything', danger: true, safeFocus: true }))) return;
    ORA.LS.keys().forEach(k => ORA.LS.del(k));
    await ORA.IDB.clear('kv'); await ORA.IDB.clear('thumbs');
    location.reload();
  }

  /* ================= who's watching ================= */
  ORA.whoIsWatching = function (atStart) {
    return new Promise(resolve => {
      const list = Profiles.list();
      let L, done = false;
      const pick = async p => {
        if (!(await unlock(p))) return;
        Profiles.use(p.id); done = true; ORA.Layers.close(L, 'done'); resolve(p);
      };
      const grid = h('div', { class: 'who-grid', 'data-row': '' }, list.map(p => h('button', { class: 'who sparkle', f: 1, type: 'button', 'data-autofocus': p.id === (ORA.profile && ORA.profile.id) ? '' : null, onClick: () => pick(p) },
        avatar(p, 'xl'), h('span', { class: 'who-name', text: p.name }), p.pin ? ORA.ico('lock', 'ico who-lock') : null)),
      h('button', { class: 'who add', f: 1, type: 'button', onClick: async () => { const n = await UI.prompt('Profile name', { placeholder: 'e.g. Mummy' }); if (n) { const p = Profiles.create(n); ORA.Layers.close(L, 'done'); done = true; Profiles.use(p.id); resolve(p); } } },
        h('span', { class: 'avatar xl add' }, ORA.ico('plus')), h('span', { class: 'who-name', text: 'Add profile' })));
      const el = h('div', { class: 'who-wrap' }, h('img', { src: 'logo.svg', alt: '', class: 'who-mark' }), h('h1', { class: 'who-title', text: 'Who’s watching?' }), grid,
        h('div', { class: 'who-actions', 'data-row': '' }, UI.btn('Manage profiles', () => { done = true; ORA.Layers.close(L, 'done'); resolve(ORA.profile); openSettings('profiles'); }, { icon: 'gear' })));
      L = ORA.Layers.open(el, { name: 'who', onBack: () => !!atStart, onClose: () => { if (!done) resolve(ORA.profile); } });
    });
  };

  /* ================= first-run welcome ================= */
  ORA.onboard = function () {
    return new Promise(resolve => {
      let L, step = 0, name = '', theme = 'starlight';
      const stage = h('div', { class: 'ob-stage' });
      const dots = h('div', { class: 'ob-dots' }, [0, 1, 2, 3].map(() => h('i')));
      const el = h('div', { class: 'onboard' }, h('div', { class: 'ob-card' }, stage, dots));
      const go = n => { step = n; paint(); };
      const paint = () => {
        [...dots.children].forEach((d, i) => d.classList.toggle('on', i === step));
        stage.textContent = '';
        if (step === 0) {
          stage.append(h('img', { src: 'logo.svg', alt: '', class: 'ob-mark' }), h('h1', { class: 'ob-title' }, 'Welcome to ', h('span', { class: 'brand-word' }, 'ORA', h('span', { class: 'tv', text: 'TV' }))),
            h('p', { class: 'ob-text', text: 'Your TV home screen for apps, movies, music and photos. Use the arrow keys and OK on your remote or keyboard. Back takes you back.' }),
            h('div', { class: 'ob-actions', 'data-row': '' }, UI.btn('Get started', () => go(1), { primary: true, autofocus: true, icon: 'arrowR' })));
        } else if (step === 1) {
          const input = h('input', { class: 'field', f: 1, type: 'text', value: name, placeholder: 'Your name', maxlength: 24, 'aria-label': 'Your name', autocomplete: 'off' });
          const next = () => { name = input.value.trim(); if (!name) { input.classList.remove('bump'); void input.offsetWidth; input.classList.add('bump'); return; } go(2); };
          input.addEventListener('submit-input', next);
          const kb = UI.osk(input, { onSubmit: next, goLabel: 'Next' });
          stage.append(h('h1', { class: 'ob-title', text: 'What should ORATV call you?' }), h('p', { class: 'ob-text', text: 'It’s used for your greeting and your profile. Family members can add their own profiles later.' }), h('div', { class: 'field-row' }, input), kb);
          setTimeout(() => ORA.Focus.set(kb.querySelector('[data-f]')), 30);
        } else if (step === 2) {
          stage.append(h('h1', { class: 'ob-title', text: 'Pick a colour for your stars' }), h('p', { class: 'ob-text', text: 'It lights up whatever you select. You can change it any time in Settings.' }),
            h('div', { class: 'ob-swatches', 'data-row': '' }, Object.entries(THEMES).map(([k, t]) => h('button', { class: 'ob-sw sparkle' + (k === theme ? ' active' : ''), f: 1, type: 'button', 'data-autofocus': k === theme ? '' : null, style: { '--s1': t.a, '--s2': t.b }, 'aria-label': t.name, onClick: () => { theme = k; go(3); } }, h('span', { class: 'ob-orb' }), h('span', { class: 'ob-sw-name', text: t.name })))));
          ORA.on('focus', function f(el2) { if (!stage.isConnected || step !== 2) { ORA.off('focus', f); return; } const k = Object.keys(THEMES).find(x => THEMES[x].name === el2.getAttribute('aria-label')); if (k) { document.documentElement.style.setProperty('--accent', THEMES[k].a); document.documentElement.style.setProperty('--accent-2', THEMES[k].b); ORA.FX.galaxy && ORA.FX.galaxy.setTint(THEMES[k].a); } });
        } else {
          stage.append(h('h1', { class: 'ob-title', text: 'Got movies on an SSD or pen drive?' }), h('p', { class: 'ob-text', text: 'Pick the folder and ORATV sorts it into movies, shows, music and photos. Nothing leaves this computer.' }),
            h('div', { class: 'ob-actions', 'data-row': '' }, UI.btn('Choose a folder', async () => { finish(); await connectMedia(); }, { primary: true, icon: 'folder', autofocus: true }), UI.btn('Maybe later', () => finish())));
        }
        setTimeout(() => { if (step !== 1) ORA.Focus.first(el); }, 20);
      };
      const finish = () => {
        const p = Profiles.create(name || 'Me');
        Profiles.update(p.id, { theme });
        Profiles.use(p.id);
        ORA.set('onboarded', true);
        ORA.Layers.close(L, 'done'); resolve();
      };
      L = ORA.Layers.open(el, { name: 'onboard', focus: false, onBack: () => { if (step > 0) go(step - 1); return true; } });
      paint();
    });
  };

  /* ================= remote guide ================= */
  ORA.on('help', () => {
    if (ORA.Layers.stack.some(l => l.name === 'help')) return;
    const rows = [['Arrow keys', 'Move around'], ['OK / Enter', 'Open or select'], ['Hold OK', 'Options for apps and videos'], ['Back / Esc', 'Go back. On Home, jump to the top'], ['Play/Pause key', 'Play or pause videos and music'], ['F', 'Full screen'], ['S or /', 'Search'], ['H or ?', 'This guide']];
    UI.dialog({ title: 'Remote guide', wide: true, name: 'help', body: h('div', { class: 'help-grid' }, rows.map(([k, v]) => h('div', { class: 'help-row' }, h('kbd', { text: k }), h('span', { text: v })))),
      text: 'Any keyboard, air-mouse remote or mouse works. On the video player, Left and Right skip, Up shows the controls.', buttons: [{ label: 'Got it', value: true, primary: true }] });
  });

  /* ================= screensaver ================= */
  const Saver = (ORA.Saver = {
    active: false, el: null, timer: null, photoT: null,
    show(manual) {
      if (this.active) return;
      this.active = true;
      const clock = h('div', { class: 'sv-clock' }), date = h('div', { class: 'sv-date' });
      const box = h('div', { class: 'sv-box' }, clock, date);
      const photos = ORA.S.saver.style === 'photos' && Media.photos().length;
      const el = h('div', { class: 'saver' + (photos ? ' photos' : '') }, photos ? [h('img', { class: 'sv-img', alt: '' }), h('img', { class: 'sv-img', alt: '' })] : null, box, h('div', { class: 'sv-hint', text: manual ? 'Press any key to return' : '' }));
      document.body.append(el); this.el = el; document.body.classList.add('saver-on');
      requestAnimationFrame(() => el.classList.add('on'));
      const paint = () => {
        clock.textContent = ORA.clockText();
        const i = Weather.info();
        date.textContent = dateText() + (i ? ` · ${i.temp} ${i.text.toLowerCase()}` : '');
        if (!photos) { box.style.left = (8 + Math.random() * 52) + '%'; box.style.top = (12 + Math.random() * 58) + '%'; }
      };
      paint(); this.timer = setInterval(paint, 30000);
      if (!photos && ORA.FX.galaxy) { this.prevMode = ORA.FX.galaxy.mode; ORA.FX.galaxy.setMode('galaxy'); ORA.FX.place('center', 2000); }
      if (photos) {
        let flip = false; const imgs = el.querySelectorAll('.sv-img');
        const next = async () => { const u = await Media.randomPhotoURL(); if (!u || !this.active) return; const a = imgs[flip ? 1 : 0], b = imgs[flip ? 0 : 1]; flip = !flip; a.onload = () => { a.classList.add('on'); b.classList.remove('on'); setTimeout(() => { if (b.src) URL.revokeObjectURL(b.src); }, 3000); }; a.src = u; };
        next(); this.photoT = setInterval(next, 12000);
      }
      ORA.emit('saver', true);
    },
    hide() {
      if (!this.active) return;
      this.active = false; clearInterval(this.timer); clearInterval(this.photoT);
      const el = this.el; el.classList.remove('on'); document.body.classList.remove('saver-on'); setTimeout(() => el.remove(), 600);
      if (ORA.FX.galaxy && this.prevMode) { ORA.FX.galaxy.setMode(this.prevMode); this.prevMode = null; }
      const scr = ORA.Screens.current();
      ORA.FX.place(scr && scr.name === 'home' && !ORA.Layers.top() ? 'home' : 'other', 1200);
      ORA.emit('saver', false);
    }
  });
  document.addEventListener('pointerdown', () => { if (Saver.active) Saver.hide(); }, true);
  setInterval(() => {
    const mins = ORA.S.saver.after;
    if (!mins || Saver.active || ORA.bootActive || document.hidden) return;
    const busy = ORA.Layers.stack.some(l => ['player', 'slideshow', 'launch', 'onboard'].includes(l.name));
    if (busy) { ORA.Idle.last = Date.now(); return; }
    if (Date.now() - ORA.Idle.last > mins * 60000) Saver.show();
  }, 10000);

  /* ================= sleep timer ================= */
  const Sleep = (ORA.Sleep = {
    end: null, t: null, warned: false,
    async choose() {
      const v = await UI.choose('Sleep timer', [{ label: 'Off', value: 0 }, ...[15, 30, 45, 60, 90, 120].map(m => ({ label: m < 60 ? m + ' minutes' : (m / 60) + (m === 60 ? ' hour' : ' hours'), value: m }))], this.end ? -1 : 0, { text: 'ORATV pauses videos and music, then dims the screen.' });
      if (v == null || v === -1) return;
      this.set(v);
    },
    set(m) {
      clearInterval(this.t); this.warned = false;
      this.end = m ? Date.now() + m * 60000 : null;
      if (m) { this.t = setInterval(() => this.tick(), 5000); ORA.toast('Sleep timer set for ' + (m < 60 ? m + ' minutes' : m / 60 + ' hour' + (m > 60 ? 's' : '')), { icon: 'moon' }); }
      else ORA.toast('Sleep timer off', { icon: 'moon' });
      ORA.emit('sleep');
    },
    async tick() {
      if (!this.end) return;
      const left = this.end - Date.now();
      ORA.emit('sleep');
      if (left <= 60000 && !this.warned) {
        this.warned = true;
        const v = await UI.dialog({ title: 'Going to sleep in a minute', text: 'Videos and music will pause.', buttons: [{ label: 'Keep watching (+15 min)', value: 'more', primary: true }, { label: 'Sleep now', value: 'now' }] });
        if (v === 'more') { this.end = Math.max(this.end, Date.now()) + 15 * 60000; this.warned = false; ORA.emit('sleep'); return; }
        if (v === 'now') { this.sleep(); return; }
      }
      if (left <= 0) this.sleep();
    },
    sleep() {
      clearInterval(this.t); this.end = null; this.warned = false; ORA.emit('sleep');
      ORA.Player.pause(); ORA.Music.pause();
      const el = h('div', { class: 'sleep-screen' }, h('div', { class: 'sl-moon', html: ORA.icon.moon }), h('p', { text: 'Sleeping. Press any key to wake ORATV.' }));
      document.body.append(el); requestAnimationFrame(() => el.classList.add('on'));
      const wake = e => { e.preventDefault(); e.stopPropagation(); el.classList.remove('on'); setTimeout(() => el.remove(), 800); window.removeEventListener('keydown', wake, true); window.removeEventListener('pointerdown', wake, true); };
      setTimeout(() => { window.addEventListener('keydown', wake, true); window.addEventListener('pointerdown', wake, true); }, 500);
    }
  });

  /* ================= mini player ================= */
  function buildMini() {
    const mini = $('#mini');
    const art = h('span', { class: 'mini-art' }), t = h('span', { class: 'mini-t' }), s = h('span', { class: 'mini-s' });
    mini.append(art, h('span', { class: 'mini-text' }, t, s), h('span', { class: 'mini-state' }));
    mini.addEventListener('click', () => ORA.Music.openNow());
    let lastKey = null;
    ORA.on('music', () => {
      const cur = ORA.Music.current();
      mini.hidden = !cur;
      if (!cur) return;
      t.textContent = cur.title; s.textContent = cur.artist || (ORA.Music.playing ? 'Playing' : 'Paused');
      mini.querySelector('.mini-state').innerHTML = ORA.icon[ORA.Music.playing ? 'pause' : 'play'];
      mini.classList.toggle('paused', !ORA.Music.playing);
      if (lastKey !== cur.key) { lastKey = cur.key; art.style.backgroundImage = ''; ORA.Thumbs.url(cur).then(u => { if (u) art.style.backgroundImage = `url("${u}")`; }); }
    });
  }

  /* ================= ambient glow follows focus ================= */
  function initAmbient() {
    const amb = $('#ambient');
    let resetT = null;
    ORA.on('focus', el => {
      clearTimeout(resetT);
      const c = el.dataset.glow;
      if (c) { amb.style.setProperty('--glow', c); amb.classList.add('on'); ORA.FX.galaxy && ORA.FX.galaxy.setTint(c); }
      else resetT = setTimeout(() => { amb.classList.remove('on'); ORA.FX.galaxy && ORA.FX.galaxy.setTint(ORA.accent || '#FFC46B'); }, 120);
    });
  }

  ORA.buildShell = function () { buildHeader(); buildMini(); initAmbient(); };
})();
