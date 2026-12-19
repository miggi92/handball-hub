export const SEGMENT_LABELS = ["0–10'", "10–20'", "20–30'", "30–40'", "40–50'", "50–60'"]
/** Sekunden -> "23'" */
export const minute = (t: number) => `${Math.floor(t / 60)}'`
/** Quote in Prozent oder null */
export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null)
/** Durchschnitt mit einer Nachkommastelle */
export const avg = (a: number, n: number) => (n ? Math.round((a / n) * 10) / 10 : 0)
