// Ob KI-Zusammenfassungen verfügbar sind (API-Schlüssel gesetzt) – die App blendet sie sonst aus.
export default defineEventHandler((event) => ({ summaries: !!useRuntimeConfig(event).anthropicApiKey }))
