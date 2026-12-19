import type { SupabaseClient } from '@supabase/supabase-js'
import type { GameNoteRecord, NewShotChart, NewTeam, PlayerRecord, PushSubscriptionRecord, ShotChartRecord, TeamRecord, TrainerRepository } from './TrainerRepository'

/** Speichert in Supabase (Tabellen teams, players, game_notes, shot_charts + Bucket shot-charts; RLS: nur eigene Zeilen). */
export class SupabaseTrainerRepository implements TrainerRepository {
  readonly kind = 'supabase' as const
  private static readonly BUCKET = 'shot-charts'

  constructor(private readonly db: SupabaseClient) {}

  async listTeams() {
    const { data, error } = await this.db.from('teams').select('*').order('created_at')
    if (error) throw error
    return data.map(SupabaseTrainerRepository.toTeam)
  }

  async getTeam(id: string) {
    const { data, error } = await this.db.from('teams').select('*').eq('id', id).maybeSingle()
    if (error) throw error
    return data ? SupabaseTrainerRepository.toTeam(data) : null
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
    return SupabaseTrainerRepository.toTeam(data)
  }

  async removeTeam(id: string) {
    // Bilder im Storage zuerst löschen – die Zeilen verschwinden per Cascade, die Dateien nicht
    const { data: charts } = await this.db.from('shot_charts').select('storage_path').eq('team_id', id)
    const paths = (charts ?? []).flatMap((c) => (c.storage_path ? [c.storage_path] : []))
    if (paths.length) await this.db.storage.from(SupabaseTrainerRepository.BUCKET).remove(paths)
    const { error } = await this.db.from('teams').delete().eq('id', id)
    if (error) throw error
  }

  async listPlayers(clubs: string[]) {
    if (!clubs.length) return []
    const { data, error } = await this.db.from('players').select('*').in('club', clubs)
    if (error) throw error
    return data.map(SupabaseTrainerRepository.toPlayer)
  }

  async savePlayer(p: PlayerRecord) {
    const { data, error } = await this.db
      .from('players')
      .upsert(
        {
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

  async listShotCharts(teamId: string, opponent: string) {
    const { data, error } = await this.db.from('shot_charts').select('*').eq('team_id', teamId).eq('opponent', opponent)
    if (error) throw error
    return data.map(SupabaseTrainerRepository.toShotChart)
  }

  async addShotChart(c: NewShotChart, image: Blob | null) {
    const id = crypto.randomUUID()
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
    const { error } = await this.db.from('shot_charts').delete().eq('id', c.id)
    if (error) throw error
    if (c.path) await this.db.storage.from(SupabaseTrainerRepository.BUCKET).remove([c.path])
  }

  async shotChartUrls(charts: ShotChartRecord[]) {
    const paths = charts.flatMap((c) => (c.path ? [c.path] : []))
    if (!paths.length) return new Map<string, string>()
    const { data, error } = await this.db.storage.from(SupabaseTrainerRepository.BUCKET).createSignedUrls(paths, 3600)
    if (error) throw error
    const byPath = new Map(data.filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl]))
    return new Map(charts.flatMap((c) => (c.path && byPath.has(c.path) ? [[c.id, byPath.get(c.path)!] as const] : [])))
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

  private static toTeam(r: any): TeamRecord {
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
