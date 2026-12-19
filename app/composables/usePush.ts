import type { NotificationKind } from '#shared'
import { PushManager, type PushSupport } from '~/services/PushManager'

export interface PushTestResult {
  sent: number
  devices: number
  results: { device: string | null; service: string; result: 'sent' | 'gone' | 'failed'; status?: number; detail?: string }[]
}

/** Zustand + Aktionen für Push-Benachrichtigungen auf diesem Gerät */
export function usePush() {
  const repo = useTrainerRepo()
  const config = useRuntimeConfig().public
  const manager = new PushManager()

  const support = ref<PushSupport>('unsupported')
  const configured = !config.demo && Boolean(config.vapidPublicKey)
  const permission = ref<NotificationPermission>('default')
  const enabled = ref(false)
  const prefs = reactive({ ...PushManager.DEFAULT_PREFS })
  const busy = ref(false)

  async function load() {
    support.value = PushManager.support()
    permission.value = PushManager.permission()
    if (!configured || support.value !== 'ok') return
    const sub = await manager.current()
    const saved = sub ? await repo.getPushSubscription(sub.endpoint) : null
    enabled.value = Boolean(saved)
    if (saved) Object.assign(prefs, saved.prefs)
  }

  async function run<T>(fn: () => Promise<T>) {
    busy.value = true
    try {
      return await fn()
    } finally {
      busy.value = false
      permission.value = PushManager.permission()
    }
  }

  const enable = () =>
    run(async () => {
      const sub = await manager.subscribe(config.vapidPublicKey)
      await repo.savePushSubscription(PushManager.toRecord(sub, { ...prefs }))
      enabled.value = true
    })

  const disable = () =>
    run(async () => {
      const endpoint = await manager.unsubscribe()
      if (endpoint) await repo.removePushSubscription(endpoint)
      enabled.value = false
    })

  const setPref = (kind: NotificationKind, value: boolean) =>
    run(async () => {
      prefs[kind] = value
      const sub = await manager.current()
      if (sub) await repo.savePushSubscription(PushManager.toRecord(sub, { ...prefs }))
    })

  // Server-Route liest die Anmeldung aus dem Supabase-Cookie
  const test = () => run(() => $fetch<PushTestResult>('/api/push/test', { method: 'POST' }))

  return { support, configured, permission, enabled, prefs, busy, load, enable, disable, setPref, test }
}

