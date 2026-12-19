// Daten der Festspielen-App (Frauen/wA/wB, alle Vereine des Bezirks) – wird nur durchgereicht und gecacht.
// Quelle: NUXT_FESTSPIELEN_DATA_URL – URL (Standard: GitHub Pages von miggi92/Festspielen)
// oder ein lokaler Dateipfad (praktisch in der Entwicklung, z. B. ../Festspielen/public/data/data.json).
import { readFile } from 'node:fs/promises'

const load = defineCachedFunction(
  async () => {
    const src = String(useRuntimeConfig().festspielenDataUrl)
    if (/^https?:\/\//.test(src)) return await $fetch<any>(src, { responseType: 'json' })
    return JSON.parse(await readFile(src, 'utf8'))
  },
  { name: 'festspielen', maxAge: 60 * 30, swr: true, getKey: () => 'data' },
)

export default defineEventHandler(() => load())
