import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// Reine Unit-Tests (shared/ + Server-Services); "#shared" wie in Nuxt auflösen
export default defineConfig({
  resolve: { alias: { '#shared': fileURLToPath(new URL('./shared/index.ts', import.meta.url)) } },
  test: { include: ['tests/**/*.test.ts'] },
})
