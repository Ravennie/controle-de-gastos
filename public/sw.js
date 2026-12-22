// Guarda só os arquivos do app para abrir sem internet. Dados e /api nunca passam pelo cache.
const CACHE = 'app-v1'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api')) return
  const save = r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(x => x.put(e.request, c))) } return r }
  if (url.pathname.startsWith('/assets/')) e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(save)))
  else e.respondWith(fetch(e.request).then(save).catch(async () => (await caches.match(e.request)) || (await caches.match('/')) || Response.error()))
})
