# Roadmap / offene Punkte

## Push-Benachrichtigungen (gewünscht, noch nicht gebaut)
Ereignisse: Spielbericht/Ergebnis da, Spiel verlegt (Datum/Zeit/Halle geändert), Erinnerung am Vortag, neuer Gegner-Bericht.

Plan:
1. Web-Push mit VAPID (`web-push` npm). Schlüssel als `NUXT_VAPID_PUBLIC_KEY` / `NUXT_VAPID_PRIVATE_KEY`.
2. Service Worker (`public/sw.js`): `push` → `showNotification`, `notificationclick` → App-Route öffnen.
   PWA-Modul optional (`@vite-pwa/nuxt`), dann auch Offline-Cache.
3. Tabelle `push_subscriptions(owner_id, endpoint, keys jsonb, created_at)` + Einstellungen je Ereignistyp.
4. Tabelle `league_snapshots(og, league_id, games jsonb, checked_at)` zur Änderungserkennung.
5. Zeitgesteuert (Vercel Cron oder GitHub Action, z. B. stündlich): `POST /api/cron/notify` (mit Secret) lädt die Ligen
   aller betreuten Mannschaften, vergleicht mit Snapshot, schickt Pushes, speichert neuen Snapshot.
6. iOS: Push nur, wenn die App über „Zum Home-Bildschirm“ installiert ist (iOS ≥ 16.4) → Hinweis in den Einstellungen.

## Weitere Ideen
- Co-Trainer: Mannschaft teilen (`team_members` mit Rolle), Spielerinfos pro Mannschaft statt pro Account.
- Mehrere Ligen pro Mannschaft (Pokal, Qualifikation).
- Spieler-Detailseite (Verlauf über die Saison, alle Spiele).
- Scouting-Notizen pro Gegner (nicht nur pro Spieler).
- Export der Gegneranalyse als PDF/Teilen-Link für die Mannschaft.
- Offline-Modus (PWA-Cache der letzten Daten).
