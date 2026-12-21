// Wurfbilder einer eigenen Mannschaft gegen einen Gegner: laden, anlegen (Foto und/oder Würfe), ändern, löschen,
// Würfe aus dem Foto erkennen lassen.
import { ShotChartCatalog, ShotSheetConverter, ShotStats, type Game, type GoalMark, type RecognizedSheet, type Shot } from '#shared'
import type { NewShotChart, ShotChartRecord } from '~/repositories/TrainerRepository'
import type { ReportImage } from '~/services/OpponentReportPdf'
import { ImageCompressor } from '~/services/ImageCompressor'

type ChartInfo = Pick<NewShotChart, 'gameId' | 'takenOn' | 'notes'>

export function useShotCharts(teamId: MaybeRefOrGetter<string>, opponent: MaybeRefOrGetter<string>) {
  const repo = useTrainerRepo()
  const key = computed(() => `shot-charts-${toValue(teamId)}-${toValue(opponent)}`)
  const { data, status, refresh } = useAsyncData(
    key,
    async () => {
      const charts = await repo.listShotCharts(toValue(teamId), toValue(opponent))
      return { charts, urls: await repo.shotChartUrls(charts) }
    },
    { watch: [key], default: () => ({ charts: [] as ShotChartRecord[], urls: new Map<string, string>() }) },
  )

  /** Ist die Foto-Erkennung auf dem Server eingerichtet? */
  const { data: serverStatus } = useAsyncData('shot-charts-status', () => $fetch<{ recognition: boolean }>('/api/shot-charts/status').catch(() => ({ recognition: false })), {
    default: () => ({ recognition: false }),
  })
  const canRecognize = computed(() => serverStatus.value.recognition)

  /** Demo-Modus speichert im Browser (wenig Platz) -> kleinere Bilder */
  const compressor = new ImageCompressor(repo.kind === 'local' ? 1400 : 2200, repo.kind === 'local' ? 0.7 : 0.82)

  /** Neues Wurfbild: mit Foto (wird verkleinert) oder nur mit eingetragenen Würfen */
  async function add(file: File | null, info: ChartInfo, shots: Shot[] = []) {
    const img = file ? await compressor.compress(file) : null
    const chart = await repo.addShotChart(
      { ...info, teamId: toValue(teamId), opponent: toValue(opponent), width: img?.width ?? null, height: img?.height ?? null, shots },
      img?.blob ?? null,
    )
    await refresh()
    return chart
  }

  async function update(chart: ShotChartRecord) {
    const saved = await repo.updateShotChart(chart)
    await refresh()
    return saved
  }

  async function remove(chart: ShotChartRecord) {
    await repo.removeShotChart(chart)
    await refresh()
  }

  /** Würfe aus dem gespeicherten Foto erkennen (Server, Claude) – ersetzt die Würfe des Wurfbilds nicht, gibt sie nur zurück */
  async function recognize(chart: ShotChartRecord, goalMark: GoalMark): Promise<Shot[]> {
    const url = (await repo.shotChartUrls([chart])).get(chart.id)
    if (!url || !chart.width || !chart.height) throw new Error('Kein Foto vorhanden')
    const dataUrl = url.startsWith('data:') ? url : await toDataUrl(url)
    const sheet = await $fetch<RecognizedSheet>('/api/shot-charts/recognize', {
      method: 'POST',
      body: { image: dataUrl.slice(dataUrl.indexOf(',') + 1), width: chart.width, height: chart.height },
      timeout: 300_000,
    }).catch((e) => {
      throw new Error(e?.data?.statusMessage || e?.statusMessage || 'Bilderkennung fehlgeschlagen')
    })
    return ShotSheetConverter.convert(sheet, { goalMark })
  }

  /** Bilder fürs PDF (als Data-URL geladen), neueste zuerst */
  async function reportImages(games: Game[]): Promise<ReportImage[]> {
    const entries = ShotChartCatalog.entries(data.value.charts, games).filter((e) => e.chart.path)
    const fresh = entries.length ? await repo.shotChartUrls(entries.map((e) => e.chart)) : new Map<string, string>()
    const images = await Promise.all(
      entries.map(async (e) => {
        const url = fresh.get(e.chart.id)
        if (!url || !e.chart.width || !e.chart.height) return null
        const dataUrl = url.startsWith('data:') ? url : await toDataUrl(url)
        return { title: e.title, date: e.date, notes: e.chart.notes, dataUrl, width: e.chart.width, height: e.chart.height }
      }),
    )
    return images.filter((i): i is ReportImage => !!i)
  }

  const charts = computed(() => data.value.charts)
  const urls = computed(() => data.value.urls)
  /** Alle Würfe des Gegners aus allen Wurfbildern (eigene Würfe aus der Live-Erfassung zählen hier nicht) */
  const allShots = computed(() => data.value.charts.flatMap((c) => ShotStats.side(c.shots, 'opp')))
  /** eigene Würfe (Live-Erfassung) – zeigen, wie die gegnerischen Torhüter:innen halten */
  const ownShots = computed(() => data.value.charts.flatMap((c) => ShotStats.side(c.shots, 'own')))
  return { charts, urls, allShots, ownShots, status, canRecognize, add, update, remove, recognize, refresh, reportImages }
}

async function toDataUrl(url: string) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Bild konnte nicht geladen werden (${res.status})`)
  const blob = await res.blob()
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })
}
