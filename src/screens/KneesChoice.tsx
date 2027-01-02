import type { AppData } from '../store'

/** Le type des prochaines séries. Le choix reste tant qu'on ne le change pas. */
export function KneesChoice({ knees, update }: { knees: boolean; update: (change: (d: AppData) => AppData) => void }) {
  return (
    <div className="segmented" role="group" aria-label="Type de pompes">
      <button aria-pressed={!knees} onClick={() => update((d) => ({ ...d, knees: false }))}>Classiques</button>
      <button aria-pressed={knees} onClick={() => update((d) => ({ ...d, knees: true }))}>
        <span aria-hidden="true">🦵 </span>Genoux
      </button>
    </div>
  )
}
