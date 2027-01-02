import { useRef, useState } from 'react'
import { useWakeLock } from '../hooks'
import type { AppData } from '../store'
import { KneesChoice } from './KneesChoice'

/** Deux contacts plus rapprochés que ça (nez puis menton) ne font qu'une pompe. */
const MIN_REP_MS = 600

interface Props {
  doneToday: number
  goal: number
  sound: boolean
  knees: boolean
  update: (change: (d: AppData) => AppData) => void
  onSound: (on: boolean) => void
  onDone: (reps: number) => void
  onClose: () => void
}

export function Counter({ doneToday, goal, sound, knees, update, onSound, onDone, onClose }: Props) {
  const [count, setCount] = useState(0)
  const last = useRef(-Infinity)
  const audio = useRef<AudioContext | null>(null)
  const awake = useWakeLock()

  const beep = () => {
    if (!sound || !('AudioContext' in window)) return
    const ctx = (audio.current ??= new AudioContext())
    void ctx.resume()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.frequency.value = 880
    gain.gain.setValueAtTime(0.25, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12)
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.12)
  }

  const tap = () => {
    const now = performance.now()
    if (now - last.current < MIN_REP_MS) return
    last.current = now
    setCount((c) => c + 1)
    beep()
  }

  return (
    <div className="screen counter">
      <header className="title-row">
        <button className="text" onClick={() => (count === 0 || confirm(`Abandonner ces ${count} pompes ?`)) && onClose()}>Fermer</button>
        <button className="text" aria-pressed={sound} onClick={() => onSound(!sound)}>{sound ? 'Bip activé' : 'Bip coupé'}</button>
      </header>

      <KneesChoice knees={knees} update={update} />

      <button
        className="tap"
        aria-label={`Compter une pompe, ${count} pour l'instant`}
        onPointerDown={tap}
        onKeyDown={(e) => {
          if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) tap()
        }}
      >
        <span className="count">{count}</span>
        <strong>Touche avec le nez</strong>
        <span className="muted small">{knees ? 'Série sur les genoux 🦵' : 'Téléphone au sol, sous le visage'}</span>
      </button>

      <p className="muted center">
        Total du jour : <strong>{doneToday + count} / {goal}</strong>
      </p>
      <div className="inline">
        <button className="add minus" aria-label="Retirer une pompe" onClick={() => setCount((c) => Math.max(0, c - 1))}>−1</button>
        <button className="primary" disabled={count === 0} onClick={() => onDone(count)}>TERMINER LA SÉRIE</button>
      </div>
      <p className="muted small center">{awake ? "L'écran reste allumé pendant la série." : "Attention : l'écran peut se mettre en veille."}</p>
    </div>
  )
}
