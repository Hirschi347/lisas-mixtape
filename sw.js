// Service Worker für Lisas Mixtape: App startet auch offline (Musik braucht natürlich Internet).
// Bei Änderungen an der App: VERSION hochzählen, dann holen sich alle Geräte die neue Fassung.
const VERSION = 'mixtape-1a4fb8713f';
// Empfänger eines verschickten Mixtapes (sw.js?gast): eigene Polaroids gar nicht erst auf ihr Gerät laden
const GAST = new URL(self.location).searchParams.has('gast');
const SHELL = [
  './',
  './index.html',
  './css/style.css',
  './js/main.js',
  './js/design.js',
  './js/katalog.js',
  './js/bilder.js',
  './js/grain.js',
  './js/tween.js',
  './js/storage.js',
  './js/datenbank.js',
  './js/youtube.js',
  './js/audio.js',
  './js/deck.js',
  './js/mixtape.js',
  './js/mixtape-ui.js',
  './js/laengen.js',
  './js/stickers.js',
  './js/stickers-neu.js',
  './js/farbrad.js',
  './js/scene/etiketten.js',
  './js/scene/room.js',
  './js/scene/cassette.js',
  './js/scene/recorder.js',
  './js/scene/grunge.js',
  './js/scene/abend.js',
  './vendor/three/three.module.js',
  './vendor/three/three.core.js',
  './vendor/three/addons/RoundedBoxGeometry.js',
  './vendor/three/addons/utils/BufferGeometryUtils.js',
  './fonts/fredoka-latin-400-normal.woff2',
  './fonts/fredoka-latin-600-normal.woff2',
  './fonts/fredoka-latin-700-normal.woff2',
  './fonts/permanent-marker-latin-400-normal.woff2',
  './fonts/special-elite-latin-400-normal.woff2',
  './fonts/stardos-stencil-latin-400-normal.woff2',
  './fonts/stardos-stencil-latin-700-normal.woff2',
  './fonts/rock-salt-latin-400-normal.woff2',
  './designs/aktiv.json',
  // Beide Designs vorab laden, damit der Entwickler-Schalter (und ein festes Design) auch offline geht
  './designs/emilia/design.json',
  './designs/emilia/starter.json',
  './designs/lisa/design.json',
  './designs/lisa/starter-lisa.json',
  './bilder/liste.json',
  './manifest.webmanifest',
  './gast.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      // einzeln hinzufügen, damit eine fehlende Datei nicht alles verhindert
      .then((cache) => Promise.all(SHELL.map((url) => cache.add(new Request(url, { cache: 'reload' })).catch(() => null)))
        // dazu die Dateien des Designs aus designs/aktiv.json, falls es ein weiteres (drittes) Design ist
        .then(() => fetch('./designs/aktiv.json', { cache: 'reload' }).then((r) => r.json()).catch(() => ({})))
        .then((a) => {
          const name = /^[a-z0-9-]{1,40}$/.test(a.design || '') ? a.design : 'emilia';
          if (SHELL.includes(`./designs/${name}/design.json`)) return null;
          return fetch(`./designs/${name}/design.json`, { cache: 'reload' }).then((r) => r.json()).catch(() => ({}))
            .then((d) => Promise.all(['design.json', d.starterDatei || 'starter.json']
              .map((datei) => cache.add(new Request(`./designs/${name}/${datei}`, { cache: 'reload' })).catch(() => null))));
        })
        // eigene Polaroids und Poster (npm run bilder) mitnehmen, damit sie auch offline hängen
        .then(() => cache.match('./bilder/liste.json').then((r) => (r ? r.json() : {})).catch(() => ({})))
        .then((b) => Promise.all([...(GAST ? [] : b.polaroids || []), ...(b.poster || [])]
          .map((e) => cache.add(`./bilder/${e.datei}?v=${encodeURIComponent(e.v || '')}`).catch(() => null)))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('mixtape-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // YouTube & Co. nicht anfassen

  // Seite, Design-Dateien und Startsongs: erst Netz (damit Änderungen sofort ankommen), sonst Cache
  if (req.mode === 'navigate' || url.pathname.includes('/designs/') || url.pathname.endsWith('/starter.json') || url.pathname.endsWith('/bilder/liste.json')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('./index.html')))
    );
    return;
  }

  // Rest: aus dem Cache, im Hintergrund auffrischen
  event.respondWith(
    caches.match(req).then((cached) => {
      const net = fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
          return res;
        })
        .catch(() => cached);
      return cached || net;
    })
  );
});
