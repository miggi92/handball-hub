# Wurfbilder

Pro Gegner (und eigener Mannschaft) beliebig viele Wurfbilder. Ein Wurfbild hat ein **Foto des Papierbogens**
und/oder **digitale Würfe**. Optional einem Spiel zugeordnet (sonst Datum).

## Datenmodell (`shared/shotcharts/types.ts`)
`Shot = { id, nr, x, y, gx, gy, result, sevenM, side?, t?, gk? }`
- Wurfposition in Metern: `x` −10 … +10 (0 = Tormitte, links = Linksaußen aus Sicht des Angreifers), `y` = Abstand zur Torlinie (0 … 13).
- Ziel im Tor (Vorderansicht): `gx` 0 = linker Pfosten … 1 = rechter, `gy` 0 = Boden … 1 = Latte; außerhalb 0…1 = vorbei (−0,5 … 1,5); `null` = unbekannt.
- `result`: `goal | saved | miss | blocked`; 7m-Würfe haben `sevenM` und Position (0, 7).
- `side`: `opp` (Standard, auch alte Daten) oder `own` (Live-Erfassung); `t`: Spielzeit in Sekunden; `gk`: Rückennummer der Torhüter:in, auf deren Tor geworfen wurde – siehe [live.md](live.md).
- Gespeichert als JSON-Spalte `shot_charts.shots` (Supabase) bzw. im localStorage (Demo).

## Klassen (shared, getestet in `tests/shotcharts.test.ts`)
- `ShotGeometry`: Torraum-/9-m-Bogen als Punkte (App + PDF zeichnen damit), `zone()` (LA/RL/RM/RR/RA/KM/7m), `goalZone()` (3×3-Ecken).
- `ShotStats`: Quote je Nummer, Hauptzone, Lieblingsecke, Treffer je Ecke, `roster()` (Nummer → Name aus der Saison).
- `ShotSheetConverter`: Ergebnis der Foto-Erkennung (Pixel) → `Shot[]`. Jedes Diagramm bringt seinen Maßstab
  mit (Feldbreite = 20 m, Torlinie = Oberkante); Ziel relativ zum gezeichneten Tor. Zeichen-Konvention
  (`GoalMark`: `o` = ○ Tor, `x` = × Tor, `none` = keine Unterscheidung) wählt der Trainer; kein Tor aufs Tor =
  gehalten, sonst vorbei. Bei `none` bekommen Würfe das Ergebnis `unknown` („Offen“) – außer das Ziel liegt klar
  neben dem Tor (dann vorbei). Offene Würfe zählen nicht in die Quote (`ShotTally.open`), im Editor per Antippen setzen.
- `ShotChartCatalog`: Sortierung/Beschriftung, Spielauswahl.
- `GoalkeeperStats` (`tests/goalkeeper.test.ts`): Paraden je Torhüter:in (`byKeeper`, ohne Angabe = `''` zuletzt), je Wurfzone und
  je Torecke; gezählt nur Würfe aufs Tor (Tor/gehalten). Schwache/starke Ecke und schwache Zone erst ab `MIN = 3` Würfen,
  bei Gleichstand keine. 7m getrennt.
- `ShotTimeline`: Würfe/Tore je 10 Minuten (Würfe nach 60:00 zählen zum letzten Abschnitt, ohne `t` nicht).

## Foto-Erkennung
- `POST /api/shot-charts/recognize` (Login nötig) → `server/services/ShotChartRecognizer.ts`: Claude (Bildverständnis,
  strukturierte Ausgabe per Zod-Schema, Modell `claude-opus-5-5`, Effort `high`, Fallback bei Ablehnung aktiv).
  Das Modell liefert nur **Pixel** (Feld-Rahmen, Tor-Rechteck, Linienenden, Zeichen), gerechnet wird in `ShotSheetConverter`.
- Das Bild ist das bereits verkleinerte Foto (≤ 2200 px, ~0,5–1 MB) – passt unter die Bildgrenzen des Modells,
  Koordinaten sind ohnehin relativ je Diagramm.
- `GET /api/shot-charts/status` → `{ recognition }`; ohne `NUXT_ANTHROPIC_API_KEY` blendet die App die Erkennung aus.
- Kosten: ein Bogen ≈ 5 000 Bild-Tokens + Ausgabe – grob wenige Cent pro Foto.
- Erkannte Würfe landen immer erst im Editor (prüfen, korrigieren, speichern) – nie ungeprüft.

## Oberfläche (`app/components/shotcharts/`)
- `ShotChartSection`: Galerie, „Foto" / „Eintragen", Auswertung aller Würfe gegen den Gegner.
- `ShotChartUpload`: Spiel/Datum, Notiz, „Würfe automatisch erkennen" + Zeichen-Konvention (`useGoalMark()`, gemerkt im
  localStorage `trainerbank-goal-mark`; auch im Viewer neben „Aus Foto erkennen“ umstellbar).
- `ShotEditor`: Nummer wählen (Kader aus Spielberichten + eigene), Ergebnis, 7m; Feld antippen (Position), Tor antippen (Ziel).
  Rückgängig, „Ohne Ziel", Ergebnis in der Liste antippen = wechseln.
- `ShotCourt`: SVG (Koordinaten in Metern, Tor über der Torlinie wie auf dem Bogen; `COURT_SVG` in `app/utils/shots.ts`).
- `ShotSummary`: Grafik + Tabelle je Nummer (antippen = hervorheben). `ShotChartViewer`: Würfe/Foto, Bearbeiten, Erkennen, Löschen.

## PDF
Seite „Würfe ausgewertet" (Gesamtbild, Tabelle, kleines Feld je Nummer), danach die Fotos.

## Ideen
- Würfe auch für die eigene Mannschaft (Torhüter-Auswertung „wohin bekommen wir die Tore").
- Zeit/Minute je Wurf, Gegenstoß-Kennzeichen.
