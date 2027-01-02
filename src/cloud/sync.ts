// Fusion des données du téléphone et du serveur. Fonctions pures.
import type { Challenge, DayLog, Mode, Series } from '../domain/challenge'
import type { DateKey } from '../domain/dates'
import { withKnees, type AppData } from '../store'

export interface Remote {
  name: string | null
  challenge: Omit<Challenge, 'log'> | null
  days: Record<DateKey, { series: Series[]; mode: Mode | null }>
  deleted: string[]
}

export interface Upload {
  challenge: Challenge | null
  series: (Series & { date: DateKey })[]
  modes: { date: DateKey; mode: Mode }[]
  removed: string[]
}

const settings = (c: Omit<Challenge, 'log'> | null) =>
  c && JSON.stringify([c.startDate, c.trackingSince, c.rules.baseGoal, c.rules.days, c.rules.penalty])

export function reconcile(data: AppData, remote: Remote, userId: string): { data: AppData; upload: Upload } {
  // Les données d'un autre compte ne sont jamais envoyées sur celui-ci.
  const local: AppData = data.owner && data.owner !== userId ? { version: 1, challenge: null, sound: data.sound } : data
  const first = local.owner !== userId
  const removed = new Set(local.removed)
  const deleted = new Set(remote.deleted)
  const dirtyModes = new Set(local.dirtyModes)
  const dirtySeries = new Set(local.dirtySeries)
  const upload: Upload = { challenge: null, series: [], modes: [], removed: [...removed] }

  const log: Record<DateKey, DayLog> = {}
  const dates = new Set([...Object.keys(local.challenge?.log ?? {}), ...Object.keys(remote.days)])
  for (const date of dates) {
    const mine = local.challenge?.log[date]
    const theirs = remote.days[date]
    const known = new Map(theirs?.series.map((s) => [s.id, s]))
    // Genoux ou non : le serveur fait foi, sauf pour un changement pas encore envoyé.
    const kept = (mine?.series ?? [])
      .filter((s) => !deleted.has(s.id))
      .map((s) => {
        const other = known.get(s.id)
        return other && !dirtySeries.has(s.id) && !!other.knees !== !!s.knees ? withKnees(s, !!other.knees) : s
      })
    for (const s of kept) if (!known.has(s.id) || dirtySeries.has(s.id)) upload.series.push({ ...s, date })
    const ids = new Set(kept.map((s) => s.id))
    const series = [...kept, ...(theirs?.series ?? []).filter((s) => !ids.has(s.id) && !removed.has(s.id))]
    series.sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
    const pending = dirtyModes.has(date) || (first && !theirs?.mode)
    const mode = pending ? mine?.mode : (theirs?.mode ?? mine?.mode)
    if (pending && mode) upload.modes.push({ date, mode })
    log[date] = mode ? { series, mode } : { series }
  }

  // À la première synchro, le serveur fait foi s'il a déjà un challenge. Ensuite, le
  // téléphone l'emporte seulement pour une modification pas encore envoyée.
  const mine = local.challenge
  const source = first ? (remote.challenge ?? mine) : local.challengeDirty ? mine : remote.challenge
  let challenge: Challenge | null = null
  if (source) {
    const since = first && mine && mine.trackingSince < source.trackingSince ? mine.trackingSince : source.trackingSince
    const groupId = remote.challenge?.groupId ?? null
    challenge = { startDate: source.startDate, trackingSince: since, rules: source.rules, groupId, log }
    if (settings(challenge) !== settings(remote.challenge)) upload.challenge = challenge
  } else {
    upload.series = []
    upload.modes = []
  }

  return { data: { ...local, challenge, owner: userId }, upload }
}

const kneesIn = (data: AppData, id: string) => {
  const series = Object.values(data.challenge?.log ?? {}).flatMap((d) => d.series).find((s) => s.id === id)
  return series && !!series.knees
}

/**
 * Après un envoi réussi. `current` a pu changer pendant les échanges avec le serveur :
 * on ne retire que ce qui a réellement été envoyé.
 */
export function settle(current: AppData, sent: AppData, remote: Remote, userId: string, upload: Upload): AppData {
  const merged = reconcile(current, remote, userId).data
  const removed = (current.removed ?? []).filter((id) => !upload.removed.includes(id))
  const dirtyModes = (current.dirtyModes ?? []).filter(
    (date) => current.challenge?.log[date]?.mode !== sent.challenge?.log[date]?.mode,
  )
  const pending = (current.dirtySeries ?? []).filter((id) => kneesIn(current, id) !== kneesIn(sent, id))
  const challengeDirty = current.challengeDirty === true && settings(current.challenge) !== settings(sent.challenge)
  const next: AppData = { ...merged, removed, dirtyModes, challengeDirty, ...(current.dirtySeries && { dirtySeries: pending }) }
  return JSON.stringify(next) === JSON.stringify(current) ? current : next
}
