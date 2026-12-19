# Backend

## Server-Routen (Nitro, `server/api`)
| Route | Zweck | Cache |
| --- | --- | --- |
| `GET /api/h4a/orgs?og=216` | Bezirke eines Verbands | 24 h |
| `GET /api/h4a/leagues?og=216&o=231` | Ligen eines Bezirks (ohne `o` bzw. `o=og`: Verbandsligen) | 12 h |
| `GET /api/h4a/league/:id?og=216` | Spielplan + Tabelle (`League`) | 10 min, stale-while-revalidate |
| `GET /api/h4a/league/:id/stats?og=216` | `TeamSeason` je Mannschaft der Liga (ohne Einzelspiel-Analysen) | 10 min, SWR |
| `GET /api/h4a/report/:sgid?home=&guest=` | geparster Spielbericht (`ParsedReport`) | dauerhaft (ReportStore) |
| `GET /api/festspielen` | Festspielen-`data.json` durchgereicht | 30 min, SWR |
| `GET/POST /api/cron/notify` | Push-Job (Bearer `CRON_SECRET`), siehe `benachrichtigungen.md` | – |
| `POST /api/push/test` | Testnachricht an eigene Geräte (Login nötig) | – |
| `POST /api/shot-charts/recognize` | Würfe aus Wurfbild-Foto erkennen (Claude; Login nötig), siehe `wurfbilder.md` | – |
| `GET /api/shot-charts/status` | ob die Erkennung eingerichtet ist | – |

- Caches über `defineCachedFunction` (Nitro-Storage, Standard: Speicher der Funktion). Auf Vercel pro Instanz;
  der wichtige, teure Teil (PDF-Parsing) ist zusätzlich dauerhaft in Supabase.
- Erster Aufruf von `stats` einer Liga lädt alle Berichte (~40 PDFs, ~10 s). Danach Sekundenbruchteile.
- Die h4a-Routen sind ohne Login erreichbar (öffentliche Daten, nur lesend, gecacht). Falls Missbrauch:
  `serverSupabaseUser(event)` in `server/utils/h4a.ts` prüfen.
- Fehler von h4a → HTTP 502 mit deutscher Meldung; die App zeigt sie als Alert.

## Klassen
- `H4aClient` – kennt URLs, Retries (3×, Backoff), wandelt via `LeagueMapper` / `ReportParser`.
- `ReportStore` – `get(sGID, labels)` / `getMany(items, concurrency)`; Reihenfolge Speicher → `h4a_reports` → h4a.
  Schreibt nur mit Secret Key (`NUXT_SUPABASE_SECRET_KEY`), sonst nur Speicher-Cache.
- `PushSender` (web-push/VAPID) und `NotificationJob` (Änderungserkennung + Versand) – siehe `benachrichtigungen.md`.

## Supabase-Schema (`supabase/migrations/`)
Produktiv-Projekt: `trainerbank` (Ref `axxdmeuqjmkupmymrdvs`, Region eu-central-1, Organisation MGM12, Free-Tarif).
Migrationen `init`, `game_notes_owner_index`, `push`, `shot_charts` und `shot_entries` sind dort eingespielt; Security-Advisor: nur der erwartete
Hinweis „RLS ohne Policy“ für `league_snapshots` (Absicht: nur der Server mit Secret Key).

| Tabelle | Inhalt | RLS |
| --- | --- | --- |
| `teams` | betreute Mannschaften: `og`, `league_id`, `league_short`, `league_name`, `team_name` (Kurzname), `club`, `season` | nur Eigentümer |
| `players` | Spielerinfos pro `(owner_id, club, name_key)`: Position(en), Jahrgang, U21, Jugend, Wurfhand, Notizen | nur Eigentümer |
| `game_notes` | Bewertung 1–5 + Notizen pro `(team_id, game_id)` | nur Eigentümer, Team muss eigenes sein |
| `h4a_reports` | `sgid`, `parser_version`, `data` (jsonb) | lesen: angemeldet; schreiben: nur Secret Key |
| `push_subscriptions` | Web-Push-Abo je Gerät (`endpoint`, `p256dh`, `auth`, `device`) + `notify_results/changes/reminders` | nur Eigentümer |
| `shot_charts` | Wurfbilder je `(team_id, opponent)`: optional Foto (`storage_path`, Bildmaße), `shots` (jsonb, digitale Würfe), `game_id`/`taken_on`, `notes` | nur Eigentümer, Team muss eigenes sein |
| `league_snapshots` | letzter Spielplan je `(og, league_id)` + `reminded` (gIDs) | keine Policy → nur Secret Key |

Storage: privater Bucket `shot-charts` (max. 5 MB, JPEG/PNG/WebP), Pfad `<owner_id>/<id>.jpg`; Policies auf
`storage.objects` erlauben Lesen/Hochladen/Löschen nur im eigenen Ordner. Anzeige über signierte URLs (1 h).
Beim Löschen einer Mannschaft entfernt `SupabaseTrainerRepository.removeTeam` zuerst die Dateien (Cascade löscht nur Zeilen).

`owner_id` hat Default `auth.uid()` – Inserts aus der App setzen ihn nicht selbst.
Positionen: `TW, LA, RL, RM, RR, RA, KM` (identisch zu `shared/analysis/positions.ts`).
Geprüft mit PGlite: Schema läuft durch, RLS trennt Nutzer, fremde Notizen/Cache-Schreiben werden abgelehnt.

## Umgebungsvariablen (`.env.example`)
| Variable | Wofür |
| --- | --- |
| `NUXT_PUBLIC_SUPABASE_URL`, `NUXT_PUBLIC_SUPABASE_KEY` | Supabase (publishable key). Fehlen sie → Demo-Modus |
| `NUXT_SUPABASE_SECRET_KEY` | nur Server: dauerhafter Bericht-Cache |
| `NUXT_FESTSPIELEN_DATA_URL` | URL oder lokaler Pfad der Festspielen-`data.json` |
| `NUXT_PUBLIC_DEMO=true` | Demo-Modus erzwingen |
| `NUXT_PUBLIC_VAPID_PUBLIC_KEY`, `NUXT_VAPID_PRIVATE_KEY`, `NUXT_VAPID_SUBJECT`, `CRON_SECRET` | Push, siehe `benachrichtigungen.md` |
| `NUXT_ANTHROPIC_API_KEY` | nur Server: Foto-Erkennung von Wurfbildern (ohne → ausgeblendet) |

## Hosting (Vercel)
Projekt `trainerbank` im Team MGM12 (Hobby), Produktion: https://trainerbank-seven.vercel.app.
Variablen gesetzt (Production + Preview): Supabase-URL/-Key, VAPID-Schlüssel + Subject, `CRON_SECRET`.
`NUXT_SUPABASE_SECRET_KEY` trägt der Inhaber selbst im Dashboard ein. Git-Verbindung (Auto-Deploy) muss über die
Vercel-GitHub-App freigegeben werden; bis dahin `vercel deploy --prod`.

## Auth
`@nuxtjs/supabase` mit `redirect` (Login-Pflicht außer `/login`, `/confirm`). Login per `signInWithOtp`:
E-Mail-Link **und** 6-stelliger Code (`verifyOtp`) – der Code ist wichtig für installierte iOS-Web-Apps, die Links im
Safari statt in der App öffnen. Im Supabase-Dashboard muss das E-Mail-Template den Token (`{{ .Token }}`) enthalten
und die Site-URL/Redirect-URL auf die Produktions-Domain + `/confirm` zeigen.
