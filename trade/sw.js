// DARE Trade service worker — app shell cached, market data always live.
const CACHE = 'dare-trade-v13';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/ui.js', 'js/chart.js', 'js/data.js', 'js/engine.js', 'js/indicators.js', 'js/rules.js', 'js/coach.js', 'js/learn.js', 'js/drills.js', 'js/scenarios.js', 'js/academy.js', 'js/icons.js', 'js/palette.js', 'js/sync.js', 'js/tour.js', 'js/home.js', 'js/mode.js', 'js/store.js', 'js/courses.js', 'vendor/lightweight-charts.standalone.production.js', 'manifest.json', 'icons/icon-192.png', 'icons/icon.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || u.pathname.includes('/api/') || e.request.method !== 'GET') return;
  // network first so updates ship immediately; cache as offline fallback
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
