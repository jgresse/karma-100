import { useState, type FormEvent } from 'react'
import { must, supabase } from '../cloud/client'
import { memberBadges, memberDays, useBoard, type Board, type Member } from '../cloud/group'
import type { Cloud, Group as GroupInfo } from '../cloud/useCloud'
import { highlights, isAnnouncement, type Badge } from '../domain/badges'
import { kneesOf, modeOf, MODES, type Day } from '../domain/challenge'
import { addDays, type DateKey } from '../domain/dates'
import { AuthForm } from './AuthForm'
import { Medal, SharedBadge } from './Badges'

export const JOIN_KEY = 'karma-100-join'

export function Group({ cloud, today, badges }: { cloud: Cloud; today: DateKey; badges: Badge[] }) {
  const [picked, setPicked] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const group = cloud.groups.find((g) => g.id === picked) ?? cloud.groups[0]

  if (!cloud.userId) {
    return (
      <div className="screen">
        <h1>GROUPE</h1>
        <p className="soft">Crée ton compte pour rejoindre les potes. Tes pompes déjà saisies sont conservées.</p>
        <AuthForm />
      </div>
    )
  }

  return (
    <div className="screen">
      <h1>{group ? group.name.toUpperCase() : 'GROUPE'}</h1>
      {cloud.state === 'error' && <p role="alert" className="muted small">Synchronisation impossible pour l'instant. Tes saisies restent sur le téléphone.</p>}
      {cloud.groups.length > 0 && (
        <div className="pills">
          {cloud.groups.map((g) => (
            <button key={g.id} aria-pressed={g === group && !adding} onClick={() => { setPicked(g.id); setAdding(false) }}>{g.name}</button>
          ))}
          <button aria-pressed={adding} onClick={() => setAdding(!adding)}>+ Groupe</button>
        </div>
      )}
      {!group || adding ? (
        <Enter cloud={cloud} onDone={(id) => { setPicked(id); setAdding(false) }} />
      ) : (
        <GroupBoard key={group.id} cloud={cloud} group={group} today={today} badges={badges} />
      )}
    </div>
  )
}

function Enter({ cloud, onDone }: { cloud: Cloud; onDone: (id: string) => void }) {
  const [code, setCode] = useState(() => localStorage.getItem(JOIN_KEY) ?? '')
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const enter = async (e: FormEvent, action: { create: string } | { join: string }) => {
    e.preventDefault()
    setBusy(true)
    setMessage('')
    try {
      const id = await cloud.enterGroup(action)
      localStorage.removeItem(JOIN_KEY)
      onDone(id)
    } catch (error) {
      setMessage(/unknown code/.test(String(error)) ? 'Code inconnu.' : 'Impossible pour le moment. Vérifie ta connexion.')
    }
    setBusy(false)
  }

  return (
    <>
      <form className="card" onSubmit={(e) => enter(e, { join: code })}>
        <h2>Rejoindre un groupe</h2>
        <input aria-label="Code d'invitation" placeholder="Code reçu d'un pote" autoCapitalize="characters" autoCorrect="off" required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
        <button className="primary" disabled={busy}>REJOINDRE</button>
      </form>
      <form className="card" onSubmit={(e) => enter(e, { create: name })}>
        <h2>Créer un groupe</h2>
        <input aria-label="Nom du groupe" placeholder="Nom du groupe" required maxLength={40} pattern=".*\S.*" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="outline" disabled={busy}>Créer</button>
      </form>
      <p role="status" className="small">{message}</p>
    </>
  )
}

/** La journée d'un membre à une date donnée, selon les mêmes règles que pour soi. */
function dayOf(member: Member, date: DateKey, today: DateKey): Day | undefined {
  return memberDays(member, today).find((d) => d.date === date)
}

function GroupBoard({ cloud, group, today, badges }: { cloud: Cloud; group: GroupInfo; today: DateKey; badges: Badge[] }) {
  const { board, offline, refresh } = useBoard(group.id, today)
  const [yesterday, setYesterday] = useState(false)
  const [shared, setShared] = useState(false)
  const date = yesterday ? addDays(today, -1) : today
  const isOwner = group.owner_id === cloud.userId

  const act = async (action: () => Promise<unknown>) => {
    try {
      await action()
    } catch {
      alert('Impossible pour le moment. Vérifie ta connexion.')
    }
    await refresh()
  }

  const invite = async () => {
    const url = `${window.location.origin}${import.meta.env.BASE_URL}?join=${group.invite_code}`
    const text = `Rejoins « ${group.name} » sur Karma 100. Code : ${group.invite_code}`
    try {
      if (navigator.share) await navigator.share({ text, url })
      else {
        await navigator.clipboard.writeText(`${text} ${url}`)
        setShared(true)
      }
    } catch {
      // Partage annulé.
    }
  }

  const done = board?.members.filter((m) => dayOf(m, date, today)?.status === 'done').length

  return (
    <>
      <div className="segmented">
        <button aria-pressed={!yesterday} onClick={() => setYesterday(false)}>Aujourd'hui</button>
        <button aria-pressed={yesterday} onClick={() => setYesterday(true)}>Hier</button>
      </div>
      {offline && <p role="alert" className="muted small">Pas de connexion : le groupe n'est pas à jour.</p>}
      {!board ? (
        !offline && <p className="muted">Chargement…</p>
      ) : (
        <>
          <p className="muted small">
            <strong>{done} sur {board.members.length}</strong> ont fait leurs pompes {yesterday ? 'hier' : "aujourd'hui"}.
          </p>
          <ul className="roster" aria-label="Membres du groupe">
            {board.members.map((m) => {
              const day = dayOf(m, date, today)
              const ok = day?.status === 'done'
              const name = m.id === cloud.userId ? 'Toi' : m.name
              const log = m.days[date]
              const mode = log?.series.length ? MODES[modeOf(log)] : null
              return (
                <li key={m.id} aria-label={`${name} : ${ok ? 'objectif atteint' : day ? `${day.total} sur ${day.goal}` : 'pas de challenge ce jour'}${mode ? `, ${mode.label}` : ''}`}>
                  <span className={ok ? 'avatar done' : 'avatar'} aria-hidden="true">{[...m.name.trim()].slice(0, 2).join('').toUpperCase()}</span>
                  <span className="who" aria-hidden="true">{name}</span>
                  <span className={ok ? 'success' : 'muted'} aria-hidden="true">{ok ? '✓' : (day?.total ?? '–')}{mode && ` ${mode.emoji}`}</span>
                </li>
              )
            })}
          </ul>
          {board.members.length === 1 && <p className="muted small">Il n'y a que toi pour l'instant : partage le code plus bas.</p>}
          {board.members.map((m) => (
            <MemberCard key={m.id} badges={badges} member={m} board={board} group={group} date={date} today={today} me={cloud.userId!} act={act} canRemove={isOwner && m.id !== cloud.userId} />
          ))}
        </>
      )}

      <section className="card">
        <h2>Inviter un pote</h2>
        <p className="code">{group.invite_code}</p>
        <button className="outline" onClick={invite}>{shared ? 'Invitation copiée' : "Partager l'invitation"}</button>
      </section>
      {isOwner ? (
        <button
          className="text danger"
          onClick={() =>
            confirm(`Supprimer « ${group.name} » pour tous ses membres ? Les commentaires seront perdus, pas les pompes.`) &&
            void act(() => cloud.deleteGroup(group.id))
          }
        >
          Supprimer le groupe
        </button>
      ) : (
        <button className="text danger" onClick={() => confirm(`Quitter « ${group.name} » ?`) && void act(() => cloud.leaveGroup(group.id))}>
          Quitter le groupe
        </button>
      )}
    </>
  )
}

function Icon({ path }: { path: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  )
}

interface CardProps {
  badges: Badge[]
  member: Member
  board: Board
  group: GroupInfo
  date: DateKey
  today: DateKey
  me: string
  act: (action: () => Promise<unknown>) => Promise<void>
  canRemove: boolean
}

function MemberCard({ badges, member, board, group, date, today, me, act, canRemove }: CardProps) {
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState<{ id: string; body: string } | null>(null)
  const [viewing, setViewing] = useState<Badge | null>(null)
  const day = dayOf(member, date, today)
  const log = member.days[date]
  // Pour moi, mes données locales font foi : elles sont en avance sur le serveur.
  const unlocked = highlights(member.id === me ? badges.filter((b) => b.earnedOn === date) : memberBadges(member, board, date, today))
  const mine = (row: { target_id: string; date: DateKey }) => row.target_id === member.id && row.date === date
  const key = { group_id: group.id, target_id: member.id, date, author_id: me }
  const nameOf = (id: string) => (id === me ? 'Toi' : (board.members.find((m) => m.id === id)?.name ?? '?'))

  const react = (emoji: string, on: boolean) =>
    act(() =>
      must(on ? supabase!.from('reactions').delete().match({ ...key, emoji }) : supabase!.from('reactions').insert({ ...key, emoji })),
    )

  const comment = async (e: FormEvent) => {
    e.preventDefault()
    const body = draft.trim()
    if (!body) return
    await act(async () => {
      await must(supabase!.from('comments').insert({ ...key, body }))
      setDraft('')
    })
  }

  const saveEdit = async (e: FormEvent) => {
    e.preventDefault()
    const body = editing?.body.trim()
    if (!editing || !body) return
    await act(async () => {
      const changed = await must(supabase!.from('comments').update({ body }).eq('id', editing.id).select('id'))
      if (!changed?.length) throw new Error('not updated')
      setEditing(null)
    })
  }

  return (
    <article className="card">
      <div className="title-row">
        <strong>
          {member.id === me ? `${member.name} (toi)` : member.name}
          {day && ` · Jour ${day.number}`}
        </strong>
        <span className={day?.status === 'done' ? 'success' : 'muted'}>
          {day ? `${day.total} / ${day.goal}${day.status === 'done' ? ' ✓' : ''}` : 'pas de challenge ce jour'}
        </span>
      </div>

      {log && log.series.length > 0 && (
        <>
          <p className="series-line">
            {log.series.map((s) => (s.knees ? `${s.reps} 🦵` : s.reps)).join(' / ')}
          </p>
          <div className="tags">
            <span className="mode-tag">
              <span aria-hidden="true">{MODES[modeOf(log)].emoji} </span>{MODES[modeOf(log)].label}
            </span>
            {kneesOf(log) > 0 && (
              <span className="mode-tag">
                <span aria-hidden="true">🦵 </span>{kneesOf(log)} sur les genoux
              </span>
            )}
          </div>
          <div className="inline">
            {['💪', '🔥'].map((emoji) => {
              const all = board.reactions.filter((r) => mine(r) && r.emoji === emoji)
              const on = all.some((r) => r.author_id === me)
              return (
                <button key={emoji} className="reaction" aria-pressed={on} aria-label={`Réagir ${emoji}`} onClick={() => react(emoji, on)}>
                  {emoji} {all.length}
                </button>
              )
            })}
          </div>
        </>
      )}

      {unlocked.length > 0 && (
        <div className="day-badges" aria-label={`Badges débloqués par ${member.name}`} role="group">
          {unlocked.map((b) => (
            <button key={b.id} className="badge-chip" onClick={() => setViewing(badges.find((x) => x.id === b.id)!)}>
              <Medal badge={b} size={26} />
              {b.name}
            </button>
          ))}
        </div>
      )}

      {/* Les anciennes annonces de badge sont remplacées par la rangée ci-dessus. */}
      {board.comments.filter((c) => mine(c) && !isAnnouncement(c.body)).map((c) =>
        editing?.id === c.id ? (
          <form key={c.id} className="comment" onSubmit={saveEdit}>
            <input aria-label="Modifier mon commentaire" autoFocus required maxLength={300} value={editing.body} onChange={(e) => setEditing({ id: c.id, body: e.target.value })} />
            <button className="mini" aria-label="Enregistrer"><Icon path="M5 12.5l4.5 4.5L19 7.5" /></button>
            <button type="button" className="mini" aria-label="Annuler" onClick={() => setEditing(null)}><Icon path="M6 6l12 12M18 6L6 18" /></button>
          </form>
        ) : (
          <div key={c.id} className="comment">
            <p className="small">
              <strong>{nameOf(c.author_id)}</strong> {c.body}
            </p>
            {c.author_id === me && (
              <>
                <button className="mini" aria-label="Modifier mon commentaire" onClick={() => setEditing({ id: c.id, body: c.body })}>
                  <Icon path="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3" />
                </button>
                <button className="mini" aria-label="Supprimer mon commentaire" onClick={() => confirm('Supprimer ce commentaire ?') && void act(() => must(supabase!.from('comments').delete().eq('id', c.id)))}>
                  <Icon path="M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
                </button>
              </>
            )}
          </div>
        ),
      )}
      {viewing && (
        <SharedBadge badge={viewing} owner={member.id === me ? null : member.name} date={date} onClose={() => setViewing(null)} />
      )}
      {day && (
        <form className="inline" onSubmit={comment}>
          <input aria-label={`Commenter la journée de ${member.name}`} placeholder="Commenter…" maxLength={300} value={draft} onChange={(e) => setDraft(e.target.value)} />
          <button className="light">Envoyer</button>
        </form>
      )}
      {canRemove && (
        <button
          className="text danger small"
          onClick={() => confirm(`Retirer ${member.name} du groupe ?`) && void act(() => must(supabase!.from('members').delete().eq('group_id', group.id).eq('user_id', member.id)))}
        >
          Retirer du groupe
        </button>
      )}
    </article>
  )
}
