/* Phone push notifications: loaded into the app's service worker (see vite.config.ts). */
self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (e) {
    payload = {};
  }
  const d = payload.data || payload.notification || payload;
  event.waitUntil(
    (async () => {
      // The app is open and in front: it already shows the notification itself.
      const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      if (wins.some((w) => w.focused && w.visibilityState === 'visible')) return;
      await self.registration.showNotification(d.title || 'חנית', {
        body: d.body || '',
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        dir: d.dir || 'rtl',
        lang: 'he',
        tag: d.tag || undefined,
        renotify: Boolean(d.tag),
        data: { url: d.url || '/' },
      });
    })(),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin).href;
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const w of wins) {
        if (new URL(w.url).origin === self.location.origin) {
          await w.focus();
          if ('navigate' in w) await w.navigate(url).catch(() => undefined);
          return;
        }
      }
      await self.clients.openWindow(url);
    })(),
  );
});
