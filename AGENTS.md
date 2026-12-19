# Trainerbank (Repo: handball-hub)

Handy-Web-App für Handball-Trainer: eigene Mannschaften, Gegneranalyse, Spielauswertung und Festspielen –
mit Daten von handball4all. Nuxt 4 + Nuxt UI 4 + Supabase, Hosting Vercel/Netlify.

**Lies zuerst `.agents/README.md`** – dort sind Entscheidungen, Architektur, Datenquelle, Backend, Frontend
und Kennzahlen beschrieben.

## Befehle
```bash
npm install
npm run dev        # ohne .env: Demo-Modus (kein Login, Daten im Browser)
npm test           # Vitest: Parser + Analyse
npm run typecheck  # vue-tsc
npm run build
```

## Regeln
- Fachlogik in `shared/` als Klassen (eine pro Datei) mit Tests; Vue-Komponenten nur Darstellung.
- Daten des Trainers nur über `useTrainerRepo()` (Supabase oder lokal), h4a nur über `/api/h4a/*`.
- Keine echten Spielernamen in Tests/Fixtures/Commits.
- Parser geändert → `ReportStore.PARSER_VERSION` erhöhen.
- Schema geändert → neue Datei in `supabase/migrations/`, RLS nicht vergessen, `.agents/backend.md` aktualisieren.
- UI, Kommentare, Doku auf Deutsch.
