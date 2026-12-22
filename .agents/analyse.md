# Kennzahlen

Alle Berechnungen in `shared/analysis`, getestet in `tests/h4a.test.ts`.

## Pro Spiel (`GameAnalyzer`)
| Kennzahl | Definition |
| --- | --- |
| Tore, Feldtore, 7m x/y | aus dem Spielverlauf je Spieler (Fallback: Mannschaftsliste) |
| Verwarnungen, 2 Min, Disqualifikation | Ereignisse der Seite, **inkl. Offizielle** |
| Segmente | Tore je 10 Minuten (`0–10'` … `50–60'`; Verlängerung zählt ins letzte) |
| Bester Lauf | meiste Tore einer Seite ohne Gegentor dazwischen, mit Zeitraum |
| Höchste Führung, Führungswechsel, Gleichstände | aus dem Spielstand nach jedem Tor |
| Über-/Unterzahl | Tor fällt, während genau eine Seite eine laufende Strafe hat (2 Min bzw. Disq. = 120 s ab Strafzeitpunkt, Strafen werden nicht durch Tore beendet) |
| Auszeit-Wirkung | Tore [eigene, Gegner] in den 5 Minuten vor/nach der Auszeit |

## Bewertung (`GameInsights`)
Stichpunkte mit Ton (gut/schlecht/neutral): Halbzeit-Differenzen, 7m-Quote (≥ 75 % gut, < 60 % schlecht),
Läufe ≥ 4, Zeitstrafen-Bilanz (±2), Über-/Unterzahl, schwächste Phase (≤ −3), Anzahl Torschützen, Auszeiten.

## Saison (`TeamSeasonAnalyzer`)
Summen über alle gespielten Spiele; Ergebnis/Bilanz/Halbzeit aus dem Spielplan, alles andere nur aus Spielen mit
Bericht (`withReport`) → Durchschnitte bei Strafen/Auszeiten/Segmenten durch `withReport` teilen, Tore durch `played`.
Spieler über `nameKey` zusammengefasst (`games`, `numbers`, `lastSeen`).

## Positionen (`PositionStats`)
Tore je Position aus den Spielerinfos des Trainers; ohne Info → „Position unbekannt“.

## Weitere Kennzahlen
- Spiel (`GameAnalyzer`): `firstGoal` (wer das erste Tor warf), `longestDrought` je Seite (längste Zeit ohne eigenes
  Tor vom Anpfiff bis mind. 60:00), `penaltySegments` (2 Min + Disq. je 10 Minuten). In `GameInsights` (Torflaute ab
  8 Minuten, erstes Tor) und `GameReport.compare` („Längste Torflaute", „Erstes Tor").
- Saison (`TeamSeasonAnalyzer.extras` → `TeamSeason.more`, optional wegen zwischengespeicherter Altdaten):
  knappe (≤ 2) und deutliche (≥ 6) Spiele, Endergebnis nach Halbzeitstand und nach erstem Tor, Heim/Auswärts-Tore,
  Ø/max. längste Torflaute, Spiele mit Läufen ≥ 4 (für/gegen), Zeitstrafen je Phase, Ø Torschütz:innen.
  `SeasonPlayer.recent`: Tore in den letzten 5 Spielen mit Bericht („Form" in der Spielerliste).
- Liga-Vergleich (`LeagueRanks`): Platz und Liga-Schnitt bei Toren, Gegentoren, Tordifferenz (gesamt/2. HZ),
  7m-Quote, 2 Min, Überzahl-Toren, Gegentoren in den letzten 10 Minuten; `extremes()` = oberes/unteres Viertel.
- Tests: `tests/stats.test.ts`.

## Saison-Rückblick für Social Media (`SeasonRecap`, `SeasonTravel`)
- `SeasonRecap.lines()`: Textzeilen aus `TeamSeason`; Karten, Strafen und 7m nur, wenn es Spielberichte gibt.
  „Gehaltene 7-Meter“ = alle 7m-Fehlwürfe des Gegners (der Bericht trennt nicht zwischen gehalten, Pfosten, daneben).
  „Blaue/rote Karten“ = Disqualifikationen (der Parser unterscheidet blau und rot nicht).
- `SeasonTravel`: Auswärtsspiele × 2 (hin und zurück, ein Fahrzeug) ab der wählbaren Heimhalle (Vorgabe: häufigste).
  Strecke (`TravelDistance`) = Luftlinie zwischen PLZ-Mittelpunkten × 1,3 – eine Schätzung, kein Routendienst.
- PLZ-Tabelle `shared/geo/plz.json`: aus https://github.com/WZBSocialScienceCenter/plz_geocoord (WZB, Apache-2.0),
  auf 3 Nachkommastellen gerundet. Nur per `import()` laden (`useSeasonTravel`), nicht über `shared/index.ts`.
- Tests: `tests/recap.test.ts`.

## Ideen für mehr
Heim/Auswärts-Splits pro Spieler, Tore nach Spielstand (führend/zurückliegend).

## Vergleich eigene Mannschaft vs. Gegner (`TeamComparison`)
Auf der Gegnerseite („Wir im Vergleich“), Grundlage sind die `TeamSeason`-Werte beider Mannschaften aus derselben Liga.
- `metrics()`: Punkte, Tore, Gegentore, Tore je Halbzeit (pro Spiel, Basis `played`); 7m-Quote; 7m herausgeholt,
  2 Min, Tore in Überzahl (pro Spiel **mit Bericht**, Basis `withReport`); Anteil beste Werfer:in / Top 3 an allen Toren.
  Jede Kennzahl hat `better: 'high' | 'low'`; `TeamComparison.leader()` sagt, wer vorne liegt (Text „Vorteil …“, nie nur Farbe).
- `segments('for' | 'against')`: Tore/Gegentore je 10 Minuten als Schnitt pro Spiel mit Bericht.
- `pointsRace()`: kumulierte Punkte nach jedem Spiel (Sieg 2, Unentschieden 1) inkl. Gegner/Ergebnis für den Tooltip.
Darstellung: `ComparisonBars`, `PointsRaceChart`, `SegmentChart` (Farben `--viz-own` / `--viz-opp`, Legende immer dabei).
Touch: Tooltips verschwinden nur bei `pointerleave` mit Maus (Touch löst nach dem Tippen sonst sofort `pointerleave` aus).

## Bericht für das PDF (`OpponentReport`)
Bündelt alles für die teilbare Gegneranalyse in ein reines Datenmodell: Tabelle, nächstes Duell, direkte Duelle,
Stichpunkte „Auf einen Blick" (`keyPoints`: Bilanz, Top-Werfer:innen, 7m, stärkste/schwächste Phase, Halbzeiten,
Zeitstrafen inkl. Über-/Unterzahl, Linkshänder:innen), Vergleich (`TeamComparison`), Spielerliste (max. 18) mit
Trainer-Infos. Zahlen im deutschen Format. Dateiname über `OpponentReport.fileName()`.

## Bericht für das Spiel-PDF (`GameReport`)
Datenmodell für ein gespieltes Spiel aus Sicht der eigenen Mannschaft (sonst Heim): Kopf, Bewertung (`GameInsights`),
Vergleich (`GameReport.compare`, auch von der Spielseite genutzt), Tordifferenz-Verlauf, Auszeiten, Phasen,
Spieler:innen beider Teams mit Trainer-Infos, Notizen (nur bei eigenen Spielen). Ohne Spielbericht nur der Kopf.
Dateiname `Spiel_<Datum>_<Heim>_vs_<Gast>.pdf` (`OpponentReport.slug`).
