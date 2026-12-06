/* ORATV — My Media: library scanning, thumbnails, tags, video player, music player, photo slideshow */
'use strict';
(function () {
  const ORA = window.ORA, h = ORA.h, $ = ORA.$, UI = ORA.ui;

  const VIDEO = new Set(['mp4', 'm4v', 'webm', 'mkv', 'mov', 'avi', 'wmv', 'flv', 'mpg', 'mpeg', 'ts', 'm2ts', '3gp', 'ogv']);
  const AUDIO = new Set(['mp3', 'm4a', 'aac', 'wav', 'flac', 'ogg', 'oga', 'opus', 'wma']);
  const IMAGE = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'bmp']);
  const SUBS = new Set(['srt', 'vtt']);
  const COVER_NAMES = /^(poster|folder|cover|front|album|thumb)\.(jpe?g|png|webp)$/i;
  const SKIP_DIR = /^(\.|\$|System Volume Information$|lost\+found$|node_modules$|@eaDir$|\#recycle$|RECYCLER$|Android$)/i;

  const extOf = n => { const i = n.lastIndexOf('.'); return i > 0 ? n.slice(i + 1).toLowerCase() : ''; };
  const baseOf = n => { const i = n.lastIndexOf('.'); return i > 0 ? n.slice(0, i) : n; };
  const dirOf = p => { const i = p.lastIndexOf('/'); return i > 0 ? p.slice(0, i) : ''; };
  const leaf = p => { const i = p.lastIndexOf('/'); return i >= 0 ? p.slice(i + 1) : p; };

  /* ---------- names → titles ---------- */
  const JUNK = /\b(2160p|1440p|1080p|720p|576p|480p|4k|uhd|hdr10\+?|hdr|dolby ?vision|x26[45]|h ?26[45]|hevc|avc|web ?dl|web ?rip|webrip|web|bluray|blu ?ray|brrip|bdrip|hdrip|dvdrip|dvdscr|hdtv|hdcam|camrip|predvd|aac\d?( \d)?|ac3|eac3|ddp?\d?( \d)?|dts|atmos|10bit|8bit|yify|yts|rarbg|proper|repack|extended|unrated|remastered|imax|dual ?audio|esubs?|amzn|nf|dsnp|hmax|hulu|org|hq|line|x264|xvid|divx)\b.*$/i;
  function tidy(s) {
    s = s.replace(/\[[^\]]*\]/g, ' ').replace(/\{[^}]*\}/g, ' ');
    s = s.replace(/[._]+/g, ' ').replace(/\s+/g, ' ').trim();
    return s;
  }
  function titleCase(s) {
    if (s !== s.toLowerCase() && s !== s.toUpperCase()) return s;
    return s.toLowerCase().replace(/(^|\s|-)([a-z])/g, (m, a, b) => a + b.toUpperCase());
  }
  function cleanTitle(raw) {
    let s = tidy(raw);
    let year = null;
    const ym = s.match(/\(?\b(19[2-9]\d|20[0-4]\d)\b\)?/);
    if (ym && ym.index > 1) { year = ym[1]; s = s.slice(0, ym.index); }
    s = s.replace(JUNK, '').replace(/\(\s*\)/g, '').replace(/[\s\-–:,(]+$/, '').trim();
    return { title: titleCase(s || tidy(raw)), year };
  }
  function parseEpisode(name, path) {
    const base = tidy(baseOf(name));
    let m = base.match(/^(.*?)[\s\-–]*\bS(\d{1,2})\s*E(\d{1,3})(?:\s*-?\s*E\d{1,3})?\b(.*)$/i)
      || base.match(/^(.*?)[\s\-–]*\b(\d{1,2})x(\d{2,3})\b(.*)$/i);
    let show, season, ep, rest;
    if (m) { show = m[1]; season = +m[2]; ep = +m[3]; rest = m[4]; }
    else {
      const parent = leaf(dirOf(path));
      const sm = parent.match(/season\s*(\d{1,2})|^s(\d{1,2})$/i);
      const em = base.match(/^(.*?)\b(?:ep|episode|e)\s*(\d{1,3})\b(.*)$/i);
      if (sm && em) { show = em[1]; season = +(sm[1] || sm[2]); ep = +em[2]; rest = em[3]; }
      else return null;
    }
    show = show.replace(/[\s\-–]+$/, '').trim();
    if (!show) {
      const parts = dirOf(path).split('/').filter(Boolean);
      let i = parts.length - 1;
      while (i >= 0 && /^(season\s*\d+|s\d{1,2}|specials?)$/i.test(parts[i])) i--;
      show = i >= 0 ? tidy(parts[i]) : 'Shows';
    }
    show = cleanTitle(show).title;
    let epTitle = rest ? cleanTitle(rest.replace(/^[\s\-–:]+/, '')).title : '';
    if (/^\d*$/.test(epTitle)) epTitle = '';
    return { show, season, ep, epTitle };
  }
  ORA.cleanTitle = cleanTitle;

  /* ---------- library ---------- */
  const Media = (ORA.Media = {
    items: [], byKey: new Map(), shows: [], root: null, files: null, handles: new Map(),
    status: 'none', rootName: '', scannedAt: 0, scanning: false, scannedThisSession: false,
    supportsPicker: 'showDirectoryPicker' in window,
    videos() { return this.items.filter(i => i.kind === 'video'); },
    movies() { return this.items.filter(i => i.kind === 'video' && !i.show).sort((a, b) => a.title.localeCompare(b.title)); },
    audio() { return this.items.filter(i => i.kind === 'audio'); },
    photos() { return this.items.filter(i => i.kind === 'image' && !i.isCover); },
    recent(n = 20) {
      const seen = new Set(), out = [];
      for (const v of this.videos().slice().sort((a, b) => b.mtime - a.mtime)) {
        if (v.show) { const k = v.show.toLowerCase(); if (seen.has(k)) continue; seen.add(k); }
        out.push(v); if (out.length >= n) break;
      }
      return out;
    },
    albums() {
      const map = new Map();
      for (const a of this.audio()) {
        const name = a.album || leaf(a.dir) || 'Songs';
        const k = (leaf(a.dir) + '|' + a.dir).toLowerCase() + (a.album && a.album.toLowerCase() !== leaf(a.dir).toLowerCase() ? '|' + a.album.toLowerCase() : '');
        if (!map.has(k)) map.set(k, { key: 'album:' + k, name, artist: a.artist || '', tracks: [] });
        map.get(k).tracks.push(a);
      }
      const list = [...map.values()];
      for (const al of list) {
        al.tracks.sort((x, y) => (x.track || 999) - (y.track || 999) || x.title.localeCompare(y.title));
        const artists = new Set(al.tracks.map(t => t.artist).filter(Boolean));
        al.artist = artists.size === 1 ? [...artists][0] : (artists.size ? 'Various artists' : '');
        al.cover = al.tracks[0];
      }
      return list.sort((a, b) => a.name.localeCompare(b.name));
    },
    photoFolders() {
      const map = new Map();
      for (const p of this.photos()) { const d = p.dir || '/'; if (!map.has(d)) map.set(d, []); map.get(d).push(p); }
      return [...map.entries()].map(([dir, list]) => ({ dir, name: leaf(dir) || this.rootName || 'Photos', list: list.sort((a, b) => a.mtime - b.mtime) }))
        .sort((a, b) => b.list[b.list.length - 1].mtime - a.list[a.list.length - 1].mtime);
    },
    get(key) { return this.byKey.get(key); },

    async init() {
      const saved = await ORA.IDB.get('kv', 'library');
      const root = await ORA.IDB.get('kv', 'root');
      if (saved && root) {
        this.root = root; this.rootName = saved.rootName || root.name; this.scannedAt = saved.scannedAt || 0;
        this.setItems(saved.items || []);
        let perm = 'prompt';
        try { perm = await root.queryPermission({ mode: 'read' }); } catch (e) { perm = 'prompt'; }
        this.status = perm === 'granted' ? 'connected' : 'locked';
        ORA.emit('media');
        if (perm === 'granted') setTimeout(() => this.rescan(true), 2500);
      }
    },
    setItems(items) {
      this.items = items;
      this.byKey = new Map(items.map(i => [i.key, i]));
      // group shows
      const shows = new Map();
      for (const it of items) {
        if (it.kind !== 'video' || !it.show) continue;
        const k = it.show.toLowerCase();
        if (!shows.has(k)) shows.set(k, { key: 'show:' + k, name: it.show, eps: [] });
        shows.get(k).eps.push(it);
      }
      this.shows = [...shows.values()].map(s => {
        s.eps.sort((a, b) => (a.season - b.season) || (a.ep - b.ep));
        s.seasons = [...new Set(s.eps.map(e => e.season))].sort((a, b) => a - b);
        s.latest = Math.max(...s.eps.map(e => e.mtime));
        return s;
      }).sort((a, b) => a.name.localeCompare(b.name));
      for (const s of this.shows) s.eps.forEach((e, i) => { e._next = s.eps[i + 1] ? s.eps[i + 1].key : null; e._prev = s.eps[i - 1] ? s.eps[i - 1].key : null; });
    },
    showOf(item) { return item && item.show ? this.shows.find(s => s.name.toLowerCase() === item.show.toLowerCase()) : null; },

    async connect() {
      if (this.supportsPicker) {
        let dir;
        try { dir = await window.showDirectoryPicker({ id: 'oratv-media', mode: 'read' }); }
        catch (e) { if (e && e.name !== 'AbortError') ORA.toast('That folder could not be opened.'); return false; }
        this.root = dir; this.files = null; this.rootName = dir.name; this.handles = new Map();
        await ORA.IDB.set('kv', 'root', dir);
        this.status = 'connected';
        await this.rescan();
        return true;
      }
      return new Promise(resolve => {
        const inp = h('input', { type: 'file', multiple: true, webkitdirectory: true, style: 'position:fixed;left:-9999px' });
        document.body.append(inp);
        inp.addEventListener('change', async () => {
          const list = [...inp.files]; inp.remove();
          if (!list.length) return resolve(false);
          this.files = new Map(); this.root = null;
          const entries = [];
          for (const f of list) {
            const rel = (f.webkitRelativePath || f.name).split('/');
            if (!this.rootName) this.rootName = rel[0];
            const path = rel.slice(1).join('/') || f.name;
            if (rel.slice(0, -1).some(seg => SKIP_DIR.test(seg))) continue;
            entries.push({ path, file: f });
          }
          this.rootName = (list[0].webkitRelativePath || '').split('/')[0] || 'My media';
          this.status = 'connected';
          await this.index(entries, true);
          resolve(true);
        }, { once: true });
        inp.click();
      });
    },
    async forget() {
      this.root = null; this.files = null; this.handles = new Map(); this.status = 'none'; this.rootName = '';
      this.setItems([]);
      await ORA.IDB.del('kv', 'root'); await ORA.IDB.del('kv', 'library');
      ORA.emit('media');
    },
    async ensureAccess(quiet) {
      if (this.files) return true;
      if (!this.root) return false;
      try {
        let p = await this.root.queryPermission({ mode: 'read' });
        if (p !== 'granted' && !quiet) p = await this.root.requestPermission({ mode: 'read' });
        if (p === 'granted') {
          if (this.status !== 'connected') { this.status = 'connected'; ORA.emit('media'); }
          if (!this.scannedThisSession && !this.scanning) setTimeout(() => this.rescan(true), 400);
          return true;
        }
      } catch (e) { /* drive unplugged or permission error */ }
      if (!quiet) ORA.toast('ORATV needs permission to read your media folder.');
      return false;
    },
    async rescan(quiet) {
      if (!this.root || this.scanning) return;
      this.scanning = true; ORA.emit('media-scan', 0);
      const entries = [];
      const walk = async (dir, prefix, depth) => {
        if (depth > 12 || entries.length > 30000) return;
        try {
          for await (const [name, handle] of dir.entries()) {
            if (handle.kind === 'directory') { if (!SKIP_DIR.test(name)) await walk(handle, prefix + name + '/', depth + 1); }
            else {
              const ext = extOf(name);
              if (VIDEO.has(ext) || AUDIO.has(ext) || IMAGE.has(ext) || SUBS.has(ext)) entries.push({ path: prefix + name, handle });
              if (entries.length % 250 === 0) ORA.emit('media-scan', entries.length);
            }
          }
        } catch (e) { console.warn('scan', prefix, e); }
      };
      try { await walk(this.root, '', 0); }
      catch (e) { this.scanning = false; this.status = 'locked'; ORA.emit('media'); if (!quiet) ORA.toast('Your media folder could not be read. Is the drive plugged in?'); return; }
      this.handles = new Map(entries.map(e => [e.path, e.handle]));
      await this.index(entries, false);
      this.scanning = false;
      this.scannedThisSession = true;
      if (!quiet) ORA.toast(`Found ${this.videos().length} videos, ${this.audio().length} songs and ${this.photos().length} photos`);
    },
    async index(entries, fromFiles) {
      const old = this.byKey;
      const subsByDir = new Map(), coverByDir = new Map();
      const out = [];
      let n = 0;
      for (const e of entries) {
        const name = leaf(e.path), ext = extOf(name), dir = dirOf(e.path);
        if (SUBS.has(ext)) { if (!subsByDir.has(dir)) subsByDir.set(dir, []); subsByDir.get(dir).push(e.path); continue; }
        let file = e.file;
        if (!file) { try { file = await e.handle.getFile(); } catch (err) { continue; } }
        if (fromFiles) this.files.set(e.path, file);
        const kind = VIDEO.has(ext) ? 'video' : AUDIO.has(ext) ? 'audio' : 'image';
        const key = e.path + '|' + file.size;
        const prev = old.get(key);
        const it = prev ? { ...prev } : { key, path: e.path, name, ext, kind, size: file.size, mtime: file.lastModified, dir };
        it.mtime = file.lastModified;
        if (!prev) {
          if (kind === 'video') {
            const ep = parseEpisode(name, e.path);
            if (ep) Object.assign(it, ep, { title: ep.show });
            else Object.assign(it, cleanTitle(baseOf(name)));
          } else if (kind === 'audio') it.title = titleCase(tidy(baseOf(name)).replace(/^\d{1,3}[\s.\-–]+/, ''));
          else it.title = baseOf(name);
        }
        if (kind === 'image' && COVER_NAMES.test(name)) { it.isCover = true; coverByDir.set(dir, e.path); }
        out.push(it);
        if (++n % 300 === 0) { ORA.emit('media-scan', n); await ORA.wait(0); }
      }
      for (const it of out) {
        if (it.kind === 'video') {
          const b = baseOf(it.name).toLowerCase();
          it.subs = (subsByDir.get(it.dir) || []).filter(p => baseOf(leaf(p)).toLowerCase().startsWith(b));
        }
        if (it.kind !== 'image') {
          const c = coverByDir.get(it.dir) || (it.show && coverByDir.get(dirOf(it.dir)));
          it.cover = c || null;
        }
      }
      this.setItems(out);
      this.scannedAt = Date.now();
      if (!fromFiles) await this.persist();
      ORA.emit('media');
      Thumbs.prefetch();
      this.tagAll();
    },
    async tagAll() {
      const todo = this.audio().filter(a => !a.tagged);
      if (!todo.length) return;
      for (const a of todo) { await audioTags(a); }
      ORA.emit('media');
    },
    persist: debounce(async function () {
      if (Media.files || !Media.root) return;
      await ORA.IDB.set('kv', 'library', { rootName: Media.rootName, scannedAt: Media.scannedAt, items: Media.items });
    }, 1500),
    async handleFor(path) {
      if (this.handles.has(path)) return this.handles.get(path);
      if (!this.root) return null;
      const parts = path.split('/');
      let dir = this.root;
      for (let i = 0; i < parts.length - 1; i++) dir = await dir.getDirectoryHandle(parts[i]);
      const fh = await dir.getFileHandle(parts[parts.length - 1]);
      this.handles.set(path, fh);
      return fh;
    },
    async getFile(itemOrPath, quiet) {
      const path = typeof itemOrPath === 'string' ? itemOrPath : itemOrPath.path;
      if (this.files) return this.files.get(path) || null;
      if (!(await this.ensureAccess(quiet))) return null;
      try { const fh = await this.handleFor(path); return fh ? await fh.getFile() : null; }
      catch (e) { if (!quiet) ORA.toast('That file is missing. Rescan your media in Settings.'); return null; }
    },
    async randomPhotoURL() {
      const list = this.photos(); if (!list.length) return null;
      if (!this.files && !(await this.ensureAccess(true))) return null;
      for (let tries = 0; tries < 4; tries++) {
        const p = list[Math.floor(Math.random() * list.length)];
        const f = await this.getFile(p, true);
        if (f) return URL.createObjectURL(f);
      }
      return null;
    }
  });
  function debounce(fn, ms) { let t; return function (...a) { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), ms); }; }

  /* ---------- ID3 tags (title, artist, album, cover) ---------- */
  function syncsafe(b, i) { return ((b[i] & 0x7f) << 21) | ((b[i + 1] & 0x7f) << 14) | ((b[i + 2] & 0x7f) << 7) | (b[i + 3] & 0x7f); }
  function be32(b, i) { return ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0; }
  function decodeText(enc, bytes) {
    const label = ['iso-8859-1', 'utf-16', 'utf-16be', 'utf-8'][enc] || 'utf-8';
    try { return new TextDecoder(label).decode(bytes).replace(/\u0000+$/g, '').split('\u0000')[0].trim(); } catch (e) { return ''; }
  }
  async function readTags(file) {
    try {
      const head = new Uint8Array(await file.slice(0, 10).arrayBuffer());
      if (head[0] !== 0x49 || head[1] !== 0x44 || head[2] !== 0x33) return null;
      const ver = head[3], flags = head[5], size = syncsafe(head, 6);
      if (ver < 3) return null;
      const buf = new Uint8Array(await file.slice(10, 10 + Math.min(size, 6e6)).arrayBuffer());
      let p = 0; const out = {};
      if (flags & 0x40) p = ver === 4 ? syncsafe(buf, 0) : be32(buf, 0) + 4;
      while (p + 10 <= buf.length) {
        const id = String.fromCharCode(buf[p], buf[p + 1], buf[p + 2], buf[p + 3]);
        if (!/^[A-Z0-9]{4}$/.test(id)) break;
        const fsz = ver === 4 ? syncsafe(buf, p + 4) : be32(buf, p + 4);
        if (fsz <= 0 || p + 10 + fsz > buf.length + 4) break;
        const data = buf.subarray(p + 10, p + 10 + fsz); p += 10 + fsz;
        if (id === 'TIT2') out.title = decodeText(data[0], data.subarray(1));
        else if (id === 'TPE1') out.artist = decodeText(data[0], data.subarray(1));
        else if (id === 'TPE2') out.albumArtist = decodeText(data[0], data.subarray(1));
        else if (id === 'TALB') out.album = decodeText(data[0], data.subarray(1));
        else if (id === 'TRCK') out.track = parseInt(decodeText(data[0], data.subarray(1)), 10) || null;
        else if (id === 'APIC' && !out.pic) {
          const enc = data[0]; let i = 1; let mime = '';
          while (i < data.length && data[i] !== 0) mime += String.fromCharCode(data[i++]);
          i += 2; // null + picture type
          if (enc === 1 || enc === 2) { while (i + 1 < data.length && !(data[i] === 0 && data[i + 1] === 0)) i += 2; i += 2; }
          else { while (i < data.length && data[i] !== 0) i++; i++; }
          if (i < data.length) out.pic = new Blob([data.slice(i)], { type: mime && mime.includes('/') ? mime : 'image/jpeg' });
        }
      }
      return out;
    } catch (e) { return null; }
  }

  /* ---------- thumbnails ---------- */
  const Thumbs = (ORA.Thumbs = {
    mem: new Map(), queue: [], running: false, waiting: new Map(),
    async url(item) {
      if (this.mem.has(item.key)) return this.mem.get(item.key);
      const blob = await ORA.IDB.get('thumbs', item.key);
      if (blob) { const u = URL.createObjectURL(blob); this.mem.set(item.key, u); return u; }
      return null;
    },
    /* attach a thumbnail to an element when it becomes visible */
    observe(el, item) {
      if (!item) return;
      el._thumbItem = item;
      if (!this.io) this.io = new IntersectionObserver(ents => {
        for (const en of ents) if (en.isIntersecting) { this.io.unobserve(en.target); this.paint(en.target, en.target._thumbItem); }
      }, { rootMargin: '400px' });
      this.io.observe(el);
    },
    async paint(el, item) {
      let u = await this.url(item);
      if (!u && !item.noThumb) u = await this.request(item);
      if (u && el.isConnected) { el.style.backgroundImage = `url("${u}")`; el.classList.add('has-thumb'); }
      else if (item.bad) el.classList.add('is-bad');
    },
    request(item) {
      return new Promise(res => {
        if (!this.waiting.has(item.key)) { this.waiting.set(item.key, []); this.queue.unshift(item); }
        this.waiting.get(item.key).push(res);
        this.run();
      });
    },
    prefetch() {
      // quietly prepare thumbs for what the home screen shows first
      const first = [...Media.recent(14), ...Media.shows.slice(0, 10).map(s => s.eps[0]), ...Media.albums().slice(0, 10).map(a => a.cover), ...Media.photos().slice(-12)];
      for (const it of first) if (it && !this.waiting.has(it.key)) { this.waiting.set(it.key, []); this.queue.push(it); }
      this.run();
    },
    async run() {
      if (this.running) return; this.running = true;
      while (this.queue.length) {
        const item = this.queue.shift();
        let url = this.mem.get(item.key) || null;
        if (!url) {
          const cached = await ORA.IDB.get('thumbs', item.key);
          if (cached) { url = URL.createObjectURL(cached); this.mem.set(item.key, url); }
          else {
            let blob = null;
            try { blob = await this.make(item); } catch (e) { blob = null; }
            if (blob) { await ORA.IDB.set('thumbs', item.key, blob); url = URL.createObjectURL(blob); this.mem.set(item.key, url); }
            else item.noThumb = true;
          }
        }
        const ws = this.waiting.get(item.key) || []; this.waiting.delete(item.key);
        ws.forEach(r => r(url));
      }
      this.running = false;
    },
    async make(item) {
      if (item.cover && item.kind !== 'image') {
        const cf = await Media.getFile(item.cover, true);
        if (cf) { const b = await imageThumb(cf, 480); if (b) { if (item.kind === 'audio') await audioTags(item); return b; } }
      }
      const file = await Media.getFile(item, true);
      if (!file) return null;
      if (item.kind === 'image') return imageThumb(file, 420);
      if (item.kind === 'audio') { const tags = await readTags(file); if (!item.tagged) await audioTags(item, file); return tags && tags.pic ? imageThumb(tags.pic, 420) : null; }
      return videoThumb(item, file);
    },
    async clear() { this.mem.forEach(u => URL.revokeObjectURL(u)); this.mem.clear(); await ORA.IDB.clear('thumbs'); Media.items.forEach(i => { delete i.noThumb; delete i.bad; }); }
  });
  async function audioTags(item, file) {
    if (item.tagged) return null;
    file = file || await Media.getFile(item, true); if (!file) return null;
    const t = await readTags(file);
    item.tagged = true;
    if (t) {
      if (t.title) item.title = t.title; if (t.artist) item.artist = t.artist; if (t.album) item.album = t.album;
      if (t.albumArtist) item.albumArtist = t.albumArtist; if (t.track) item.track = t.track;
      Media.persist();
    }
    return t;
  }
  async function imageThumb(blob, w) {
    try {
      let bmp;
      try { bmp = await createImageBitmap(blob, { resizeWidth: w, resizeQuality: 'medium' }); }
      catch (e) { bmp = await createImageBitmap(blob); }
      const ratio = bmp.height / bmp.width;
      const c = document.createElement('canvas'); c.width = w; c.height = Math.max(1, Math.round(w * ratio));
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close && bmp.close();
      return await new Promise(r => c.toBlob(r, 'image/jpeg', 0.8));
    } catch (e) { return null; }
  }
  function videoThumb(item, file) {
    return new Promise(resolve => {
      const v = document.createElement('video');
      const url = URL.createObjectURL(file);
      let done = false;
      const finish = b => { if (done) return; done = true; clearTimeout(to); v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); resolve(b); };
      const to = setTimeout(() => { item.bad = item.bad || !v.videoWidth; finish(null); }, 12000);
      v.muted = true; v.preload = 'metadata'; v.playsInline = true;
      v.onloadedmetadata = () => {
        if (isFinite(v.duration)) { item.dur = v.duration; Media.persist(); }
        if (!v.videoWidth) { item.bad = true; finish(null); return; }
        const d = isFinite(v.duration) ? v.duration : 60;
        v.currentTime = ORA.clamp(d * 0.12, Math.min(3, d / 2), 420);
      };
      v.onseeked = () => {
        try {
          const c = document.createElement('canvas'); c.width = 480; c.height = 270;
          const g = c.getContext('2d'); const vr = v.videoWidth / v.videoHeight, cr = 16 / 9;
          let sw = v.videoWidth, sh = v.videoHeight, sx = 0, sy = 0;
          if (vr > cr) { sw = sh * cr; sx = (v.videoWidth - sw) / 2; } else { sh = sw / cr; sy = (v.videoHeight - sh) / 2; }
          g.drawImage(v, sx, sy, sw, sh, 0, 0, 480, 270);
          c.toBlob(b => finish(b), 'image/jpeg', 0.78);
        } catch (e) { finish(null); }
      };
      v.onerror = () => { item.bad = true; Media.persist(); finish(null); };
      v.src = url;
    });
  }

  /* ---------- watch progress (per profile) ---------- */
  const Progress = (ORA.Progress = {
    k() { return 'progress.' + (ORA.profile ? ORA.profile.id : 'x'); },
    all() { return ORA.LS.get(this.k(), {}); },
    get(key) { return this.all()[key] || null; },
    set(item, t, d) {
      const all = this.all();
      const done = d && t / d > 0.94;
      all[item.key] = { t: Math.round(t), d: Math.round(d || item.dur || 0), at: Date.now(), done };
      const keys = Object.keys(all);
      if (keys.length > 300) keys.sort((a, b) => all[a].at - all[b].at).slice(0, keys.length - 300).forEach(k => delete all[k]);
      ORA.LS.set(this.k(), all);
      ORA.emit('progress');
    },
    clear(key) { const all = this.all(); delete all[key]; ORA.LS.set(this.k(), all); ORA.emit('progress'); },
    continueList() {
      const all = this.all();
      const out = [];
      const seenShows = new Set();
      const keys = Object.keys(all).sort((a, b) => all[b].at - all[a].at);
      for (const k of keys) {
        const p = all[k]; const it = Media.get(k);
        if (!it || it.kind !== 'video') continue;
        if (it.show) {
          if (seenShows.has(it.show)) continue; seenShows.add(it.show);
          if (p.done) { const nx = it._next && Media.get(it._next); if (nx && !(all[nx.key] && all[nx.key].done)) out.push({ item: nx, p: all[nx.key] || null, upNext: true }); continue; }
        } else if (p.done) continue;
        if (p.t < 15 && !p.done) continue;
        out.push({ item: it, p });
      }
      return out.slice(0, 16);
    }
  });

  /* ---------- subtitles ---------- */
  async function loadSubtitle(path) {
    const f = await Media.getFile(path, true); if (!f) return null;
    const buf = await f.arrayBuffer();
    let text = new TextDecoder('utf-8').decode(buf);
    if ((text.match(/�/g) || []).length > 3) text = new TextDecoder('windows-1252').decode(buf);
    text = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
    if (!/^WEBVTT/.test(text)) text = 'WEBVTT\n\n' + text.replace(/(\d{1,2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2').replace(/(\d{2}:\d{2}),(\d{3})/g, '$1.$2');
    return URL.createObjectURL(new Blob([text], { type: 'text/vtt' }));
  }
  function subLabel(path, videoName) {
    const b = baseOf(leaf(path)), v = baseOf(videoName);
    const rest = b.slice(v.length).replace(/^[\s._-]+/, '');
    const map = { en: 'English', eng: 'English', hi: 'Hindi', hin: 'Hindi', gu: 'Gujarati', guj: 'Gujarati', de: 'German', ger: 'German', deu: 'German', es: 'Spanish', fr: 'French', ta: 'Tamil', te: 'Telugu', mr: 'Marathi', bn: 'Bengali' };
    return map[rest.toLowerCase()] || rest || 'Subtitles';
  }

  /* ================= VIDEO PLAYER ================= */
  const Player = (ORA.Player = { L: null });
  Player.open = async function (item, o = {}) {
    if (!item) return;
    const file = await Media.getFile(item);
    if (!file) return;
    if (ORA.Music && ORA.Music.playing) ORA.Music.pause();
    if (Player.L) ORA.Layers.close(Player.L, 'replace');
    const S = ORA.S.player;
    const url = URL.createObjectURL(file);
    const video = h('video', { class: 'p-video', playsinline: true, preload: 'auto' });
    const fmtSub = it => it.show ? `Season ${it.season} · Episode ${it.ep}${it.epTitle ? ' · ' + it.epTitle : ''}` : (it.year || '');
    const clock = h('div', { class: 'p-clock' });
    const titleEl = h('div', { class: 'p-titles' }, h('div', { class: 'p-title', text: item.title }), h('div', { class: 'p-sub', text: fmtSub(item) }));
    const fill = h('div', { class: 'p-fill' }), buf = h('div', { class: 'p-buf' }), knob = h('div', { class: 'p-knob' });
    const bar = h('div', { class: 'p-bar', f: 1, role: 'slider', 'aria-label': 'Position', 'data-row': '' }, h('div', { class: 'p-track' }, buf, fill, knob));
    const tCur = h('span', { class: 'p-time' }, '0:00'), tLeft = h('span', { class: 'p-time right' }, '');
    const osd = h('div', { class: 'p-osd' });
    const mkBtn = (icon, label, fn, extra) => h('button', { class: 'p-btn' + (extra ? ' ' + extra : ''), f: 1, type: 'button', 'aria-label': label, title: label, onClick: fn }, ORA.ico(icon), h('span', { class: 'p-btn-label', text: label }));
    const playBtn = mkBtn('pause', 'Pause', () => toggle(), 'main');
    const nextItem = () => item._next && Media.get(item._next);
    const prevItem = () => item._prev && Media.get(item._prev);
    const btnRow = h('div', { class: 'p-btns', 'data-row': '' },
      h('div', { class: 'p-btn-group' },
        prevItem() ? mkBtn('prev', 'Previous episode', () => Player.open(prevItem())) : null,
        mkBtn('back10', 'Back ' + S.skip + 's', () => seek(-S.skip)),
        playBtn,
        mkBtn('fwd10', 'Forward ' + S.skip + 's', () => seek(S.skip)),
        nextItem() ? mkBtn('next', 'Next episode', () => Player.open(nextItem())) : null),
      h('div', { class: 'p-btn-group right' },
        mkBtn('subs', 'Subtitles', () => chooseSubs()),
        mkBtn('speed', 'Speed', () => chooseSpeed()),
        mkBtn('fit', 'Picture', () => toggleFit()),
        mkBtn('moon', 'Sleep timer', () => ORA.Sleep && ORA.Sleep.choose())));
    const upnext = h('div', { class: 'p-upnext', hidden: true });
    const err = h('div', { class: 'p-error', hidden: true });
    const ui = h('div', { class: 'p-ui' },
      h('div', { class: 'p-top' }, titleEl, clock),
      h('div', { class: 'p-bottom' }, h('div', { class: 'p-progress' }, tCur, bar, tLeft), btnRow));
    const el = h('div', { class: 'player show-ui' }, video, h('div', { class: 'p-shade' }), osd, ui, upnext, err);
    let hideT = null, saveT = null, subsUrls = [], curSub = -1, fit = 'contain', upTimer = null, closed = false;

    const cueLine = up => { for (const t of video.textTracks) { if (!t.cues) continue; for (const c of t.cues) { try { c.line = up ? -6 : 'auto'; } catch (e) { /* */ } } } };
    const showUI = (focusEl) => {
      el.classList.add('show-ui'); clearTimeout(hideT); cueLine(true);
      if (focusEl) ORA.Focus.set(focusEl);
      hideT = setTimeout(() => { if (!video.paused && upnext.hidden && err.hidden) hideUI(); }, 4200);
    };
    const hideUI = () => { if (video.paused) return; el.classList.remove('show-ui'); cueLine(false); };
    const flash = (icon, text) => {
      osd.innerHTML = ''; osd.append(ORA.ico(icon), text ? h('span', { text }) : '');
      osd.classList.remove('on'); void osd.offsetWidth; osd.classList.add('on');
    };
    const paintTime = () => {
      const d = video.duration || item.dur || 0, t = video.currentTime || 0;
      const pct = d ? (t / d) * 100 : 0;
      fill.style.width = pct + '%'; knob.style.left = pct + '%';
      tCur.textContent = ORA.fmtTime(t); tLeft.textContent = d ? '-' + ORA.fmtTime(d - t) : '';
      try { if (video.buffered.length && d) buf.style.width = (video.buffered.end(video.buffered.length - 1) / d * 100) + '%'; } catch (e) { /* */ }
      bar.setAttribute('aria-valuenow', Math.round(pct));
    };
    const seek = dt => {
      if (!isFinite(video.duration)) return;
      video.currentTime = ORA.clamp(video.currentTime + dt, 0, video.duration - 0.3);
      paintTime(); flash(dt < 0 ? 'back10' : 'fwd10', (dt < 0 ? '−' : '+') + Math.abs(dt) + 's');
      el.classList.add('peek'); clearTimeout(el._peekT); el._peekT = setTimeout(() => el.classList.remove('peek'), 1600);
    };
    const toggle = () => { if (video.paused) video.play().catch(() => { }); else video.pause(); };
    const save = () => { if (video.currentTime > 5 && isFinite(video.duration)) Progress.set(item, video.currentTime, video.duration); };
    const toggleFit = () => { fit = fit === 'contain' ? 'cover' : 'contain'; video.style.objectFit = fit; flash('fit', fit === 'contain' ? 'Fit to screen' : 'Fill screen'); };
    const chooseSpeed = async () => {
      const v = await UI.choose('Playback speed', [0.5, 0.75, 1, 1.25, 1.5, 2].map(x => ({ label: x === 1 ? 'Normal' : x + '×', value: x })), video.playbackRate);
      if (v) { video.playbackRate = v; flash('speed', v === 1 ? 'Normal speed' : v + '×'); }
    };
    const setSub = idx => {
      curSub = idx;
      [...video.textTracks].forEach((t, i) => { t.mode = i === idx ? 'showing' : 'disabled'; });
    };
    const chooseSubs = async () => {
      if (!item.subs || !item.subs.length) { ORA.toast('No subtitle files found. Put an .srt file with the same name next to the video.'); return; }
      const opts = [{ label: 'Off', value: -1 }].concat(item.subs.map((p, i) => ({ label: subLabel(p, item.name), desc: leaf(p), value: i })));
      const v = await UI.choose('Subtitles', opts, curSub);
      if (v != null) setSub(v);
    };
    const close = () => {
      if (closed) return; closed = true;
      save(); clearInterval(saveT); clearTimeout(hideT); clearInterval(upTimer); clearInterval(clockT);
      video.pause(); video.removeAttribute('src'); video.load();
      URL.revokeObjectURL(url); subsUrls.forEach(u => URL.revokeObjectURL(u));
      if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
      Player.L = null; ORA.emit('player-closed', item);
    };
    const showUpNext = (nx) => {
      let n = 10;
      upnext.hidden = false; upnext.textContent = '';
      const thumb = h('div', { class: 'un-thumb' });
      Thumbs.paint(thumb, nx);
      const count = h('span', { class: 'un-count', text: n });
      const playNow = h('button', { class: 'btn primary', f: 1, type: 'button', onClick: () => Player.open(nx) }, ORA.ico('play'), h('span', { text: 'Play now' }));
      const cancel = h('button', { class: 'btn', f: 1, type: 'button', onClick: () => { clearInterval(upTimer); upnext.hidden = true; ORA.Layers.close(Player.L, 'done'); } }, h('span', { text: 'Close' }));
      upnext.append(thumb, h('div', { class: 'un-text' }, h('div', { class: 'un-label' }, 'Next episode in ', count, 's'), h('div', { class: 'un-title', text: `S${nx.season} E${nx.ep}${nx.epTitle ? ' · ' + nx.epTitle : ''}` }), h('div', { class: 'un-actions', 'data-row': '' }, playNow, cancel)));
      ORA.Focus.set(playNow);
      upTimer = setInterval(() => { n--; count.textContent = n; if (n <= 0) { clearInterval(upTimer); Player.open(nx); } }, 1000);
    };

    bar._nav = dir => { if (dir === 'left') { seek(-S.skip); return true; } if (dir === 'right') { seek(S.skip); return true; } return false; };
    bar.addEventListener('click', e => {
      if (e.detail && e.clientX) { const r = bar.getBoundingClientRect(); if (isFinite(video.duration)) { video.currentTime = ORA.clamp((e.clientX - r.left) / r.width, 0, 1) * video.duration; paintTime(); } }
      else toggle();
    });
    video.addEventListener('play', () => { playBtn.innerHTML = ''; playBtn.append(ORA.ico('pause'), h('span', { class: 'p-btn-label', text: 'Pause' })); el.classList.remove('paused'); showUI(); });
    video.addEventListener('pause', () => { playBtn.innerHTML = ''; playBtn.append(ORA.ico('play'), h('span', { class: 'p-btn-label', text: 'Play' })); el.classList.add('paused'); el.classList.add('show-ui'); clearTimeout(hideT); save(); });
    video.addEventListener('timeupdate', paintTime);
    video.addEventListener('loadedmetadata', () => { if (isFinite(video.duration)) { item.dur = video.duration; Media.persist(); } paintTime(); });
    video.addEventListener('ended', () => {
      Progress.set(item, video.duration, video.duration);
      const nx = nextItem();
      if (nx && S.autoNext) { el.classList.add('show-ui'); showUpNext(nx); }
      else { flash('check', 'Finished'); setTimeout(() => { if (!closed && Player.L) ORA.Layers.close(Player.L, 'done'); }, 1500); }
    });
    video.addEventListener('error', () => {
      el.classList.add('show-ui');
      err.hidden = false; err.textContent = '';
      const closeBtn = h('button', { class: 'btn primary', f: 1, type: 'button', onClick: () => ORA.Layers.close(Player.L, 'done') }, h('span', { text: 'Close' }));
      err.append(h('h3', { text: 'This video can’t play here' }), h('p', { text: `Chrome can’t play the format inside “${item.name}”. MP4 files with H.264 video play best. You can convert it with a free tool like HandBrake.` }), closeBtn);
      ORA.Focus.set(closeBtn);
      item.bad = true; Media.persist();
    });

    const clockT = setInterval(() => { clock.textContent = ORA.clockText(); }, 10000); clock.textContent = ORA.clockText ? ORA.clockText() : '';

    Player.L = ORA.Layers.open(el, {
      opaque: true, name: 'player', focus: false,
      onClose: close,
      onBack: () => {
        if (!upnext.hidden) return false;
        if (el.classList.contains('show-ui') && !video.paused) { el.classList.remove('show-ui'); cueLine(false); return true; }
        return false;
      },
      onKey: (k, e) => {
        if (!err.hidden || !upnext.hidden) return false;
        const uiOn = el.classList.contains('show-ui');
        if (k === 'playpause' || k === 'space') { toggle(); flash(video.paused ? 'play' : 'pause'); showUI(); return true; }
        if (k === 'ff') { seek(30); return true; }
        if (k === 'rw') { seek(-30); return true; }
        if (k === 'nexttrack') { const nx = nextItem(); if (nx) Player.open(nx); return true; }
        if (k === 'prevtrack') { const pv = prevItem(); if (pv) Player.open(pv); return true; }
        if (k === 'stop') { ORA.Layers.close(Player.L, 'done'); return true; }
        if (!uiOn) {
          if (k === 'left') { seek(-S.skip); return true; }
          if (k === 'right') { seek(S.skip); return true; }
          if (k === 'enter') { if (!e.repeat) { toggle(); flash(video.paused ? 'pause' : 'play'); } showUI(playBtn); return true; }
          if (k === 'up' || k === 'down') { showUI(k === 'up' ? bar : playBtn); return true; }
          return false;
        }
        showUI();
        return false;
      }
    });

    // subtitles
    if (item.subs && item.subs.length) {
      for (let i = 0; i < item.subs.length; i++) {
        const u = await loadSubtitle(item.subs[i]);
        if (!u) continue; subsUrls.push(u);
        video.append(h('track', { kind: 'subtitles', label: subLabel(item.subs[i], item.name), src: u, srclang: 'en' }));
      }
      setTimeout(() => setSub(S.subs ? 0 : -1), 300);
    }
    video.src = url;
    // resume?
    const pr = Progress.get(item.key);
    if (o.resume !== false && pr && !pr.done && pr.t > 20 && (!pr.d || pr.t < pr.d - 20)) {
      const choice = await UI.dialog({ title: item.title, text: `You stopped at ${ORA.fmtTime(pr.t)}.`, buttons: [{ label: 'Resume', value: 'r', primary: true, icon: 'play' }, { label: 'Start over', value: 's', icon: 'refresh' }] });
      if (closed) return;
      if (choice === null) { ORA.Layers.close(Player.L, 'back'); return; }
      if (choice === 'r') video.currentTime = pr.t;
    }
    video.play().catch(() => { el.classList.add('paused'); });
    showUI(playBtn);
    saveT = setInterval(() => { if (!video.paused) save(); }, 5000);
    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({ title: item.show ? `${item.show} · S${item.season} E${item.ep}` : item.title, artist: 'ORATV' });
        navigator.mediaSession.setActionHandler('play', () => video.play());
        navigator.mediaSession.setActionHandler('pause', () => video.pause());
        navigator.mediaSession.setActionHandler('seekbackward', () => seek(-S.skip));
        navigator.mediaSession.setActionHandler('seekforward', () => seek(S.skip));
        navigator.mediaSession.setActionHandler('nexttrack', nextItem() ? () => Player.open(nextItem()) : null);
      } catch (e) { /* older browsers */ }
    }
    ORA.emit('player-open', item);
  };
  Player.pause = () => { const v = Player.L && Player.L.el.querySelector('video'); if (v) v.pause(); };

  /* ================= MUSIC ================= */
  const Music = (ORA.Music = {
    audio: new Audio(), queue: [], idx: -1, shuffle: false, repeat: 'off', playing: false, url: null, L: null,
    current() { return this.queue[this.idx] || null; },
    async play(list, start = 0, o = {}) {
      if (!list || !list.length) return;
      let q = list.slice();
      if (o.shuffle) { const first = q.splice(start, 1)[0]; for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; } q.unshift(first); start = 0; }
      this.queue = q; this.shuffle = !!o.shuffle;
      await this.load(start);
      if (o.open !== false) this.openNow();
    },
    async load(i) {
      const it = this.queue[i]; if (!it) return;
      const f = await Media.getFile(it); if (!f) return;
      this.idx = i;
      if (this.url) URL.revokeObjectURL(this.url);
      this.url = URL.createObjectURL(f);
      this.audio.src = this.url;
      this.audio.play().catch(() => { });
      audioTags(it, f).then(() => ORA.emit('music'));
      if ('mediaSession' in navigator) {
        try {
          navigator.mediaSession.metadata = new MediaMetadata({ title: it.title, artist: it.artist || '', album: it.album || '' });
          navigator.mediaSession.setActionHandler('nexttrack', () => this.next());
          navigator.mediaSession.setActionHandler('previoustrack', () => this.prev());
          navigator.mediaSession.setActionHandler('play', () => this.resume());
          navigator.mediaSession.setActionHandler('pause', () => this.pause());
        } catch (e) { /* */ }
      }
      ORA.emit('music');
    },
    toggle() { if (!this.current()) return; if (this.audio.paused) this.resume(); else this.pause(); },
    pause() { this.audio.pause(); },
    resume() { if (this.current()) this.audio.play().catch(() => { }); },
    next(auto) {
      if (!this.queue.length) return;
      if (auto && this.repeat === 'one') { this.audio.currentTime = 0; this.resume(); return; }
      let n = this.idx + 1;
      if (n >= this.queue.length) { if (this.repeat === 'all' || !auto) n = 0; else { this.stopEnd(); return; } }
      this.load(n);
    },
    prev() { if (this.audio.currentTime > 4) { this.audio.currentTime = 0; return; } this.load(Math.max(0, this.idx - 1)); },
    stopEnd() { this.audio.pause(); this.audio.currentTime = 0; ORA.emit('music'); },
    stop() { this.audio.pause(); this.queue = []; this.idx = -1; if (this.url) URL.revokeObjectURL(this.url); this.url = null; this.audio.removeAttribute('src'); ORA.emit('music'); },
    openNow() {
      if (this.L && ORA.Layers.stack.includes(this.L)) return;
      const it = this.current(); if (!it) return;
      const bg = h('div', { class: 'np-bg' });
      const art = h('div', { class: 'np-art' }, ORA.ico('music', 'ico np-ph'));
      const title = h('div', { class: 'np-title' }), artist = h('div', { class: 'np-artist' });
      const fill = h('div', { class: 'p-fill' });
      const bar = h('div', { class: 'p-bar np-bar', f: 1, role: 'slider', 'aria-label': 'Position' }, h('div', { class: 'p-track' }, fill));
      const tc = h('span', { class: 'p-time' }), tl = h('span', { class: 'p-time right' });
      const mk = (icon, label, fn, cls) => h('button', { class: 'p-btn' + (cls ? ' ' + cls : ''), f: 1, type: 'button', 'aria-label': label, title: label, onClick: fn }, ORA.ico(icon));
      const playB = mk('pause', 'Play or pause', () => this.toggle(), 'main');
      const shufB = mk('shuffle', 'Shuffle', () => { this.shuffle = !this.shuffle; if (this.shuffle) { const cur = this.queue[this.idx]; const rest = this.queue.filter((_, i) => i !== this.idx); for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; } this.queue = [cur, ...rest]; this.idx = 0; } paint(); });
      const repB = mk('repeat', 'Repeat', () => { this.repeat = this.repeat === 'off' ? 'all' : this.repeat === 'all' ? 'one' : 'off'; paint(); ORA.toast(this.repeat === 'off' ? 'Repeat off' : this.repeat === 'all' ? 'Repeat all' : 'Repeat this song'); });
      const ctr = h('div', { class: 'np-ctrls', 'data-row': '' }, shufB, mk('prev', 'Previous', () => this.prev()), playB, mk('next', 'Next', () => this.next()), repB);
      const qlist = h('div', { class: 'np-queue', 'data-vscroll': 'list' });
      const el = h('div', { class: 'nowplaying' }, bg, h('div', { class: 'np-main' }, art,
        h('div', { class: 'np-info' }, h('div', { class: 'np-kicker', text: 'Now playing' }), title, artist,
          h('div', { class: 'p-progress' }, tc, bar, tl), ctr)),
        h('div', { class: 'np-side' }, h('h3', { class: 'np-qh', text: 'Up next' }), qlist));
      bar._nav = d => { if (d === 'left') { this.audio.currentTime = Math.max(0, this.audio.currentTime - 10); return true; } if (d === 'right') { this.audio.currentTime = Math.min(this.audio.duration || 0, this.audio.currentTime + 10); return true; } return false; };
      bar.addEventListener('click', e => { if (e.clientX && this.audio.duration) { const r = bar.getBoundingClientRect(); this.audio.currentTime = ORA.clamp((e.clientX - r.left) / r.width, 0, 1) * this.audio.duration; } else this.toggle(); });
      let lastKey = null;
      const paint = () => {
        const cur = this.current(); if (!cur) return;
        title.textContent = cur.title; artist.textContent = [cur.artist, cur.album].filter(Boolean).join(' · ') || leaf(cur.dir) || '';
        playB.innerHTML = ''; playB.append(ORA.ico(this.audio.paused ? 'play' : 'pause'));
        shufB.classList.toggle('on', this.shuffle); repB.classList.toggle('on', this.repeat !== 'off'); repB.dataset.mode = this.repeat;
        if (lastKey !== cur.key) {
          lastKey = cur.key;
          art.style.backgroundImage = ''; bg.style.backgroundImage = ''; art.classList.remove('has-thumb');
          Thumbs.url(cur).then(async u => { u = u || await Thumbs.request(cur); if (u && this.current() === cur) { art.style.backgroundImage = bg.style.backgroundImage = `url("${u}")`; art.classList.add('has-thumb'); } });
          qlist.textContent = '';
          this.queue.slice(this.idx + 1, this.idx + 40).forEach((q, j) => qlist.append(h('button', { class: 'np-qi', f: 1, type: 'button', onClick: () => this.load(this.idx + 1 + j) }, h('span', { class: 'np-qn', text: q.title }), h('span', { class: 'np-qa', text: q.artist || '' }))));
          if (!qlist.children.length) qlist.append(h('p', { class: 'muted', text: 'This is the last song in the queue.' }));
        }
      };
      const tick = () => { const d = this.audio.duration || 0, t = this.audio.currentTime || 0; fill.style.width = (d ? t / d * 100 : 0) + '%'; tc.textContent = ORA.fmtTime(t); tl.textContent = d ? '-' + ORA.fmtTime(d - t) : ''; };
      const offM = ORA.on('music', paint);
      const it2 = setInterval(tick, 500);
      this.L = ORA.Layers.open(el, { opaque: true, name: 'nowplaying', onClose: () => { offM(); clearInterval(it2); this.L = null; }, onKey: k => { if (k === 'playpause' || k === 'space') { this.toggle(); return true; } if (k === 'nexttrack') { this.next(); return true; } if (k === 'prevtrack') { this.prev(); return true; } return false; } });
      paint(); tick();
      setTimeout(() => ORA.Focus.set(playB), 30);
    }
  });
  Music.audio.addEventListener('ended', () => Music.next(true));
  Music.audio.addEventListener('play', () => { Music.playing = true; ORA.emit('music'); });
  Music.audio.addEventListener('pause', () => { Music.playing = false; ORA.emit('music'); });
  Music.audio.addEventListener('error', () => { if (Music.current()) { ORA.toast('That song can’t play here. Skipping.'); setTimeout(() => Music.next(true), 600); } });
  ORA.on('mediakey', k => {
    if (!Music.current()) return;
    if (k === 'playpause') Music.toggle(); else if (k === 'nexttrack') Music.next(); else if (k === 'prevtrack') Music.prev(); else if (k === 'stop') Music.stop();
  });

  /* ================= PHOTO SLIDESHOW ================= */
  ORA.Slideshow = {
    async open(list, start = 0) {
      if (!list || !list.length) return;
      if (!(await Media.ensureAccess())) return;
      const S = ORA.S.slideshow;
      const a = h('img', { class: 'ss-img', alt: '' }), b = h('img', { class: 'ss-img', alt: '' });
      const cap = h('div', { class: 'ss-cap' });
      const chip = h('div', { class: 'ss-chip', hidden: true }, ORA.ico('pause'), h('span', { text: 'Paused' }));
      const el = h('div', { class: 'slideshow' }, a, b, h('div', { class: 'ss-shade' }), cap, chip);
      let i = start, flip = false, paused = false, timer = null, urls = [], closed = false, startedMusic = false;
      const show = async idx => {
        i = (idx + list.length) % list.length;
        const it = list[i];
        const f = await Media.getFile(it, true); if (!f || closed) return;
        const u = URL.createObjectURL(f); urls.push(u);
        const img = flip ? b : a, other = flip ? a : b; flip = !flip;
        img.onload = () => {
          img.classList.remove('on', 'kb1', 'kb2', 'kb3', 'kb4'); void img.offsetWidth;
          img.classList.add('on', 'kb' + (1 + Math.floor(Math.random() * 4)));
          other.classList.remove('on');
          cap.textContent = ''; cap.append(h('span', { class: 'ss-name', text: it.title }), h('span', { class: 'ss-meta', text: `${new Date(it.mtime).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })} · ${i + 1} of ${list.length}` }));
          while (urls.length > 3) URL.revokeObjectURL(urls.shift());
        };
        img.src = u;
      };
      const loop = () => { clearInterval(timer); timer = setInterval(() => { if (!paused) show(i + 1); }, (S.interval || 8) * 1000); };
      ORA.Layers.open(el, {
        opaque: true, name: 'slideshow', focus: false,
        onClose: () => { closed = true; clearInterval(timer); urls.forEach(u => URL.revokeObjectURL(u)); if (startedMusic) Music.stop(); },
        onKey: k => {
          if (k === 'left') { show(i - 1); loop(); return true; }
          if (k === 'right') { show(i + 1); loop(); return true; }
          if (k === 'enter' || k === 'space' || k === 'playpause') { paused = !paused; chip.hidden = !paused; return true; }
          if (k === 'up' || k === 'down') { el.classList.toggle('show-cap'); return true; }
          return false;
        }
      });
      if (S.music && !Music.playing && Media.audio().length) { startedMusic = true; Music.play(Media.audio(), Math.floor(Math.random() * Media.audio().length), { shuffle: true, open: false }); }
      show(i); loop();
    }
  };
})();
