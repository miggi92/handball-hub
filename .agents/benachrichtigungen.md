# Push-Benachrichtigungen

Web-Push (VAPID) ohne Fremddienst. Ereignisse je Mannschaft des Trainers:

| Art (`NotificationKind`) | Auslöser | Spalte |
| --- | --- | --- |
| `results` | Ergebnis eingetragen (`result`) oder Spielbericht nachträglich erschienen (`report`) | `notify_results` |
| `changes` | Datum, Anpfiff oder Halle eines ungespielten Spiels geändert (`moved`) | `notify_changes` |
| `reminders` | Spiel ist morgen; ab 17 Uhr Ortszeit (Europe/Berlin), einmal pro Spiel | `notify_reminders` |

## Ablauf
1. **Einstellungen** (`components/settings/NotificationSettings.vue` → `usePush()` → `services/PushManager.ts`):
   Service Worker `public/sw.js` registrieren, Berechtigung anfragen, `pushManager.subscribe` mit
   `NUXT_PUBLIC_VAPID_PUBLIC_KEY`, Abo über `useTrainerRepo().savePushSubscription()` in `push_subscriptions` (RLS).
   Ein Abo pro Gerät; die drei Schalter gelten je Gerät.
2. **Zeitgesteuert** (`.github/workflows/notify.yml`, stündlich zu Minute 7): `POST /api/cron/notify` mit
   `Authorization: Bearer $CRON_SECRET`. Vercel Hobby erlaubt Cron nur täglich, deshalb GitHub Actions.
   Zusätzlich `vercel.json`: täglicher Vercel-Cron 16:07 UTC (17:07 Winterzeit) als Rückfallebene – Vercel schickt
   den Header mit `CRON_SECRET` selbst.
3. **`NotificationJob`** (`server/services/NotificationJob.ts`, Secret Key nötig):
   - lädt `teams` + `push_subscriptions`, gruppiert Mannschaften (nur Trainer mit Gerät) nach Liga,
   - holt die Liga frisch von h4a (nicht aus dem Nitro-Cache), vergleicht mit `league_snapshots`
     (`ScheduleDiff`), bestimmt fällige Erinnerungen (`ReminderPlanner`, gemerkt in `reminded`),
   - formuliert Nachrichten (`NotificationComposer`), filtert nach Einstellungen, verschickt (`PushSender`),
   - löscht Abos, die der Push-Dienst mit 410 (Gone) ablehnt, speichert den neuen Snapshot.
     Andere Fehler (auch 404) werden nur geloggt – Status + Antwort stehen im Vercel-Log.
   - Erster Lauf einer Liga legt nur den Snapshot an (keine Nachrichtenflut).
4. **Service Worker** zeigt die Nachricht (`tag` ersetzt ältere zum selben Spiel) und öffnet beim Antippen `url`
   (Spielseite `/teams/:id/spiel/:gameId`, Erinnerung: Gegneranalyse). Knöpfe (`actions`, nur Android/Chrome)
   öffnen ihre eigene `url`; fremde Adressen (Karten) in einem neuen Fenster.

## Erinnerung am Vorabend
- Titel „Morgen 18:00 Uhr: gegen/bei …“, Text: Halle und Kurzinfo zum Gegner aus der Liga
  (`NotificationComposer.opponentInfo`: Platz, Punkte, Form der letzten 5 Spiele).
- Antippen → Gegneranalyse. Knöpfe: „Gegner-PDF“ → `/teams/:id/gegner/:name?pdf=1` (Seite zeigt oben eine Karte
  „Gegner-PDF teilen“; das Teilen selbst braucht einen Fingertipp, Browser erlauben es nicht automatisch) und
  „Route“ → Google Maps zur Halle.
- Nebeneffekt: Wer die Seite am Vorabend öffnet, hat sie in der Halle offline (siehe `offline.md`).

`POST /api/push/test` schickt eine Testnachricht an alle Geräte des angemeldeten Trainers (Button in den Einstellungen)
und liefert je Gerät Status + Antwort des Push-Dienstes; die App zeigt sie bei Fehlern an.
Beim Einschalten wird immer ein frisches Abo angelegt (ein altes im Browser kann beim Push-Dienst schon ungültig sein).

Erprobt am 19.12.2026: Test-Push auf Android/Chrome angekommen, erster Cron-Lauf hat den Snapshot angelegt.

## Klassen (`shared/notifications/`, getestet in `tests/notifications.test.ts`, `tests/notification-job.test.ts`)
- `ScheduleDiff.diff(before, after)` → `ScheduleChange[]` (neue Spiele werden ignoriert, gespielte nicht „verlegt“).
- `ReminderPlanner.due(games, now, reminded)` / `prune(...)` – Zeitzonen-sicher über `Intl`.
- `NotificationComposer.changes(team, changes)` / `reminders(team, games)` → `PushMessage` (deutsch, aus Sicht der Mannschaft).

## Konfiguration
| Variable | Wofür |
| --- | --- |
| `NUXT_PUBLIC_VAPID_PUBLIC_KEY`, `NUXT_VAPID_PRIVATE_KEY` | `npx web-push generate-vapid-keys`; fehlen sie, zeigt die App „nicht eingerichtet“ |
| `NUXT_VAPID_SUBJECT` | `mailto:`-Kontakt für die Push-Dienste |
| `CRON_SECRET` | schützt `/api/cron/notify`; gleicher Wert als GitHub-Secret, dazu Repo-Variable `APP_URL` |
| `NUXT_SUPABASE_SECRET_KEY` | der Job liest alle Mannschaften/Abos und schreibt Snapshots |

## Grenzen
- iOS: nur als installierte Home-Bildschirm-App (iOS ≥ 16.4); die App zeigt dann einen Hinweis.
- Demo-Modus: keine Benachrichtigungen (kein Server-Konto).
- Laufzeit wächst mit der Zahl der Ligen (1 h4a-Abruf pro Liga). Bei vielen Ligen: Job in Etappen aufteilen.
- Noch offen: Benachrichtigung über neue Berichte des nächsten Gegners.
