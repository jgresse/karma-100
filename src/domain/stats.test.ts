import { describe, expect, it } from 'vitest'
import { DEFAULT_RULES, timeline, type Challenge, type Series } from './challenge'
import { bestSoFar, ranked, seriesStats, standing, successRate } from './stats'

const START = '2026-12-19'
let n = 0
const set = (date: string, time: string, reps: number, knees?: boolean): Series => ({ id: `s${n++}`, reps, at: new Date(`${date}T${time}:00`).toISOString(), knees })

const challenge: Challenge = {
  startDate: START,
  trackingSince: START,
  rules: DEFAULT_RULES,
  log: {
    '2026-12-19': { series: [set('2026-12-19', '07:00', 60), set('2026-12-19', '07:05', 40)] },
    // Rattrapé le lendemain : l'heure de saisie ne compte pas.
    '2026-12-20': { series: [set('2026-12-21', '09:00', 30), set('2026-12-21', '09:01', 30, true)] },
    '2026-12-21': { series: [set('2026-12-21', '13:00', 5), set('2026-12-21', '23:30', 70, true)] },
  },
}
const days = timeline(challenge, '2026-12-22')

describe('seriesStats', () => {
  const stats = seriesStats(days, challenge.log)

  it('compte les séries, la moyenne et la meilleure série classique', () => {
    expect([stats.count, stats.average, stats.best, stats.classic, stats.knees]).toEqual([6, 39, 60, 135, 100])
  })

  it('range les séries par taille, genoux à part', () => {
    expect(stats.sizes.map((s) => [s.classic, s.knees])).toEqual([[1, 0], [0, 0], [0, 0], [2, 1], [1, 1]])
  })

  it('ignore l’heure des rattrapages', () => {
    expect(stats.moments.map((m) => m.count)).toEqual([2, 1, 0, 1])
  })

  it('distingue les jours en une session des jours étalés', () => {
    expect([stats.sessions, stats.spread]).toEqual([2, 1])
  })
})

describe('classement', () => {
  it('suit la meilleure série classique jour après jour', () => {
    expect(bestSoFar(days, challenge.log)).toEqual([60, 60, 60, 60])
  })

  it('résume un membre', () => {
    expect(standing({ days, log: challenge.log })).toEqual({ day: 4, streak: 0, total: 235, best: 60, bestDate: '2026-12-19' })
    expect(standing({ days: [], log: {} })).toEqual({ day: null, streak: 0, total: 0, best: 0, bestDate: null })
  })

  it('donne le même rang aux ex æquo', () => {
    expect(ranked([{ v: 3 }, { v: 9 }, { v: 3 }, { v: 1 }], (x) => x.v).map((x) => [x.v, x.rank])).toEqual([[9, 1], [3, 2], [3, 2], [1, 4]])
  })

  it('ne compte que les jours terminés dans les jours réussis', () => {
    // Un jour réussi, deux ratés (60 sur 100, puis 75 sur 110), aujourd'hui en cours.
    expect(successRate([{ days }])).toBe(33)
    expect(successRate([{ days: [] }])).toBeNull()
  })
})
