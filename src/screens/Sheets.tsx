// Les panneaux qui montent du bas de « Aujourd'hui » : mes séries, badges débloqués.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Badge } from '../domain/badges'
import type { Series } from '../domain/challenge'
import { Medal } from './Badges'
import { Switch } from './Switch'

function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])

  return (
    // Toucher le fond, autour du panneau, le ferme.
    <dialog ref={dialog} className="sheet" aria-label={label} onClose={onClose} onClick={(e) => e.target === dialog.current && onClose()}>
      <div>{children}</div>
    </dialog>
  )
}

interface SeriesProps {
  series: Series[]
  onToggle: (id: string) => void
  onRemove: (id: string) => void
  onClose: () => void
}

export function SeriesSheet({ series, onToggle, onRemove, onClose }: SeriesProps) {
  return (
    <Sheet label="Mes séries" onClose={onClose}>
      <h2>Mes séries</h2>
      <ul className="sheet-list">
        {series.map((s, i) => (
          <li key={s.id}>
            <b>{s.reps}</b>
            <Switch label="Genoux" name={`Série ${i + 1} (${s.reps}) sur les genoux`} checked={!!s.knees} onChange={() => onToggle(s.id)} />
            <button className="trash" aria-label={`Supprimer la série ${i + 1} (${s.reps})`} onClick={() => onRemove(s.id)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
              </svg>
            </button>
          </li>
        ))}
      </ul>
      <button className="light wide" onClick={onClose}>Fermer</button>
    </Sheet>
  )
}

interface BadgeProps {
  badges: Badge[]
  /** Sans groupe, on peut partager autrement. */
  solo: boolean
  onClose: () => void
  onAll: () => void
}

export function BadgeSheet({ badges, solo, onClose, onAll }: BadgeProps) {
  const [shared, setShared] = useState('')
  const title = badges.length > 1 ? `${badges.length} badges débloqués` : 'Badge débloqué'

  const share = async () => {
    const text = `🏅 ${badges.map((b) => `Badge ${b.name}`).join(', ')} sur Karma 100 !`
    try {
      if (navigator.share) await navigator.share({ text })
      else {
        await navigator.clipboard.writeText(text)
        setShared('Copié ✓')
      }
    } catch {
      // Partage annulé.
    }
  }

  return (
    <Sheet label="Badges débloqués" onClose={onClose}>
      <h2 className="center">{title}</h2>
      <ul className="sheet-badges">
        {badges.map((b) => (
          <li key={b.id}>
            <Medal badge={b} size={80} />
            <span>
              <strong>{b.name}</strong>
              <span className="muted">{b.story}</span>
            </span>
          </li>
        ))}
      </ul>
      <button className="primary" onClick={onClose}>Continuer</button>
      <button className="text" onClick={onAll}>Voir tous mes badges</button>
      {solo && <button className="text" onClick={share}>{shared || 'Partager'}</button>}
    </Sheet>
  )
}
