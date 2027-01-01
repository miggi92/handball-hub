# Entscheidungslog

Neue Entscheidungen unten anhängen (Datum, Entscheidung, Grund, verworfene Alternativen).

## 2026-12-19 – Grundsteine

### Name: „Trainerbank“ (Repo bleibt `handball-hub`)
- Grund: sagt sofort, für wen die App ist (die Bank ist der Platz des Trainers), deutsch, einprägsam.
  „Handball Hub“ ist generisch und mehrfach vergeben.
- Verworfen: Handball Hub, Siebenmeter, Harzbuch. Vom Nutzer bestätigt.

### Logo
- Taktiktafel-Motiv: maßstabsgetreuer Torraum (6-m-Linie = gerades Stück + Viertelkreise, gestrichelte 9-m-Linie),
  Ball mit Laufweg. Farben: Hallenblau `#0b2545`, Orange `#f28c28`, Linienblau `#5aa9e6`.
- Quelle: `public/icon.svg`. PNGs (192/512/maskable/apple-touch) und `brand/logo-wordmark.*` daraus gerendert.

### Stack: Nuxt 4 + Nuxt UI 4 + Supabase, Hosting Vercel/Netlify
- Nuxt, weil der Nutzer damit vertraut ist und Server-Routen (Nitro) + App in einem Projekt liefert.
- Nuxt UI: fertige, mobil taugliche Komponenten (Drawer als Bottom-Sheet, SelectMenu mit Suche, Tabs …).
- Supabase: Login per E-Mail-Link/Code (kein Passwort), Postgres mit Row Level Security pro Trainer, kostenloser Tarif reicht.
  Vom Nutzer gewählt (Alternative „eigener Server + SQLite“ verworfen: Login/Hosting selbst bauen).
- Vercel/Netlify statt GitHub Pages: Login und Server-Routen brauchen Serverless-Funktionen. Vom Nutzer gewählt.

### SPA (`ssr: false`), Server-Routen trotzdem serverseitig
- Alle Daten sind privat/pro Nutzer, SEO egal; ohne SSR keine Hydration-/Cookie-Fallen mit Supabase.
- Die h4a-Abfragen laufen serverseitig (`/api/h4a/*`): kein CORS-Problem, Caching für alle Nutzer, PDF-Parsing nicht im Handy.

### Objektorientiert gekapselt, eine Klasse pro Datei (Wunsch des Nutzers)
- Fachlogik und Dienste sind Klassen: `ReportParser`, `RosterParser`, `EventParser`, `LeagueMapper`, `TeamNameMatcher`,
  `GameAnalyzer`, `TeamSeasonAnalyzer`, `PositionStats`, `GameInsights`, `H4aClient`, `ReportStore`, `H4aApi`,
  Repositories (`TrainerRepository` + `SupabaseTrainerRepository` / `LocalTrainerRepository`).
- Vue selbst bleibt bei der Composition API: Composables (`useTeam`, `usePlayers` …) sind nur eine dünne Schicht
  über den Klassen für reaktiven UI-Zustand. Klassen in Vue-Reaktivität zu stecken bringt nichts außer Proxy-Ärger.
- Typen/Interfaces in eigenen `types.ts`-Dateien, Öffentliches über `shared/index.ts`.

### Demo-Modus ohne Supabase
- Ohne `NUXT_PUBLIC_SUPABASE_URL` (oder mit `NUXT_PUBLIC_DEMO=true`) läuft die App ohne Login,
  Daten im `localStorage` (`LocalTrainerRepository`). Gut zum Ausprobieren und für lokale Entwicklung/Screenshots.

### Spielbericht: Spielverlauf ist die Quelle der Wahrheit
- Der Spielverlauf (Seite 3+) enthält jedes Tor, 7m (auch verworfen), Verwarnung, 2 Min, Disqualifikation, Auszeit
  mit Spielzeit. Daraus werden alle Kennzahlen berechnet. Die Mannschaftsliste liefert Kader/Offizielle
  und dient als Fallback, wenn ein Bericht keinen Spielverlauf hat. Geprüft an 25 echten Berichten: Tore aus dem
  Verlauf = Endstand = Summe der Mannschaftsliste.

### Spieler-Identität = Verein + normalisierter Name
- h4a liefert keine Spieler-IDs. Wie in Festspielen: `nameKey(name)` (klein, Leerzeichen normalisiert), pro Verein
  (`parseTeam(team).club`), damit Infos für alle Mannschaften eines Vereins gelten.
- Spielerinfos (Position, Jahrgang, U21, Jugend, Wurfhand, Notizen) gehören dem Trainer (privat), auch für Gegner.

### Festspielen wird eingebunden, nicht neu gebaut
- Regeln: `shared/festspielen.js` ist eine Kopie aus miggi92/Festspielen (Repo ist privat → keine npm-Git-Abhängigkeit
  auf Vercel). Daten Frauen: die veröffentlichten Dateien der Festspielen-Seite (GitHub Pages), serverseitig gecacht.
- Männer gibt es dort nicht → der Server berechnet sie aus den handball4all-Spielberichten (`FestspielenSource`).
- Mehrwert: Trainerbank kennt U21-Spielerinnen aus den Spielerinfos und zeigt sie als „spielt sich nicht fest“.

### Diagrammfarben
- Eigene Mannschaft Orange `#e07a1f`, Gegner Blau `#2f6fb0` (dunkel `#3d86d0`), mit dem Palette-Validator geprüft
  (Farbenblindheit, Kontrast, hell + dunkel). Text nie in Serienfarbe; Ergebnisse immer mit Buchstabe (S/U/N), nie nur Farbe.

### Push-Benachrichtigungen: Web-Push + stündlicher Job
- Web-Push mit VAPID (`web-push`), eigener Service Worker statt PWA-Modul (klein, keine Caching-Überraschungen).
- Änderungserkennung über Snapshots je Liga statt Webhooks (h4a bietet keine). Takt: GitHub Action stündlich,
  weil Vercel Hobby Cron nur täglich erlaubt. Erster Lauf je Liga verschickt nichts.
- Einstellungen je Gerät (Spalten am Abo), nicht je Mannschaft – reicht für den Anfang. Details: `benachrichtigungen.md`.

### Schrift und Icons lokal gebündelt
- Inter über `@fontsource-variable/inter`, Lucide-Icons über `@iconify-json/lucide` + `icon.clientBundle`.
  Kein Abruf externer Dienste zur Build- oder Laufzeit (Datenschutz, offline, robuste CI).

### Teilen: Rollen pro Mannschaft, Einladung per Link
- Rollen: Trainer:in (wer die Mannschaft angelegt hat), Co-Trainer:in (sieht/bearbeitet alles), Spieler:in (liest,
  erfasst Wurfbilder, sieht keine Notizen/Spielerinfos) – so vom Nutzer gewünscht.
- Einladungslinks statt E-Mail-Einladungen: in die WhatsApp-Gruppe schicken, mehrfach nutzbar, 14 Tage gültig,
  jederzeit löschbar. Kein eigener Mail-Versand nötig.
- Spielerinfos bleiben am Account des Trainers (nicht an der Mannschaft): sie gelten vereinsübergreifend auch für
  Gegner in mehreren Ligen. Co-Trainer:innen pflegen sie über `coaches_for` mit.

## Abhängigkeiten: `overrides` für Sicherheitslücken (21.12.2026)
Dependabot meldete Lücken in `tar` (< 8.0.2) und `minimatch` (< 11.0.8). Beide kommen nur über Build-Werkzeuge
(`nitropack` → `@vercel/nft` → `@mapbox/node-pre-gyp`, `archiver` → `readdir-glob`), nicht in die laufende App.
Behoben per `overrides` in `package.json` (`tar ^8.1.12`, `minimatch ^11.0.20`), bis die Werkzeuge selbst aktualisieren.
Geprüft: `npm audit` 0, Build (Node + Vercel-Preset), Tests. Sobald `nuxt`/`nitropack` neuere Versionen mitbringen,
die Einträge wieder entfernen (`npm ls tar minimatch` zeigt, ob sie noch nötig sind).

## Spielzüge: antippen statt beschriften (01.01.2027)
Wunsch des Trainers: nur anklicken, was passiert; Bezeichnungen und Schlüsselpositionen kommen von selbst.
- Ansagen werden aus den Bewegungen abgeleitet und nicht gespeichert; eigener Text hat Vorrang. Regeln statt KI: sofort, offline, testbar.
- Schritte als jsonb in einer Zeile (wie Würfe im Wurfbild): ein Spielzug wird immer ganz geladen und gespeichert.
- Spieler:innen sehen alle Spielzüge, bearbeiten dürfen Trainer:in und Co-Trainer:innen. Details: `spielzuege.md`.
