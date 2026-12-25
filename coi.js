/* GitHub Pages kann keine eigenen Header setzen. Dieser Service Worker ergänzt die beiden,
   die Stockfish braucht, um mehrere Prozessorkerne zu nutzen. */
if (typeof window === 'undefined') {
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
  self.addEventListener('fetch', (e) => {
    if (new URL(e.request.url).origin !== self.location.origin) return;
    e.respondWith(fetch(e.request).then((res) => {
      if (res.status === 0 || res.status === 304) return res;
      const headers = new Headers(res.headers);
      headers.set('Cross-Origin-Opener-Policy', 'same-origin');
      headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
      return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
    }));
  });
} else if (!window.crossOriginIsolated && window.isSecureContext && 'serviceWorker' in navigator && !sessionStorage.getItem('coi')) {
  navigator.serviceWorker.register(document.currentScript.src)
    .then(() => navigator.serviceWorker.ready)
    .then(() => { sessionStorage.setItem('coi', '1'); location.reload(); })
    .catch(() => { /* ohne geht es auch, nur langsamer */ });
}
