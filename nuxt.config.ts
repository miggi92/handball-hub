// Trainerbank – Nuxt 4 + Nuxt UI + Supabase. Entscheidungen: .agents/entscheidungen.md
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
    festspielenDataUrl: 'https://miggi92.github.io/Festspielen/data/data.json',
    public: {
      demo,
      defaultOg: 216, // Baden-Württembergischer Handball-Verband
    },
  },
  supabase: {
    // Platzhalter im Demo-Modus, damit das Modul startet; es wird dann nicht benutzt
    url: supabaseUrl || 'http://localhost:54321',
    key: process.env.NUXT_PUBLIC_SUPABASE_KEY || process.env.SUPABASE_KEY || 'demo',
    redirect: !demo,
    redirectOptions: { login: '/login', callback: '/confirm', exclude: ['/login', '/confirm'] },
    types: false,
  },
  // Komponenten liegen in Unterordnern (charts/, game/, player/, team/), heißen aber ohne Präfix
  components: [{ path: '~/components', pathPrefix: false }],
  // Icons mitbündeln statt zur Laufzeit von api.iconify.design zu laden (schneller, offline-fähig)
  icon: { serverBundle: 'local', clientBundle: { scan: true, includeCustomCollections: true } },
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
