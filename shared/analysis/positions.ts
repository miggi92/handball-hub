export const POSITIONS = {
  TW: 'Torwart',
  LA: 'Linksaußen',
  RL: 'Rückraum links',
  RM: 'Rückraum Mitte',
  RR: 'Rückraum rechts',
  RA: 'Rechtsaußen',
  KM: 'Kreis',
} as const
export type Position = keyof typeof POSITIONS
export const POSITION_KEYS = Object.keys(POSITIONS) as Position[]
