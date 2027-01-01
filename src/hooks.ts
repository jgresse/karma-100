import { useEffect, useState } from 'react'

/** L'heure courante, rafraîchie pour suivre le passage à minuit et à midi. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const tick = () => setNow(new Date())
    const id = setInterval(tick, 20_000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  return now
}

/** Garde l'écran allumé tant que le composant est affiché. Renvoie false si impossible. */
export function useWakeLock(): boolean {
  const [held, setHeld] = useState(false)
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    let gone = false
    const request = async () => {
      if (document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return
      try {
        const next = await navigator.wakeLock.request('screen')
        if (gone) return void next.release()
        lock = next
        setHeld(true)
        next.addEventListener('release', () => setHeld(false))
      } catch {
        setHeld(false)
      }
    }
    void request()
    document.addEventListener('visibilitychange', request)
    return () => {
      gone = true
      document.removeEventListener('visibilitychange', request)
      void lock?.release()
    }
  }, [])
  return held
}
