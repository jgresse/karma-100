import { useEffect, useState } from 'react'
import { useGroupData } from './cloud/group'
import { useCloud } from './cloud/useCloud'
import { badges, freshBadges } from './domain/badges'
import { timeline } from './domain/challenge'
import { toDateKey } from './domain/dates'
import { useNow } from './hooks'
import { AuthForm } from './screens/AuthForm'
import { Badges, Unlocked } from './screens/Badges'
import { Counter } from './screens/Counter'
import { Group, JOIN_KEY } from './screens/Group'
import { Progress } from './screens/Progress'
import { Settings } from './screens/Settings'
import { Today } from './screens/Today'
import { Welcome } from './screens/Welcome'
import { addSeries, useAppData } from './store'

const TABS = [
  { id: 'today', label: "Aujourd'hui", icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2' },
  { id: 'group', label: 'Groupe', icon: 'M9 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM2.5 20c.8-4 3.3-6 6.5-6s5.7 2 6.5 6M16 5a3.5 3.5 0 0 1 0 6.5M18 14.5c1.9.8 3.1 2.7 3.5 5.5' },
  { id: 'progress', label: 'Progression', icon: 'M5 21v-7M12 21V4M19 21v-11' },
  { id: 'settings', label: 'Réglages', icon: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M8 15v4' },
] as const

type Tab = (typeof TABS)[number]['id']

// Lien d'invitation : on retient le code le temps de créer un compte.
const joinCode = new URLSearchParams(window.location.search).get('join')
if (joinCode) {
  localStorage.setItem(JOIN_KEY, joinCode.slice(0, 20).toUpperCase())
  window.history.replaceState(null, '', window.location.pathname)
}

export function App() {
  const { data, current, update, saveFailed } = useAppData()
  const cloud = useCloud({ data, current, update })
  const now = useNow()
  const today = toDateKey(now)
  const [tab, setTab] = useState<Tab>(joinCode ? 'group' : 'today')
  const [counting, setCounting] = useState(false)
  const { challenge } = data
  const [showBadges, setShowBadges] = useState(false)
  const [opened, setOpened] = useState<string | null>(null)
  const groupId = challenge?.groupId ?? cloud.groups[0]?.id
  const groupData = useGroupData(groupId, cloud.userId, today, tab)

  const [signingIn, setSigningIn] = useState(false)
  // Une fois connecté, une future déconnexion doit ramener à l'accueil.
  useEffect(() => {
    if (cloud.userId) setSigningIn(false)
  }, [cloud.userId])

  if (!challenge) {
    if (signingIn && !cloud.userId) {
      return (
        <div className="screen">
          <h1>CONNEXION</h1>
          <AuthForm initial="signin" />
          <button className="text" onClick={() => setSigningIn(false)}>Retour</button>
        </div>
      )
    }
    return (
      <Welcome
        today={today}
        account={cloud.enabled ? (cloud.userId ? (cloud.state === 'syncing' ? 'loading' : 'signed-in') : 'signed-out') : 'off'}
        onSignIn={() => setSigningIn(true)}
        onStart={(c) => {
          // Demande au navigateur de ne pas purger les données.
          void navigator.storage?.persist?.()
          setTab(cloud.enabled && localStorage.getItem(JOIN_KEY) ? 'group' : 'today')
          update((d) => ({ ...d, challenge: c, challengeDirty: true }))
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
        knees={!!data.knees}
        update={update}
        onSound={(sound) => update((d) => ({ ...d, sound }))}
        onDone={(reps) => {
          update((d) => addSeries(d, toDateKey(new Date()), reps, d.knees))
          setCounting(false)
        }}
        onClose={() => setCounting(false)}
      />
    )
  }

  const allBadges = badges(challenge, today, groupData)
  const seen = data.badges ?? []
  const openBadge = (id: string) => {
    update((d) => ({ ...d, badges: [...new Set([...(d.badges ?? []), id])] }))
    setOpened(id)
  }
  const goToBadges = () => {
    setOpened(null)
    setTab('progress')
    setShowBadges(true)
  }

  const unlocked = allBadges.find((b) => b.id === opened && b.earnedOn)
  if (unlocked) {
    return (
      <Unlocked badge={unlocked} startDate={challenge.startDate} today={today} groupId={groupId} cloud={cloud} onClose={() => setOpened(null)} onAll={goToBadges} />
    )
  }

  return (
    <>
      <main>
        {saveFailed && <p role="alert" className="alert">Impossible d'enregistrer sur ce téléphone. Libère de l'espace ou quitte la navigation privée.</p>}
        {tab === 'today' && (
          <Today
            challenge={challenge}
            knees={!!data.knees}
            today={today}
            hour={now.getHours()}
            update={update}
            onCounter={() => setCounting(true)}
            badges={allBadges}
            fresh={freshBadges(allBadges, today, seen)[0]}
            onBadge={openBadge}
            onBadges={goToBadges}
          />
        )}
        {tab === 'group' && <Group cloud={cloud} today={today} badges={allBadges} />}
        {tab === 'progress' &&
          (showBadges ? (
            <Badges all={allBadges} onBack={() => setShowBadges(false)} />
          ) : (
            <Progress challenge={challenge} today={today} badges={allBadges} onBadges={() => setShowBadges(true)} />
          ))}
        {tab === 'settings' && <Settings data={data} challenge={challenge} update={update} cloud={cloud} />}
      </main>
      <nav>
        {TABS.filter((t) => t.id !== 'group' || cloud.enabled).map((t) => (
          <button key={t.id} aria-current={tab === t.id ? 'page' : undefined} onClick={() => { setTab(t.id); setShowBadges(false) }}>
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
