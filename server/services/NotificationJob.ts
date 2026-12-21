import type { SupabaseClient } from '@supabase/supabase-js'
import { NotificationComposer, ReminderPlanner, ScheduleDiff, type Game, type NotificationKind, type PushMessage } from '#shared'
import type { H4aClient } from './H4aClient'
import type { PushSender } from './PushSender'

interface TeamRow {
  id: string
  owner_id: string
  og: number
  league_id: number
  team_name: string
}
interface MemberRow {
  team_id: string
  user_id: string
}
interface SubscriptionRow {
  id: string
  owner_id: string
  endpoint: string
  p256dh: string
  auth: string
  notify_results: boolean
  notify_changes: boolean
  notify_reminders: boolean
}
interface SnapshotRow {
  og: number
  league_id: number
  games: Game[]
  reminded: string[]
}

export interface JobReport {
  leagues: number
  changes: number
  messages: number
  sent: number
  removed: number
  errors: string[]
}

const PREF: Record<NotificationKind, keyof SubscriptionRow> = {
  results: 'notify_results',
  changes: 'notify_changes',
  reminders: 'notify_reminders',
}

/**
 * Zeitgesteuerter Lauf (z. B. stündlich): lädt die Ligen aller betreuten Mannschaften,
 * vergleicht mit dem letzten Snapshot, verschickt Pushes und speichert den neuen Stand.
 * Beim ersten Lauf einer Liga wird nur der Snapshot angelegt (keine Nachrichten).
 */
export class NotificationJob {
  constructor(
    private readonly db: SupabaseClient,
    private readonly h4a: H4aClient,
    private readonly push: PushSender,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async run(): Promise<JobReport> {
    const report: JobReport = { leagues: 0, changes: 0, messages: 0, sent: 0, removed: 0, errors: [] }
    const [teams, members, subs] = await Promise.all([
      this.select<TeamRow>('teams', 'id, owner_id, og, league_id, team_name'),
      this.select<MemberRow>('team_members', 'team_id, user_id'),
      this.select<SubscriptionRow>('push_subscriptions', '*'),
    ])
    // Empfänger je Mannschaft: Trainer:in + Mitglieder (geteilte Mannschaften)
    this.recipients = new Map(teams.map((t) => [t.id, [t.owner_id, ...members.filter((m) => m.team_id === t.id).map((m) => m.user_id)]]))
    const withDevice = new Set(subs.map((s) => s.owner_id))
    const relevant = teams.filter((t) => this.recipients.get(t.id)!.some((u) => withDevice.has(u))) // nur mit mindestens einem Gerät
    const byLeague = new Map<string, TeamRow[]>()
    for (const t of relevant) {
      const key = `${t.og}-${t.league_id}`
      byLeague.set(key, [...(byLeague.get(key) ?? []), t])
    }

    for (const leagueTeams of byLeague.values()) {
      const { og, league_id } = leagueTeams[0]!
      try {
        const messages = await this.checkLeague(og, league_id, leagueTeams, report)
        report.leagues++
        for (const [owner, list] of messages) {
          for (const sub of subs.filter((s) => s.owner_id === owner)) {
            for (const m of list.filter((m) => sub[PREF[m.kind]])) {
              report.messages++
              const r = await this.push.send(sub, m)
              if (r === 'sent') report.sent++
              if (r === 'gone') {
                await this.db.from('push_subscriptions').delete().eq('id', sub.id)
                subs.splice(subs.indexOf(sub), 1)
                report.removed++
                break
              }
            }
          }
        }
      } catch (e) {
        report.errors.push(`Liga ${og}/${league_id}: ${(e as Error).message}`)
      }
    }
    return report
  }

  private recipients = new Map<string, string[]>()

  /** Nachrichten je Nutzer für eine Liga; speichert den neuen Snapshot */
  private async checkLeague(og: number, leagueId: number, teams: TeamRow[], report: JobReport) {
    const now = this.now()
    const league = await this.h4a.league(og, leagueId)
    const { data: snap, error } = await this.db.from('league_snapshots').select('*').eq('og', og).eq('league_id', leagueId).maybeSingle<SnapshotRow>()
    if (error) throw error

    const changes = snap ? ScheduleDiff.diff(snap.games, league.games) : []
    const reminded = snap?.reminded ?? []
    const due = ReminderPlanner.due(league.games, now, reminded)
    report.changes += changes.length

    const messages = new Map<string, PushMessage[]>()
    for (const t of teams) {
      const team = { id: t.id, teamName: t.team_name }
      const list = [...NotificationComposer.changes(team, changes), ...NotificationComposer.reminders(team, due, league)]
      if (!list.length) continue
      for (const user of this.recipients.get(t.id) ?? [t.owner_id]) messages.set(user, [...(messages.get(user) ?? []), ...list])
    }

    const { error: saveError } = await this.db.from('league_snapshots').upsert({
      og,
      league_id: leagueId,
      games: league.games,
      reminded: ReminderPlanner.prune([...reminded, ...due.map((g) => g.id)], league.games, now),
      checked_at: now.toISOString(),
    })
    if (saveError) throw saveError
    return messages
  }

  private async select<T>(table: string, columns: string): Promise<T[]> {
    const { data, error } = await this.db.from(table).select(columns)
    if (error) throw error
    return data as T[]
  }
}
