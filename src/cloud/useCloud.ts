import type { Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { Rules } from '../domain/challenge'
import type { AppData } from '../store'
import { must, supabase, type Client } from './client'
import { reconcile, settle, type Remote, type Upload } from './sync'

export interface Group {
  id: string
  name: string
  invite_code: string
  owner_id: string
  base_goal: number
  days: number
  penalty: number
}

export type SyncState = 'idle' | 'syncing' | 'error'

async function push(client: Client, userId: string, upload: Upload) {
  const { challenge, series, modes, removed } = upload
  if (challenge) {
    await must(
      client.from('challenges').upsert({
        user_id: userId,
        start_date: challenge.startDate,
        tracking_since: challenge.trackingSince,
        base_goal: challenge.rules.baseGoal,
        days: challenge.rules.days,
        penalty: challenge.rules.penalty,
        updated_at: new Date().toISOString(),
      }),
    )
  }
  if (series.length) {
    await must(client.from('series').upsert(series.map((s) => ({ ...s, knees: !!s.knees, user_id: userId })), { onConflict: 'user_id,id' }))
  }
  if (modes.length) {
    await must(client.from('day_modes').upsert(modes.map((m) => ({ ...m, user_id: userId }))))
  }
  if (removed.length) {
    await must(client.from('series').update({ deleted: true }).eq('user_id', userId).in('id', removed))
  }
}

interface Store {
  data: AppData
  current: RefObject<AppData>
  update: (change: (d: AppData) => AppData) => void
}

export function useCloud({ data, current, update }: Store) {
  const [session, setSession] = useState<Session | null>(null)
  const [groups, setGroups] = useState<Group[]>([])
  const [state, setState] = useState<SyncState>('idle')
  // Le pseudo qui fait foi est celui du profil, pas celui saisi à l'inscription.
  const [profileName, setProfileName] = useState('')
  const running = useRef<Promise<boolean> | null>(null)
  const again = useRef(false)
  const userId = session?.user.id ?? null
  const metaName = String(session?.user.user_metadata.name ?? '')
  const email = session?.user.email ?? ''

  useEffect(() => {
    if (!supabase) return
    void supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => sub.subscription.unsubscribe()
  }, [])

  const syncOnce = useCallback(async (): Promise<boolean> => {
    if (!supabase || !userId) return false
    const mine = (await must(supabase.from('groups').select().order('name'))) as Group[]
    setGroups(mine)
    // Après un « effacer et recommencer », le nouveau challenge reprend les règles du groupe.
    const own = current.current.challenge
    if (mine[0] && own && !own.groupId) {
      await must(supabase.from('challenges').update({ group_id: mine[0].id }).eq('user_id', userId).is('group_id', null))
    }
    const remote = (await must(supabase.rpc('my_data'))) as Remote
    const name = remote.name || metaName.trim().slice(0, 30) || 'Warrior'
    if (!remote.name) await must(supabase.from('profiles').upsert({ id: userId, name }))
    setProfileName(name)
    const sent = current.current
    const { upload } = reconcile(sent, remote, userId)
    await push(supabase, userId, upload)
    update((d) => settle(d, sent, remote, userId, upload))
    return true
  }, [userId, metaName, current, update])

  /** Une seule synchro à la fois ; les demandes arrivées entre-temps en déclenchent une autre. */
  const sync = useCallback((): Promise<boolean> => {
    if (!supabase || !userId) return Promise.resolve(false)
    if (running.current) {
      again.current = true
      return running.current
    }
    const run = (async () => {
      setState('syncing')
      try {
        let ok: boolean
        do {
          again.current = false
          ok = await syncOnce()
        } while (again.current)
        setState('idle')
        return ok
      } catch (e) {
        console.warn('Synchronisation impossible', e)
        setState('error')
        return false
      } finally {
        running.current = null
      }
    })()
    running.current = run
    return run
  }, [syncOnce, userId])

  // Après chaque modification locale, avec un petit délai pour regrouper les saisies.
  useEffect(() => {
    const id = setTimeout(() => void sync(), 800)
    return () => clearTimeout(id)
  }, [data, sync])

  useEffect(() => {
    const wake = () => void (document.visibilityState === 'visible' && sync())
    const id = setInterval(wake, 60_000)
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('online', wake)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', wake)
    }
  }, [sync])

  /** Crée ou rejoint un groupe ; le premier devient celui dont les règles s'appliquent. */
  const enterGroup = useCallback(
    async (action: { create: string } | { join: string }) => {
      if (!supabase || !userId || !(await sync())) throw new Error('offline')
      const gid = (await must(
        'create' in action
          ? supabase.rpc('create_group', { group_name: action.create })
          : supabase.rpc('join_group', { code: action.join }),
      )) as string
      await must(supabase.from('challenges').update({ group_id: gid }).eq('user_id', userId).is('group_id', null))
      await sync()
      return gid
    },
    [userId, sync],
  )

  const leaveGroup = useCallback(
    async (groupId: string) => {
      if (!supabase || !userId) return
      await must(supabase.from('members').delete().eq('group_id', groupId).eq('user_id', userId))
      await must(supabase.from('challenges').update({ group_id: null }).eq('user_id', userId).eq('group_id', groupId))
      await sync()
    },
    [userId, sync],
  )

  const deleteGroup = useCallback(
    async (groupId: string) => {
      if (!supabase) return
      const gone = await must(supabase.from('groups').delete().eq('id', groupId).select('id'))
      if (!gone?.length) throw new Error('not deleted')
      await sync()
    },
    [sync],
  )

  const setGroupRules = useCallback(
    async (groupId: string, rules: Rules) => {
      if (!supabase) return
      await must(
        supabase.from('groups').update({ base_goal: rules.baseGoal, days: rules.days, penalty: rules.penalty }).eq('id', groupId),
      )
      await sync()
    },
    [sync],
  )

  const rename = useCallback(
    async (name: string) => {
      if (!supabase || !userId) return
      const changed = await must(supabase.from('profiles').update({ name }).eq('id', userId).select('id'))
      if (!changed?.length) throw new Error('not renamed')
      setProfileName(name)
      // Une synchro déjà en cours a pu lire l'ancien pseudo : on repasse derrière.
      await sync()
    },
    [userId, sync],
  )

  const changePassword = useCallback(
    async (current: string, next: string) => {
      if (!supabase || !email) return
      // Le serveur n'exige pas forcément l'ancien mot de passe : on le vérifie ici.
      const check = await supabase.auth.signInWithPassword({ email, password: current })
      if (check.error) throw check.error
      const { error } = await supabase.auth.updateUser({ password: next, current_password: current })
      if (error) throw error
    },
    [email],
  )

  /** Efface le challenge, sur le serveur aussi quand un compte est connecté. */
  const reset = useCallback(async () => {
    if (supabase && userId) {
      await running.current
      await must(supabase.from('challenges').delete().eq('user_id', userId))
      await must(supabase.from('series').update({ deleted: true }).eq('user_id', userId))
      await must(supabase.from('day_modes').delete().eq('user_id', userId))
    }
    update((d) => ({ version: 1, sound: d.sound, owner: d.owner, challenge: null }))
  }, [userId, update])

  /** Déconnecte et vide le téléphone : les données restent sur le compte. */
  const signOut = useCallback(async () => {
    if (!supabase) return
    const saved = await sync()
    if (!saved && !confirm('Pas de connexion : les dernières saisies seront perdues. Se déconnecter quand même ?')) return
    await supabase.auth.signOut({ scope: 'local' })
    setGroups([])
    setProfileName('')
    update((d) => ({ version: 1, sound: d.sound, challenge: null }))
  }, [sync, update])

  return { enabled: supabase !== null, userId, email, name: profileName || metaName, groups, state, sync, rename, changePassword, enterGroup, leaveGroup, deleteGroup, setGroupRules, reset, signOut }
}

export type Cloud = ReturnType<typeof useCloud>
