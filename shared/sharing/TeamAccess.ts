// Rollen in einer Mannschaft und was sie dürfen (die Datenbank prüft dasselbe per RLS, die App blendet danach aus).

/** owner = hat die Mannschaft angelegt; coach = Co-Trainer:in; player = Spieler:in */
export type TeamRole = 'owner' | 'coach' | 'player'
export type MemberRole = Exclude<TeamRole, 'owner'>

export const TEAM_ROLES: Record<TeamRole, string> = {
  owner: 'Trainer:in',
  coach: 'Co-Trainer:in',
  player: 'Spieler:in',
}

export class TeamAccess {
  constructor(readonly role: TeamRole) {}

  /** Trainer:in oder Co-Trainer:in */
  get isStaff() {
    return this.role !== 'player'
  }
  /** Spielnotizen und Bewertung lesen/schreiben */
  get notes() {
    return this.isStaff
  }
  /** Spielerinfos (Position, Jahrgang, Notizen …) lesen/pflegen */
  get playerInfo() {
    return this.isStaff
  }
  /** Wurfbilder anlegen (alle Mitglieder) */
  get addShotCharts() {
    return true
  }
  /** Wurfbild bearbeiten/löschen: eigene immer, fremde nur Trainer:in und Co */
  editShotChart(chartOwner: string | null | undefined, me: string | null | undefined) {
    return this.isStaff || (!!chartOwner && chartOwner === me)
  }
  /** Spielzüge anlegen und ändern; ansehen dürfen sie alle Mitglieder */
  get editPlays() {
    return this.isStaff
  }
  /** Mitglieder einladen, Rollen ändern, entfernen */
  get manageMembers() {
    return this.role === 'owner'
  }
  /** Mannschaft löschen (sonst nur austreten) */
  get deleteTeam() {
    return this.role === 'owner'
  }
  get label() {
    return TEAM_ROLES[this.role]
  }
}
