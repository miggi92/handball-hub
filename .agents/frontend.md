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

## Gegneranalyse als PDF teilen
- Button „Als PDF teilen" auf `pages/teams/[id]/gegner/[name].vue` (sichtbar, sobald die Saison des Gegners ausgewertet ist).
- Ablauf: `OpponentReport.build(...)` (shared, getestet) → `OpponentReportPdf` (jsPDF, nur per `import()` nachgeladen) →
  `FileShare.share()`: Teilen-Menü des Handys (Web Share API mit Datei, z. B. WhatsApp), sonst Download.
- Das PDF wird komplett im Browser gezeichnet (A4, Helvetica, Diagramme als Vektoren) – kein Server, keine Kosten.
- Inhalt: Kopf, nächstes Duell, „Auf einen Blick", Vergleich, Punkteverlauf, Tore nach Spielphase, Form/Duelle,
  Spieler:innen (inkl. Position/U21/Notizen vom Trainer), Tore nach Position. Farben wie in der App (wir orange, Gegner blau).
- Neue Abschnitte: Daten in `shared/report/OpponentReport.ts`, Zeichnen in `app/services/OpponentReportPdf.ts`
  (`title(text, sub, need)` hält Titel und Inhalt auf einer Seite).

## Wurfbilder (Fotos)
- Abschnitt „Wurfbilder" auf der Gegnerseite (`components/shotcharts/ShotChartSection.vue`): Galerie, Button „Foto"
  (Kamera oder Galerie), Formular im Bottom-Sheet (`ShotChartUpload`: Spiel des Gegners zuordnen – Vorauswahl letztes
  Spiel – oder Datum, Notiz), Vollbild mit Tipp-Zoom und Löschen (`ShotChartViewer`).
- `useShotCharts(teamId, opponent)` lädt Liste + Anzeige-URLs; `ImageCompressor` verkleinert vor dem Upload
  (JPEG, längste Seite 2200 px; Demo-Modus 1400 px, weil localStorage nur ~5 MB hat).
- Sortierung/Beschriftung in `shared/shotcharts/ShotChartCatalog.ts`, Maße in `shared/media/ImageFit.ts` (getestet).
- Im PDF hängt jedes Wurfbild als eigene Seite hinten an (`OpponentReportPdf`, `ReportImage`).
- Idee für später: Würfe digital antippen (Position + Torecke) statt Foto → Auswertung je Spielerin.
