// ═══════════════════════════════════════════
//  Service Worker · Inventarios Safari Indoor
//  Estrategia: cache-first para shell,
//              network-first para API calls
// ═══════════════════════════════════════════

const CACHE = 'safari-inv-v1';

const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js'
];

// ── INSTALL: pre-cache el app shell ──────────
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

// ── ACTIVATE: limpia caches anteriores ───────
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// ── FETCH ─────────────────────────────────────
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);

  // API de Apps Script → network first (siempre fresco)
  if (url.hostname.includes('script.google.com') ||
      url.hostname.includes('googleapis.com')) {
    e.respondWith(
      fetch(e.request, { redirect: 'follow' })
        .catch(() => new Response(
          JSON.stringify({ error: 'Sin conexión. Verifica tu red e intenta de nuevo.' }),
          { headers: { 'Content-Type': 'application/json' } }
        ))
    );
    return;
  }

  // Todo lo demás → cache first, network fallback
  e.respondWith(
    caches.match(e.request)
      .then(cached => cached || fetch(e.request).then(res => {
        // Guardar en cache si es una respuesta válida
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy));
        }
        return res;
      }))
      .catch(() => {
        // Fallback para navegación offline
        if (e.request.mode === 'navigate') {
          return caches.match('./') || caches.match('./index.html');
        }
      })
  );
});
