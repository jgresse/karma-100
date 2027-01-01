/** Date locale au format AAAA-MM-JJ : elle se compare comme une chaîne. */
export type DateKey = string

export function toDateKey(d: Date): DateKey {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

/** Calculs en UTC pour que le changement d'heure ne décale aucun jour. */
function utc(key: DateKey): number {
  const [y, m, d] = key.split('-').map(Number)
  return Date.UTC(y!, m! - 1, d!)
}

export function addDays(key: DateKey, n: number): DateKey {
  return new Date(utc(key) + n * 86_400_000).toISOString().slice(0, 10)
}

export function diffDays(from: DateKey, to: DateKey): number {
  return Math.round((utc(to) - utc(from)) / 86_400_000)
}

export function formatDay(key: DateKey): string {
  return new Intl.DateTimeFormat('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(utc(key))
}
