import { useState } from 'react'
import { timeline } from './domain/challenge'
import { toDateKey } from './domain/dates'
import { useNow } from './hooks'
import { Counter } from './screens/Counter'
import { Progress } from './screens/Progress'
import { Settings } from './screens/Settings'
import { Today } from './screens/Today'
import { Welcome } from './screens/Welcome'
import { addSeries, useAppData } from './store'

const TABS = [
  { id: 'today', label: "Aujourd'hui", icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2' },
  { id: 'progress', label: 'Progression', icon: 'M5 21v-7M12 21V4M19 21v-11' },
  { id: 'settings', label: 'Réglages', icon: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M8 15v4' },
] as const

type Tab = (typeof TABS)[number]['id']

export function App() {
  const { data, update, saveFailed } = useAppData()
  const now = useNow()
  const today = toDateKey(now)
  const [tab, setTab] = useState<Tab>('today')
  const [counting, setCounting] = useState(false)
  const { challenge } = data

  if (!challenge) {
    return (
      <Welcome
        today={today}
        onStart={(c) => {
          // Demande au navigateur de ne pas purger les données.
          void navigator.storage?.persist?.()
          setTab('today')
          update((d) => ({ ...d, challenge: c }))
        }}
      />
    )
  }

  const todayDay = timeline(challenge, today).find((d) => d.date === today)

  if (counting && todayDay) {
    return (
      <Counter
        doneToday={todayDay.total}
        goal={todayDay.goal}
        sound={data.sound}
        onSound={(sound) => update((d) => ({ ...d, sound }))}
        onDone={(reps) => {
          update((d) => addSeries(d, toDateKey(new Date()), reps))
          setCounting(false)
        }}
        onClose={() => setCounting(false)}
      />
    )
  }

  return (
    <>
      <main>
        {saveFailed && <p role="alert" className="alert">Impossible d'enregistrer sur ce téléphone. Libère de l'espace ou quitte la navigation privée.</p>}
        {tab === 'today' && <Today challenge={challenge} today={today} hour={now.getHours()} update={update} onCounter={() => setCounting(true)} />}
        {tab === 'progress' && <Progress challenge={challenge} today={today} />}
        {tab === 'settings' && <Settings data={data} challenge={challenge} update={update} />}
      </main>
      <nav>
        {TABS.map((t) => (
          <button key={t.id} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d={t.icon} />
            </svg>
            {t.label}
          </button>
        ))}
      </nav>
    </>
  )
}
