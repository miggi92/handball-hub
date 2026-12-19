// Anzeige-Helfer (von Nuxt automatisch importiert)
export const fmtDate = (iso: string) =>
  new Date(iso + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })
export const fmtDateLong = (iso: string) =>
  new Date(iso + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })
export const today = () => new Date().toISOString().slice(0, 10)
export const daysUntil = (iso: string) => Math.round((new Date(iso + 'T12:00:00').getTime() - new Date(today() + 'T12:00:00').getTime()) / 86400000)
export const resultColor = (r: 'S' | 'U' | 'N') => (r === 'S' ? 'success' : r === 'N' ? 'error' : 'neutral') as 'success' | 'error' | 'neutral'
export const signed = (n: number) => (n > 0 ? `+${n}` : String(n))
export const quote = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)} %` : '–')
export const perGame = (a: number, n: number) => (n ? (Math.round((a / n) * 10) / 10).toLocaleString('de-DE') : '–')
