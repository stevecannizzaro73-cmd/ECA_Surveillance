// Service worker de la version iPhone (Safari « Sur l'écran d'accueil »).
// Garde une copie de l'app sur le téléphone : elle s'ouvre sans réseau.
// Réseau d'abord (pour recevoir les nouvelles versions), copie locale sinon.
const CACHE = 'eca-surveillance-__VERSION__';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    Promise.race([
      fetch(e.request).then((r) => {
        // Erreur du serveur (404, 503…) : on ouvre la copie locale plutôt que la page d'erreur.
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const copy = r.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return r;
      }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('lent')), 3000))
    ]).catch(() =>
      caches.match(e.request, { ignoreSearch: true })
        .then((m) => m || (e.request.mode === 'navigate' ? caches.match('./index.html') : undefined))
        .then((m) => m || fetch(e.request))
    )
  );
});
