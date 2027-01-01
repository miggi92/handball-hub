import type { SupabaseClient } from '@supabase/supabase-js'
import type { AiSummary, AiSummaryKind, MemberRole } from '#shared'
import { StoredSession } from '~/services/StoredSession'
import type { GameNoteRecord, InviteInfo, InviteRecord, MemberRecord, NewShotChart, NewTeam, PlayRecord, PlayerRecord, PushSubscriptionRecord, ShotChartRecord, TeamRecord, TrainerRepository } from './TrainerRepository'

/** Speichert in Supabase (teams, team_members, team_invites, players, game_notes, plays, shot_charts + Bucket shot-charts). RLS regelt, wer was sieht. */
export class SupabaseTrainerRepository implements TrainerRepository {
  readonly kind = 'supabase' as const
  private static readonly BUCKET = 'shot-charts'

  constructor(private readonly db: SupabaseClient) {}

  async currentUserId() {
    // zuerst die gespeicherte Anmeldung: getSession() würde eine abgelaufene Sitzung erst erneuern (ohne Netz bis ~30 s)
    const stored = await StoredSession.read(this.db)
    if (stored) return stored.user.id
    const { data } = await this.db.auth.getSession()
    return data.session?.user.id ?? null
  }

  // eigene und geteilte Mannschaften; die eigene Rolle steht in team_members
  private static readonly TEAM_SELECT = '*, team_members(user_id, role)'

  async listTeams() {
    const [uid, res] = await Promise.all([this.currentUserId(), this.db.from('teams').select(SupabaseTrainerRepository.TEAM_SELECT).order('created_at')])
    if (res.error) throw res.error
    return res.data.map((r) => SupabaseTrainerRepository.toTeam(r, uid))
  }

  async getTeam(id: string) {
    const [uid, res] = await Promise.all([this.currentUserId(), this.db.from('teams').select(SupabaseTrainerRepository.TEAM_SELECT).eq('id', id).maybeSingle()])
    if (res.error) throw res.error
    return res.data ? SupabaseTrainerRepository.toTeam(res.data, uid) : null
  }

  async addTeam(t: NewTeam) {
    const { data, error } = await this.db
      .from('teams')
      .insert({
        og: t.og,
        league_id: t.leagueId,
        league_short: t.leagueShort,
        league_name: t.leagueName,
        team_name: t.teamName,
        club: t.club,
        season: t.season,
      })
      .select()
      .single()
    if (error) throw error
    return SupabaseTrainerRepository.toTeam(data, data.owner_id)
  }

  async removeTeam(id: string) {
    // Bilder im Storage zuerst löschen – die Zeilen verschwinden per Cascade, die Dateien nicht
    const { data: charts } = await this.db.from('shot_charts').select('storage_path').eq('team_id', id)
    const paths = (charts ?? []).flatMap((c) => (c.storage_path ? [c.storage_path] : []))
    if (paths.length) await this.db.storage.from(SupabaseTrainerRepository.BUCKET).remove(paths)
    const { error } = await this.db.from('teams').delete().eq('id', id)
    if (error) throw error
  }

  async listPlayers(clubs: string[], owner?: string | null) {
    if (!clubs.length) return []
    // ohne owner nur die eigenen (Co-Trainer:innen sehen per RLS auch fremde)
    const ownerId = owner ?? (await this.currentUserId())
    if (!ownerId) return []
    const { data, error } = await this.db.from('players').select('*').in('club', clubs).eq('owner_id', ownerId)
    if (error) throw error
    return data.map(SupabaseTrainerRepository.toPlayer)
  }

  async savePlayer(p: PlayerRecord, owner?: string | null) {
    const ownerId = owner ?? (await this.currentUserId())
    const { data, error } = await this.db
      .from('players')
      .upsert(
        {
          owner_id: ownerId,
          club: p.club,
          name: p.name,
          name_key: p.nameKey,
          position: p.position,
          second_position: p.secondPosition,
          birth_year: p.birthYear,
          u21: p.u21,
          youth: p.youth,
          throwing_hand: p.throwingHand,
          notes: p.notes,
        },
        { onConflict: 'owner_id,club,name_key' },
      )
      .select()
      .single()
    if (error) throw error
    return SupabaseTrainerRepository.toPlayer(data)
  }

  async getGameNote(teamId: string, gameId: string) {
    const { data, error } = await this.db.from('game_notes').select('*').eq('team_id', teamId).eq('game_id', gameId).maybeSingle()
    if (error) throw error
    return data ? { teamId, gameId, rating: data.rating, notes: data.notes } : null
  }

  async saveGameNote(n: GameNoteRecord) {
    const { error } = await this.db
      .from('game_notes')
      .upsert({ team_id: n.teamId, game_id: n.gameId, rating: n.rating, notes: n.notes }, { onConflict: 'team_id,game_id' })
    if (error) throw error
  }

  async getAiSummary(teamId: string, kind: AiSummaryKind, subject: string) {
    const { data, error } = await this.db.from('ai_summaries').select('content').eq('team_id', teamId).eq('kind', kind).eq('subject', subject).maybeSingle()
    if (error) throw error
    return (data?.content as AiSummary | undefined) ?? null
  }

  async saveAiSummary(teamId: string, subject: string, summary: AiSummary) {
    const { error } = await this.db
      .from('ai_summaries')
      .upsert({ team_id: teamId, kind: summary.kind, subject, content: summary, updated_at: new Date().toISOString() }, { onConflict: 'team_id,kind,subject' })
    if (error) throw error
  }

  async listPlays(teamId: string) {
    const { data, error } = await this.db.from('plays').select('*').eq('team_id', teamId).order('created_at')
    // PGRST205: Tabelle fehlt (Migration noch nicht eingespielt)
    if (error?.code === 'PGRST205') throw new Error('Spielzüge sind in der Datenbank noch nicht eingerichtet (Migration „plays“ fehlt).')
    if (error) throw error
    return data.map((r): PlayRecord => ({ id: r.id, teamId: r.team_id, name: r.name, defense: r.defense, steps: r.steps, otherSteps: r.other_steps, createdAt: r.created_at }))
  }

  /** other_steps nur mitschicken, wenn gesetzt: So läuft alles andere auch ohne die Migration „plays_other_side" */
  private static playRow(p: PlayRecord) {
    return { name: p.name, defense: p.defense, steps: p.steps, ...(p.otherSteps === undefined ? {} : { other_steps: p.otherSteps }) }
  }

  private static playError(error: { code?: string }) {
    return error.code === 'PGRST204' ? new Error('Eigene Versionen je Seite sind in der Datenbank noch nicht eingerichtet (Migration „plays_other_side“ fehlt).') : error
  }

  async addPlay(p: PlayRecord) {
    const { error } = await this.db.from('plays').insert({ id: p.id, team_id: p.teamId, ...SupabaseTrainerRepository.playRow(p), created_at: p.createdAt })
    if (error) throw SupabaseTrainerRepository.playError(error)
  }

  async updatePlay(p: PlayRecord) {
    // .single(): ohne Rechte (oder wenn gelöscht) ändert die Datenbank still nichts – das soll auffallen
    const { error } = await this.db.from('plays').update(SupabaseTrainerRepository.playRow(p)).eq('id', p.id).select('id').single()
    if (error) throw SupabaseTrainerRepository.playError(error)
  }

  async removePlay(p: PlayRecord) {
    const { error } = await this.db.from('plays').delete().eq('id', p.id)
    if (error) throw error
  }

  async listShotCharts(teamId: string, opponent: string) {
    const { data, error } = await this.db.from('shot_charts').select('*').eq('team_id', teamId).eq('opponent', opponent)
    if (error) throw error
    return data.map(SupabaseTrainerRepository.toShotChart)
  }

  async addShotChart(c: NewShotChart, image: Blob | null) {
    const id = c.id ?? crypto.randomUUID()
    const bucket = this.db.storage.from(SupabaseTrainerRepository.BUCKET)
    let path: string | null = null
    if (image) {
      const { data: auth } = await this.db.auth.getSession()
      const uid = auth.session?.user.id
      if (!uid) throw new Error('Nicht angemeldet')
      path = `${uid}/${id}.jpg`
      const up = await bucket.upload(path, image, { contentType: image.type || 'image/jpeg', upsert: false })
      if (up.error) throw up.error
    }
    const { data, error } = await this.db
      .from('shot_charts')
      .insert({
        id,
        team_id: c.teamId,
        opponent: c.opponent,
        game_id: c.gameId,
        taken_on: c.takenOn,
        notes: c.notes,
        storage_path: path,
        width: c.width,
        height: c.height,
        shots: c.shots,
      })
      .select()
      .single()
    if (error) {
      if (path) await bucket.remove([path])
      throw error
    }
    return SupabaseTrainerRepository.toShotChart(data)
  }

  async updateShotChart(c: ShotChartRecord) {
    const { data, error } = await this.db
      .from('shot_charts')
      .update({ game_id: c.gameId, taken_on: c.takenOn, notes: c.notes, shots: c.shots })
      .eq('id', c.id)
      .select()
      .single()
    if (error) throw error
    return SupabaseTrainerRepository.toShotChart(data)
  }

  async removeShotChart(c: ShotChartRecord) {
    // Foto zuerst: die Storage-Policy für fremde Fotos prüft über die noch vorhandene Zeile
    if (c.path) await this.db.storage.from(SupabaseTrainerRepository.BUCKET).remove([c.path])
    const { error } = await this.db.from('shot_charts').delete().eq('id', c.id)
    if (error) throw error
  }

  async shotChartUrls(charts: ShotChartRecord[]) {
    const paths = charts.flatMap((c) => (c.path ? [c.path] : []))
    if (!paths.length) return new Map<string, string>()
    const { data, error } = await this.db.storage.from(SupabaseTrainerRepository.BUCKET).createSignedUrls(paths, 3600)
    if (error) throw error
    const byPath = new Map(data.filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl]))
    return new Map(charts.flatMap((c) => (c.path && byPath.has(c.path) ? [[c.id, byPath.get(c.path)!] as const] : [])))
  }

  async listMembers(teamId: string) {
    const { data, error } = await this.db.from('team_members').select('*').eq('team_id', teamId).order('created_at')
    if (error) throw error
    return data.map(
      (r): MemberRecord => ({ userId: r.user_id, role: r.role, name: r.name, email: r.email, createdAt: r.created_at }),
    )
  }

  async updateMemberRole(teamId: string, userId: string, role: MemberRole) {
    const { error } = await this.db.from('team_members').update({ role }).eq('team_id', teamId).eq('user_id', userId)
    if (error) throw error
  }

  async removeMember(teamId: string, userId: string) {
    const { error } = await this.db.from('team_members').delete().eq('team_id', teamId).eq('user_id', userId)
    if (error) throw error
  }

  async listInvites(teamId: string) {
    const { data, error } = await this.db.from('team_invites').select('*').eq('team_id', teamId).gt('expires_at', new Date().toISOString()).order('created_at')
    if (error) throw error
    return data.map(SupabaseTrainerRepository.toInvite)
  }

  async createInvite(teamId: string, role: MemberRole) {
    const { data, error } = await this.db.from('team_invites').insert({ team_id: teamId, role }).select().single()
    if (error) throw error
    return SupabaseTrainerRepository.toInvite(data)
  }

  async removeInvite(id: string) {
    const { error } = await this.db.from('team_invites').delete().eq('id', id)
    if (error) throw error
  }

  async inviteInfo(token: string) {
    const { data, error } = await this.db.rpc('invite_info', { p_token: token })
    if (error) throw error
    const r = (data as any[])?.[0]
    return r ? ({ teamName: r.team_name, leagueName: r.league_name, role: r.role, expired: r.expired } satisfies InviteInfo) : null
  }

  async acceptInvite(token: string, name: string) {
    const { data, error } = await this.db.rpc('accept_invite', { p_token: token, p_name: name })
    if (error) throw new Error(error.message)
    return String(data)
  }

  async getPushSubscription(endpoint: string) {
    const { data, error } = await this.db.from('push_subscriptions').select('*').eq('endpoint', endpoint).maybeSingle()
    if (error) throw error
    if (!data) return null
    return {
      endpoint: data.endpoint,
      p256dh: data.p256dh,
      auth: data.auth,
      device: data.device,
      prefs: { results: data.notify_results, changes: data.notify_changes, reminders: data.notify_reminders },
    }
  }

  async savePushSubscription(s: PushSubscriptionRecord) {
    const { error } = await this.db.from('push_subscriptions').upsert(
      {
        endpoint: s.endpoint,
        p256dh: s.p256dh,
        auth: s.auth,
        device: s.device,
        notify_results: s.prefs.results,
        notify_changes: s.prefs.changes,
        notify_reminders: s.prefs.reminders,
      },
      { onConflict: 'owner_id,endpoint' },
    )
    if (error) throw error
  }

  async removePushSubscription(endpoint: string) {
    const { error } = await this.db.from('push_subscriptions').delete().eq('endpoint', endpoint)
    if (error) throw error
  }

  private static toInvite(r: any): InviteRecord {
    return { id: r.id, token: r.token, role: r.role, expiresAt: r.expires_at }
  }

  private static toTeam(r: any, uid: string | null): TeamRecord {
    const member = (r.team_members ?? []).find((m: any) => m.user_id === uid)
    return {
      id: r.id,
      og: r.og,
      leagueId: r.league_id,
      leagueShort: r.league_short,
      leagueName: r.league_name,
      teamName: r.team_name,
      club: r.club,
      season: r.season,
      createdAt: r.created_at,
      role: r.owner_id === uid ? 'owner' : (member?.role ?? 'player'),
      ownerId: r.owner_id,
    }
  }

  private static toShotChart(r: any): ShotChartRecord {
    return {
      id: r.id,
      teamId: r.team_id,
      opponent: r.opponent,
      gameId: r.game_id,
      takenOn: r.taken_on,
      notes: r.notes,
      path: r.storage_path,
      width: r.width,
      height: r.height,
      shots: Array.isArray(r.shots) ? r.shots : [],
      createdAt: r.created_at,
      ownerId: r.owner_id,
    }
  }

  private static toPlayer(r: any): PlayerRecord {
    return {
      id: r.id,
      club: r.club,
      name: r.name,
      nameKey: r.name_key,
      position: r.position,
      secondPosition: r.second_position,
      birthYear: r.birth_year,
      u21: r.u21,
      youth: r.youth,
      throwingHand: r.throwing_hand,
      notes: r.notes,
    }
  }
}
