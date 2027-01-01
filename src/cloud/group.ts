import { useCallback, useEffect, useState } from 'react'
import type { Challenge } from '../domain/challenge'
import { addDays, type DateKey } from '../domain/dates'
import { must, supabase } from './client'

export interface Member {
  id: string
  name: string
  startDate: DateKey | null
  trackingSince: DateKey | null
  rules: Challenge['rules'] | Record<keyof Challenge['rules'], null>
  days: Challenge['log']
}

export interface Reaction {
  target_id: string
  date: DateKey
  author_id: string
  emoji: string
}

export interface Comment {
  id: string
  target_id: string
  date: DateKey
  author_id: string
  body: string
}

export interface Board {
  members: Member[]
  reactions: Reaction[]
  comments: Comment[]
}

async function fetchBoard(groupId: string, since: DateKey): Promise<Board> {
  const client = supabase!
  const [members, reactions, comments] = await Promise.all([
    must(client.rpc('group_board', { gid: groupId })),
    must(client.from('reactions').select('target_id,date,author_id,emoji').eq('group_id', groupId).gte('date', since)),
    must(client.from('comments').select('id,target_id,date,author_id,body').eq('group_id', groupId).gte('date', since).order('created_at')),
  ])
  return { members: (members ?? []) as Member[], reactions: reactions as Reaction[], comments: comments as Comment[] }
}

/** Le tableau du groupe, rafraîchi toutes les 20 secondes. */
export function useBoard(groupId: string, today: DateKey) {
  const [board, setBoard] = useState<(Board & { groupId: string }) | null>(null)
  const [offline, setOffline] = useState(false)

  const refresh = useCallback(async () => {
    try {
      setBoard({ ...(await fetchBoard(groupId, addDays(today, -1))), groupId })
      setOffline(false)
    } catch {
      setOffline(true)
    }
  }, [groupId, today])

  useEffect(() => {
    void refresh()
    const id = setInterval(() => document.visibilityState === 'visible' && void refresh(), 20_000)
    return () => clearInterval(id)
  }, [refresh])

  return { board: board?.groupId === groupId ? board : null, offline, refresh }
}
