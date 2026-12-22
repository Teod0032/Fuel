const CACHE_NAME = 'fuel-pwa-v3';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './data.js',
  './app.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

let swScheduledTimers = [];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Network-first for HTML/CSS/JS so GitHub Pages updates appear immediately
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const isStaticImage = /\.(png|jpg|jpeg|webp|svg|ico)$/i.test(url.pathname);

  if (isStaticImage) {
    event.respondWith(
      caches.match(event.request, { ignoreSearch: true }).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        });
      })
    );
    return;
  }

  event.respondWith(
    fetch(event.request, { cache: 'no-cache' })
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true }))
  );
});

function clearSwTimers() {
  swScheduledTimers.forEach((id) => clearTimeout(id));
  swScheduledTimers = [];
}

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (data.type === 'SHOW_NOTIF') {
    const opts = {
      body: data.body || '',
      icon: './icon-192.png',
      badge: './icon-192.png',
      tag: data.tag || 'fuel-meal',
      renotify: true,
      requireInteraction: true,
      vibrate: [180, 70, 180],
      data: { uid: data.uid || null, dayId: data.dayId || null },
      actions: data.uid
        ? [
            { action: 'mark-eaten', title: '✓ Marker spist' },
            { action: 'open', title: 'Åbn FUEL' }
          ]
        : []
    };
    event.waitUntil(self.registration.showNotification(data.title || 'FUEL', opts));
    return;
  }

  if (data.type === 'SCHEDULE_NOTIFS') {
    clearSwTimers();
    const items = Array.isArray(data.items) ? data.items : [];
    const now = Date.now();

    items.forEach((item) => {
      const delay = Number(item.fireAtMs) - now;
      if (delay <= 0 || delay > 24 * 3600 * 1000) return;

      // Try native Notification Triggers API if available in Chrome
      if ('TimestampTrigger' in self) {
        try {
          self.registration.showNotification(item.title, {
            body: item.body,
            icon: './icon-192.png',
            badge: './icon-192.png',
            tag: item.tag,
            showTrigger: new self.TimestampTrigger(item.fireAtMs),
            vibrate: [180, 70, 180],
            data: { uid: item.uid, dayId: item.dayId }
          });
          return;
        } catch (e) {}
      }

      // Fallback SW timer (complements page heartbeat)
      const timerId = setTimeout(() => {
        self.registration.showNotification(item.title, {
          body: item.body,
          icon: './icon-192.png',
          badge: './icon-192.png',
          tag: item.tag,
          renotify: true,
          requireInteraction: true,
          vibrate: [180, 70, 180],
          data: { uid: item.uid, dayId: item.dayId },
          actions: [
            { action: 'mark-eaten', title: '✓ Marker spist' },
            { action: 'open', title: 'Åbn FUEL' }
          ]
        });
      }, delay);
      swScheduledTimers.push(timerId);
    });
  }
});

// Handle tapping notification or its "Marker spist" action button
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const payload = event.notification.data || {};
  const action = event.action;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      if (action === 'mark-eaten' && payload.uid) {
        clients.forEach((c) => c.postMessage({ type: 'NOTIF_MARK_EATEN', uid: payload.uid, dayId: payload.dayId }));
      }
      for (const client of clients) {
        if ('focus' in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow('./');
    })
  );
});
