// Les chiffres des écrans Stats et Trophées, déduits des séries. Fonctions pures.
import { bestClassic, modeOf, records, type Challenge, type Day } from './challenge'
import { toDateKey, type DateKey } from './dates'

const SIZES = [
  { label: '1-9', from: 1 },
  { label: '10-19', from: 10 },
  { label: '20-29', from: 20 },
  { label: '30-49', from: 30 },
  { label: '50+', from: 50 },
]

/** Le soir couvre aussi la nuit. */
const MOMENTS = [
  { label: 'Matin', from: 5, to: 12 },
  { label: 'Midi', from: 12, to: 14 },
  { label: 'Après-midi', from: 14, to: 18 },
  { label: 'Soir', from: 18, to: 5 },
]

export interface SeriesStats {
  count: number
  average: number
  /** La plus grosse série classique. */
  best: number
  /** Pompes, pas séries. */
  classic: number
  knees: number
  /** Nombre de séries par taille. */
  sizes: { label: string; classic: number; knees: number }[]
  /** Nombre de séries par moment de la journée, quand l'heure est connue. */
  moments: { label: string; count: number }[]
  /** Jours bouclés en une session, et jours étalés sur la journée. */
  sessions: number
  spread: number
}

export function seriesStats(days: Day[], log: Challenge['log']): SeriesStats {
  const out: SeriesStats = {
    count: 0,
    average: 0,
    best: 0,
    classic: 0,
    knees: 0,
    sizes: SIZES.map(({ label }) => ({ label, classic: 0, knees: 0 })),
    moments: MOMENTS.map(({ label }) => ({ label, count: 0 })),
    sessions: 0,
    spread: 0,
  }
  for (const { date } of days) {
    const entry = log[date]
    if (!entry?.series.length) continue
    if (modeOf(entry) === 's') out.sessions += 1
    else out.spread += 1
    out.best = Math.max(out.best, bestClassic(entry.series))
    for (const s of entry.series) {
      const kind = s.knees ? 'knees' : 'classic'
      out.count += 1
      out[kind] += s.reps
      const size = SIZES.findLastIndex(({ from }) => s.reps >= from)
      if (size >= 0) out.sizes[size]![kind] += 1
      // Un rattrapage saisi le lendemain ne dit pas à quelle heure les pompes ont été faites.
      const at = new Date(s.at)
      if (toDateKey(at) !== date) continue
      const hour = at.getHours()
      const moment = MOMENTS.findIndex(({ from, to }) => (from < to ? hour >= from && hour < to : hour >= from || hour < to))
      out.moments[moment]!.count += 1
    }
  }
  out.average = out.count ? Math.round((out.classic + out.knees) / out.count) : 0
  return out
}

/** La meilleure série classique connue à la fin de chaque jour. */
export function bestSoFar(days: Day[], log: Challenge['log']): number[] {
  let best = 0
  return days.map(({ date }) => (best = Math.max(best, bestClassic(log[date]?.series))))
}

export interface Player {
  id: string
  name: string
  /** C'est moi : les chiffres viennent alors de mon téléphone. */
  me: boolean
  /** Durée de son challenge, en jours. */
  duration: number
  /** Vide tant que le challenge n'a pas commencé. */
  days: Day[]
  log: Challenge['log']
}

export interface Standing {
  /** Jour du challenge, ou rien s'il n'a pas commencé. */
  day: number | null
  streak: number
  total: number
  best: number
  /** Jour de la meilleure série classique. */
  bestDate: DateKey | null
}

export function standing({ days, log }: Pick<Player, 'days' | 'log'>): Standing {
  const { streak, total, bestSeries } = records(days, log)
  return {
    day: days.at(-1)?.number ?? null,
    streak,
    total,
    best: bestSeries,
    bestDate: bestSeries ? days.find((d) => bestClassic(log[d.date]?.series) === bestSeries)!.date : null,
  }
}

/** Rangs avec ex æquo : 1, 1, 3. Les plus grandes valeurs d'abord. */
export function ranked<T>(list: T[], value: (item: T) => number): (T & { rank: number })[] {
  const sorted = [...list].sort((a, b) => value(b) - value(a))
  return sorted.map((item) => ({ ...item, rank: 1 + sorted.findIndex((other) => value(other) === value(item)) }))
}

/** Part des jours terminés qui ont été réussis, ou rien s'il n'y en a pas encore. */
export function successRate(players: Pick<Player, 'days'>[]): number | null {
  const over = players.flatMap((p) => p.days).filter((d) => d.status === 'done' || d.status === 'missed')
  return over.length ? Math.round((over.filter((d) => d.status === 'done').length / over.length) * 100) : null
}
