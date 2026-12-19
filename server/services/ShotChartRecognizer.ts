// Liest Würfe aus dem Foto eines Wurfbild-Bogens (Claude, Bildverständnis + strukturierte Ausgabe).
// Das Modell liefert nur Pixel und Zeichen; die Umrechnung in Meter macht ShotSheetConverter (shared, getestet).
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'
import type { RecognizedSheet } from '#shared'

const point = z.object({ x: z.number(), y: z.number() })
const box = z.object({ left: z.number(), top: z.number(), right: z.number(), bottom: z.number() })
const mark = z.enum(['x', 'o', 'other'])

const SheetSchema = z.object({
  diagrams: z.array(
    z.object({
      nr: z.string().describe('Handgeschriebene Rückennummer neben "Nr.:"'),
      court: z.object({ left: z.number(), right: z.number(), goal_line_y: z.number() }),
      goal: box,
      shots: z.array(z.object({ from: point, to: point.nullable(), mark })),
    }),
  ),
  seven_meters: z.array(
    z.object({
      nr: z.string(),
      goal: box,
      shots: z.array(z.object({ to: point.nullable(), mark })),
    }),
  ),
})

const PROMPT = `Das Bild ist ein Foto eines handschriftlich ausgefüllten Wurfbild-Bogens aus dem Handball.
Das Bild ist {W}×{H} Pixel groß. Gib ALLE Koordinaten als absolute Pixel in genau diesem Bild an (Ursprung oben links).

Aufbau des Bogens:
- Mehrere Spielfeld-Diagramme, jedes mit „Nr.:" und einer handgeschriebenen Rückennummer.
- Jedes Diagramm zeigt eine Spielfeldhälfte: oben die Torlinie (Oberkante des Feld-Rahmens), links und rechts die Seitenlinien, ein durchgezogener Bogen (6-m-Torraum) und ein gestrichelter Bogen (9 m).
- Über der Torlinie, mittig, ist das Tor als Rechteck in Vorderansicht gezeichnet (Unterkante = Boden, Oberkante = Latte).
- Jeder Wurf ist eine handgezeichnete Linie von der Wurfposition im Feld zu einem Punkt im oder neben dem Tor-Rechteck. An den Enden steht ein Zeichen: ein Kreuz (x) oder ein Kreis (o, auch durchgestrichen ⊘).
- Unten gibt es oft einen 7m-Bereich mit kleinen Tor-Rahmen und „Nr.:"-Feldern.

Aufgabe:
- Für jedes Diagramm mit Nummer und mindestens einer Linie: nr (nur die Nummer), court (x der linken und rechten Seitenlinie, y der Torlinie), goal (Rechteck des gezeichneten Tors) und alle Würfe.
- Pro Wurf: from = Ende der Linie im Spielfeld (Wurfposition), to = Ende am Tor (null, wenn nicht erkennbar), mark = "o" bei Kreis, "x" bei Kreuz, sonst "other".
- Zähle jede Linie einzeln, auch wenn sich Linien überlagern oder Zeichen dicht beieinander stehen.
- 7m-Würfe nur aus dem 7m-Bereich: nr, goal (Rahmen) und pro Zeichen im Rahmen ein Wurf (to = Position des Zeichens).
- Leere Diagramme und leere 7m-Felder weglassen. Nichts erfinden: unleserliche Nummern als "".`

export class ShotChartRecognizer {
  static readonly MODEL = 'claude-opus-5-5'
  private readonly client: Anthropic

  constructor(apiKey: string) {
    this.client = new Anthropic({ apiKey })
  }

  async recognize(jpegBase64: string, size: { width: number; height: number }): Promise<RecognizedSheet> {
    const response = await this.client.beta.messages.parse({
      model: ShotChartRecognizer.MODEL,
      max_tokens: 16000,
      // Bei einer Ablehnung durch die Sicherheitsfilter automatisch auf ein anderes Modell ausweichen
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'high', format: betaZodOutputFormat(SheetSchema) },
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: jpegBase64 } },
            { type: 'text', text: PROMPT.replace('{W}', String(size.width)).replace('{H}', String(size.height)) },
          ],
        },
      ],
    })
    if (response.stop_reason === 'refusal') throw new Error('Das Bild konnte nicht ausgewertet werden')
    if (response.stop_reason === 'max_tokens') throw new Error('Zu viele Würfe auf einem Bogen – bitte selbst eintragen')
    if (!response.parsed_output) throw new Error('Keine Würfe erkannt')
    return response.parsed_output
  }
}
