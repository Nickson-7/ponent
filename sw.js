// Service worker: shell en caché para abrir sin red. Supabase (API/Storage) y fetch no-store pasan directo.
const CACHE = 'ponent-2026-12-19-r67'; // = app-version de index.html (se bumpea en cada deploy)
const RAIZ = new URL('./', self.registration.scope).pathname; // R36-A: '/' en pages.dev, '/ponent/' en el espejo
const LIB = 'ponent-lib-v1'; // R24-B: módulos de esm.sh y fuentes; sobrevive a los deploys (sus URLs ya llevan versión)
const SHELL = ['./', 'boot.js?v=2026-12-19-r67', 'styles.css?v=2026-12-19-r67', 'app.js?v=2026-12-19-r67', 'supabase.config.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'badge-96.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
const esLib = u => { try { const h = new URL(u).hostname; return h === 'esm.sh' || h === 'fonts.gstatic.com'; } catch { return false; } };
self.addEventListener('activate', e => e.waitUntil((async () => {
  const viejos = (await caches.keys()).filter(k => k.startsWith('ponent-') && k !== CACHE && k !== LIB);
  if (viejos.length) { // migración: lo de esm.sh/fonts de los caches viejos pasa a LIB antes de borrarlos
    const lib = await caches.open(LIB);
    for (const k of viejos) { const c = await caches.open(k); for (const req of await c.keys()) if (esLib(req.url) && !(await lib.match(req))) { const r = await c.match(req); if (r) await lib.put(req, r); } }
  }
  await Promise.all(viejos.map(k => caches.delete(k)));
  await self.clients.claim();
})()));

const guardar = (req, res, nombre = CACHE) => caches.open(nombre).then(c => c.put(req, res)).catch(() => {});

/* R26-A: con caché, la red tiene 4 s; si no contesta (o rechaza) sale el shell cacheado y la red sigue en segundo plano
   actualizando la caché. Sin caché (primera visita) se espera a la red como siempre */
async function navegar(req, url, e) {
  const red = fetch(req).then(res => { if (res.ok && res.type === 'basic' && !res.redirected) guardar(url.pathname === RAIZ || url.pathname === RAIZ + 'index.html' ? './' : req, res.clone()); return res; }); // /index.html → 308 a '/' en Pages
  const hit = (url.pathname === RAIZ ? await caches.match('./') : null) || (await caches.match(req, { ignoreSearch: true })) || (await caches.match('./'));
  if (!hit) return red.catch(() => Response.error());
  e.waitUntil(red.catch(() => {}));
  return Promise.race([red.catch(() => hit), new Promise(r => setTimeout(() => r(hit), 4000))]);
}
async function primeroCache(req, fuente) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || (fuente && res.type === 'opaque')) guardar(req, res.clone(), LIB);
  return res;
}
async function revalidar(req, e, fuente) {
  const hit = await caches.match(req);
  const red = fetch(req).then(res => { if (res.ok || (fuente && res.type === 'opaque')) guardar(req, res.clone()); return res; });
  if (hit) { e.waitUntil(red.catch(() => {})); return hit; }
  return red;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.cache === 'no-store') return;
  let url; try { url = new URL(req.url); } catch { return; }
  if (url.hostname.endsWith('supabase.co')) return;
  const mismo = url.origin === self.location.origin;
  let h = null;
  if (req.mode === 'navigate' || (mismo && (url.pathname === RAIZ || url.pathname === RAIZ + 'index.html'))) h = navegar(req, url, e);
  else if (url.hostname === 'esm.sh' || url.hostname === 'fonts.gstatic.com') h = primeroCache(req, url.hostname === 'fonts.gstatic.com');
  else if (mismo || url.hostname === 'fonts.googleapis.com') h = revalidar(req, e, url.hostname === 'fonts.googleapis.com');
  if (!h) return;
  e.respondWith(h.then(r => r || fetch(req)).catch(() => fetch(req)));
});

/* r48: notificación push y tap que abre la app en la pestaña indicada */
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Ponent RC', { body: d.body || '', icon: 'icon-192.png', badge: 'badge-96.png', tag: d.tag || 'ponent', renotify: true, data: { url: d.url || RAIZ } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || RAIZ, self.registration.scope).href;
  e.waitUntil((async () => {
    const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const c = cs.find(x => x.url.startsWith(self.registration.scope));
    if (c) { await c.focus(); return c.navigate ? c.navigate(url).catch(() => {}) : null; }
    return self.clients.openWindow(url);
  })());
});
