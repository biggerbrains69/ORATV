/* ORATV — core: helpers, storage, focus engine for remotes, layers, screens, dialogs, on-screen keyboard */
'use strict';
const ORA = (window.ORA = window.ORA || {});
ORA.VERSION = '1.0.0';

/* ---------- tiny helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
ORA.$ = $; ORA.$$ = $$;

function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) {
    for (const k in props) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'style') { if (typeof v === 'string') el.style.cssText = v; else for (const sk in v) { if (sk.startsWith('--')) el.style.setProperty(sk, v[sk]); else el.style[sk] = v[sk]; } }
      else if (k === 'f') { el.setAttribute('data-f', ''); el.tabIndex = -1; }
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k.startsWith('--')) el.style.setProperty(k, v);
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}
ORA.h = h;
ORA.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
ORA.wait = ms => new Promise(r => setTimeout(r, ms));
ORA.uid = () => Math.random().toString(36).slice(2, 9);
ORA.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
ORA.fmtTime = s => {
  if (!isFinite(s) || s < 0) s = 0;
  s = Math.floor(s);
  const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
  return (hh ? hh + ':' + String(mm).padStart(2, '0') : mm) + ':' + String(ss).padStart(2, '0');
};
ORA.reducedMotion = () => document.documentElement.classList.contains('calm');

/* ---------- events ---------- */
const bus = {};
ORA.on = (n, fn) => { (bus[n] = bus[n] || []).push(fn); return () => ORA.off(n, fn); };
ORA.off = (n, fn) => { bus[n] = (bus[n] || []).filter(f => f !== fn); };
ORA.emit = (n, ...a) => { (bus[n] || []).slice().forEach(fn => { try { fn(...a); } catch (e) { console.error(e); } }); };

/* ---------- storage ---------- */
ORA.LS = {
  get(k, d) { try { const v = localStorage.getItem('oratv.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('oratv.' + k, JSON.stringify(v)); } catch (e) { console.warn('storage full?', e); } },
  del(k) { try { localStorage.removeItem('oratv.' + k); } catch (e) { /* ignore */ } },
  keys() { const out = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('oratv.')) out.push(k.slice(6)); } return out; }
};

ORA.IDB = (() => {
  let dbp = null;
  function open() {
    if (!dbp) dbp = new Promise((res, rej) => {
      if (!('indexedDB' in window)) return rej(new Error('no indexedDB'));
      const r = indexedDB.open('oratv', 1);
      r.onupgradeneeded = () => { const db = r.result; db.createObjectStore('kv'); db.createObjectStore('thumbs'); };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  async function run(store, mode, fn) {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction(store, mode);
      const req = fn(t.objectStore(store));
      t.oncomplete = () => res(req && 'result' in req ? req.result : undefined);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    });
  }
  return {
    get: (s, k) => run(s, 'readonly', st => st.get(k)).catch(() => undefined),
    set: (s, k, v) => run(s, 'readwrite', st => st.put(v, k)).catch(e => console.warn(e)),
    del: (s, k) => run(s, 'readwrite', st => st.delete(k)).catch(() => undefined),
    clear: s => run(s, 'readwrite', st => st.clear()).catch(() => undefined),
    keys: s => run(s, 'readonly', st => st.getAllKeys()).catch(() => [])
  };
})();

/* ---------- settings ---------- */
ORA.defaults = {
  clock24: false, motion: 'full', uiScale: 1,
  rows: { continue: true, recent: true, music: true, photos: true, quick: true },
  openMode: 'same', ytTv: false,
  weather: { show: true, name: 'Surat', lat: 21.1702, lon: 72.8311, unit: 'c' },
  saver: { after: 5, style: 'galaxy' },
  boot: 'full', askProfile: true,
  player: { subs: true, autoNext: true, skip: 10 },
  slideshow: { interval: 8, music: false },
  onboarded: false
};
function deepMerge(base, over) {
  const out = Array.isArray(base) ? base.slice() : { ...base };
  if (over && typeof over === 'object') for (const k in over) {
    if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && base[k] && typeof base[k] === 'object') out[k] = deepMerge(base[k], over[k]);
    else out[k] = over[k];
  }
  return out;
}
ORA.S = deepMerge(ORA.defaults, ORA.LS.get('settings', {}));
ORA.saveSettings = () => { ORA.LS.set('settings', ORA.S); ORA.emit('settings'); };
ORA.set = (path, val) => {
  const parts = path.split('.'); let o = ORA.S;
  while (parts.length > 1) { const p = parts.shift(); o[p] = o[p] || {}; o = o[p]; }
  o[parts[0]] = val; ORA.saveSettings();
};

/* ---------- icons (hand-drawn, 24px grid, stroke) ---------- */
const P = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
ORA.icon = {
  star: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 1.5Q13.4 10.6 22.5 12Q13.4 13.4 12 22.5Q10.6 13.4 1.5 12Q10.6 10.6 12 1.5Z"/></svg>`,
  home: P('<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/>'),
  apps: P('<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/>'),
  media: P('<rect x="3" y="5" width="18" height="12.5" rx="2"/><path d="M8 21h8"/><path d="m10.5 8.8 4.2 2.45-4.2 2.45z" fill="currentColor"/>'),
  search: P('<circle cx="10.5" cy="10.5" r="6.2"/><path d="m15.2 15.2 5.3 5.3"/>'),
  gear: P('<circle cx="12" cy="12" r="3.1"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>'),
  play: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7.5 4.8v14.4c0 .8.9 1.3 1.6.9l11.3-7.2c.6-.4.6-1.3 0-1.7L9.1 3.9c-.7-.4-1.6.1-1.6.9Z"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect fill="currentColor" x="6" y="4.5" width="4" height="15" rx="1.2"/><rect fill="currentColor" x="14" y="4.5" width="4" height="15" rx="1.2"/></svg>`,
  back10: P('<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.3 3.8v3.3h3.3"/><text x="12" y="15.4" font-size="7" text-anchor="middle" fill="currentColor" stroke="none" font-family="Lexend, sans-serif" font-weight="600">10</text>'),
  fwd10: P('<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.7 3.8v3.3h-3.3"/><text x="12" y="15.4" font-size="7" text-anchor="middle" fill="currentColor" stroke="none" font-family="Lexend, sans-serif" font-weight="600">10</text>'),
  next: P('<path d="M5 5.5v13l9-6.5z" fill="currentColor"/><path d="M18.5 5.5v13"/>'),
  prev: P('<path d="M19 5.5v13l-9-6.5z" fill="currentColor"/><path d="M5.5 5.5v13"/>'),
  subs: P('<rect x="3" y="5" width="18" height="14" rx="2.2"/><path d="M7 11.5h3M12.5 11.5h4.5M7 15h7M16 15h1"/>'),
  speed: P('<path d="M4.5 16.5a8 8 0 1 1 15 0"/><path d="m12 13.5 3.8-4.3"/><circle cx="12" cy="13.8" r="1.1" fill="currentColor"/>'),
  fit: P('<path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15"/>'),
  moon: P('<path d="M19.5 14.8A8 8 0 0 1 9.2 4.5a7.6 7.6 0 1 0 10.3 10.3Z"/>'),
  mic: P('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>'),
  plus: P('<path d="M12 5v14M5 12h14"/>'),
  check: P('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  edit: P('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'),
  trash: P('<path d="M4.5 7h15M10 7V4.5h4V7M6.5 7l1 13h9l1-13"/>'),
  folder: P('<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H10l2 2h7.5A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/>'),
  film: P('<rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M7.5 4v16M16.5 4v16M3.5 9h4M3.5 15h4M16.5 9h4M16.5 15h4"/>'),
  tv: P('<rect x="3" y="6" width="18" height="12.5" rx="2"/><path d="m8.5 2.5 3.5 3.5 3.5-3.5M8 21.5h8"/>'),
  music: P('<path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'),
  photo: P('<rect x="3" y="4.5" width="18" height="15" rx="2"/><circle cx="8.5" cy="9.5" r="1.8"/><path d="m3.5 17 5-5 4 4 3-3 5 5"/>'),
  shuffle: P('<path d="M3.5 7h3.2c2.3 0 3.6 1.2 5 3.5l1.6 2.9c1.3 2.3 2.7 3.6 5 3.6h2.2"/><path d="M3.5 17h3.2c1.5 0 2.6-.5 3.5-1.5M14.3 8.5c.9-1 2-1.5 3.6-1.5h2.6"/><path d="m18 4.5 2.5 2.5L18 9.5M18 14.5l2.5 2.5-2.5 2.5"/>'),
  repeat: P('<path d="M4 11V9.5A2.5 2.5 0 0 1 6.5 7H19"/><path d="m16 4 3 3-3 3"/><path d="M20 13v1.5a2.5 2.5 0 0 1-2.5 2.5H5"/><path d="m8 20-3-3 3-3"/>'),
  user: P('<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>'),
  users: P('<circle cx="9" cy="9" r="3.5"/><path d="M2.5 19.5a6.5 6.5 0 0 1 13 0"/><path d="M15.5 5.6a3.5 3.5 0 0 1 0 6.8M18 13.6a6.5 6.5 0 0 1 3.5 5.9"/>'),
  lock: P('<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>'),
  full: P('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  refresh: P('<path d="M19.5 9A8 8 0 0 0 5 7.5M4.5 15A8 8 0 0 0 19 16.5"/><path d="M19.5 4v5h-5M4.5 20v-5h5"/>'),
  info: P('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6v.1"/>'),
  keyboard: P('<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.1M9.3 10h.1M12.6 10h.1M15.9 10h.1M18.2 10h.1M6.5 14h11"/>'),
  remote: P('<rect x="7" y="2.5" width="10" height="19" rx="5"/><circle cx="12" cy="9" r="2.4"/><path d="M12 14.5v.1M12 17.5v.1"/>'),
  back: P('<path d="M9.5 6 4 11.5 9.5 17"/><path d="M4.5 11.5h10a5.5 5.5 0 0 1 0 11h-2"/>'),
  close: P('<path d="M6 6l12 12M18 6 6 18"/>'),
  globe: P('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.5 3.5 5.3 3.5 8.5s-1.1 6-3.5 8.5c-2.4-2.5-3.5-5.3-3.5-8.5s1.1-6 3.5-8.5Z"/>'),
  palette: P('<path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.4-1.3-1.7-1.3-3 0-1 .8-1.6 1.8-1.6h2.2a4 4 0 0 0 4-4c0-3.7-3.8-6.7-8.5-6.7Z"/><circle cx="7.8" cy="11" r="1" fill="currentColor"/><circle cx="10.5" cy="7.5" r="1" fill="currentColor"/><circle cx="15" cy="7.8" r="1" fill="currentColor"/>'),
  layout: P('<rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M3.5 10h17M10 10v10"/>'),
  cloud: P('<path d="M7 18.5h10.5a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.2A3.5 3.5 0 0 0 7 18.5Z"/>'),
  download: P('<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>'),
  upload: P('<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 19.5h14"/>'),
  heart: P('<path d="M12 20s-7.5-4.4-7.5-10a4.4 4.4 0 0 1 7.5-3.1A4.4 4.4 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10Z"/>'),
  pin: P('<path d="M9 4h6l-1 6 3.5 3.5h-11L10 10z"/><path d="M12 13.5V20"/>'),
  eyeoff: P('<path d="M3.5 3.5l17 17"/><path d="M10.6 6.1A9.6 9.6 0 0 1 12 6c5.4 0 8.5 6 8.5 6a14 14 0 0 1-2.6 3.3M6.6 7.6C4.6 9.1 3.5 12 3.5 12s3.1 6 8.5 6c1.5 0 2.8-.4 3.9-1"/>'),
  arrowL: P('<path d="M14.5 6 8.5 12l6 6"/>'),
  arrowR: P('<path d="m9.5 6 6 6-6 6"/>'),
  sun: P('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>'),
  cloudsun: P('<path d="M8.5 7.2A3.6 3.6 0 0 1 15 8.4"/><path d="M8.5 2.8v1.6M3.6 7.6h1.6M4.9 4l1.1 1.1"/><path d="M8 20h9.5a3.6 3.6 0 0 0 .4-7.2 5.3 5.3 0 0 0-10.2 1A3.2 3.2 0 0 0 8 20Z"/>'),
  cloudmoon: P('<path d="M13.8 4.2a4.2 4.2 0 0 0 4.9 5.6 4.3 4.3 0 0 1-1 .8"/><path d="M7.5 20h9a3.6 3.6 0 0 0 .4-7.2 5.3 5.3 0 0 0-10.2 1A3.2 3.2 0 0 0 7.5 20Z"/>'),
  rain: P('<path d="M7 15h10.5a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.2A3.4 3.4 0 0 0 7 15Z"/><path d="m8.5 18-1 2.5M12.5 18l-1 2.5M16.5 18l-1 2.5"/>'),
  storm: P('<path d="M7 14.5h10.5a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.2A3.4 3.4 0 0 0 7 14.5Z"/><path d="m12.5 15-2.5 4h3.5l-2 3.5"/>'),
  fog: P('<path d="M4 9.5h16M6 13h12M4 16.5h16M7.5 20h9"/>'),
  snow: P('<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/>'),
  moonw: P('<path d="M19 14.5A7.6 7.6 0 0 1 9.5 5a7.2 7.2 0 1 0 9.5 9.5Z"/>')
};
ORA.ico = (name, cls = 'ico') => h('span', { class: cls, html: ORA.icon[name] || '' });

/* ---------- focus engine (arrow keys / remote) ---------- */
function visible(el) {
  if (!el || !el.isConnected) return false;
  if (el.closest('[hidden],[inert]')) return false;
  const r = el.getClientRects();
  return r.length > 0 && r[0].width > 0 && r[0].height > 0;
}
function gap(a1, a2, b1, b2) { if (b2 < a1) return a1 - b2; if (b1 > a2) return b1 - a2; return 0; }
function score(a, b, dir) {
  const acx = (a.left + a.right) / 2, acy = (a.top + a.bottom) / 2;
  const bcx = (b.left + b.right) / 2, bcy = (b.top + b.bottom) / 2;
  if (dir === 'right') { if (bcx <= acx + 2 || b.left < a.left + 3) return Infinity; return Math.max(0, b.left - a.right) + gap(a.top, a.bottom, b.top, b.bottom) * 4 + Math.abs(bcy - acy) * 0.4; }
  if (dir === 'left') { if (bcx >= acx - 2 || b.right > a.right - 3) return Infinity; return Math.max(0, a.left - b.right) + gap(a.top, a.bottom, b.top, b.bottom) * 4 + Math.abs(bcy - acy) * 0.4; }
  if (dir === 'down') { if (bcy <= acy + 2 || b.top < a.top + 3) return Infinity; return Math.max(0, b.top - a.bottom) + gap(a.left, a.right, b.left, b.right) * 1.3 + Math.abs(bcx - acx) * 0.12; }
  if (dir === 'up') { if (bcy >= acy - 2 || b.bottom > a.bottom - 3) return Infinity; return Math.max(0, a.top - b.bottom) + gap(a.left, a.right, b.left, b.right) * 1.3 + Math.abs(bcx - acx) * 0.12; }
  return Infinity;
}
const smooth = () => (ORA.reducedMotion() ? 'auto' : 'smooth');

function ensureVisible(el) {
  const hs = el.closest('[data-hscroll]');
  if (hs) {
    const r = el.getBoundingClientRect(), c = hs.getBoundingClientRect();
    const cs = getComputedStyle(hs);
    const pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0;
    let dx = 0;
    if (r.left < c.left + pl) dx = r.left - (c.left + pl);
    else if (r.right > c.right - pr) dx = r.right - (c.right - pr);
    if (Math.abs(dx) > 1) hs.scrollTo({ left: hs.scrollLeft + dx, behavior: smooth() });
  }
  const vs = el.closest('[data-vscroll]');
  if (vs) {
    const anchor = el.closest('[data-vanchor]') || el;
    const c = vs.getBoundingClientRect();
    const r = anchor.getBoundingClientRect();
    let target;
    if (anchor.hasAttribute('data-vtop')) target = 0;
    else if (vs.dataset.vscroll === 'rows') target = vs.scrollTop + (r.top - c.top) - c.height * 0.2;
    else {
      const m = c.height * 0.12;
      if (r.top < c.top + m) target = vs.scrollTop + (r.top - c.top) - m;
      else if (r.bottom > c.bottom - m) target = vs.scrollTop + (r.bottom - c.bottom) + m;
    }
    if (target != null) {
      target = ORA.clamp(target, 0, vs.scrollHeight - vs.clientHeight);
      if (Math.abs(target - vs.scrollTop) > 1) vs.scrollTo({ top: target, behavior: smooth() });
    }
  }
}

const Focus = (ORA.Focus = {
  cur: null,
  scope() { const top = ORA.Layers.top(); return top ? top.el : $('#main'); },
  candidates(scope) { return $$('[data-f]', scope).filter(e => !e.disabled && visible(e)); },
  set(el, o = {}) {
    if (!el) return;
    if (this.cur && this.cur !== el) this.cur.classList.remove('is-focused');
    this.cur = el;
    el.classList.add('is-focused');
    if (document.activeElement !== el) { try { el.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    const row = el.closest('[data-row]'); if (row) row._last = el;
    const sc = this.scope(); if (sc) sc._lastFocus = el;
    const scr = el.closest('.screen'); if (scr) scr._lastFocus = el;
    if (!o.mouse) ensureVisible(el);
    ORA.emit('focus', el, o);
  },
  first(scope = this.scope()) {
    if (!scope) return;
    if (scope === $('#main')) { const scr = ORA.Screens.current(); if (scr && !scr.el.hidden && this.candidates(scr.el).length) scope = scr.el; }
    const ok = e => e && e.isConnected && scope.contains(e) && visible(e);
    const pref = ok(scope._lastFocus) ? scope._lastFocus : null;
    const auto = $$('[data-autofocus]', scope).find(visible);
    const el = pref || auto || this.candidates(scope)[0];
    if (el) this.set(el);
  },
  move(dir) {
    const scope = this.scope();
    let cur = this.cur;
    if (!cur || !scope.contains(cur) || !visible(cur)) { this.first(scope); return true; }
    if (typeof cur._nav === 'function' && cur._nav(dir) === true) return true;
    const trap = cur.closest('[data-trap]');
    const pool = this.candidates(trap || scope).filter(e => e !== cur);
    const a = cur.getBoundingClientRect();
    let best = null, bs = Infinity;
    for (const e of pool) { const s = score(a, e.getBoundingClientRect(), dir); if (s < bs) { bs = s; best = e; } }
    if (best && (dir === 'up' || dir === 'down')) {
      const cr = cur.closest('[data-row]'), br = best.closest('[data-row]');
      if (br && br !== cr && br._last && br._last !== best && pool.includes(br._last)) best = br._last;
    }
    if (best) { this.set(best); return true; }
    cur.classList.remove('bump'); void cur.offsetWidth; cur.classList.add('bump');
    ORA.emit('edge', dir, cur);
    return false;
  }
});

/* ---------- layers (dialogs, players, overlays) ---------- */
const Layers = (ORA.Layers = {
  stack: [],
  top() { return this.stack[this.stack.length - 1] || null; },
  open(el, o = {}) {
    const L = { el, onKey: o.onKey, onBack: o.onBack, onClose: o.onClose, prev: Focus.cur, opaque: !!o.opaque, name: o.name || '' };
    el.classList.add('layer');
    if (o.opaque) el.classList.add('opaque');
    $('#layers').append(el);
    this.stack.push(L);
    document.body.classList.toggle('has-opaque', this.stack.some(x => x.opaque));
    $('#main').inert = true;
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('open')));
    if (o.focus !== false) setTimeout(() => { if (this.top() === L) Focus.first(el); }, 0);
    ORA.emit('layers', this.stack.length);
    return L;
  },
  close(L = this.top(), how = 'back') {
    const i = this.stack.indexOf(L); if (i < 0) return;
    this.stack.splice(i, 1);
    const el = L.el;
    el.classList.remove('open'); el.classList.add('closing');
    setTimeout(() => el.remove(), ORA.reducedMotion() ? 0 : 260);
    document.body.classList.toggle('has-opaque', this.stack.some(x => x.opaque));
    if (!this.stack.length) $('#main').inert = false;
    if (L.onClose) { try { L.onClose(how); } catch (e) { console.error(e); } }
    if (this.top() === null || i === this.stack.length) {
      const back = L.prev && L.prev.isConnected && visible(L.prev) && this.scopeOf(L.prev) === Focus.scope() ? L.prev : null;
      if (back) Focus.set(back, { mouse: true }); else Focus.first();
    }
    ORA.emit('layers', this.stack.length);
  },
  scopeOf(el) { const l = el.closest('.layer'); return l || $('#main'); },
  closeAll() { while (this.stack.length) this.close(this.top(), 'all'); }
});

/* ---------- screens (tabs + pushed screens) ---------- */
const Screens = (ORA.Screens = {
  defs: {}, cache: {}, stack: [], tabName: 'home',
  define(name, def) { this.defs[name] = def; },
  current() { return this.stack[this.stack.length - 1] || null; },
  _make(name, params) {
    const def = this.defs[name];
    const el = h('section', { class: 'screen screen-' + name, 'data-screen': name, hidden: true });
    $('#screens').append(el);
    const inst = { name, el, def, params };
    def.build && def.build(el, params, inst);
    return inst;
  },
  _show(inst, dir) {
    inst.el.hidden = false;
    inst.el.classList.remove('leave-l', 'leave-r');
    inst.el.classList.add(dir === 'back' ? 'enter-back' : 'enter');
    setTimeout(() => inst.el.classList.remove('enter', 'enter-back'), 420);
    inst.def.show && inst.def.show(inst.el, inst.params, inst);
    document.body.dataset.screen = inst.name;
    ORA.emit('screen', inst.name);
  },
  _hide(inst) { inst.def.hide && inst.def.hide(inst.el, inst); inst.el.hidden = true; },
  tab(name, o = {}) {
    if (!this.defs[name]) return;
    while (this.stack.length > 1) this.pop(true);
    const cur = this.current();
    if (cur && cur.name === name) { if (o.focus) Focus.first(cur.el); return; }
    if (cur) this._hide(cur);
    let inst = this.cache[name];
    if (!inst) inst = this.cache[name] = this._make(name);
    this.stack = [inst];
    this.tabName = name;
    this._show(inst, o.dir);
    ORA.emit('tab', name);
    if (o.focus !== false) Focus.first(inst.el);
  },
  push(name, params) {
    const cur = this.current();
    if (cur) { cur.savedFocus = Focus.cur; this._hide(cur); }
    const inst = this._make(name, params);
    this.stack.push(inst);
    this._show(inst);
    Focus.first(inst.el);
    return inst;
  },
  pop(silent) {
    if (this.stack.length < 2) return false;
    const inst = this.stack.pop();
    this._hide(inst);
    inst.def.destroy && inst.def.destroy(inst.el, inst);
    inst.el.remove();
    const prev = this.current();
    if (!silent) {
      this._show(prev, 'back');
      if (prev.savedFocus && prev.savedFocus.isConnected && visible(prev.savedFocus)) Focus.set(prev.savedFocus);
      else Focus.first(prev.el);
    } else { prev.el.hidden = false; document.body.dataset.screen = prev.name; }
    return true;
  },
  refresh(name) { const inst = this.cache[name]; if (inst && inst.def.refresh) inst.def.refresh(inst.el, inst); }
});

/* ---------- back handling (keys + browser history) ---------- */
ORA.back = function () {
  ORA.emit('activity');
  if (ORA.Saver && ORA.Saver.active) { ORA.Saver.hide(); return; }
  const L = Layers.top();
  if (L) { if (L.onBack && L.onBack() === true) return; Layers.close(L, 'back'); return; }
  if (Screens.pop()) return;
  if (Screens.tabName !== 'home') { Screens.tab('home', { dir: 'back' }); return; }
  const home = Screens.current();
  if (home && home.def.backHome && home.def.backHome(home.el) === true) return;
};
ORA.historyGuard = function () {
  try {
    if (!history.state || history.state.ora !== 'top') {
      history.replaceState({ ora: 'base' }, '');
      history.pushState({ ora: 'top' }, '');
    }
  } catch (e) { /* ignore */ }
  window.addEventListener('popstate', () => {
    ORA.back();
    try { if (!history.state || history.state.ora !== 'top') history.pushState({ ora: 'top' }, ''); } catch (e) { /* ignore */ }
  });
};

/* ---------- keys ---------- */
function keyName(e) {
  const k = e.key, c = e.keyCode;
  switch (k) {
    case 'ArrowUp': case 'Up': return 'up';
    case 'ArrowDown': case 'Down': return 'down';
    case 'ArrowLeft': case 'Left': return 'left';
    case 'ArrowRight': case 'Right': return 'right';
    case 'Enter': case 'Select': case 'Accept': return 'enter';
    case ' ': case 'Spacebar': return 'space';
    case 'Escape': case 'Esc': case 'BrowserBack': case 'GoBack': return 'back';
    case 'Backspace': return 'backspace';
    case 'MediaPlayPause': case 'MediaPlay': case 'MediaPause': return 'playpause';
    case 'MediaStop': return 'stop';
    case 'MediaTrackNext': return 'nexttrack';
    case 'MediaTrackPrevious': return 'prevtrack';
    case 'MediaFastForward': return 'ff';
    case 'MediaRewind': return 'rw';
    case 'ContextMenu': return 'menu';
    case 'Tab': return e.shiftKey ? 'left' : 'right';
    case 'Home': case 'BrowserHome': return 'home';
  }
  if (c === 461 || c === 10009) return 'back';
  if (c === 415 || c === 19) return 'playpause';
  return k && k.length === 1 ? 'char' : k;
}
ORA.keyName = keyName;

let lastMove = 0, enterTimer = null, enterEl = null, enterLong = false;
function isTyping(t) { return t && ((t.tagName === 'INPUT' && !['range', 'checkbox', 'button', 'file'].includes(t.type)) || t.tagName === 'TEXTAREA') && !t.readOnly; }

function activate(el) {
  if (!el) return;
  el.classList.remove('press'); void el.offsetWidth; el.classList.add('press');
  el.click();
}
ORA.activate = activate;

function onKeyDown(e) {
  ORA.emit('activity');
  if (ORA.bootActive) { e.preventDefault(); ORA.emit('boot-skip'); return; }
  if (ORA.Saver && ORA.Saver.active) { e.preventDefault(); ORA.Saver.hide(); return; }
  const k = keyName(e);
  const typing = isTyping(e.target);
  const top = Layers.top();
  const scr = Screens.current();
  const hook = top ? top.onKey : (scr && scr.def.onKey ? (kk, ev) => scr.def.onKey(kk, ev, scr) : null);
  if (hook && hook(k, e, typing) === true) { e.preventDefault(); return; }
  if (typing) {
    if (k === 'up' || k === 'down') { e.preventDefault(); Focus.move(k); }
    else if (k === 'enter') { e.preventDefault(); e.target.dispatchEvent(new CustomEvent('submit-input')); }
    else if (k === 'back' && e.key === 'Escape') { e.preventDefault(); ORA.back(); }
    else if ((k === 'left' && e.target.selectionStart === 0 && e.target.selectionEnd === 0) || (k === 'right' && e.target.selectionStart === e.target.value.length)) { e.preventDefault(); Focus.move(k); }
    return;
  }
  switch (k) {
    case 'up': case 'down': case 'left': case 'right': {
      e.preventDefault();
      const now = performance.now();
      if (e.repeat && now - lastMove < 75) return;
      lastMove = now; Focus.move(k); return;
    }
    case 'enter': case 'space': {
      e.preventDefault();
      if (e.repeat) return;
      const el = Focus.cur;
      if (!el || !visible(el)) { Focus.first(); return; }
      if (el.hasAttribute('data-long')) {
        enterEl = el; enterLong = false;
        clearTimeout(enterTimer);
        enterTimer = setTimeout(() => { enterLong = true; el.dispatchEvent(new CustomEvent('longpress')); }, 600);
      } else activate(el);
      return;
    }
    case 'back': case 'backspace': e.preventDefault(); ORA.back(); return;
    case 'menu': { e.preventDefault(); const el = Focus.cur; if (el && el.hasAttribute('data-long')) el.dispatchEvent(new CustomEvent('longpress')); return; }
    case 'home': e.preventDefault(); Layers.closeAll(); Screens.tab('home', { focus: true }); return;
    case 'playpause': case 'nexttrack': case 'prevtrack': case 'stop': case 'ff': case 'rw':
      e.preventDefault(); ORA.emit('mediakey', k); return;
    case 'char': {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const ch = e.key.toLowerCase();
      if (ch === 'f') { e.preventDefault(); ORA.toggleFullscreen(); }
      else if (ch === '/' || ch === 's') { if (!top) { e.preventDefault(); Screens.tab('search', { focus: true }); } }
      else if (ch === '?' || ch === 'h') { e.preventDefault(); ORA.emit('help'); }
      return;
    }
  }
}
function onKeyUp(e) {
  const k = keyName(e);
  if ((k === 'enter' || k === 'space') && enterEl) {
    clearTimeout(enterTimer);
    const el = enterEl; enterEl = null;
    if (!enterLong && el.isConnected) activate(el);
    enterLong = false;
  }
}

/* ---------- mouse support ---------- */
let cursorTimer = null;
function showCursor() {
  document.body.classList.remove('no-cursor');
  clearTimeout(cursorTimer);
  cursorTimer = setTimeout(() => document.body.classList.add('no-cursor'), 3500);
}
function initPointer() {
  let lastX = -1, lastY = -1;
  document.addEventListener('pointermove', e => {
    if (Math.abs(e.clientX - lastX) + Math.abs(e.clientY - lastY) < 2) return;
    lastX = e.clientX; lastY = e.clientY;
    showCursor(); ORA.emit('activity');
    const el = e.target.closest && e.target.closest('[data-f]');
    if (el && el !== Focus.cur && !el.disabled && Focus.scope().contains(el)) Focus.set(el, { mouse: true });
  }, { passive: true });
  document.addEventListener('pointerdown', () => ORA.emit('activity'), { passive: true });
  document.addEventListener('contextmenu', e => {
    const el = e.target.closest && e.target.closest('[data-long]');
    if (el) { e.preventDefault(); Focus.set(el, { mouse: true }); el.dispatchEvent(new CustomEvent('longpress')); }
  });
  document.addEventListener('wheel', e => {
    const vs = e.target.closest && e.target.closest('[data-vscroll]');
    const hs = e.target.closest && e.target.closest('[data-hscroll]');
    if (hs && (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY))) { hs.scrollLeft += e.deltaX || e.deltaY; e.preventDefault(); return; }
    if (vs) { vs.scrollTop += e.deltaY; e.preventDefault(); }
  }, { passive: false });
}

ORA.toggleFullscreen = function () {
  try {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => ORA.toast('Press F11 for full screen'));
  } catch (e) { ORA.toast('Press F11 for full screen'); }
};

/* ---------- toasts ---------- */
ORA.toast = function (text, o = {}) {
  const box = $('#toasts'); if (!box) return;
  const t = h('div', { class: 'toast', role: 'status' }, o.icon ? ORA.ico(o.icon) : ORA.ico('star', 'ico spark-ico'), h('span', { text }));
  box.append(t);
  requestAnimationFrame(() => t.classList.add('in'));
  setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 400); }, o.ms || 3200);
};

/* ---------- dialogs ---------- */
const UI = (ORA.ui = {});
UI.btn = (label, onClick, o = {}) => h('button', { class: 'btn' + (o.primary ? ' primary' : '') + (o.danger ? ' danger' : '') + (o.cls ? ' ' + o.cls : ''), f: 1, type: 'button', 'data-autofocus': o.autofocus || null, onClick, 'aria-label': o.aria || null }, o.icon ? ORA.ico(o.icon) : null, label ? h('span', { text: label }) : null);

UI.dialog = function ({ title, text, body, buttons = [], wide, cls, onKey, name }) {
  return new Promise(resolve => {
    let done = false, L;
    const finish = v => { if (done) return; done = true; resolve(v); if (Layers.stack.includes(L)) Layers.close(L, 'done'); };
    const btnRow = h('div', { class: 'dlg-actions' }, buttons.map((b, i) => UI.btn(b.label, () => finish(b.value), { primary: b.primary, danger: b.danger, icon: b.icon, autofocus: b.focus || (i === 0 && !buttons.some(x => x.focus)) })));
    const el = h('div', { class: 'dialog-wrap ' + (cls || '') },
      h('div', { class: 'dialog' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title || 'Dialog' },
        title ? h('h2', { class: 'dlg-title', text: title }) : null,
        text ? h('p', { class: 'dlg-text', text }) : null,
        body || null,
        buttons.length ? btnRow : null));
    L = Layers.open(el, { onKey, name, onClose: () => { if (!done) { done = true; resolve(null); } } });
  });
};
UI.confirm = (title, text, o = {}) => UI.dialog({ title, text, buttons: [{ label: o.ok || 'OK', value: true, primary: !o.danger, danger: o.danger, focus: !o.safeFocus }, { label: o.cancel || 'Cancel', value: false, focus: !!o.safeFocus }] }).then(v => v === true);
UI.alert = (title, text) => UI.dialog({ title, text, buttons: [{ label: 'OK', value: true, primary: true }] });

/* List chooser: options [{label, value, desc, icon}] */
UI.choose = function (title, options, current, o = {}) {
  return new Promise(resolve => {
    let L, done = false;
    const list = h('div', { class: 'choose-list', 'data-vscroll': 'list' }, options.map(opt => {
      const sel = opt.value === current;
      return h('button', { class: 'choose-item' + (sel ? ' selected' : ''), f: 1, type: 'button', 'data-autofocus': sel ? '' : null, onClick: () => { done = true; resolve(opt.value); Layers.close(L, 'done'); } },
        opt.swatch ? h('span', { class: 'swatch', style: { background: opt.swatch } }) : (opt.icon ? ORA.ico(opt.icon) : null),
        h('span', { class: 'ci-text' }, h('span', { class: 'ci-label', text: opt.label }), opt.desc ? h('span', { class: 'ci-desc', text: opt.desc }) : null),
        sel ? ORA.ico('check', 'ico ci-check') : null);
    }));
    const el = h('div', { class: 'dialog-wrap' }, h('div', { class: 'dialog chooser' + (o.wide ? ' wide' : ''), role: 'dialog', 'aria-label': title },
      h('h2', { class: 'dlg-title', text: title }), o.text ? h('p', { class: 'dlg-text', text: o.text }) : null, list));
    L = Layers.open(el, { onClose: () => { if (!done) resolve(null); } });
  });
};

/* ---------- on-screen keyboard ---------- */
const OSK_ROWS = {
  abc: ['1234567890', 'qwertyuiop', "asdfghjkl'", 'zxcvbnm,.-'],
  sym: ['!@#$%^&*()', '/:;?_+=~"\\', '[]{}<>|`€₹', '.,-@/:_#&?']
};
UI.osk = function (input, o = {}) {
  let mode = 'abc', caps = false;
  const grid = h('div', { class: 'osk', 'data-row': '' });
  function insert(txt) {
    const s = input.selectionStart ?? input.value.length, e = input.selectionEnd ?? input.value.length;
    input.value = input.value.slice(0, s) + txt + input.value.slice(e);
    const p = s + txt.length; try { input.setSelectionRange(p, p); } catch (err) { /* number inputs */ }
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function bksp() {
    const s = input.selectionStart ?? input.value.length, e = input.selectionEnd ?? input.value.length;
    if (s === e && s > 0) { input.value = input.value.slice(0, s - 1) + input.value.slice(e); try { input.setSelectionRange(s - 1, s - 1); } catch (err) { /* */ } }
    else if (s !== e) { input.value = input.value.slice(0, s) + input.value.slice(e); try { input.setSelectionRange(s, s); } catch (err) { /* */ } }
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function render() {
    const keep = Focus.cur && grid.contains(Focus.cur) ? [...grid.querySelectorAll('[data-f]')].indexOf(Focus.cur) : -1;
    grid.textContent = '';
    for (const row of OSK_ROWS[mode]) {
      const r = h('div', { class: 'osk-row' });
      for (const ch of row) {
        const c = caps && mode === 'abc' ? ch.toUpperCase() : ch;
        r.append(h('button', { class: 'key', f: 1, type: 'button', onClick: () => insert(c) }, c));
      }
      grid.append(r);
    }
    const last = h('div', { class: 'osk-row bottom' },
      h('button', { class: 'key wide2' + (caps ? ' on' : ''), f: 1, type: 'button', onClick: () => { caps = !caps; render(); } }, mode === 'abc' ? 'Shift' : ''),
      h('button', { class: 'key wide2', f: 1, type: 'button', onClick: () => { mode = mode === 'abc' ? 'sym' : 'abc'; render(); } }, mode === 'abc' ? '#+=' : 'abc'),
      h('button', { class: 'key space', f: 1, type: 'button', onClick: () => insert(' ') }, 'Space'),
      o.url ? h('button', { class: 'key wide2', f: 1, type: 'button', onClick: () => insert('.com') }, '.com') : null,
      h('button', { class: 'key wide2', f: 1, type: 'button', 'aria-label': 'Delete', onClick: bksp }, ORA.ico('back')),
      h('button', { class: 'key wide2 go', f: 1, type: 'button', onClick: () => o.onSubmit && o.onSubmit(input.value) }, o.goLabel || 'Done'));
    if (mode === 'sym' || !caps) last.firstChild.textContent = mode === 'abc' ? 'Shift' : '·';
    grid.append(last);
    if (keep >= 0) { const all = grid.querySelectorAll('[data-f]'); Focus.set(all[Math.min(keep, all.length - 1)]); }
  }
  render();
  return grid;
};

/* Text prompt with on-screen keyboard */
UI.prompt = function (title, o = {}) {
  return new Promise(resolve => {
    let L, done = false;
    const input = h('input', { class: 'field', f: 1, type: o.type || 'text', value: o.value || '', placeholder: o.placeholder || '', autocomplete: 'off', spellcheck: 'false', 'aria-label': title, maxlength: o.max || 200 });
    input.value = o.value || '';
    const submit = () => { const v = input.value.trim(); if (!v && !o.allowEmpty) { input.classList.remove('bump'); void input.offsetWidth; input.classList.add('bump'); return; } done = true; resolve(v); Layers.close(L, 'done'); };
    input.addEventListener('submit-input', submit);
    const kb = UI.osk(input, { onSubmit: submit, url: o.url, goLabel: o.go || 'Done' });
    const el = h('div', { class: 'dialog-wrap' }, h('div', { class: 'dialog wide prompt', role: 'dialog', 'aria-label': title },
      h('h2', { class: 'dlg-title', text: title }), o.text ? h('p', { class: 'dlg-text', text: o.text }) : null,
      h('div', { class: 'field-row' }, input), kb));
    L = Layers.open(el, { onClose: () => { if (!done) resolve(null); }, focus: false });
    setTimeout(() => { const firstKey = kb.querySelector('[data-f]'); Focus.set(o.focusInput ? input : (firstKey || input)); input.setSelectionRange && input.type === 'text' && input.setSelectionRange(input.value.length, input.value.length); }, 30);
  });
};

/* PIN pad: returns 4-digit string or null */
UI.pin = function (title, o = {}) {
  return new Promise(resolve => {
    let L, done = false, val = '';
    const dots = h('div', { class: 'pin-dots' }, [0, 1, 2, 3].map(() => h('span', { class: 'pin-dot' })));
    const msg = h('p', { class: 'dlg-text pin-msg', text: o.text || 'Enter 4 digits' });
    const paint = () => [...dots.children].forEach((d, i) => d.classList.toggle('on', i < val.length));
    const add = d => {
      if (val.length >= 4) return; val += d; paint();
      if (val.length === 4) setTimeout(async () => {
        if (o.check) {
          const ok = await o.check(val);
          if (!ok) { dots.classList.remove('shake'); void dots.offsetWidth; dots.classList.add('shake'); msg.textContent = 'Wrong PIN. Try again.'; val = ''; paint(); return; }
        }
        done = true; resolve(val); Layers.close(L, 'done');
      }, 180);
    };
    const del = () => { val = val.slice(0, -1); paint(); };
    const pad = h('div', { class: 'pin-pad', 'data-row': '' },
      ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'].map(k => {
        if (k === 'del') return h('button', { class: 'key pin-key', f: 1, type: 'button', 'aria-label': 'Delete', onClick: del }, ORA.ico('back'));
        if (k === 'ok') return h('button', { class: 'key pin-key', f: 1, type: 'button', 'aria-label': 'Cancel', onClick: () => Layers.close(L, 'back') }, ORA.ico('close'));
        return h('button', { class: 'key pin-key', f: 1, type: 'button', 'data-autofocus': k === '5' ? '' : null, onClick: () => add(k) }, k);
      }));
    const el = h('div', { class: 'dialog-wrap' }, h('div', { class: 'dialog pin', role: 'dialog', 'aria-label': title }, h('h2', { class: 'dlg-title', text: title }), msg, dots, pad));
    L = Layers.open(el, {
      onClose: () => { if (!done) resolve(null); },
      onKey: (k, e) => { if (k === 'char' && /^[0-9]$/.test(e.key)) { add(e.key); return true; } if (k === 'backspace') { del(); return true; } return false; }
    });
  });
};

ORA.sha = async s => {
  try {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('oratv:' + s));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  } catch (e) { return 'p:' + btoa(s); }
};

/* ---------- idle detection ---------- */
ORA.Idle = { last: Date.now() };
ORA.on('activity', () => { ORA.Idle.last = Date.now(); });

/* ---------- init input ---------- */
ORA.initInput = function () {
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  initPointer();
  showCursor();
};
