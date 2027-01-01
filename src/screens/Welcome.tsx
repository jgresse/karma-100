import { useState } from 'react'
import { DEFAULT_RULES, type Challenge } from '../domain/challenge'
import { addDays, type DateKey } from '../domain/dates'

interface Props {
  today: DateKey
  account: 'off' | 'signed-out' | 'loading' | 'signed-in'
  onSignIn: () => void
  onStart: (c: Challenge) => void
}

export function Welcome({ today, account, onSignIn, onStart }: Props) {
  const [past, setPast] = useState(false)
  const [date, setDate] = useState(() => addDays(today, -1))
  const earliest = addDays(today, 1 - DEFAULT_RULES.days)
  const startDate = past ? date : today
  const valid = startDate >= earliest && startDate <= today

  return (
    <main className="screen welcome">
      <h1 className="hero">
        KARMA
        <br />
        <span>100</span>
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
      {account === 'loading' && <p role="status" className="muted center">Récupération de ton compte…</p>}
      <button
        className="primary"
        disabled={!valid}
        onClick={() => onStart({ startDate, trackingSince: today, rules: DEFAULT_RULES, log: {} })}
      >
        Let's go
      </button>
      {account === 'signed-out' && (
        <button className="text" onClick={onSignIn}>J'ai déjà un compte</button>
      )}
      <a className="link" href="https://www.youtube.com/watch?v=mECzqUIDWfU" target="_blank" rel="noreferrer">
        Voir le bon mouvement (tuto)
      </a>
    </main>
  )
}
