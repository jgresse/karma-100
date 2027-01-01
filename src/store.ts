// Stockage local de la V1. La synchronisation (comptes, groupes) remplacera ce module.
import { useCallback, useState } from 'react'
import type { Challenge, DayLog } from './domain/challenge'
import type { DateKey } from './domain/dates'

export interface AppData {
  version: 1
  challenge: Challenge | null
  sound: boolean
}

const KEY = 'push-ups-club'
const EMPTY: AppData = { version: 1, challenge: null, sound: true }
const DATE = /^\d{4}-\d{2}-\d{2}$/

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isCount = (v: unknown, min: number) => typeof v === 'number' && Number.isInteger(v) && v >= min

function isDayLog(v: unknown): v is DayLog {
  return (
    isObject(v) &&
    (v.mode === undefined || v.mode === 's' || v.mode === 'd') &&
    Array.isArray(v.series) &&
    v.series.every((s) => isObject(s) && typeof s.id === 'string' && typeof s.at === 'string' && isCount(s.reps, 1))
  )
}

export function parseData(raw: string): AppData | null {
  try {
    const d: unknown = JSON.parse(raw)
    if (!isObject(d) || d.version !== 1 || typeof d.sound !== 'boolean') return null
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

  const update = useCallback((change: (d: AppData) => AppData) => {
    setData((current) => {
      const next = change(current)
      try {
        localStorage.setItem(KEY, JSON.stringify(next))
        setSaveFailed(false)
      } catch {
        setSaveFailed(true)
      }
      return next
    })
  }, [])

  return { data, update, saveFailed }
}

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

export function editDay(data: AppData, date: DateKey, change: (log: DayLog) => DayLog): AppData {
  if (!data.challenge) return data
  const log = data.challenge.log[date] ?? { series: [] }
  return { ...data, challenge: { ...data.challenge, log: { ...data.challenge.log, [date]: change(log) } } }
}

export function addSeries(data: AppData, date: DateKey, reps: number): AppData {
  if (!Number.isInteger(reps) || reps < 1 || reps > 1000) return data
  return editDay(data, date, (log) => ({
    ...log,
    series: [...log.series, { id: newId(), reps, at: new Date().toISOString() }],
  }))
}
