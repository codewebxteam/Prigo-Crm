// Prigo CRM Service Worker — enables Android Chrome OS notifications,
// Home Screen icon badge counts (via active notifications + App Badging API),
// and click-to-open-chat routing.

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('notificationclick', (event) => {
  const data = event.notification.data || {};
  const leadId = data.leadId || '';
  event.notification.close();

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            client.focus();
            if (leadId) {
              client.postMessage({ type: 'OPEN_LEAD', leadId });
            }
            return;
          }
        }
        if (self.clients.openWindow) {
          const targetUrl = leadId ? `/?openLead=${encodeURIComponent(leadId)}` : '/';
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});

// Future FCM / Web Push payload handler
self.addEventListener('push', (event) => {
  if (!event.data) return;
  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { title: 'Prigo CRM', body: event.data.text() };
  }
  const title = payload.title || 'New WhatsApp Message';
  const body = payload.body || 'Tap to reply in Prigo CRM';
  const leadId = payload.leadId || '';
  const unreadCount = Number(payload.unreadCount || 0);

  const tasks = [
    self.registration.showNotification(title, {
      body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: leadId ? `prigo-lead-${leadId}` : 'prigo-crm-message',
      renotify: true,
      data: { leadId },
    }),
  ];

  if (unreadCount > 0 && self.registration && 'setAppBadge' in self.navigator) {
    tasks.push(self.navigator.setAppBadge(unreadCount).catch(() => {}));
  }

  event.waitUntil(Promise.all(tasks));
});
