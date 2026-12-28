/* Prelinify — boot */
'use strict';

async function boot() {
  UI.renderTools();
  UI.renderSwatches();
  let lastSz = null;
  new ResizeObserver(() => {
    const r = view.getBoundingClientRect();
    if (lastSz && S.doc) { S.view.px += (r.width - lastSz.w) / 2; S.view.py += (r.height - lastSz.h) / 2; }
    lastSz = { w: r.width, h: r.height };
    resizeView();
    if (S.doc && !boot.fitted) { fitView(); boot.fitted = true; }
  }).observe(view);
  resizeView();
  let restored = false;
  try {
    const saved = await idbGet('autosave');
    if (saved) { await deserializeDoc(saved); restored = true; }
  } catch (e) { /* no storage */ }
  if (!restored) newDocument(1080, 1350, '#ffffff', 'Untitled');
  UI.openHome();
  UI.renderOpts();
  if (document.fonts) {
    document.fonts.ready.then(() => markDirty());
    document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', () => markDirty());
    for (const f of ['Outfit', 'Anton', 'Montserrat']) FontLib.ensure(f);
  }
  // keep autosave fresh when leaving
  document.addEventListener('visibilitychange', () => { if (document.hidden) autosave(); });
  // installable app (only when hosted on its own site, not inside Claude)
  if ('serviceWorker' in navigator && window.self === window.top && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => { });
  }
}
/* in-app "Install app": Chrome hands us its install prompt when the site is installable */
window.__installPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.__installPrompt = e; if ($('home') && !$('home').hidden) UI.openHome(); });
window.addEventListener('appinstalled', () => { window.__installPrompt = null; toast('Prelinify is installed. Open it from your home screen.', 3500); });
boot();
