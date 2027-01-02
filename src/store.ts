// Stockage local de la V1. La synchronisation (comptes, groupes) remplacera ce module.
import { useCallback, useRef, useState } from 'react'
import type { Challenge, DayLog, Series } from './domain/challenge'
import type { DateKey } from './domain/dates'

export interface AppData {
  version: 1
  challenge: Challenge | null
  sound: boolean
  /** Compte auquel ces données sont rattachées, après une première synchronisation. */
  owner?: string
  /** Séries annulées, à signaler au serveur. */
  removed?: string[]
  /** Les prochaines séries sont saisies sur les genoux. */
  knees?: boolean
  /** Séries dont le type (genoux ou non) a changé et reste à envoyer. */
  dirtySeries?: string[]
  /** Jours dont le choix -s / -d reste à envoyer. */
  dirtyModes?: DateKey[]
  /** Challenge modifié ici et pas encore envoyé. */
  challengeDirty?: boolean
  /** Badges débloqués déjà montrés sur ce téléphone. */
  badges?: string[]
}

const KEY = 'karma-100'
export const EMPTY: AppData = { version: 1, challenge: null, sound: true }
const DATE = /^\d{4}-\d{2}-\d{2}$/

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isCount = (v: unknown, min: number) => typeof v === 'number' && Number.isInteger(v) && v >= min

function isDayLog(v: unknown): v is DayLog {
  return (
    isObject(v) &&
    (v.mode === undefined || v.mode === 's' || v.mode === 'd') &&
    Array.isArray(v.series) &&
    v.series.every((s) => isObject(s) && typeof s.id === 'string' && typeof s.at === 'string' && isCount(s.reps, 1) && (s.knees === undefined || typeof s.knees === 'boolean'))
  )
}

export function parseData(raw: string): AppData | null {
  try {
    const d: unknown = JSON.parse(raw)
    if (!isObject(d) || d.version !== 1 || typeof d.sound !== 'boolean') return null
    if (d.owner !== undefined && typeof d.owner !== 'string') return null
    if ([d.removed, d.dirtyModes, d.dirtySeries, d.badges].some((v) => v !== undefined && !Array.isArray(v))) return null
    const c = d.challenge
    if (c !== null) {
      if (!isObject(c) || !isObject(c.rules) || !isObject(c.log)) return null
      if (!DATE.test(String(c.startDate)) || !DATE.test(String(c.trackingSince))) return null
      if (!isCount(c.rules.baseGoal, 1) || !isCount(c.rules.days, 1) || !isCount(c.rules.penalty, 0)) return null
      if (!Object.entries(c.log).every(([k, v]) => DATE.test(k) && isDayLog(v))) return null
    }
    return d as unknown as AppData
  } catch {
    return null
  }
}

function load(): AppData {
  const raw = localStorage.getItem(KEY)
  if (raw === null) return EMPTY
  const data = parseData(raw)
  // Des données illisibles sont mises de côté plutôt qu'écrasées.
  if (!data) localStorage.setItem(`${KEY}-illisible`, raw)
  return data ?? EMPTY
}

export function useAppData() {
  const [data, setData] = useState<AppData>(load)
  const [saveFailed, setSaveFailed] = useState(false)
  // Toujours à jour, y compris entre deux rendus : la synchronisation en dépend.
  const current = useRef(data)

  const update = useCallback((change: (d: AppData) => AppData) => {
    const next = change(current.current)
    if (next === current.current) return
    current.current = next
    setData(next)
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
      setSaveFailed(false)
    } catch {
      setSaveFailed(true)
    }
  }, [])

  return { data, current, update, saveFailed }
}

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

export function editDay(data: AppData, date: DateKey, change: (log: DayLog) => DayLog): AppData {
  if (!data.challenge) return data
  const log = data.challenge.log[date] ?? { series: [] }
  return { ...data, challenge: { ...data.challenge, log: { ...data.challenge.log, [date]: change(log) } } }
}

export function addSeries(data: AppData, date: DateKey, reps: number, knees = false): AppData {
  if (!Number.isInteger(reps) || reps < 1 || reps > 1000) return data
  return editDay(data, date, (log) => ({
    ...log,
    series: [...log.series, { id: newId(), reps, at: new Date().toISOString(), ...(knees && { knees }) }],
  }))
}

export function removeSeries(data: AppData, date: DateKey, id: string): AppData {
  if (!data.challenge?.log[date]?.series.some((s) => s.id === id)) return data
  const next = editDay(data, date, (log) => ({ ...log, series: log.series.filter((s) => s.id !== id) }))
  return { ...next, removed: [...(data.removed ?? []), id] }
}

/** Passe une série déjà saisie des classiques aux genoux, ou l'inverse. */
export function toggleKnees(data: AppData, date: DateKey, id: string): AppData {
  const next = editDay(data, date, (log) => ({
    ...log,
    series: log.series.map((s) => (s.id === id ? withKnees(s, !s.knees) : s)),
  }))
  return { ...next, dirtySeries: [...new Set([...(data.dirtySeries ?? []), id])] }
}

export function withKnees({ knees: _, ...series }: Series, knees: boolean): Series {
  return knees ? { ...series, knees } : series
}

export function setMode(data: AppData, date: DateKey, mode: 's' | 'd'): AppData {
  const next = editDay(data, date, (log) => ({ ...log, mode }))
  return { ...next, dirtyModes: [...new Set([...(data.dirtyModes ?? []), date])] }
}
