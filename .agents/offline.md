# Offline-Modus

In Hallen ist das Netz oft schlecht. Ziel: App startet ohne Netz, zeigt den zuletzt geladenen Stand, und Erfasstes
(Würfe, Notizen, Spielerinfos) geht nicht verloren, sondern wird übertragen, sobald wieder Netz da ist.

## Drei Ebenen
1. **Service Worker (`public/sw.js`)** – App und öffentliche Daten
   - App-Shell (`/`, Icons, Manifest) und alle Dateien unter `/_nuxt/` der aktuellen Version. Die Liste schreibt der
     Build-Hook `nitro:build:public-assets` (nuxt.config.ts) nach `/sw-assets.json`; nach dem Start schickt
     `plugins/offline.client.ts` dem SW `{type:'precache'}` → fehlende Dateien laden, alte Versionen entfernen.
   - Navigation: Netz zuerst, nach 5 s bzw. ohne Netz die gespeicherte Shell.
   - `/api/h4a/*`, `/api/festspielen*`, `/api/shot-charts/status`: Netz zuerst, Fallback letzter Stand (5 s).
     `/api/h4a/report/*` (Spielberichte ändern sich nicht): Cache zuerst. Liveticker (`/ticker`, `/live`): nur Netz.
   - Fremde Hosts (Supabase) fasst der SW nicht an – das macht Ebene 2.
2. **`OfflineTrainerRepository`** (umhüllt `SupabaseTrainerRepository`, siehe `useTrainerRepo`)
   - Lesen: Ergebnis im localStorage (`trainerbank-cache-v1:<uid>:<schlüssel>`); bei Netzfehler oder nach 8 s
     Zeitüberschreitung der letzte Stand (`status.stale`). `listTeams` fällt notfalls auf einzeln geladene Mannschaften zurück.
   - Schreiben ohne Netz → Warteschlange `Outbox` (`shared/offline/Outbox.ts`, getestet) in
     `trainerbank-outbox-v1:<uid>`: Spielnotizen, Spielerinfos, Spielzüge, Wurfbilder **ohne Foto** (anlegen, ändern, löschen).
     Ein Eintrag je Datensatz; spätere Änderungen ersetzen frühere; offline angelegt + gelöscht = nichts.
     Wartet für einen Datensatz schon etwas, geht auch die nächste Änderung in die Warteschlange (Reihenfolge).
   - Offline angelegte Wurfbilder bekommen ihre ID im Browser (`NewShotChart.id`); kam das Anlegen doch an
     (doppelter Schlüssel `23505`), wird stattdessen geändert.
   - Ausstehende Änderungen werden über gelesene Daten gelegt (`Outbox.overlay`) – Erfasstes ist sofort sichtbar.
   - Übertragen: beim Start, bei `online`, beim Zurückkehren in die App, alle 30 s solange etwas wartet, 3 s nach dem
     Einreihen. Netzfehler → Abbruch, später weiter. Vom Server abgelehnt (Rechte, gelöscht) → bleibt mit Fehler
     stehen, Anzeige „nicht übernommen" mit Erneut/Verwerfen.
   - Nur mit Netz (verständliche Meldung `OfflineError`): Mannschaft anlegen/entfernen, Teilen, Fotos, Push.
   - Abmelden leert den Zwischenspeicher (Warnung, wenn noch etwas wartet; die Warteschlange bleibt je Account).
3. **Anmeldung ohne Netz** (`services/StoredSession.ts`)
   - Supabase erneuert eine abgelaufene Sitzung (Token gilt 1 h) beim Start und blockiert dabei ohne Netz bis ~30 s,
     danach Sprung zur Anmeldung. `plugins/offline-session-early.client.ts` (order −30, vor dem Supabase-Plugin)
     setzt die abgelaufene Sitzung aus dem Cookie vorab; Supabase erneuert sie im Hintergrund, sobald Netz da ist.
   - `plugins/offline-session.client.ts` stellt sie wieder her, falls Supabase sie wegen eines Netzfehlers auf null setzt.
   - `SupabaseTrainerRepository.currentUserId()` liest zuerst die gespeicherte Anmeldung (kein Warten).

## Anzeige
`OfflineStatus` unter der Kopfzeile: offline / schlechtes Netz / Änderungen warten („Jetzt senden") / nicht übernommen.
Status kommt über `useSync()` (gefüllt von `plugins/offline.client.ts`).

## Demo-Modus
Daten liegen ohnehin im Browser (`LocalTrainerRepository`); der Service Worker gilt genauso.

## Grenzen
- Wurfbild-Fotos: Hochladen nur mit Netz; gespeicherte Fotos (signierte Supabase-URLs) werden offline nicht angezeigt.
- Nur was einmal mit Netz geöffnet wurde, ist offline da (Tipp: Gegneranalyse vor dem Spiel einmal öffnen).
- Zwei Geräte ändern dasselbe Wurfbild offline: das zuletzt übertragene gewinnt.

## Tests
`tests/outbox.test.ts`, `tests/offline-repo.test.ts` (Server-Attrappe, Netz an/aus, Zeitüberschreitung),
`tests/stored-session.test.ts`.
