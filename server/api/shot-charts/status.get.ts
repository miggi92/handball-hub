// Ob die Foto-Erkennung verfügbar ist (API-Schlüssel gesetzt) – die App blendet sie sonst aus.
export default defineEventHandler((event) => ({ recognition: !!useRuntimeConfig(event).anthropicApiKey }))
