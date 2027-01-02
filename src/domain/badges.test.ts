import { describe, expect, it } from 'vitest'
import { badges, freshBadges, highlights, isAnnouncement, type GroupData } from './badges'
import { DEFAULT_RULES, records, timeline, type Challenge, type DayLog } from './challenge'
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
const pal = (c: Challenge, today: DateKey) => ({ days: timeline(c, today), log: c.log })
const earned = (c: Challenge, today: DateKey, group?: Partial<GroupData>) =>
  Object.fromEntries(badges(c, today, group && { others: [], cheers: [], ...group }).filter((b) => b.earnedOn).map((b) => [b.id, b.earnedOn]))

describe('badges', () => {
  it('en compte 30, tous verrouillés au départ', () => {
    const all = badges(challenge([]), START)
    expect(all).toHaveLength(30)
    expect(new Set(all.map((b) => b.id)).size).toBe(30)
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

  it('juge le style sur les séries de la journée', () => {
    expect(earned(challenge([[1, [25, 25, 25, 25]]]), date(1)).few).toBe(date(1))
    expect(earned(challenge([[1, [20, 20, 20, 20, 20]]]), date(1)).few).toBeUndefined()
    expect(earned(challenge([[1, Array(10).fill(10)]]), date(1)).many).toBe(date(1))
    expect(earned(challenge([[1, [10, 15, 25, 15, 10]]]), date(1)).pyramid).toBe(date(1))
    expect(earned(challenge([[1, [10, 15, 20, 25, 10]]]), date(1)).pyramid).toBeUndefined()
    expect(earned(challenge([[1, [50]]]), date(1)).p50).toBe(date(1))
  })

  it('récompense l’endurance : mi-chemin et retour après trois jours loupés', () => {
    const short = { ...challenge([[1, [100]], [3, [110]]]), rules: { ...DEFAULT_RULES, days: 4 } }
    expect(earned(short, date(3)).half).toBe(date(3))
    expect(earned(challenge([[4, [130]]]), date(4)).revenant).toBe(date(4))
    expect(earned(challenge([[3, [120]]]), date(3)).revenant).toBeUndefined()
  })

  it('donne Locomotive à la cinquième journée bouclée avant les autres', () => {
    const five = (hour: number) => challenge(Array.from({ length: 5 }, (_, i) => [i + 1, [100], hour]))
    expect(earned(five(9), date(5), { others: [pal(five(18), date(5))] }).loco).toBe(date(5))
    expect(earned(five(18), date(5), { others: [pal(five(9), date(5))] }).loco).toBeUndefined()
    expect(earned(five(9), date(5)).loco).toBeUndefined()
  })

  it('donne Supporter à la vingtième réaction envoyée', () => {
    expect(earned(challenge([]), date(3), { cheers: Array(19).fill(date(1)) }).supporter).toBeUndefined()
    expect(earned(challenge([]), date(3), { cheers: [...Array(19).fill(date(1)), date(2)] }).supporter).toBe(date(2))
  })

  it('applique les paliers « Grosse série » à tout l’historique', () => {
    const old = challenge([[1, [72]], [2, [40]]])
    const got = earned(old, date(9))
    expect(got).toMatchObject({ p30: date(1), p50: date(1), p60: date(1), p70: date(1) })
    expect(got.p80).toBeUndefined()
    expect(badges(old, date(9)).find((b) => b.id === 'p80')!.progress).toBe('72 / 80')
  })

  it('ne met en avant que le plus haut palier d’une même journée', () => {
    const got = badges(challenge([[1, [35]], [2, [65]]]), date(2)).filter((b) => b.earnedOn)
    const shown = highlights(got).map((b) => b.id)
    expect(shown).toContain('p30')
    expect(shown).toContain('p60')
    expect(shown).not.toContain('p50')
  })

  it('compte les genoux dans le volume, pas dans la force', () => {
    const c = challenge([[1, [20]], [2, [100, 100]]])
    for (const s of c.log[date(2)]!.series) s.knees = true
    const got = earned(c, date(2))
    expect(got).toMatchObject({ d200: date(2) })
    expect(got.p30).toBeUndefined()
    expect(got.p100).toBeUndefined()
    expect(got.record).toBeUndefined()
    expect(badges(c, date(2)).find((b) => b.id === 'p30')!.progress).toBe('20 / 30')
    expect(records(timeline(c, date(2)), c.log)).toMatchObject({ bestSeries: 20, total: 220 })
  })

  it('reconnaît les anciennes annonces, même d’un badge supprimé', () => {
    expect(isAnnouncement('🏅 Badge Personne derrière débloqué !')).toBe(true)
    expect(isAnnouncement('Bravo pour le badge Grosse série')).toBe(false)
  })

  it('n’annonce que les badges récents pas encore vus', () => {
    const c = challenge(Array.from({ length: 5 }, (_, i) => [i + 1, [100]]))
    const all = badges(c, date(5))
    const fresh = freshBadges(all, date(5), [])
    expect(fresh.map((b) => b.id)).toEqual([])
    const today = badges(challenge([[5, [100]]]), date(5))
    expect(freshBadges(today, date(5), ['one']).map((b) => b.id)).toEqual(['p90', 'p100'])
  })
})
