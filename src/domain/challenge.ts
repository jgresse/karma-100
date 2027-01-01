// Règles du challenge. Fonctions pures : aucune lecture d'horloge ni de stockage ici.
import { addDays, diffDays, type DateKey } from './dates'

export interface Series {
  id: string
  reps: number
  /** Instant de saisie, ISO 8601. */
  at: string
}

export interface DayLog {
  series: Series[]
  /** Choix manuel entre une session (-s) et toute la journée (-d). */
  mode?: Mode
}

export type Mode = 's' | 'd'

export const MODES: Record<Mode, { emoji: string; label: string }> = {
  s: { emoji: '⚡', label: '1 session' },
  d: { emoji: '🕒', label: 'Journée' },
}

export interface Rules {
  baseGoal: number
  days: number
  /** Pompes ajoutées par jour loupé consécutif. */
  penalty: number
}

export interface Challenge {
  /** Jour 1. */
  startDate: DateKey
  /** Premier jour d'utilisation de l'appli : rien n'est pénalisé avant. */
  trackingSince: DateKey
  rules: Rules
  log: Record<DateKey, DayLog>
  /** Groupe dont les règles s'appliquent, avec un compte. */
  groupId?: string | null
}

export const DEFAULT_RULES: Rules = { baseGoal: 100, days: 90, penalty: 10 }

/** La veille reste modifiable jusqu'à cette heure (exclue). */
export const BACKFILL_UNTIL_HOUR = 12

/** Au-delà de cet écart entre deux séries, ce n'est plus la même session. */
export const SESSION_GAP_MINUTES = 15

export type DayStatus = 'done' | 'missed' | 'pending' | 'untracked'

export interface Day {
  date: DateKey
  number: number
  goal: number
  total: number
  status: DayStatus
  /** Jours loupés consécutifs juste avant ce jour. */
  missedBefore: number
}

export function totalOf(log: DayLog | undefined): number {
  return log ? log.series.reduce((sum, s) => sum + s.reps, 0) : 0
}

export function dayNumber(startDate: DateKey, date: DateKey): number {
  return diffDays(startDate, date) + 1
}

export function endDate(c: Challenge): DateKey {
  return addDays(c.startDate, c.rules.days - 1)
}

/** Tous les jours du Jour 1 à aujourd'hui (ou à la fin du challenge). */
export function timeline(c: Challenge, today: DateKey): Day[] {
  const last = today < endDate(c) ? today : endDate(c)
  const out: Day[] = []
  let missed = 0
  for (let date = c.startDate; date <= last; date = addDays(date, 1)) {
    const goal = c.rules.baseGoal + c.rules.penalty * missed
    const total = totalOf(c.log[date])
    let status: DayStatus
    if (total >= goal) status = 'done'
    else if (date < c.trackingSince) status = 'untracked'
    else if (date < today) status = 'missed'
    else status = 'pending'
    out.push({ date, number: dayNumber(c.startDate, date), goal, total, status, missedBefore: missed })
    missed = status === 'missed' ? missed + 1 : 0
  }
  return out
}

/** La veille, si elle fait partie du challenge et qu'il est encore temps de la compléter. */
export function backfillDate(c: Challenge, today: DateKey, hour: number): DateKey | null {
  const yesterday = addDays(today, -1)
  const open = hour < BACKFILL_UNTIL_HOUR && yesterday >= c.startDate && yesterday <= endDate(c)
  return open ? yesterday : null
}

export function autoMode(series: Series[]): Mode {
  const times = series.map((s) => Date.parse(s.at)).sort((a, b) => a - b)
  const split = times.some((t, i) => i > 0 && t - times[i - 1]! > SESSION_GAP_MINUTES * 60_000)
  return split ? 'd' : 's'
}

export function modeOf(log: DayLog | undefined): Mode {
  return log?.mode ?? autoMode(log?.series ?? [])
}

/** Message au format des règles : 31/12/26 - Day12 - 25/25/25 -d */
export function recap(date: DateKey, number: number, log: DayLog | undefined): string {
  const [y, m, d] = date.split('-')
  const series = log && log.series.length ? log.series.map((s) => s.reps).join('/') : '0'
  return `${d}/${m}/${y!.slice(2)} - Day${String(number).padStart(2, '0')} - ${series} -${modeOf(log)}`
}

export interface Records {
  /** Jours réussis d'affilée, en cours. */
  streak: number
  bestStreak: number
  total: number
  bestSeries: number
}

export function records(days: Day[], log: Challenge['log']): Records {
  let run = 0
  let bestStreak = 0
  let streak = 0
  for (const day of days) {
    if (day.status === 'done') run += 1
    else if (day.status !== 'pending') run = 0
    bestStreak = Math.max(bestStreak, run)
    streak = run
  }
  let total = 0
  let bestSeries = 0
  for (const day of days) {
    for (const s of log[day.date]?.series ?? []) {
      total += s.reps
      bestSeries = Math.max(bestSeries, s.reps)
    }
  }
  return { streak, bestStreak, total, bestSeries }
}
