import { useState } from 'react'
import { DEFAULT_RULES, type Challenge } from '../domain/challenge'
import { addDays, type DateKey } from '../domain/dates'

export function Welcome({ today, onStart }: { today: DateKey; onStart: (c: Challenge) => void }) {
  const [past, setPast] = useState(false)
  const [date, setDate] = useState(() => addDays(today, -1))
  const earliest = addDays(today, 1 - DEFAULT_RULES.days)
  const startDate = past ? date : today
  const valid = startDate >= earliest && startDate <= today

  return (
    <main className="screen welcome">
      <h1 className="hero">
        THE
        <br />
        <span>PUSH-UPS</span>
        <br />
        CLUB
      </h1>
      <p className="slogan" lang="en">Your brain controls your body.</p>
      <p className="soft">100 pompes par jour pendant 90 jours. Toi contre toi. Personne n'est laissé derrière.</p>

      <h2 className="label">Mon Jour 1</h2>
      <div className="two">
        <button className="choice" aria-pressed={!past} onClick={() => setPast(false)}>Aujourd'hui</button>
        <button className="choice" aria-pressed={past} onClick={() => setPast(true)}>Déjà commencé</button>
      </div>
      {past && (
        <input
          type="date"
          aria-label="Date de mon Jour 1"
          value={date}
          min={earliest}
          max={today}
          onChange={(e) => setDate(e.target.value)}
        />
      )}

      <div className="spacer" />
      <button
        className="primary"
        disabled={!valid}
        onClick={() => onStart({ startDate, trackingSince: today, rules: DEFAULT_RULES, log: {} })}
      >
        Let's go
      </button>
      <a className="link" href="https://www.youtube.com/watch?v=mECzqUIDWfU" target="_blank" rel="noreferrer">
        Voir le bon mouvement (tuto)
      </a>
    </main>
  )
}
