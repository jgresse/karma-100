import { describe, expect, it } from 'vitest'
import { badges, freshBadges, sharedBadge, sharedText } from './badges'
import { DEFAULT_RULES, timeline, type Challenge, type DayLog } from './challenge'
import { addDays, type DateKey } from './dates'

const START = '2026-12-19' // un samedi
const date = (n: number) => addDays(START, n - 1)
/** Séries saisies ce jour-là à l'heure locale donnée. */
const log = (on: DateKey, reps: number[], hour = 12): DayLog => ({
  series: reps.map((r, i) => ({ id: `${on}-${i}`, reps: r, at: new Date(`${on}T${String(hour).padStart(2, '0')}:0${i}:00`).toISOString() })),
})
const challenge = (days: [number, number[], number?][]): Challenge => ({
  startDate: START,
  trackingSince: START,
  rules: DEFAULT_RULES,
  log: Object.fromEntries(days.map(([n, reps, hour]) => [date(n), log(date(n), reps, hour)])),
})
const earned = (c: Challenge, today: DateKey, others?: Parameters<typeof badges>[2]) =>
  Object.fromEntries(badges(c, today, others).filter((b) => b.earnedOn).map((b) => [b.id, b.earnedOn]))

describe('badges', () => {
  it('en compte 18, tous verrouillés au départ', () => {
    const all = badges(challenge([]), START)
    expect(all).toHaveLength(18)
    expect(new Set(all.map((b) => b.id)).size).toBe(18)
    expect(all.filter((b) => b.earnedOn)).toEqual([])
  })

  it('date les jours de suite, le week-end et le millier', () => {
    const c = challenge(Array.from({ length: 10 }, (_, i) => [i + 1, [25, 25, 25, 25]]))
    const got = earned(c, date(10))
    expect(got).toMatchObject({ s3: date(3), s7: date(7), weekend: date(2), v1: date(10), one: date(1) })
    expect(got.s14).toBeUndefined()
    expect(badges(c, date(10)).find((b) => b.id === 's14')!.progress).toBe('record 10 / 14')
  })

  it('reconnaît la force : grosse série, cent d’affilée, double dose, record', () => {
    const got = earned(challenge([[1, [25]], [2, [100, 100]]]), date(2))
    expect(got).toMatchObject({ p30: date(2), p100: date(2), d200: date(2), record: date(2) })
    expect(earned(challenge([[1, [10, 30]]]), date(1)).record).toBeUndefined()
  })

  it('donne Phénix seulement quand l’objectif majoré est atteint', () => {
    expect(earned(challenge([[2, [100]]]), date(2)).phenix).toBeUndefined()
    expect(badges(challenge([[2, [75]]]), date(2)).find((b) => b.id === 'phenix')!.progress).toBe('75 / 110')
    expect(earned(challenge([[2, [110]]]), date(2)).phenix).toBe(date(2))
  })

  it('juge l’heure sur la série qui atteint l’objectif, le jour même', () => {
    expect(earned(challenge([[1, [100], 7]]), date(1)).early).toBe(date(1))
    expect(earned(challenge([[1, [100], 23]]), date(1)).night).toBe(date(1))
    const late = { ...challenge([]), log: { [date(1)]: log(date(2), [100], 7) } }
    expect(earned(late, date(2)).early).toBeUndefined()
  })

  it('« Personne derrière » exige que tout le groupe réussisse le même jour', () => {
    const me = challenge([[1, [100]], [2, [100]]])
    const pal = timeline({ ...challenge([[2, [100]]]), trackingSince: date(2) }, date(2))
    expect(earned(me, date(2), [pal]).all).toBe(date(2))
    expect(earned(me, date(2), [pal, timeline(challenge([]), date(2))]).all).toBeUndefined()
    expect(earned(me, date(2)).all).toBeUndefined()
  })

  it('reconnaît une annonce de badge dans le groupe, et elle seule', () => {
    const all = badges(challenge([]), START)
    expect(sharedBadge('🏅 Badge Grosse série débloqué !', all)?.id).toBe('p30')
    expect(all.every((b) => sharedBadge(sharedText(b.name), all) === b)).toBe(true)
    expect(sharedBadge('Bravo pour le badge Grosse série', all)).toBeUndefined()
  })

  it('n’annonce que les badges récents pas encore vus', () => {
    const c = challenge(Array.from({ length: 5 }, (_, i) => [i + 1, [100]]))
    const all = badges(c, date(5))
    const fresh = freshBadges(all, date(5), [])
    expect(fresh.map((b) => b.id)).toEqual([])
    const today = badges(challenge([[5, [100]]]), date(5))
    expect(freshBadges(today, date(5), ['one']).map((b) => b.id)).toEqual(['p30', 'p100'])
  })
})
