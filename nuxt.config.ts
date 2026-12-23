// Trainerbank – Nuxt 4 + Nuxt UI + Supabase. Entscheidungen: .agents/entscheidungen.md
import { readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const supabaseUrl = process.env.NUXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
/** Ohne Supabase-Konfiguration läuft die App im Demo-Modus (Daten im Browser, kein Login). */
const demo = !supabaseUrl || process.env.NUXT_PUBLIC_DEMO === 'true'

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  modules: ['@nuxt/ui', '@nuxtjs/supabase'],
  // App-Shell im Browser; Server-Routen (/api) laufen trotzdem serverseitig (Vercel/Netlify Functions)
  ssr: false,
  devtools: { enabled: false },
  css: ['~/assets/css/main.css'],
  runtimeConfig: {
    festspielenDataUrl: 'https://miggi92.github.io/Festspielen/data', // Ordner mit index.json und d-<bezirk>.json
    // Push-Benachrichtigungen (siehe .agents/benachrichtigungen.md); Schlüssel: npx web-push generate-vapid-keys
    vapidPrivateKey: '', // NUXT_VAPID_PRIVATE_KEY
    vapidSubject: 'mailto:admin@example.com', // NUXT_VAPID_SUBJECT (Kontakt für Push-Dienste)
    cronSecret: process.env.CRON_SECRET || '', // CRON_SECRET (Vercel) oder NUXT_CRON_SECRET
    // Foto-Erkennung von Wurfbildern (Claude API); leer = Funktion ausgeblendet
    anthropicApiKey: '', // NUXT_ANTHROPIC_API_KEY
    public: {
      vapidPublicKey: '', // NUXT_PUBLIC_VAPID_PUBLIC_KEY
      demo,
      defaultOg: 216, // Baden-Württembergischer Handball-Verband
    },
  },
  // Bilderkennung kann bis zu ~2 Minuten dauern
  nitro: {
    vercel: { functions: { maxDuration: 300 } },
  },
  hooks: {
    // Liste der App-Dateien für den Service Worker (Offline-Modus, siehe public/sw.js); läuft, bevor der Server
    // die Liste seiner öffentlichen Dateien festlegt
    'nitro:build:public-assets'(nitro) {
      const dir = join(nitro.options.output.publicDir, '_nuxt')
      const assets = readdirSync(dir)
        .filter((f) => /\.(js|css|woff2)$/.test(f))
        .map((f) => `/_nuxt/${f}`)
      writeFileSync(join(nitro.options.output.publicDir, 'sw-assets.json'), JSON.stringify({ assets }))
    },
  },
  supabase: {
    // Platzhalter im Demo-Modus, damit das Modul startet; es wird dann nicht benutzt
    url: supabaseUrl || 'http://localhost:54321',
    key: process.env.NUXT_PUBLIC_SUPABASE_KEY || process.env.SUPABASE_KEY || 'demo',
    redirect: !demo,
    // saveRedirectToCookie: nach dem Login zurück zur ursprünglichen Seite (z. B. Einladungslink)
    redirectOptions: { login: '/login', callback: '/confirm', exclude: ['/login', '/confirm'], saveRedirectToCookie: true },
    types: false,
  },
  // Komponenten liegen in Unterordnern (charts/, game/, player/, team/), heißen aber ohne Präfix
  components: [{ path: '~/components', pathPrefix: false }],
  // Icons mitbündeln statt zur Laufzeit von api.iconify.design zu laden (schneller, offline-fähig)
  // Icons, die nur in .ts-Dateien vorkommen (Scan erfasst nur .vue), unter icons eintragen
  icon: { serverBundle: 'local', clientBundle: { scan: true, includeCustomCollections: true, icons: ['lucide:sparkles', 'lucide:refresh-cw'] } },
  app: {
    head: {
      htmlAttrs: { lang: 'de' },
      title: 'Trainerbank',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'description', content: 'Gegneranalyse, Spielauswertung und Festspielen für Handball-Trainer' },
        { name: 'theme-color', content: '#0b2545' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
        { name: 'apple-mobile-web-app-title', content: 'Trainerbank' },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/icon.svg' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        { rel: 'manifest', href: '/manifest.webmanifest' },
      ],
    },
  },
})
