import { describe, expect, it } from 'vitest'
import {
  autoMode,
  backfillDate,
  DEFAULT_RULES,
  recap,
  records,
  timeline,
  type Challenge,
  type DayLog,
} from './challenge'
import { addDays, diffDays } from './dates'

const at = (hhmm: string) => `2026-12-20T${hhmm}:00.000Z`
const day = (...reps: number[]): DayLog => ({
  series: reps.map((r, i) => ({ id: String(i), reps: r, at: at(`10:0${i}`) })),
})

function challenge(log: Challenge['log'], over: Partial<Challenge> = {}): Challenge {
  return { startDate: '2026-12-20', trackingSince: '2026-12-20', rules: DEFAULT_RULES, log, ...over }
}

describe('dates', () => {
  it('traverse les mois, les années et le changement d’heure', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-03-27', 2)).toBe('2027-03-29')
    expect(diffDays('2027-03-27', '2027-03-29')).toBe(2)
  })
})

describe('objectif et pénalité', () => {
  it('ajoute 10 par jour loupé consécutif puis revient à 100', () => {
    const days = timeline(challenge({ '2026-12-20': day(100), '2026-12-24': day(130) }), '2026-12-25')
    expect(days.map((d) => d.goal)).toEqual([100, 100, 110, 120, 130, 100])
    expect(days.map((d) => d.status)).toEqual(['done', 'missed', 'missed', 'missed', 'done', 'pending'])
  })

  it('compte un objectif majoré non atteint comme un jour loupé', () => {
    const days = timeline(challenge({ '2026-12-21': day(100) }), '2026-12-22')
    expect(days[1]).toMatchObject({ goal: 110, total: 100, status: 'missed' })
    expect(days[2]!.goal).toBe(120)
  })

  it('suit la pénalité réglée', () => {
    const c = challenge({}, { rules: { ...DEFAULT_RULES, penalty: 20 } })
    expect(timeline(c, '2026-12-21')[1]!.goal).toBe(120)
  })

  it('ne pénalise pas les jours d’avant l’appli', () => {
    const days = timeline(challenge({}, { trackingSince: '2026-12-31' }), '2026-12-31')
    expect(days).toHaveLength(12)
    expect(days[11]).toMatchObject({ number: 12, goal: 100, status: 'pending' })
    expect(days[0]!.status).toBe('untracked')
  })

  it('s’arrête au dernier jour du challenge', () => {
    const c = challenge({}, { rules: { ...DEFAULT_RULES, days: 3 } })
    const days = timeline(c, '2027-01-10')
    expect(days).toHaveLength(3)
    expect(days[2]!.status).toBe('missed')
  })
})

describe('saisie de la veille', () => {
  it('reste ouverte jusqu’à midi, jamais avant le Jour 1', () => {
    expect(backfillDate(challenge({}), '2026-12-21', 11)).toBe('2026-12-20')
    expect(backfillDate(challenge({}), '2026-12-21', 12)).toBeNull()
    expect(backfillDate(challenge({}), '2026-12-20', 8)).toBeNull()
  })
})

describe('message du jour', () => {
  it('suit le format des règles', () => {
    expect(recap('2026-12-31', 12, day(25, 25, 25))).toBe('31/12/26 - Day12 - 25/25/25 -s')
    expect(recap('2025-04-08', 5, { ...day(6, 6), mode: 'd' })).toBe('08/04/25 - Day05 - 6/6 -d')
    expect(recap('2026-12-31', 12, undefined)).toBe('31/12/26 - Day12 - 0 -s')
  })

  it('passe en -d quand les séries sont espacées', () => {
    const series = [
      { id: 'a', reps: 25, at: at('08:00') },
      { id: 'b', reps: 25, at: at('08:15') },
    ]
    expect(autoMode(series)).toBe('s')
    expect(autoMode([...series, { id: 'c', reps: 25, at: at('18:00') }])).toBe('d')
  })
})

describe('records', () => {
  it('ne casse pas la série tant que la journée n’est pas finie', () => {
    const log = { '2026-12-20': day(100), '2026-12-21': day(60, 40), '2026-12-22': day(35) }
    const c = challenge(log)
    expect(records(timeline(c, '2026-12-22'), log)).toEqual({ streak: 2, bestStreak: 2, total: 235, bestSeries: 100 })
    expect(records(timeline(c, '2026-12-23'), log).streak).toBe(0)
  })
})
