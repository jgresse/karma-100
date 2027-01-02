import { useState } from 'react'
import type { Badge } from '../domain/badges'
import { backfillDate, kneesOf, modeOf, MODES, timeline, type Challenge } from '../domain/challenge'
import { formatDay, type DateKey } from '../domain/dates'
import { addSeries, setMode, toggleKnees, undoLast, type AppData } from '../store'
import { KneesChoice } from './KneesChoice'

interface Props {
  challenge: Challenge
  /** Les prochaines séries sont sur les genoux. */
  knees: boolean
  today: DateKey
  hour: number
  update: (change: (d: AppData) => AppData) => void
  onCounter: () => void
  badges: Badge[]
  /** Badge tout juste débloqué, à proposer. */
  fresh: Badge | undefined
  onBadge: (id: string) => void
  onBadges: () => void
}

export function Today({ challenge, knees, today, hour, update, onCounter, badges, fresh, onBadge, onBadges }: Props) {
  const [yesterdayPicked, setYesterdayPicked] = useState(false)
  const [other, setOther] = useState<string | null>(null)

  const days = timeline(challenge, today)
  const yesterday = backfillDate(challenge, today, hour)
  const todayDay = days.find((d) => d.date === today)
  const yesterdayDay = days.find((d) => d.date === yesterday)
  const day = (yesterdayPicked && yesterdayDay) || todayDay || yesterdayDay

  if (!day) {
    return (
      <div className="screen">
        <h1>CHALLENGE TERMINÉ</h1>
        <p className="soft">
          {days.filter((d) => d.status === 'done').length} jours réussis sur {challenge.rules.days}. Respect.
        </p>
      </div>
    )
  }

  const log = challenge.log[day.date]
  const series = log?.series ?? []
  const left = day.goal - day.total
  const isToday = day.date === today
  const mode = modeOf(log)

  const add = (reps: number) => update((d) => addSeries(d, day.date, reps, d.knees))
  const onKnees = kneesOf(log)
  const share = (reps: number) => Math.min(100, (reps / day.goal) * 100)
  const classicWidth = share(day.total - onKnees)
  const undo = () => update((d) => undoLast(d, day.date))

  return (
    <div className="screen">
      <header className="title-row">
        <h1>
          JOUR {day.number} <span className="muted">/ {challenge.rules.days}</span>
        </h1>
        <span className="muted small">{formatDay(day.date)}</span>
      </header>

      {yesterdayDay && todayDay && (yesterdayPicked || yesterdayDay.status !== 'done') && (
        <div className="segmented">
          <button aria-pressed={!yesterdayPicked} onClick={() => setYesterdayPicked(false)}>Aujourd'hui</button>
          <button aria-pressed={yesterdayPicked} onClick={() => setYesterdayPicked(true)}>Hier, jusqu'à midi</button>
        </div>
      )}

      <section className="card goal">
        <div>
          <span className="big">{day.total}</span> <span className="goal-of">/ {day.goal}</span>
        </div>
        <div className="bar" role="progressbar" aria-label="Progression du jour" aria-valuemin={0} aria-valuemax={day.goal} aria-valuenow={Math.min(day.total, day.goal)}>
          <div className={left > 0 ? '' : 'ok'} style={{ width: `${classicWidth}%` }} />
          <div className={left > 0 ? 'knees' : 'ok knees'} style={{ width: `${Math.min(100 - classicWidth, share(onKnees))}%` }} />
        </div>
        <strong>{left > 0 ? `Encore ${left} pompes` : 'Objectif atteint. Respect.'}</strong>
        {onKnees > 0 && <span className="muted small">{day.total - onKnees} classiques · {onKnees} sur les genoux</span>}
        {day.goal > challenge.rules.baseGoal && (
          <span className="muted small">
            {challenge.rules.baseGoal} + {day.goal - challenge.rules.baseGoal} : {day.missedBefore} jour{day.missedBefore > 1 ? 's' : ''} loupé{day.missedBefore > 1 ? 's' : ''}.
          </span>
        )}
      </section>

      {series.length > 0 && (
        <div>
          <div className="chips">
            {series.map((s) => (
              <button
                key={s.id}
                className={s.knees ? 'knees' : undefined}
                aria-label={s.knees ? `${s.reps} sur les genoux, passer en classiques` : `${s.reps} classiques, passer sur les genoux`}
                onClick={() => update((d) => toggleKnees(d, day.date, s.id))}
              >
                {s.reps}{s.knees && ' 🦵'}
              </button>
            ))}
            <button className="text" onClick={undo}>Annuler la dernière</button>
          </div>
          <p className="muted hint">Touche une série pour changer son type.</p>
        </div>
      )}

      <div className="segmented" role="group" aria-label="Comment tu les fais">
        {(['s', 'd'] as const).map((m) => (
          <button key={m} aria-pressed={mode === m} onClick={() => update((d) => setMode(d, day.date, m))}>
            <span aria-hidden="true">{MODES[m].emoji} </span>{MODES[m].label}
          </button>
        ))}
      </div>

      <KneesChoice knees={knees} update={update} />

      <div className="four">
        {[10, 15, 25].map((n) => (
          <button key={n} className="add" onClick={() => add(n)}>+{n}</button>
        ))}
        <button className="add" aria-expanded={other !== null} onClick={() => setOther(other === null ? '' : null)}>Autre</button>
      </div>
      {other !== null && (
        <form
          className="inline"
          onSubmit={(e) => {
            e.preventDefault()
            add(Number(other))
            setOther(null)
          }}
        >
          <input type="number" inputMode="numeric" min={1} max={1000} required autoFocus aria-label="Nombre de pompes" placeholder="Pompes" value={other} onChange={(e) => setOther(e.target.value)} />
          <button className="light">Ajouter</button>
        </form>
      )}

      {isToday && left > 0 && day.missedBefore > 0 && !badges.find((b) => b.id === 'phenix')?.earnedOn && (
        <button className="teaser" onClick={onBadges}>
          <svg width="34" height="34" viewBox="0 0 64 64" aria-hidden="true">
            <path d="M32 3 58 18v28L32 61 6 46V18z" fill="none" stroke="#ff6a2b" strokeWidth="4" strokeLinejoin="round" />
          </svg>
          <span>
            <strong>Badge Phénix</strong>
            <span className="muted">Finis tes {day.goal} aujourd'hui</span>
          </span>
        </button>
      )}
      {fresh && (
        <button className="reached" onClick={() => onBadge(fresh.id)}>Badge {fresh.name} débloqué : voir</button>
      )}

      {isToday && <button className="primary" onClick={onCounter}>COMPTEUR AU NEZ</button>}
    </div>
  )
}
