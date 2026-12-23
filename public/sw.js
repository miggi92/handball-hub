// Trainerbank – Service Worker: Push-Benachrichtigungen und Offline-Modus (siehe .agents/offline.md)
// Payload Push: { kind, title, body, url, tag } (siehe shared/notifications/types.ts)

const APP = 'trainerbank-app-v1' // App-Shell + /_nuxt-Dateien
const DATA = 'trainerbank-data-v1' // Antworten von /api/h4a/* und /api/festspielen (öffentliche Daten)
const SHELL = ['/', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/apple-touch-icon.png']
/** danach gilt das Netz als zu schlecht und der zwischengespeicherte Stand wird gezeigt */
const TIMEOUT = 5000

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(APP)
      .then((c) => Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('trainerbank-') && k !== APP && k !== DATA).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

// Die App meldet sich nach dem Start: alle Dateien der aktuellen Version laden, alte entfernen
self.addEventListener('message', (event) => {
  if (event.data?.type === 'precache') event.waitUntil(precache())
})

async function precache() {
  const res = await fetch('/sw-assets.json', { cache: 'no-store' }).catch(() => null)
  if (!res?.ok) return
  const { assets } = await res.json()
  const cache = await caches.open(APP)
  const wanted = new Set(assets.map((a) => new URL(a, self.location.origin).href))
  for (const req of await cache.keys()) {
    if (new URL(req.url).pathname.startsWith('/_nuxt/') && !wanted.has(req.url)) await cache.delete(req)
  }
  for (const url of wanted) {
    if (!(await cache.match(url))) await cache.add(url).catch(() => {})
  }
  // App-Shell der aktuellen Version
  await cache.add(new Request('/', { cache: 'reload' })).catch(() => {})
}

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return // Supabase u. a.: regelt die App selbst

  if (req.mode === 'navigate') return event.respondWith(networkFirst(req, APP, '/'))
  if (url.pathname.startsWith('/_nuxt/builds/')) return // Versionsprüfung immer frisch
  if (url.pathname.startsWith('/_nuxt/')) return event.respondWith(cacheFirst(req, APP))
  if (url.pathname !== '/' && SHELL.includes(url.pathname)) return event.respondWith(networkFirst(req, APP)) // Icons, Manifest
  if (/^\/api\/h4a\/(ticker\/|league\/[^/]+\/live)/.test(url.pathname)) return // live: nur Netz
  if (url.pathname === '/api/festspielen' && url.searchParams.has('fresh')) return // Erneuern: nur Netz
  if (url.pathname.startsWith('/api/h4a/report/')) return event.respondWith(cacheFirst(req, DATA)) // Spielberichte ändern sich nicht
  if (url.pathname.startsWith('/api/h4a/') || url.pathname.startsWith('/api/festspielen') || url.pathname === '/api/shot-charts/status')
    return event.respondWith(networkFirst(req, DATA))
})

async function cacheFirst(req, name) {
  const cache = await caches.open(name)
  const hit = await cache.match(req)
  if (hit) return hit
  const res = await fetch(req)
  if (res.ok) cache.put(req, res.clone())
  return res
}

/** Netz zuerst; ohne Netz oder nach TIMEOUT der letzte Stand (das Netz aktualisiert ihn im Hintergrund trotzdem) */
async function networkFirst(req, name, key = req) {
  const cache = await caches.open(name)
  const network = fetch(req).then((res) => {
    if (res.ok) cache.put(key, res.clone())
    return res
  })
  const cached = await cache.match(key)
  if (!cached) return network
  const timeout = new Promise((resolve) => setTimeout(() => resolve(cached), TIMEOUT))
  return Promise.race([network.catch(() => cached), timeout])
}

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
      // Knöpfe (Android/Chrome): z. B. „Gegner-PDF“, „Route“
      actions: Array.isArray(msg.actions) ? msg.actions.slice(0, 2).map((a) => ({ action: a.action, title: a.title })) : [],
      data: { url: msg.url || '/', actions: msg.actions || [] },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const data = event.notification.data || {}
  const action = (data.actions || []).find((a) => a.action === event.action)
  const url = new URL(action?.url || data.url || '/', self.location.origin).href
  // fremde Adressen (Karten) in neuem Fenster/der Karten-App öffnen
  if (!url.startsWith(self.location.origin)) return event.waitUntil(self.clients.openWindow(url))
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      const win = wins.find((w) => w.url.startsWith(self.location.origin))
      if (win) return win.focus().then(() => win.navigate(url))
      return self.clients.openWindow(url)
    }),
  )
})
