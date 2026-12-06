/* ORATV — start-up */
'use strict';
(async function () {
  const ORA = window.ORA;
  const replay = sessionStorage.getItem('oratv.replay') === '1';
  sessionStorage.removeItem('oratv.replay');

  ORA.initInput();
  ORA.historyGuard();
  ORA.FX.init();

  const profiles = ORA.Profiles.list();
  if (profiles.length) ORA.profile = ORA.Profiles.get(ORA.LS.get('profile')) || profiles[0];
  else ORA.profile = { id: 'guest', name: '', avatar: 0, pin: null, theme: 'starlight', wallpaper: 'galaxy', pinned: [], order: [], hidden: [], recents: [], searches: [] };

  ORA.applyLook();
  ORA.buildShell();
  ORA.Screens.tab('home', { focus: false });

  ORA.on('layers', () => {
    const g = ORA.FX.galaxy; if (!g) return;
    g.paused = ORA.Layers.stack.some(l => l.opaque);
    if (!g.paused) g.kick();
  });
  ORA.on('settings', () => ORA.applyLook());

  const mediaReady = ORA.Media.init().catch(e => console.warn('media init', e));
  ORA.Weather.refresh();
  setInterval(() => ORA.Weather.refresh(), 15 * 60000);

  const firstRun = !ORA.S.onboarded || !profiles.length;
  const mode = firstRun || replay ? 'full' : ORA.S.boot;
  await ORA.FX.boot(mode);
  await mediaReady;

  if (firstRun) await ORA.onboard();
  else if (ORA.S.askProfile && ORA.Profiles.list().length > 1 && !replay) await ORA.whoIsWatching(true);
  else if (ORA.profile.pin) await ORA.whoIsWatching(true);

  if (!ORA.Layers.top()) ORA.Focus.first(document.querySelector('.screen-home'));

  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); ORA.installPrompt = e; });
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => { /* offline support is optional */ });
  }
})();
