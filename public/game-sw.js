// RigMe fishing game: bite notifications. Clicking one brings the game tab back.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const tab = all.find((c) => c.url.includes('/play/'));
    if (tab) return tab.focus();
    return self.clients.openWindow('/play/');
  })());
});
