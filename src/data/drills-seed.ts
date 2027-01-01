export const DRILLS_GUIDE_ID = 'DRILLS-TESTING'

export const DRILLS_SEED_INTRO = `Mandatory drills and training are to be carried out onboard. Fire and abandon ship drill are to be carried out at fortnightly intervals.

Monthly training is to be carried out simulating various emergency events.

These include but are not limited to:`

export const DRILLS_SEED_EVENTS: string[] = [
  'Critical plant failure',
  'Collision',
  'Grounding',
  'Fire',
  'Fire in enclosed spaces',
  'Abandon ship',
  'Man overboard',
  'Heavy weather',
  'Steering failure',
]

export interface DrillsData {
  intro: string
  events: string[]
}

export const DRILLS_SEED: DrillsData = {
  intro: DRILLS_SEED_INTRO,
  events: DRILLS_SEED_EVENTS,
}
