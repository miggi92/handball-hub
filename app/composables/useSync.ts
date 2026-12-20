// Netz- und Übertragungsstatus für die Anzeige (gefüllt von plugins/offline.client.ts)
import { OfflineTrainerRepository, type SyncStatus } from '~/repositories/OfflineTrainerRepository'

export function useSync() {
  const online = useState('net-online', () => true)
  const status = useState<SyncStatus>('sync-status', () => ({ pending: 0, failed: [], syncing: false, stale: false }))
  const repo = useTrainerRepo()
  const offlineRepo = repo instanceof OfflineTrainerRepository ? repo : null
  return {
    online,
    status,
    sync: () => offlineRepo?.sync(),
    retry: (e: { kind: string; key: string }) => offlineRepo?.retry(e),
    discard: (e: { kind: string; key: string }) => offlineRepo?.discard(e),
  }
}
