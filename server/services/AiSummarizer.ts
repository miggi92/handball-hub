// KI-Zusammenfassung aus dem Datenblatt der App (AiFacts): Spiel-Zusammenfassung oder Gegner-Scouting.
// Strukturierte Ausgabe, damit App und PDF sie einheitlich darstellen können.
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'
import type { AiSummary, AiSummaryKind } from '#shared'

const GameSchema = z.object({
  headline: z.string().describe('Überschrift, max. 8 Wörter'),
  summary: z.string().describe('Zusammenfassung des Spiels in 4–6 Sätzen'),
  good: z.array(z.string()).describe('Was gut lief, 2–4 Punkte mit Zahlen'),
  improve: z.array(z.string()).describe('Was nicht gut lief, 2–4 Punkte mit Zahlen'),
  training: z.array(z.string()).describe('2–3 konkrete Trainingsschwerpunkte für die nächste Woche'),
})

const OpponentSchema = z.object({
  headline: z.string().describe('Überschrift, max. 8 Wörter'),
  summary: z.string().describe('Einschätzung des Gegners in 3–5 Sätzen'),
  dangers: z.array(z.string()).describe('Gefährlichste Spieler:innen mit Rückennummer und warum, 2–5 Punkte'),
  keeper: z.array(z.string()).describe('Torhüter:innen des Gegners: Stärken/Schwächen, nur wenn Daten vorliegen, sonst leer'),
  patterns: z.array(z.string()).describe('Auffällige Muster: Spielphasen, Halbzeiten, Strafen, 7m, Heim/Auswärts, 2–5 Punkte'),
  matchplan: z.array(z.string()).describe('Matchplan für unser Spiel: 3–5 konkrete Stichpunkte'),
})

const SYSTEM = `Du bist Co-Trainer:in einer Amateur-Handballmannschaft und schreibst für das Trainerteam und die Spieler:innen.
Du bekommst ein Datenblatt mit Kennzahlen aus offiziellen Spielberichten, eigenen Wurf-Erfassungen und Notizen des Trainerteams.

Regeln:
- Verwende ausschließlich Fakten aus dem Datenblatt. Erfinde keine Zahlen, Namen, Spielszenen oder Gründe.
- Wenn etwas fehlt, lass es weg statt zu raten. Keine Annahmen über Taktik, die nicht aus den Daten folgen.
- Nenne Zahlen, wo sie eine Aussage stützen (z. B. „7m: 2/5“), aber zähle nicht das ganze Datenblatt auf.
- Notizen des Trainerteams haben Vorrang vor deiner Deutung der Zahlen.
- Wurfzonen und Torecken sind aus Sicht der Werfer:in angegeben.
- Schreib auf Deutsch, knapp, konkret und motivierend-sachlich, mit geschlechtergerechter Sprache (z. B. Spieler:innen). Kein Markdown in den Texten.`

const TASK: Record<AiSummaryKind, string> = {
  game: 'Schreibe eine Spiel-Zusammenfassung aus Sicht der Mannschaft, die im Datenblatt als „Sicht“ angegeben ist.',
  opponent: 'Schreibe einen Scouting-Bericht über den Gegner für unser nächstes Spiel gegen ihn. Der Bericht geht auch an die Spieler:innen.',
}

export class AiSummarizer {
  static readonly MODEL = 'claude-opus-5-5'
  private readonly client: Anthropic

  constructor(apiKey: string) {
    this.client = new Anthropic({ apiKey })
  }

  async summarize(kind: AiSummaryKind, facts: string): Promise<AiSummary> {
    const schema = kind === 'game' ? GameSchema : OpponentSchema
    const response = await this.client.beta.messages.parse({
      model: AiSummarizer.MODEL,
      max_tokens: 16000,
      // Bei einer Ablehnung durch die Sicherheitsfilter automatisch auf ein anderes Modell ausweichen
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: betaZodOutputFormat(schema) },
      system: SYSTEM,
      messages: [{ role: 'user', content: `${TASK[kind]}\n\n<datenblatt>\n${facts}\n</datenblatt>` }],
    })
    if (response.stop_reason === 'refusal') throw new Error('Die Zusammenfassung konnte nicht erstellt werden')
    if (response.stop_reason === 'max_tokens') throw new Error('Die Zusammenfassung wurde zu lang')
    const out = response.parsed_output
    if (!out) throw new Error('Keine Zusammenfassung erhalten')
    return AiSummarizer.toSummary(kind, out as z.infer<typeof GameSchema> | z.infer<typeof OpponentSchema>)
  }

  static toSummary(kind: AiSummaryKind, o: z.infer<typeof GameSchema> | z.infer<typeof OpponentSchema>): AiSummary {
    const sections =
      'good' in o
        ? [
            { title: 'Das lief gut', items: o.good },
            { title: 'Das lief nicht gut', items: o.improve },
            { title: 'Trainingsschwerpunkte', items: o.training },
          ]
        : [
            { title: 'Gefährliche Spieler:innen', items: o.dangers },
            { title: 'Torhüter:innen', items: o.keeper },
            { title: 'Auffällig', items: o.patterns },
            { title: 'Matchplan', items: o.matchplan },
          ]
    return { kind, headline: o.headline, text: o.summary, sections: sections.filter((s) => s.items.length), createdAt: new Date().toISOString() }
  }
}
