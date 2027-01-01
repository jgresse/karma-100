// Les badges, déduits des séries et des réactions : rien n'est stocké. Fonctions pures.
import { modeOf, timeline, totalOf, type Challenge, type Day, type Series } from './challenge'
import { addDays, toDateKey, type DateKey } from './dates'

export const SECTIONS = [
  { id: 'streak', label: 'Jours de suite' },
  { id: 'power', label: 'Force' },
  { id: 'style', label: 'Style' },
  { id: 'endurance', label: 'Endurance' },
  { id: 'feat', label: 'Mini-exploits' },
  { id: 'group', label: 'Groupe' },
] as const

export interface Badge {
  id: string
  section: (typeof SECTIONS)[number]['id']
  /** Texte gravé dans l'hexagone. */
  mark: string
  name: string
  rule: string
  /** Phrase affichée quand on le débloque. */
  story: string
  /** Premier jour où la condition a été remplie. */
  earnedOn: DateKey | null
  /** Où on en est, tant qu'il n'est pas obtenu. */
  progress: string
}

const count = (n: number) => n.toLocaleString('fr-FR')
const LOCKED = 'à débloquer'

/** Ce que l'appli sait des autres membres du groupe, et de mes encouragements. */
export interface GroupData {
  others: { days: Day[]; log: Challenge['log'] }[]
  /** Un jour par réaction que j'ai envoyée à quelqu'un d'autre. */
  cheers: DateKey[]
}

const NO_GROUP: GroupData = { others: [], cheers: [] }

const ordered = (series: Series[] = []) => [...series].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))

/** Combien de séries il a fallu, et quand l'objectif a été atteint. */
function reached(series: Series[], goal: number) {
  let sum = 0
  const i = series.findIndex((s) => (sum += s.reps) >= goal)
  return i < 0 ? null : { count: i + 1, at: new Date(series[i]!.at) }
}

/** Des séries qui montent au moins deux fois, puis redescendent au moins deux fois. */
function isPyramid(series: Series[]): boolean {
  const reps = series.map((s) => s.reps)
  return reps.some((_, top) => top >= 2 && top + 2 < reps.length && reps[top - 2]! < reps[top - 1]! && reps[top - 1]! < reps[top]! && reps[top]! > reps[top + 1]! && reps[top + 1]! > reps[top + 2]!)
}

/** Premier jour où tous ceux qui comptaient ce jour-là (deux au moins) ont réussi. */
function allDone(mine: Day[], others: GroupData['others']): DateKey | null {
  const found = mine.find((day) => {
    if (day.status !== 'done') return false
    const theirs = others
      .map((m) => m.days.find((d) => d.date === day.date))
      .filter((d) => d !== undefined && d.status !== 'untracked')
    return theirs.length > 0 && theirs.every((d) => d!.status === 'done')
  })
  return found?.date ?? null
}

/** Ai-je bouclé ma journée avant tous les autres ? Seules les saisies du jour même comptent. */
function first(date: DateKey, at: Date, others: GroupData['others']): boolean {
  const rivals = others.filter((m) => m.days.some((d) => d.date === date && d.status !== 'untracked'))
  return (
    rivals.length > 0 &&
    rivals.every((m) => {
      const day = m.days.find((d) => d.date === date)!
      const theirs = reached(ordered(m.log[date]?.series), day.goal)
      return !theirs || theirs.at > at
    })
  )
}

export function badges(c: Challenge, today: DateKey, group: GroupData = NO_GROUP): Badge[] {
  const days = timeline(c, today)
  const earned: Record<string, DateKey> = {}
  const win = (id: string, date: DateKey, when: boolean) => {
    if (when) earned[id] ??= date
  }
  const half = Math.ceil(c.rules.days / 2)
  const streaks = [3, 7, 14, 30, 60, c.rules.days]
  const streakId = (i: number) => (i === 5 ? 'legend' : `s${streaks[i]}`)

  let run = 0
  let bestRun = 0
  let total = 0
  let bestSeries = 0
  let bestDay = 0
  let doneDays = 0
  let firsts = 0
  for (const day of days) {
    const log = c.log[day.date]
    const series = ordered(log?.series)
    const done = day.status === 'done'
    const dayTotal = totalOf(log)
    const dayBest = Math.max(0, ...series.map((s) => s.reps))

    run = done ? run + 1 : day.status === 'pending' ? run : 0
    bestRun = Math.max(bestRun, run)
    streaks.forEach((n, i) => win(streakId(i), day.date, done && run >= n))

    // « Record battu » compare aux jours précédents : il en faut au moins un.
    win('record', day.date, bestSeries > 0 && dayBest > bestSeries)
    total += dayTotal
    bestSeries = Math.max(bestSeries, dayBest)
    bestDay = Math.max(bestDay, dayTotal)
    win('p30', day.date, dayBest >= 30)
    win('p50', day.date, dayBest >= 50)
    win('v10', day.date, total >= 10000)
    win('pyramid', day.date, isPyramid(series))
    win('p100', day.date, dayBest >= 100)
    win('v1', day.date, total >= 1000)
    win('v5', day.date, total >= 5000)
    win('d200', day.date, dayTotal >= 200)
    if (!done) continue

    doneDays += 1
    win('half', day.date, doneDays >= half)
    win('one', day.date, modeOf(log) === 's')
    win('phenix', day.date, day.missedBefore > 0)
    win('revenant', day.date, day.missedBefore >= 3)
    // L'heure ne compte que pour une saisie faite le jour même, pas un rattrapage.
    const goal = reached(series, day.goal)!
    win('few', day.date, goal.count <= 4)
    win('many', day.date, goal.count >= 10)
    if (toDateKey(goal.at) === day.date) {
      win('early', day.date, goal.at.getHours() < 8)
      win('night', day.date, goal.at.getHours() >= 23)
      if (first(day.date, goal.at, group.others)) win('loco', day.date, ++firsts >= 5)
    }
    const sunday = new Date(`${day.date}T12:00:00`).getDay() === 0
    win('weekend', day.date, sunday && days.some((d) => d.date === addDays(day.date, -1) && d.status === 'done'))
  }
  const together = allDone(days, group.others)
  if (together) earned.all = together
  const twentieth = [...group.cheers].sort()[19]
  if (twentieth) earned.supporter = twentieth

  const raised = days.find((d) => d.date === today && d.missedBefore > 0)
  const badge = (id: string, section: Badge['section'], mark: string, name: string, rule: string, story: string, progress = LOCKED): Badge => ({
    id, section, mark, name, rule, story, progress, earnedOn: earned[id] ?? null,
  })
  const NAMES = ['Échauffé', 'Une semaine', 'Accroché', 'Un mois', 'Machine', 'Légende']

  return [
    ...streaks.map((n, i) =>
      badge(
        streakId(i), 'streak', String(n), NAMES[i]!,
        i === 5 ? `Les ${n} jours sans en manquer un.` : `${n} jours réussis de suite.`,
        i === 5 ? `${n} jours, pas un seul loupé. Légendaire.` : `${n} jours de suite. Continue comme ça.`,
        `record ${bestRun} / ${n}`,
      ),
    ),
    badge('p30', 'power', '30', 'Grosse série', '30 pompes d’affilée.', '30 pompes d’un coup. Ça commence à pousser.', `${bestSeries} / 30`),
    badge('one', 'power', '1×', 'Une session', 'L’objectif en une seule session (-s).', 'Toute ta journée en une seule session.'),
    badge('p100', 'power', '100', 'D’affilée', 'L’objectif suprême : 100 pompes sans pause.', '100 pompes sans pause. L’objectif suprême.', `${bestSeries} / 100`),
    badge('v1', 'power', '1K', 'Millier', '1 000 pompes au total.', '1 000 pompes au compteur.', `${count(total)} / ${count(1000)}`),
    badge('v5', 'power', '5K', 'Cinq mille', '5 000 pompes au total.', '5 000 pompes au compteur. Quelle machine.', `${count(total)} / ${count(5000)}`),
    badge('d200', 'power', '×2', 'Double dose', '200 pompes dans la même journée.', '200 pompes en une journée. Double dose.', `${bestDay} / 200`),
    badge('p50', 'power', '50', 'Demi-cent', '50 pompes d’affilée.', '50 pompes d’un coup. La moitié du chemin vers les 100.', `${bestSeries} / 50`),
    badge('v10', 'power', '10K', 'Dix mille', '10 000 pompes au total.', '10 000 pompes au compteur. Hors norme.', `${count(total)} / ${count(10000)}`),
    badge('few', 'style', '≤4', 'Expéditif', 'Boucler l’objectif en 4 séries maximum.', 'Objectif plié en 4 séries ou moins.'),
    badge('many', 'style', '10+', 'Petit à petit', 'Boucler l’objectif en 10 séries ou plus.', '10 séries ou plus : chaque pompe compte.'),
    badge('pyramid', 'style', '▲', 'Pyramide', 'Des séries qui montent puis redescendent, comme 10/15/25/15/10.', 'Une montée, une descente : belle pyramide.'),
    badge('half', 'endurance', '½', 'Mi-chemin', `${half} jours réussis, même pas d’affilée.`, `${half} jours réussis. La moitié du challenge est derrière.`, `${doneDays} / ${half}`),
    badge('revenant', 'endurance', 'RV', 'Revenant', 'Réussir l’objectif après 3 jours loupés de suite.', 'Trois jours loupés, et pourtant de retour.'),
    badge('phenix', 'feat', 'PX', 'Phénix', 'Réussir l’objectif majoré après un jour loupé.', 'Objectif majoré réussi après un jour loupé. Le retour en force.', raised ? `${raised.total} / ${raised.goal}` : LOCKED),
    badge('early', 'feat', '8h', 'Lève-tôt', 'Finir ses pompes avant 8 h.', 'Bouclé avant 8 h. La journée peut commencer.'),
    badge('night', 'feat', '23h', 'In extremis', 'Finir ses pompes après 23 h.', 'Après 23 h, mais c’est fait. Il était moins une.'),
    badge('all', 'feat', 'ALL', 'Personne derrière', 'Tout le groupe réussit le même jour.', 'Tout le groupe a réussi le même jour. Personne derrière.'),
    badge('record', 'feat', '+', 'Record battu', 'Battre sa meilleure série.', 'Nouvelle meilleure série. Record battu.'),
    badge('weekend', 'feat', 'WE', 'Sans répit', 'Réussir samedi et dimanche.', 'Samedi et dimanche réussis. Aucun répit.'),
    badge('loco', 'group', '1er', 'Locomotive', 'Finir en premier du groupe 5 fois.', 'Cinq fois en tête. Le groupe suit ta cadence.', `${firsts} / 5`),
    badge('supporter', 'group', '20', 'Supporter', 'Envoyer 20 réactions 💪 ou 🔥 aux potes.', '20 encouragements envoyés. Le groupe te doit beaucoup.', `${group.cheers.length} / 20`),
  ]
}

/** L'annonce publiée dans le groupe : un commentaire ordinaire, reconnu à sa forme. */
export const sharedText = (name: string) => `🏅 Badge ${name} débloqué !`

export function sharedBadge(body: string, all: Badge[]): Badge | undefined {
  return all.find((b) => body === sharedText(b.name))
}

/** Obtenus aujourd'hui ou hier et pas encore montrés : l'historique ancien reste discret. */
export function freshBadges(all: Badge[], today: DateKey, seen: string[]): Badge[] {
  const since = addDays(today, -1)
  return all.filter((b) => b.earnedOn !== null && b.earnedOn >= since && !seen.includes(b.id))
}
