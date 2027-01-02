// Le groupe vu par les écrans Stats et Trophées : qui est dedans, et ses journées.
import { useState, type ReactNode } from 'react'
import { memberDays, useBoard } from '../cloud/group'
import type { Cloud, Group } from '../cloud/useCloud'
import { timeline, type Challenge } from '../domain/challenge'
import type { DateKey } from '../domain/dates'
import type { Player } from '../domain/stats'

interface Props {
  cloud: Cloud
  challenge: Challenge
  today: DateKey
  onGroup: () => void
  children: (players: Player[]) => ReactNode
}

export function Crew({ cloud, challenge, today, onGroup, children }: Props) {
  const [picked, setPicked] = useState<string | null>(null)
  const group = cloud.groups.find((g) => g.id === (picked ?? challenge.groupId)) ?? cloud.groups[0]

  if (!group) {
    if (cloud.userId && cloud.state === 'syncing') return <p className="muted">Chargement…</p>
    return (
      <section className="card">
        <p className="soft">{cloud.userId ? 'Rejoins ou crée un groupe' : 'Crée ton compte et rejoins un groupe'} pour te comparer aux potes.</p>
        {cloud.enabled && <button className="outline" onClick={onGroup}>Aller au groupe</button>}
      </section>
    )
  }

  return (
    <>
      {cloud.groups.length > 1 && (
        <div className="pills">
          {cloud.groups.map((g) => (
            <button key={g.id} aria-pressed={g === group} onClick={() => setPicked(g.id)}>{g.name}</button>
          ))}
        </div>
      )}
      <Members key={group.id} cloud={cloud} group={group} challenge={challenge} today={today}>{children}</Members>
    </>
  )
}

function Members({ cloud, group, challenge, today, children }: Omit<Props, 'onGroup'> & { group: Group }) {
  const { board, offline } = useBoard(group.id, today)
  if (!board) {
    return offline ? <p role="alert" className="muted small">Pas de connexion : impossible de charger le groupe.</p> : <p className="muted">Chargement…</p>
  }
  // Pour moi, mes données locales font foi : elles sont en avance sur le serveur.
  const players = board.members.map((m) =>
    m.id === cloud.userId
      ? { id: m.id, name: 'Toi', me: true, duration: challenge.rules.days, days: timeline(challenge, today), log: challenge.log }
      : { id: m.id, name: m.name, me: false, duration: m.rules.days ?? challenge.rules.days, days: memberDays(m, today), log: m.days },
  )
  return (
    <>
      {offline && <p role="alert" className="muted small">Pas de connexion : le groupe n'est pas à jour.</p>}
      {children(players)}
    </>
  )
}
