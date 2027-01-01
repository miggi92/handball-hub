# Frontend

Mobile first (Ziel: Bedienung am Smartphone, als Home-Bildschirm-App). Nuxt UI 4, Tailwind 4, Farben in
`app/assets/css/main.css` (`bank` = Orange als `primary`, `--color-court` = Hallenblau, `--viz-*` für Diagramme).

## Seiten
| Route | Datei | Inhalt |
| --- | --- | --- |
| `/login`, `/confirm` | `pages/login.vue`, `confirm.vue` | Anmeldung (Link oder Code) |
| `/` | `pages/index.vue` | Meine Mannschaften (`TeamCard`: Platz, nächstes/letztes Spiel) |
| `/teams/new` | `pages/teams/new.vue` | Assistent Verband → Bezirk → Liga → Mannschaft |
| `/teams/:id` | `pages/teams/[id].vue` | Rahmen mit Reitern; Detailseiten zeigen Zurück-Pfeil |
| `/teams/:id` (index) | `[id]/index.vue` | nächstes Spiel (Halle + Navigation), Platz/Punkte, Form, letzte Spiele, Tabelle |
| `/teams/:id/spiele` | `[id]/spiele.vue` | kommend (→ Gegneranalyse) / gespielt (→ Spielanalyse) |
| `/teams/:id/kader` | `[id]/kader.vue` | `SeasonOverview` der eigenen Mannschaft |
| `/teams/:id/gegner` | `[id]/gegner/index.vue` | alle Gegner mit Kennzahlen, Form, Top-Torschütze |
| `/teams/:id/gegner/:name` | `[id]/gegner/[name].vue` | nächstes Duell, direkter Vergleich, `SeasonOverview`, Ergebnisse, nächste Spiele des Gegners |
| `/teams/:id/spiel/:gameId` | `[id]/spiel/[gameId].vue` | Bewertung, Spielverlauf, Vergleich, Phasen, Positionen, Spieler beider Teams, eigene Notizen |
| `/teams/:id/live/:gameId` | `[id]/live/[gameId].vue` | Live-Erfassung + h4a-Liveticker ([live.md](live.md)) |
| `/teams/:id/spielzuege`, `…/:playId` | `[id]/spielzuege/index.vue`, `[playId].vue` | Taktiktafel: Liste, antippen, abspielen ([spielzuege.md](spielzuege.md)) |
| `/teams/:id/rueckblick` | `[id]/rueckblick.vue` | `SeasonRecapView`: Saisonzahlen als Text für Social Media (auswählen, kopieren/teilen), Erklärungen als eigener kopierbarer Block, eingeklappt |
| `/teams/:id/festspielen` | `[id]/festspielen.vue` | `FestspielenView` (Verein wählbar) |
| `/einstellungen` | `pages/einstellungen.vue` | Account, Mannschaften entfernen, Hell/Dunkel |

## Bausteine
- `components/` hat Unterordner, Namen **ohne** Präfix (`components: [{ pathPrefix: false }]`).
- Basis: `AppHeader` (sticky, Safe-Area), `AppLogo`, `SectionCard`, `StatTile`.
- `team/`: `TeamCard`, `LeagueTable`, `FormStrip`, `SeasonOverview` (eigene Mannschaft **und** Gegner), `FestspielenView`.
- `game/`: `GameRow`, `NextGameCard`, `InsightList`, `RatingInput`, `GameNotes`.
- `player/`: `PlayerStatsList` (sortierbar), `PlayerBadges`, `PlayerEditDrawer` (Bottom-Sheet, `save`-Prop ist async).
- `charts/`: `ScoreFlowChart` (Tordifferenz als Treppenlinie, Touch-Fadenkreuz, Auszeiten), `SegmentChart`
  (Tore je 10 Min, erzielt vs. kassiert), `PositionBars`, `ChartLegend`. Reines SVG/HTML, keine Chart-Bibliothek.

## Daten in Komponenten
- `useTrainerRepo()` → Repository je nach Modus (Supabase / lokal). Nie direkt `useSupabaseClient()` in Seiten.
- `useTeam(id)` → `record`, `league`, `stats`, abgeleitet `games`, `played`, `upcoming`, `tableRow`, `season`,
  `opponents`, `club`. Mehrfach aufrufbar (gleiche `useAsyncData`-Keys teilen die Daten).
- `usePlayers(teams)` → `metaFor(team)` (Map nameKey → Infos), `get(team, name)`, `save(record)`.
- Icons: Lucide (`i-lucide-*`), werden gebündelt (`icon.clientBundle.scan`) – neue Icons einfach verwenden.

## Design-Regeln
- Große Touch-Ziele, Listen statt breiter Tabellen, max. Breite `max-w-2xl`.
- Ergebnis/Status nie nur über Farbe (S/U/N-Buchstaben, Icons bei Festspielen).
- Zahlen `tabular`, deutsche Formatierung (`utils/format.ts`).
- Dunkelmodus funktioniert über Nuxt-UI-Variablen (`--ui-bg`, `--ui-text-muted` …) – keine festen Grautöne verwenden.

## Installation als App (PWA)
- `plugins/pwa.client.ts` registriert `public/sw.js` bei jedem Start (Push + Installierbarkeit) und fängt
  `beforeinstallprompt` früh ab → `services/InstallPrompt.ts` (Zustand `installed | available | ios | manual`).
- `useInstall()` + `components/settings/InstallCard.vue`: Button „App installieren“ (Chrome/Edge/Samsung),
  sonst Anleitung (iOS: Teilen → Zum Home-Bildschirm; Android ohne Ereignis: Menü → App installieren).
  `compact` = ausblendbare Leiste auf der Startseite (Merker in localStorage).
- Manifest mit `id`, `scope`, `display: standalone`, Icons 192/512 + maskable. Prüfen: Chromium-CDP
  `Page.getInstallabilityErrors` (liefert aktuell keine Fehler).

## PDFs teilen (Gegneranalyse, gespieltes Spiel)
- Button „Als PDF teilen" auf `pages/teams/[id]/gegner/[name].vue` (sichtbar, sobald die Saison des Gegners ausgewertet ist).
- Ablauf: `OpponentReport.build(...)` (shared, getestet) → `OpponentReportPdf` (jsPDF, nur per `import()` nachgeladen) →
  `FileShare.share()`: Teilen-Menü des Handys (Web Share API mit Datei, z. B. WhatsApp), sonst Download.
- Das PDF wird komplett im Browser gezeichnet (A4, Helvetica, Diagramme als Vektoren) – kein Server, keine Kosten.
- Inhalt: Kopf, nächstes Duell, „Auf einen Blick", Vergleich, Punkteverlauf, Tore nach Spielphase, Form/Duelle,
  Spieler:innen (inkl. Position/U21/Notizen vom Trainer), Tore nach Position. Farben wie in der App (wir orange, Gegner blau).
- Neue Abschnitte: Daten in `shared/report/OpponentReport.ts`, Zeichnen in `app/services/OpponentReportPdf.ts`.
- Gespieltes Spiel: Button „Als PDF teilen" auf `pages/teams/[id]/spiel/[gameId].vue`. `GameReport.build(...)` (shared,
  getestet) → `GameReportPdf`. Inhalt wie die Seite: Ergebnis (Halbzeit, Zuschauer, Halle), Bewertung, Spielverlauf
  (Tordifferenz mit Auszeiten), Vergleich, Tore nach Spielphase, Spieler:innen beider Teams (mit Positionen/Offiziellen),
  Bewertung und Notizen des Trainers (nur gespeicherte, nur bei eigenen Spielen). Die Vergleichstabelle der Seite kommt
  ebenfalls aus `GameReport.compare()`.
- Gemeinsame Bausteine in `app/services/ReportPdf.ts` (abstrakte Basisklasse: Kopf, Fußzeile, `title(text, sub, need)`
  hält Titel und Inhalt auf einer Seite, `ensure`, `bullets`, `groupedBars`, `legend`, `fit`, Farben `C`).

## Wurfbilder
Foto hochladen (optional automatisch erkennen) oder Würfe selbst eintragen – Details in `wurfbilder.md`.

## Update-Meldung
`plugins/update.client.ts` + `services/UpdateWatcher.ts`: vergleicht `runtimeConfig.app.buildId` mit
`/_nuxt/builds/latest.json` (beim Zurückkehren in die App und alle 30 Min.; Datei ist „immutable“ gecacht → Cache-Buster
+ `no-store`). Bei neuer Version Toast „Neue Version verfügbar“ mit „Neu laden“. Wichtig für die installierte App, die im
Hintergrund weiterläuft. Icons, die nur in `.ts` vorkommen, in `nuxt.config.ts` unter `icon.clientBundle.icons` eintragen.

## Teilen
- Seite `pages/teams/[id]/teilen.vue` (Symbol oben rechts im Mannschaftskopf): Trainer:in erzeugt Einladungslinks
  (Co-Trainer:in / Spieler:innen, per Teilen-Menü oder Zwischenablage über `LinkShare`), sieht/ändert Mitglieder;
  Mitglieder sehen die Liste und können austreten. Einladung: `pages/einladung/[token].vue` (nach dem Login geht es
  dank `saveRedirectToCookie` zurück dorthin).
- `useTeamAccess(id)` liefert `TeamAccess` (Rolle) und die eigene User-ID. Ausgeblendet für Spieler:innen:
  Spielnotizen, Bearbeiten von Spielerinfos (`PlayerStatsList :editable`), fremde Wurfbilder bearbeiten/löschen.
- `usePlayers` liest/schreibt Spielerinfos des Eigentümers der aktuellen Mannschaft (`useNuxtData('team-<id>')`).
- Demo-Modus: immer Trainer:in, Teilen nur mit Account.
