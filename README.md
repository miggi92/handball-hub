<p align="center"><img src="brand/logo-wordmark.png" alt="Trainerbank" width="420"></p>

# Trainerbank

Die Handy-App für Handball-Trainer: alles über die eigene Mannschaft und die Gegner der Liga –
automatisch aus den Spielplänen und Spielberichten von [handball4all](https://www.handball4all.de).

- **Mehrere Mannschaften** pro Account (Verband → Bezirk → Liga → Mannschaft wählen)
- **Übersicht**: nächstes Spiel mit Halle und Navigation, Tabelle, Form, letzte Ergebnisse
- **Gegneranalyse**: Termine, direkter Vergleich, Bilanz Heim/Auswärts, Torschützenliste, 7m-Quote, Zeitstrafen,
  Über-/Unterzahl, Tore nach Spielphase und Position, nächste Spiele des Gegners zum Scouten
- **Spielanalyse** abgeschlossener Spiele: automatische Bewertung, Spielverlauf, Läufe, Auszeit-Wirkung,
  Vergleich, Spieler beider Mannschaften, eigene Bewertung + Notizen
- **Spielerinfos** für eigene und gegnerische Spieler: Position(en), Jahrgang, U21, Jugend, Wurfhand, Notizen
- **Spielzüge**: Taktiktafel zum Antippen; Ansagen, Name und Zielpositionen schlägt die App vor, mit Abspielen und Standardspielzügen zum Übernehmen
- **Festspielen**: Festspiel-Status aller Spieler/innen, getrennt nach Männern und Frauen (Regeln aus dem Festspielen-Projekt, U21 berücksichtigt)

## Technik

Nuxt 4 · Nuxt UI 4 · Supabase (Login per E-Mail-Link/Code, Postgres mit Row Level Security) · Vercel/Netlify.
Details und Entscheidungen: [`.agents/`](.agents/README.md).

## Lokal starten

```bash
npm install
npm run dev     # http://localhost:3000 – ohne .env im Demo-Modus (kein Login, Daten im Browser)
npm test
```

## Einrichten (Produktion)

1. **Supabase-Projekt** anlegen (Region EU), dann die Migrationen ausführen:
   SQL-Editor → alle Dateien aus `supabase/migrations/` der Reihe nach ausführen
   (oder `supabase link` + `supabase db push`).
2. **Auth** (Supabase → Authentication):
   - URL-Konfiguration: Site URL = deine Domain, Redirect URL = `https://<domain>/confirm`
   - E-Mail-Templates „Confirm signup“ und „Magic Link“: Inhalt aus `supabase/templates/` übernehmen
     (enthalten den Code `{{ .Token }}` für die Anmeldung in der Home-Bildschirm-App)
3. **Vercel** (oder Netlify): Repo importieren, Framework „Nuxt“ wird erkannt. Umgebungsvariablen aus `.env.example` setzen:
   `NUXT_PUBLIC_SUPABASE_URL`, `NUXT_PUBLIC_SUPABASE_KEY`, `NUXT_SUPABASE_SECRET_KEY`.
4. **Push-Benachrichtigungen** (optional): `npx web-push generate-vapid-keys`, dann in Vercel
   `NUXT_PUBLIC_VAPID_PUBLIC_KEY`, `NUXT_VAPID_PRIVATE_KEY`, `NUXT_VAPID_SUBJECT` und `CRON_SECRET` setzen.
   Im GitHub-Repo: Variable `APP_URL` und Secret `CRON_SECRET` → `.github/workflows/notify.yml` läuft stündlich.
5. Auf dem Handy öffnen → „Zum Home-Bildschirm“.

## Datenquelle

Öffentliche Schnittstelle von handball4all (`spo.handball4all.de`). Spielberichte werden einmal geparst und in
Supabase gecacht. Format und Stolperfallen: [`.agents/h4a-datenquelle.md`](.agents/h4a-datenquelle.md).
