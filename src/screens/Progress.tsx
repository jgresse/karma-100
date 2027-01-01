import { useState } from 'react'
import type { Badge } from '../domain/badges'
import { records, timeline, type Challenge, type Day } from '../domain/challenge'
import { addDays, formatDay, type DateKey } from '../domain/dates'

const LABEL = { done: 'réussi', missed: 'raté', pending: 'en cours', untracked: "avant l'appli" }

const describe = (d: Day) => `Jour ${d.number}, ${formatDay(d.date)} : ${d.total} / ${d.goal} · ${LABEL[d.status]}`

interface Props {
  challenge: Challenge
  today: DateKey
  badges: Badge[]
  onBadges: () => void
}

export function Progress({ challenge, today, badges, onBadges }: Props) {
  const days = timeline(challenge, today)
  const stats = records(days, challenge.log)
  const recent = days.slice(-12)
  const [picked, setPicked] = useState<DateKey | null>(null)
  const shown = recent.find((d) => d.date === picked) ?? recent.at(-1)
  const max = Math.max(challenge.rules.baseGoal, ...recent.map((d) => Math.max(d.total, d.goal)))

  return (
    <div className="screen">
      <h1>PROGRESSION</h1>
      <button className="card badge-link" onClick={onBadges}>
        <svg width="40" height="40" viewBox="0 0 64 64" aria-hidden="true">
          <path d="M32 3 58 18v28L32 61 6 46V18z" fill="#ff6a2b" stroke="#ff6a2b" strokeWidth="3" strokeLinejoin="round" />
          <path d="M32 17l4.4 9.4 10.1 1.3-7.4 7.1 1.9 10.1-9-5-9 5 1.9-10.1-7.4-7.1 10.1-1.3z" fill="#160a04" />
        </svg>
        <strong>Badges</strong>
        <span className="muted">{badges.filter((b) => b.earnedOn).length} sur {badges.length} ›</span>
      </button>
      <div className="tiles">
        <div className="card"><b>{stats.streak}</b>jours de suite</div>
        <div className="card"><b>{stats.total}</b>pompes</div>
        <div className="card"><b>{stats.bestSeries}</b>meilleure série</div>
      </div>

      {shown && (
        <section className="card">
          <h2>Pompes par jour</h2>
          <p className="muted small">{describe(shown)}</p>
          <div className="chart">
            {recent.map((d) => (
              <button key={d.date} aria-label={describe(d)} aria-pressed={d === shown} onClick={() => setPicked(d.date)}>
                <span className="plot">
                  <span className={`column ${d.status}`} style={{ height: `${(d.total / max) * 100}%` }} />
                  <span className="target" style={{ bottom: `${(d.goal / max) * 100}%` }} />
                </span>
                <span className="tick">{d.number}</span>
              </button>
            ))}
          </div>
          <p className="muted small">Le trait marque l'objectif du jour.</p>
        </section>
      )}

      <section className="card">
        <h2>Tes {challenge.rules.days} jours</h2>
        <ol className="calendar">
          {Array.from({ length: challenge.rules.days }, (_, i) => {
            const date = addDays(challenge.startDate, i)
            const day = days[i]
            return (
              <li key={date} className={day?.status ?? 'future'} aria-label={day ? describe(day) : `Jour ${i + 1}, à venir`}>
                {day?.status === 'missed' ? '×' : i + 1}
              </li>
            )
          })}
        </ol>
        <p className="muted small">Plein : réussi. × : raté. Pointillés : en cours. Rayé : avant l'appli.</p>
      </section>
    </div>
  )
}
