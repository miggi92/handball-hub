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
