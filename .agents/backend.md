# Backend

## Server-Routen (Nitro, `server/api`)
| Route | Zweck | Cache |
| --- | --- | --- |
| `GET /api/h4a/orgs?og=216` | Bezirke eines Verbands | 24 h |
| `GET /api/h4a/leagues?og=216&o=231` | Ligen eines Bezirks (ohne `o` bzw. `o=og`: Verbandsligen) | 12 h |
| `GET /api/h4a/league/:id?og=216` | Spielplan + Tabelle (`League`) | 10 min, stale-while-revalidate |
| `GET /api/h4a/league/:id/stats?og=216` | `TeamSeason` je Mannschaft der Liga (ohne Einzelspiel-Analysen) | 10 min, SWR |
| `GET /api/h4a/league/:id/live?og=216` | laufende Spiele mit Ticker-Token | 30 s |
| `GET /api/h4a/ticker/:token` | h4a-Liveticker (`LiveTicker`) | 10 s |
| `GET /api/h4a/report/:sgid?home=&guest=` | geparster Spielbericht (`ParsedReport`) | dauerhaft (ReportStore) |
| `GET /api/festspielen?og=&club=&gender=m\|w` | Spiele + Kader eines Vereins für den Festspiel-Status, siehe `festspielen.md`; `&fresh=1` wartet auf neuen Stand | Männer dauerhaft (FestspielenStore), Frauen 10 min |
| `GET /api/festspielen/vereine?gender=m\|w` | Vereine für die Auswahl | 30 min, SWR |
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
- `FestspielenStore` – Speicher → `festspielen_cache`; ohne Tabelle/Secret Key nur Speicher.
- `ReportStore` – `get(sGID, labels)` / `getMany(items, concurrency)`; Reihenfolge Speicher → `h4a_reports` → h4a.
  Schreibt nur mit Secret Key (`NUXT_SUPABASE_SECRET_KEY`), sonst nur Speicher-Cache.
- `PushSender` (web-push/VAPID) und `NotificationJob` (Änderungserkennung + Versand) – siehe `benachrichtigungen.md`.

## Supabase-Schema (`supabase/migrations/`)
Produktiv-Projekt: `trainerbank` (Ref `axxdmeuqjmkupmymrdvs`, Region eu-central-1, Organisation MGM12, Free-Tarif).
Migrationen `init`, `game_notes_owner_index`, `push`, `shot_charts`, `shot_entries`, `team_sharing`, `team_sharing_private_helpers`, `ai_summaries` und `teams_select_owner` sind dort eingespielt; Security-Advisor: nur der erwartete
Hinweis „RLS ohne Policy“ für `league_snapshots` und `festspielen_cache` (Absicht: nur der Server mit Secret Key) und „security definer
aufrufbar“ für `accept_invite`/`invite_info` (Absicht: brauchen den geheimen Link-Token).

| Tabelle | Inhalt | RLS |
| --- | --- | --- |
| `teams` | betreute Mannschaften: `og`, `league_id`, `league_short`, `league_name`, `team_name` (Kurzname), `club`, `season` | lesen: Eigentümer (direkt über `owner_id`, nötig für insert … returning) und alle Mitglieder; ändern/löschen: Eigentümer |
| `team_members` | Mitglieder geteilter Mannschaften: `(team_id, user_id)`, `role` (`coach`/`player`), `name`, `email` | lesen: Mitglieder; Rolle ändern/entfernen: Eigentümer; austreten: selbst. Anlegen nur über `accept_invite` |
| `team_invites` | Einladungslinks: `token`, `role`, `expires_at` (14 Tage, mehrfach nutzbar) | nur Eigentümer |
| `players` | Spielerinfos pro `(owner_id, club, name_key)`: Position(en), Jahrgang, U21, Jugend, Wurfhand, Notizen | Eigentümer + Co-Trainer:innen seiner Mannschaften (`private.coaches_for`) |
| `game_notes` | Bewertung 1–5 + Notizen pro `(team_id, game_id)` (eine gemeinsame Notiz je Spiel) | Eigentümer + Co-Trainer:innen |
| `h4a_reports` | `sgid`, `parser_version`, `data` (jsonb) | lesen: angemeldet; schreiben: nur Secret Key |
| `push_subscriptions` | Web-Push-Abo je Gerät (`endpoint`, `p256dh`, `auth`, `device`) + `notify_results/changes/reminders` | nur Eigentümer |
| `shot_charts` | Wurfbilder je `(team_id, opponent)`: optional Foto (`storage_path`, Bildmaße), `shots` (jsonb, digitale Würfe), `game_id`/`taken_on`, `notes` | lesen/anlegen: alle Mitglieder; ändern/löschen: eigene, Eigentümer + Co alle |
| `plays` | Spielzüge je `team_id`: `name` (null = automatisch), `defense`, `steps` (jsonb), `other_steps` (eigene Version der anderen Seite, meist null), siehe `spielzuege.md` | lesen: alle Mitglieder; anlegen/ändern/löschen: Eigentümer + Co-Trainer:innen |
| `ai_summaries` | KI-Zusammenfassungen je `(team_id, kind, subject)`: `kind` `game` (subject = gID) oder `opponent` (subject = Kurzname), `content` (jsonb, `AiSummary`) | Eigentümer + Co-Trainer:innen (enthält Inhalte aus Notizen) |
| `festspielen_cache` | ermittelte Festspiel-Daten je Verein (Männer), `key` = `m-<og>-<verein>` | keine Policy → nur Secret Key |
| `league_snapshots` | letzter Spielplan je `(og, league_id)` + `reminded` (gIDs) | keine Policy → nur Secret Key |

Storage: privater Bucket `shot-charts` (max. 5 MB, JPEG/PNG/WebP), Pfad `<uploader>/<id>.jpg`; Hochladen nur in den
eigenen Ordner, Lesen auch über ein sichtbares Wurfbild (`shot_charts.storage_path`), Löschen fremder Fotos für
Eigentümer/Co (deshalb löscht `removeShotChart` zuerst das Foto, dann die Zeile). Anzeige über signierte URLs (1 h).
Beim Löschen einer Mannschaft entfernt `SupabaseTrainerRepository.removeTeam` zuerst die Dateien (Cascade löscht nur Zeilen).

`owner_id` hat Default `auth.uid()` – Inserts aus der App setzen ihn nicht selbst (Ausnahme `players`: bei geteilten
Mannschaften schreibt die App mit `owner_id` = Eigentümer der Mannschaft).

### Teilen (Rollen)
`private.team_role(team_id)` → `owner | coach | player | null` (security definer, im nicht freigegebenen Schema
`private`, damit die Policies nicht rekursiv werden). RPCs: `invite_info(token)` (Vorschau), `accept_invite(token, name)`
(legt `team_members` an, stuft Co nicht herab). Rechte in der App: `shared/sharing/TeamAccess.ts`. Mitglieder bekommen
dieselben Push-Nachrichten wie der Eigentümer (`NotificationJob` liest `team_members`).
Geprüft mit PGlite (alle Rollen/Fälle) und als Eigentümer gegen Produktion.
Positionen: `TW, LA, RL, RM, RR, RA, KM` (identisch zu `shared/analysis/positions.ts`).
Geprüft mit PGlite: Schema läuft durch, RLS trennt Nutzer, fremde Notizen/Cache-Schreiben werden abgelehnt.

## Umgebungsvariablen (`.env.example`)
| Variable | Wofür |
| --- | --- |
| `NUXT_PUBLIC_SUPABASE_URL`, `NUXT_PUBLIC_SUPABASE_KEY` | Supabase (publishable key). Fehlen sie → Demo-Modus |
| `NUXT_SUPABASE_SECRET_KEY` | nur Server: dauerhafter Bericht-Cache |
| `NUXT_FESTSPIELEN_DATA_URL` | Ordner (URL oder lokaler Pfad) mit `index.json` und `d-<bezirk>.json` des Festspielen-Projekts |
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
