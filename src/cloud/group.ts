import { useCallback, useEffect, useState } from 'react'
import { badges, type Badge, type GroupData } from '../domain/badges'
import { timeline, type Challenge, type Day } from '../domain/challenge'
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
  /** Toutes les réactions du groupe depuis le début, pour le badge « Supporter ». */
  cheers: Pick<Reaction, 'author_id' | 'target_id' | 'date'>[]
}

/** Les journées d'un membre, selon les mêmes règles que pour soi. */
export function memberDays(member: Member, today: DateKey): Day[] {
  const { startDate, trackingSince, rules, days } = member
  if (!startDate || !trackingSince || rules.baseGoal === null) return []
  return timeline({ startDate, trackingSince, rules, log: days }, today)
}

/** Les badges qu'un membre a débloqués ce jour-là, recalculés depuis ses séries. */
export function memberBadges(member: Member, board: Board, date: DateKey, today: DateKey): Badge[] {
  const { startDate, trackingSince, rules, days } = member
  if (!startDate || !trackingSince || rules.baseGoal === null) return []
  const others = board.members.filter((m) => m.id !== member.id).map((m) => ({ days: memberDays(m, today), log: m.days }))
  const cheers = board.cheers.filter((r) => r.author_id === member.id && r.target_id !== member.id).map((r) => r.date)
  return badges({ startDate, trackingSince, rules, log: days }, today, { others, cheers }).filter((b) => b.earnedOn === date)
}

/** De quoi calculer les badges de groupe. Relu quand `when` change. */
export function useGroupData(groupId: string | null | undefined, me: string | null, today: DateKey, when: string): GroupData {
  const [board, setBoard] = useState<{ groupId: string; members: Member[]; cheers: DateKey[] } | null>(null)
  useEffect(() => {
    if (!supabase || !groupId || !me) return
    const client = supabase
    const load = () => {
      if (document.visibilityState !== 'visible') return
      Promise.all([
        must(client.rpc('group_board', { gid: groupId })),
        // Toutes mes réactions aux autres, quel que soit le groupe.
        must(client.from('reactions').select('date').eq('author_id', me).neq('target_id', me)),
      ])
        .then(([members, reactions]) =>
          setBoard({ groupId, members: (members ?? []) as Member[], cheers: ((reactions ?? []) as { date: DateKey }[]).map((r) => r.date) }),
        )
        .catch(() => {})
    }
    load()
    document.addEventListener('visibilitychange', load)
    return () => document.removeEventListener('visibilitychange', load)
  }, [groupId, me, today, when])
  // Sans groupe, `board` est vide et `groupId` absent : les deux tests sont nécessaires.
  if (!me || !board || board.groupId !== groupId) return { others: [], cheers: [] }
  return {
    others: board.members.filter((m) => m.id !== me).map((m) => ({ days: memberDays(m, today), log: m.days })),
    cheers: board.cheers,
  }
}

async function fetchBoard(groupId: string, since: DateKey): Promise<Board> {
  const client = supabase!
  const [members, reactions, comments, cheers] = await Promise.all([
    must(client.rpc('group_board', { gid: groupId })),
    must(client.from('reactions').select('target_id,date,author_id,emoji').eq('group_id', groupId).gte('date', since)),
    must(client.from('comments').select('id,target_id,date,author_id,body').eq('group_id', groupId).gte('date', since).order('created_at')),
    must(client.from('reactions').select('author_id,target_id,date').eq('group_id', groupId).order('date')),
  ])
  return { members: (members ?? []) as Member[], reactions: reactions as Reaction[], comments: comments as Comment[], cheers: cheers as Board['cheers'] }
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
