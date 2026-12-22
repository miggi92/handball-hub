# Architektur

```
shared/                     Fachlogik ohne Framework – läuft in App, Server und Tests (Import: '#shared')
  index.ts                  öffentliche API (alles Nötige wird von hier importiert)
  h4a/types.ts              Datentypen: Game, League, TableRow, ParsedReport, GameEvent …
  h4a/util.ts               nameKey, parseTeam, toSeconds, isoDate, H4A-Links
  h4a/report/ReportParser   Spielbericht-Text → ParsedReport (nutzt RosterParser + EventParser)
  h4a/report/RosterParser   Mannschaftsliste (Spieler, Tore, 7m, Offizielle A–E)
  h4a/report/EventParser    Spielverlauf → Ereignisse inkl. Zuordnung Heim/Gast
  h4a/schedule/LeagueMapper Rohdaten der h4a-JSON-Schnittstelle → League/Game/TableRow
  h4a/schedule/TeamNameMatcher  Kurzname (Spielplan) ↔ Langname (Tabelle)
  analysis/                 GameAnalyzer, TeamSeasonAnalyzer, PositionStats, GameInsights, positions, format, types
  festspielen.js (+ .d.ts)  Regeln aus dem Festspielen-Repo (Kopie)
  festspielen/              LeagueClass (Männer/Frauen aus dem Liga-Kürzel), ClubFestspielen (Status je Verein + Klasse)

server/                     Nitro (läuft als Serverless-Funktion)
  services/H4aClient.ts     HTTP-Client für spo.handball4all.de (JSON + PDF)
  services/ReportStore.ts   Cache für geparste Berichte: Speicher → Supabase → h4a
  utils/h4a.ts              Singletons + gecachte Funktionen (defineCachedFunction)
  api/h4a/…                 orgs, leagues, league/[id], league/[id]/stats, report/[sgid]
  api/festspielen/          Festspiel-Daten je Verein und Klasse, Vereinsliste

app/                        Nuxt-App (SPA)
  repositories/             TrainerRepository (Interface) + Supabase- und Local-Implementierung
  services/H4aApi.ts        typisierter Client für /api/h4a
  composables/              useTrainerRepo, useH4a, useTeam, usePlayers (dünne reaktive Schicht)
  components/               charts/, game/, player/, team/ + Basis (AppHeader, StatTile, SectionCard …)
  pages/                    siehe frontend.md
  utils/format.ts           Datums-/Zahlenformatierung (auto-importiert)

supabase/migrations/        SQL-Schema inkl. RLS
tests/                      Vitest (Parser + Analyse mit anonymisiertem Beispielbericht)
public/, brand/             Icons, Manifest, Logo
```

## Datenfluss

1. Trainer legt Mannschaft an: Verband → Bezirk → Liga → Mannschaft (Kurzname aus dem Spielplan) → `teams`.
2. `useTeam(id)` lädt den Datensatz, dann parallel `GET /api/h4a/league/:id` (Spielplan + Tabelle, 10 Min Cache)
   und `GET /api/h4a/league/:id/stats` (Saison-Auswertung aller Mannschaften der Liga, 10 Min Cache).
3. `stats` lädt alle Spielberichte der Liga über `ReportStore` (einmal geparst → für immer in `h4a_reports`),
   rechnet mit `TeamSeasonAnalyzer` und lässt die Einzelspiel-Analysen weg (Antwort ~200 KB statt MB).
4. Die Spielseite lädt den einzelnen Bericht (`/api/h4a/report/:sgid`) und rechnet `GameAnalyzer` im Browser.
5. Spielerinfos (`players`) werden im Browser per `nameKey` an die Statistik gehängt (`PositionStats` …).

## Prinzipien
- Fachlogik nie in Vue-Komponenten: neue Kennzahl → in `shared/analysis` + Test, dann anzeigen.
- Eine Klasse/Komponente pro Datei; kleine, benannte Bausteine statt großer Seiten.
- Deutsch in UI, Kommentaren und Doku; Code-Bezeichner englisch.
