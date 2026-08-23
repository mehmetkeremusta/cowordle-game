// Retire service workers installed by older CoWordle Legacy releases.
// Existing browsers fetch /sw.js during their normal update check; this
// replacement clears the old precache, releases every tab and unregisters.
self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames.map((cacheName) => caches.delete(cacheName)));

    await self.registration.unregister();

    const windowClients = await self.clients.matchAll({
      type: 'window',
      includeUncontrolled: true
    });

    await Promise.all(windowClients.map((client) => client.navigate(client.url)));
  })());
});
