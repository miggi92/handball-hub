# Live-Erfassung

Würfe beider Mannschaften während des Spiels antippen (Vorbild: steazzi), daneben der Liveticker von handball4all.

## Ablauf (Seite `/teams/:id/live/:gameId`, Komponente `components/live/LiveCapture.vue`)
- Einstieg: Button „Live erfassen" in `NextGameCard` (am Spieltag hervorgehoben) und „Live-Erfassung" auf der Spielseite.
- Je Wurf: Seite (Wir/Gegner) → Rückennummer (Kader aus der Saison-Statistik, eigene Nummer ergänzbar) →
  Wurfposition im Feld (oder Schalter 7m) → Ziel im Tor oder „Ohne Ziel" → großer Ergebnis-Button (Tor/Gehalten/Vorbei/Geblockt).
- Jeder Wurf bekommt `side` (`own`/`opp`) und `t` (Spielzeit in Sekunden).
- Kopf zeigt den Spielstand aus den erfassten Würfen (nicht h4a) und die Spieluhr.
- Liste der letzten Würfe mit Löschen, „Letzten Wurf löschen", Auswertung je Seite (`ShotSummary`).

## Speichern (`composables/useLiveCapture.ts`)
- Ein Wurfbild **ohne Foto** je Spiel (`game_id` gesetzt, `notes = 'Live erfasst'`); angelegt erst beim ersten Wurf.
- Speichern automatisch, 0,8 s gebündelt, nacheinander über eine Promise-Kette (sonst zwei Wurfbilder beim ersten Wurf);
  sofort beim Verlassen der Seite, `pagehide` und wenn die App in den Hintergrund geht.
- Spieluhr (`shared/live/LiveClock.ts`): Zustand `{base, startedAt}` in localStorage `trainerbank-live-clock-<gameId>` –
  läuft nach Neuöffnen der App korrekt weiter. Menü: 2. Halbzeit (30:00), ±1 Minute, zurücksetzen, „Zeit übernehmen" aus dem Ticker.
- Fremde Live-Erfassung ohne Bearbeitungsrecht (`TeamAccess.editShotChart`) → nur ansehen.
- Grenze: gleichzeitiges Erfassen auf zwei Geräten überschreibt sich (letzter Stand gewinnt).

## Wurfbilder / Gegneranalyse
Wurfbild-Ansichten beim Gegner (Galerie, Auswertung, Editor, Gegner-PDF) zeigen nur `side = 'opp'` (`ShotStats.side`).
Der Editor speichert die eigenen Würfe unverändert mit zurück.

## Liveticker (h4a)
- Im Liga-JSON (`if_g_json.php?cmd=ps`) haben Spiele `live` und `gToken`; der Token steht nur während des Spiels drin
  → `Game.ticker` (`LeagueMapper`).
- `GET /api/h4a/league/:id/live?og=` – frischer Spielplan, nur laufende Spiele `{id, ticker, homeGoals, guestGoals}` (30 s Cache).
- `GET /api/h4a/ticker/:token` – POST an `spo.handball4all.de/service/if_ticker_data.php?token=…&cmd=getGameInfo`
  und `cmd=getAllTickerMessages`, geparst von `TickerParser` (`LiveTicker`: Stand, Zeit, Status, Meldungen neueste zuerst; 10 s Cache).
- `LiveTickerPanel` sucht den Token minütlich, solange keiner da ist, und fragt den Ticker alle 15 s ab (nur sichtbarer Tab).
- Ungetestet gegen ein echtes laufendes Spiel: Parser ist bewusst tolerant (unbekannte Felder → `null`/`other`).
