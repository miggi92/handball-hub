// Wurfbilder (Fotos) einer eigenen Mannschaft gegen einen Gegner: laden, hochladen, löschen.
import { ShotChartCatalog, type Game } from '#shared'
import type { NewShotChart, ShotChartRecord } from '~/repositories/TrainerRepository'
import type { ReportImage } from '~/services/OpponentReportPdf'
import { ImageCompressor } from '~/services/ImageCompressor'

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

  /** Demo-Modus speichert im Browser (wenig Platz) -> kleinere Bilder */
  const compressor = new ImageCompressor(repo.kind === 'local' ? 1400 : 2200, repo.kind === 'local' ? 0.7 : 0.82)

  async function add(file: File, info: Pick<NewShotChart, 'gameId' | 'takenOn' | 'notes'>) {
    const img = await compressor.compress(file)
    await repo.addShotChart({ ...info, teamId: toValue(teamId), opponent: toValue(opponent), width: img.width, height: img.height }, img.blob)
    await refresh()
  }

  async function remove(chart: ShotChartRecord) {
    await repo.removeShotChart(chart)
    await refresh()
  }

  /** Bilder fürs PDF (als Data-URL geladen), neueste zuerst */
  async function reportImages(games: Game[]): Promise<ReportImage[]> {
    const entries = ShotChartCatalog.entries(data.value.charts, games)
    const fresh = entries.length ? await repo.shotChartUrls(entries.map((e) => e.chart)) : new Map<string, string>()
    const images = await Promise.all(
      entries.map(async (e) => {
        const url = fresh.get(e.chart.id)
        if (!url) return null
        const dataUrl = url.startsWith('data:') ? url : await toDataUrl(url)
        return { title: e.title, date: e.date, notes: e.chart.notes, dataUrl, width: e.chart.width, height: e.chart.height }
      }),
    )
    return images.filter((i): i is ReportImage => !!i)
  }

  const charts = computed(() => data.value.charts)
  const urls = computed(() => data.value.urls)
  return { charts, urls, status, add, remove, refresh, reportImages }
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
