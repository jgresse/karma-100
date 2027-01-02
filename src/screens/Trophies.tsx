import { useState } from 'react'
import type { Cloud } from '../cloud/useCloud'
import type { Badge } from '../domain/badges'
import type { Challenge } from '../domain/challenge'
import { formatDay, type DateKey } from '../domain/dates'
import { ranked, standing, type Player, type Standing } from '../domain/stats'
import { Badges } from './Badges'
import { Crew } from './Crew'

export type TrophyTab = 'ranking' | 'badges'

interface Props {
  challenge: Challenge
  today: DateKey
  cloud: Cloud
  badges: Badge[]
  tab: TrophyTab
  onTab: (tab: TrophyTab) => void
  onGroup: () => void
}

export function Trophies({ challenge, today, cloud, badges, tab, onTab, onGroup }: Props) {
  return (
    <div className="screen badges">
      <h1>TROPHÉES</h1>
      <div className="segmented" role="group" aria-label="Trophées">
        <button aria-pressed={tab === 'ranking'} onClick={() => onTab('ranking')}>Classement</button>
        <button aria-pressed={tab === 'badges'} onClick={() => onTab('badges')}>Mes badges</button>
      </div>
      {tab === 'badges' ? (
        <Badges all={badges} />
      ) : (
        <Crew cloud={cloud} challenge={challenge} today={today} onGroup={onGroup}>
          {(players) => <Ranking players={players} today={today} />}
        </Crew>
      )}
    </div>
  )
}

const number = (n: number) => n.toLocaleString('fr-FR')

const CRITERIA = [
  { id: 'streak', label: 'Constance', help: 'Jours réussis d’affilée, en cours.' },
  { id: 'total', label: 'Total', help: 'Toutes les pompes, genoux compris.' },
  { id: 'best', label: 'Record', help: 'Plus grosse série classique.' },
] as const

function Ranking({ players, today }: { players: Player[]; today: DateKey }) {
  const [by, setBy] = useState<(typeof CRITERIA)[number]['id']>('streak')
  const rows = ranked(players.map((p) => ({ ...p, ...standing(p) })), (p) => p[by])

  const detail = (s: Standing, duration: number) => {
    if (s.day === null) return 'pas encore commencé'
    if (by !== 'best') return `Jour ${s.day} / ${duration}`
    if (!s.bestDate) return 'pas encore de série'
    return s.bestDate === today ? 'aujourd’hui' : formatDay(s.bestDate)
  }

  return (
    <>
      <div className="criteria" role="group" aria-label="Classement par">
        {CRITERIA.map((c) => (
          <button key={c.id} aria-pressed={by === c.id} onClick={() => setBy(c.id)}>{c.label}</button>
        ))}
      </div>
      <ol className="ranking">
        {rows.map((r) => (
          <li key={r.id} className={r.me ? 'me' : undefined}>
            <span className="rank">{r.rank}</span>
            <span className="name">
              <strong>{r.name}</strong>
              <span className="muted small">{detail(r, r.duration)}</span>
            </span>
            <b>{number(r[by])}</b>
          </li>
        ))}
      </ol>
      <p className="muted small">{CRITERIA.find((c) => c.id === by)!.help}</p>
    </>
  )
}
