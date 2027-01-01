import { useEffect, useRef, useState } from 'react'
import { must, supabase } from '../cloud/client'
import type { Cloud } from '../cloud/useCloud'
import { SECTIONS, sharedText, type Badge } from '../domain/badges'
import { dayNumber } from '../domain/challenge'
import { formatDay, type DateKey } from '../domain/dates'

const HEXAGON = 'M32 3 58 18v28L32 61 6 46V18z'

export function Medal({ badge, size = 46 }: { badge: Badge; size?: number }) {
  const on = badge.earnedOn !== null
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path d={HEXAGON} fill={on ? '#ff6a2b' : 'none'} stroke={on ? '#ff6a2b' : '#6b7079'} strokeWidth="3" strokeDasharray={on ? undefined : '6 5'} strokeLinejoin="round" />
      <text x="32" y="40" textAnchor="middle" fill={on ? '#160a04' : '#c9ccd1'} fontFamily="'Barlow Condensed', sans-serif" fontSize="22" fontWeight="800">{badge.mark}</text>
    </svg>
  )
}

export function Badges({ all, onBack }: { all: Badge[]; onBack: () => void }) {
  const got = all.filter((b) => b.earnedOn)
  const latest = got.reduce<Badge | undefined>((best, b) => (!best || b.earnedOn! > best.earnedOn! ? b : best), undefined)
  const [picked, setPicked] = useState<string | null>(null)
  const shown = all.find((b) => b.id === picked) ?? latest ?? all[0]!

  return (
    <div className="screen badges">
      <button className="text back" onClick={onBack}>‹ Progression</button>
      <header className="title-row">
        <h1>BADGES</h1>
        <span className="muted small">{got.length} sur {all.length}</span>
      </header>
      <div className="badge-info" role="status">
        <strong>{shown.name}</strong>
        <span>
          {shown.rule}
          {shown.earnedOn && ` Obtenu ${formatDay(shown.earnedOn)}`}
        </span>
      </div>
      {SECTIONS.map((section) => (
        <section key={section.id}>
          <h2 className="label">{section.label}</h2>
          <div className="medals">
            {all.filter((b) => b.section === section.id).map((b) => (
              <button key={b.id} aria-pressed={b === shown} aria-label={`${b.name}, ${b.earnedOn ? 'obtenu' : 'pas encore obtenu'}`} onClick={() => setPicked(b.id)}>
                <Medal badge={b} />
                <strong>{b.name}</strong>
                <span className={b.earnedOn ? 'success' : 'muted'}>{b.earnedOn ? 'Obtenu' : b.progress}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

function BigMedal({ badge }: { badge: Badge }) {
  return (
    <svg className="pop" viewBox="0 0 300 300" role="img" aria-label={`Badge ${badge.name}`}>
      <g stroke="#ff6a2b" strokeWidth="6" strokeLinecap="round" opacity="0.35">
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d="M150 150L150 8" transform={`rotate(${i * 30} 150 150)`} />
        ))}
      </g>
      <path d="M150 52 235 101v98L150 248 65 199v-98z" fill="#ff6a2b" stroke="#0f1011" strokeWidth="8" strokeLinejoin="round" />
      {badge.id === 'phenix' ? (
        <path d="M152 100c6 22 34 34 34 66a36 36 0 0 1-72 0c0-16 8-27 17-34 0 12 5 18 11 20-6-18-1-36 10-52z" fill="#160a04" />
      ) : (
        <text x="150" y="176" textAnchor="middle" fill="#160a04" fontFamily="'Barlow Condensed', sans-serif" fontSize="72" fontWeight="800">{badge.mark}</text>
      )}
    </svg>
  )
}

interface SharedProps {
  /** Le badge avec ma propre progression : `earnedOn` dit si je l'ai aussi. */
  badge: Badge
  /** Prénom de la personne qui l'a annoncé, ou rien si c'est moi. */
  owner: string | null
  date: DateKey
  onClose: () => void
}

/** La fiche d'un badge annoncé dans le groupe, par-dessus la page. */
export function SharedBadge({ badge, owner, date, onClose }: SharedProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])

  return (
    <dialog ref={dialog} className="unlocked shared-badge" aria-label={`Badge ${badge.name}`} onClose={onClose}>
      <button className="text back" onClick={onClose}>Fermer</button>
      <div className="eyebrow">{owner ? `BADGE · ${owner.toUpperCase()}` : 'TON BADGE'}</div>
      <BigMedal badge={badge} />
      <h1>{badge.name.toUpperCase()}</h1>
      <p className="soft">{badge.rule}</p>
      <div className="muted small">Débloqué {formatDay(date)}</div>
      {owner && (
        <p className={badge.earnedOn ? 'success' : 'muted small'}>
          {badge.earnedOn ? 'Tu l’as aussi ✓' : `Pas encore pour toi : ${badge.progress}`}
        </p>
      )}
    </dialog>
  )
}

interface UnlockedProps {
  badge: Badge
  startDate: DateKey
  today: DateKey
  /** Groupe où annoncer le badge, s'il y en a un. */
  groupId: string | null | undefined
  cloud: Cloud
  onClose: () => void
  onAll: () => void
}

export function Unlocked({ badge, startDate, today, groupId, cloud, onClose, onAll }: UnlockedProps) {
  const [shared, setShared] = useState('')
  const [busy, setBusy] = useState(false)
  const group = cloud.userId ? (cloud.groups.find((g) => g.id === groupId) ?? cloud.groups[0]) : undefined
  const date = badge.earnedOn ?? today

  const share = async () => {
    setBusy(true)
    try {
      if (group) {
        // L'annonce est un commentaire sur sa propre journée, visible par le groupe.
        const row = { group_id: group.id, target_id: cloud.userId, date: today, author_id: cloud.userId, body: sharedText(badge.name) }
        await must(supabase!.from('comments').insert(row))
        setShared(`Partagé à ${group.name} ✓`)
      } else {
        const text = `🏅 Badge ${badge.name} débloqué sur Karma 100 !`
        if (navigator.share) await navigator.share({ text })
        else {
          await navigator.clipboard.writeText(text)
          setShared('Copié ✓')
        }
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) alert('Impossible pour le moment. Vérifie ta connexion.')
    }
    setBusy(false)
  }

  return (
    <div className="screen unlocked">
      <button className="text back" onClick={onClose}>Fermer</button>
      <div className="eyebrow">BADGE DÉBLOQUÉ</div>
      <div className="spacer center-box">
        <BigMedal badge={badge} />
      </div>
      <h1>{badge.name.toUpperCase()}</h1>
      <p className="soft">{badge.story}</p>
      <div className="muted small">Jour {dayNumber(startDate, date)} · {formatDay(date)}</div>
      <button className="share" disabled={busy || shared !== ''} onClick={share}>{shared || (group ? 'Partager au groupe' : 'Partager')}</button>
      <button className="link" onClick={onAll}>Voir tous mes badges</button>
    </div>
  )
}
