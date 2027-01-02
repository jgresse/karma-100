import { useState } from 'react'
import { highlights, type Badge } from '../domain/badges'
import { backfillDate, kneesOf, modeOf, MODES, timeline, type Challenge } from '../domain/challenge'
import type { DateKey } from '../domain/dates'
import { addSeries, removeSeries, setMode, toggleKnees, type AppData } from '../store'
import { Medal } from './Badges'
import { BadgeSheet, SeriesSheet } from './Sheets'
import { Switch } from './Switch'

const DEFAULT_REPS = 20

interface Props {
  challenge: Challenge
  /** Les prochaines séries sont sur les genoux. */
  knees: boolean
  today: DateKey
  hour: number
  update: (change: (d: AppData) => AppData) => void
  onCounter: () => void
  badges: Badge[]
  /** Badges tout juste débloqués, à fêter. */
  fresh: Badge[]
  onSeen: (ids: string[]) => void
  /** Sans groupe pour voir mes badges. */
  solo: boolean
  onBadges: () => void
}

export function Today({ challenge, knees, today, hour, update, onCounter, badges, fresh, onSeen, solo, onBadges }: Props) {
  const [yesterdayPicked, setYesterdayPicked] = useState(false)
  /** Nombre choisi au curseur ou saisi ; sinon celui de la dernière série. */
  const [picked, setPicked] = useState<number | null>(null)
  const [typing, setTyping] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [reviewing, setReviewing] = useState(false)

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
  const otherMode = mode === 's' ? 'd' : 's'

  const last = series.at(-1) ?? days.map((d) => challenge.log[d.date]?.series.at(-1)).filter(Boolean).at(-1)
  const reps = picked ?? last?.reps ?? DEFAULT_REPS
  const onKnees = kneesOf(log)
  const ghost = Math.max(0, Math.min(reps, left))
  const scale = Math.max(day.goal, day.total)
  const dayBadges = highlights(badges.filter((b) => b.earnedOn === day.date))
  const party = reviewing ? dayBadges : editing ? [] : fresh

  const add = () => {
    update((d) => addSeries(d, day.date, reps, d.knees))
    setPicked(null)
  }
  const type = (value: string) => {
    setTyping(value)
    const n = Number(value)
    if (Number.isInteger(n) && n >= 1 && n <= 1000) setPicked(n)
  }
  const closeParty = () => {
    onSeen(party.map((b) => b.id))
    setReviewing(false)
  }

  return (
    <div className="screen today">
      <header className="today-head">
        <h1>
          JOUR {day.number} <span className="muted">/ {challenge.rules.days}</span>
        </h1>
        <button className="tag-button" aria-label={`${MODES[mode].label}, passer à ${MODES[otherMode].label}`} onClick={() => update((d) => setMode(d, day.date, otherMode))}>
          <span aria-hidden="true">{MODES[mode].emoji} </span>{MODES[mode].label}
        </button>
      </header>

      {yesterdayDay && todayDay && (yesterdayPicked || yesterdayDay.status !== 'done') && (
        <div className="segmented">
          <button aria-pressed={!yesterdayPicked} onClick={() => { setYesterdayPicked(false); setPicked(null) }}>Aujourd'hui</button>
          <button aria-pressed={yesterdayPicked} onClick={() => { setYesterdayPicked(true); setPicked(null) }}>Hier, jusqu'à midi</button>
        </div>
      )}

      <div className="progress-zone">
        <div>
          <div>
            <span className="big">{day.total}</span> <span className="goal-of">/ {day.goal}</span>
          </div>
          <p className="status">{left > 0 ? `Encore ${left}` : 'Objectif atteint. Respect.'}</p>
          {day.goal > challenge.rules.baseGoal && (
            <p className="muted small">
              {challenge.rules.baseGoal} + {day.goal - challenge.rules.baseGoal} : {day.missedBefore} jour{day.missedBefore > 1 ? 's' : ''} loupé{day.missedBefore > 1 ? 's' : ''}.
            </p>
          )}
        </div>

        {/* La barre est faite des séries du jour ; en pointillé, ce que la prochaine ajoutera. */}
        <button
          className="stack"
          disabled={!series.length}
          aria-label={series.length ? `Modifier mes séries : ${series.map((s) => `${s.reps}${s.knees ? ' sur les genoux' : ''}`).join(', ')}` : "Aucune série pour l'instant"}
          onClick={() => setEditing(true)}
        >
          <span className="stack-bar">
            {series.map((s) => (
              <span key={s.id} className={s.knees ? 'part knees' : 'part'} style={{ flexGrow: s.reps }}>
                {s.reps / scale >= 0.07 && s.reps}
                {s.knees && s.reps / scale >= 0.18 && ' 🦵'}
              </span>
            ))}
            {ghost > 0 && <span className={knees ? 'ghost knees' : 'ghost'} style={{ flexGrow: ghost }}>+{reps}</span>}
            <span style={{ flexGrow: Math.max(0, left - ghost) }} />
          </span>
          <span className="stack-caption">
            <span className="muted">
              {!series.length ? "Aucune série pour l'instant" : onKnees ? `${day.total - onKnees} classiques, ${onKnees} sur les genoux` : `${day.total} classiques`}
            </span>
            {series.length > 0 && <span className="underlined">Modifier</span>}
          </span>
        </button>

        {dayBadges.length > 0 && (
          <button className="day-row" onClick={() => setReviewing(true)}>
            {dayBadges.slice(0, 3).map((b) => (
              <Medal key={b.id} badge={b} size={34} />
            ))}
            <span>
              {dayBadges.length} badge{dayBadges.length > 1 ? 's' : ''} {isToday ? "aujourd'hui" : 'hier'}
            </span>
            <span className="underlined">Voir</span>
          </button>
        )}
      </div>

      <section className="pad">
        <div className="pad-row">
          {typing === null ? (
            <button className="amount" aria-label={`${reps} pompes, saisir un nombre exact`} onClick={() => setTyping(String(reps))}>
              <b>{reps}</b> pompes
            </button>
          ) : (
            <form className="amount" onSubmit={(e) => { e.preventDefault(); setTyping(null) }}>
              <input type="number" inputMode="numeric" min={1} max={1000} autoFocus aria-label="Nombre exact de pompes" value={typing} onFocus={(e) => e.target.select()} onChange={(e) => type(e.target.value)} onBlur={() => setTyping(null)} /> pompes
            </form>
          )}
          <Switch label="Genoux 🦵" checked={knees} onChange={() => update((d) => ({ ...d, knees: !d.knees }))} />
        </div>
        <input className="slider" type="range" min={5} max={100} step={5} value={reps} aria-label="Nombre de pompes, de 5 en 5" onChange={(e) => setPicked(Number(e.target.value))} />
        <button className="primary" onClick={add}>
          Ajouter {reps} pompe{reps > 1 ? 's' : ''}
        </button>
      </section>

      {isToday && <button className="launch" onClick={onCounter}>Lancer une série</button>}

      {editing && series.length > 0 && (
        <SeriesSheet
          series={series}
          onToggle={(id) => update((d) => toggleKnees(d, day.date, id))}
          onRemove={(id) => {
            if (series.length === 1) setEditing(false)
            update((d) => removeSeries(d, day.date, id))
          }}
          onClose={() => setEditing(false)}
        />
      )}
      {party.length > 0 && <BadgeSheet badges={party} solo={solo} onClose={closeParty} onAll={() => { closeParty(); onBadges() }} />}
    </div>
  )
}
