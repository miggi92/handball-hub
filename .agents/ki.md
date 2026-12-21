# KI-Zusammenfassungen

Spiel-Zusammenfassung (Spielseite, eigene Spiele) und Scouting-Bericht (Gegnerseite) auf Knopfdruck.
Nur für Trainer:in und Co-Trainer:innen (`TeamAccess.notes`), weil Notizen einfließen.

## Ablauf
1. Die Seite baut mit `shared/ai/AiFacts.ts` ein **Datenblatt** (Text, max. 30 000 Zeichen) nur aus Zahlen der App:
   - Spiel: `GameReportModel` (Bewertung, Vergleich, Phasen, Spieler:innen), Live-Erfassung (`LiveReport`),
     Saisonschnitt, Bewertung + Notizen zum Spiel.
   - Gegner: `OpponentReportModel` (Auf einen Blick, Vergleich, Phasen, Spieler:innen mit Notizen), Liga-Vergleich
     (`LeagueRanks`), weitere Kennzahlen (`TeamSeason.more`, Form), Würfe aus Wurfbildern, gegnerische Torhüter:innen
     (eigene Live-Würfe), Notizen zu früheren Duellen.
2. `POST /api/ai/summary` `{ kind, facts }` (angemeldet bzw. Demo) → `server/services/AiSummarizer.ts`:
   `claude-opus-5-5`, effort `medium`, strukturierte Ausgabe (zod), Ausweichmodell bei Ablehnung (`fallbacks: 'default'`).
   System-Prompt: nur Fakten aus dem Datenblatt, nichts erfinden, Notizen haben Vorrang, Deutsch, gendergerecht.
3. Ergebnis `AiSummary { kind, headline, text, sections[], createdAt }` wird in `ai_summaries` gespeichert
   (`TrainerRepository.getAiSummary/saveAiSummary`; Demo: localStorage; offline nur lesen).
4. Anzeige `components/ai/AiSummaryCard.vue` mit Hinweis „KI-generiert … bitte prüfen"; PDF: Abschnitt
   „KI-Zusammenfassung" (Spiel-PDF, nach dem Ergebnis) bzw. „Scouting-Bericht" (Gegner-PDF, nach dem nächsten Duell),
   gezeichnet von `ReportPdf.aiSummary()`.

`GET /api/ai/status` → `{ summaries }`: ohne `NUXT_ANTHROPIC_API_KEY` wird der Knopf ausgeblendet.
Kosten: ca. 1–3 Cent je Zusammenfassung. Tests: `tests/ai.test.ts` (Datenblatt).
