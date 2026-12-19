// Trainerbank – Service Worker für Push-Benachrichtigungen
// Payload: { kind, title, body, url, tag } (siehe shared/notifications/types.ts)

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let msg = {}
  try {
    msg = event.data ? event.data.json() : {}
  } catch {
    msg = { title: 'Trainerbank', body: event.data ? event.data.text() : '' }
  }
  event.waitUntil(
    self.registration.showNotification(msg.title || 'Trainerbank', {
      body: msg.body || '',
      tag: msg.tag,
      renotify: Boolean(msg.tag),
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      lang: 'de',
      data: { url: msg.url || '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url || '/', self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      const win = wins.find((w) => w.url.startsWith(self.location.origin))
      if (win) return win.focus().then(() => win.navigate(url))
      return self.clients.openWindow(url)
    }),
  )
})
