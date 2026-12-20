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

## Ideen für mehr
Torhüter-Paraden (nicht im Bericht), Tore nach Spielstand (knapp/deutlich), Heim/Auswärts-Splits pro Spieler,
Strafen-Häufung pro Spielphase, Vergleich mit Liga-Durchschnitt.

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
