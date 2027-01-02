import { describe, expect, it } from 'vitest'
import { DEFAULT_RULES, type Challenge } from '../domain/challenge'
import type { AppData } from '../store'
import { reconcile, settle, type Remote } from './sync'

const serie = (id: string, reps = 25) => ({ id, reps, at: `2027-01-01T10:00:0${id.length}Z` })
const challenge = (over: Partial<Challenge> = {}): Challenge => ({
  startDate: '2027-01-01', trackingSince: '2027-01-01', rules: DEFAULT_RULES, log: {}, ...over,
})
const data = (over: Partial<AppData> = {}): AppData => ({ version: 1, sound: true, challenge: challenge(), ...over })
const remote = (over: Partial<Remote> = {}): Remote => ({ name: 'Ana', challenge: null, days: {}, deleted: [], ...over })
const day = (...ids: string[]) => ({ '2027-01-01': { series: ids.map((i) => serie(i)), mode: null } })
const ids = (d: AppData) => d.challenge!.log['2027-01-01']!.series.map((s) => s.id)

describe('synchronisation', () => {
  it('envoie les données de la V1 à la première connexion', () => {
    const local = data({ challenge: challenge({ log: { '2027-01-01': { series: [serie('a')] } } }) })
    const { data: next, upload } = reconcile(local, remote(), 'u1')
    expect(next.owner).toBe('u1')
    expect(upload.series.map((s) => s.id)).toEqual(['a'])
    expect(upload.challenge?.startDate).toBe('2027-01-01')
  })

  it('reprend le Jour 1 du compte sur un nouveau téléphone et additionne les séries', () => {
    const server = remote({ challenge: challenge({ startDate: '2026-12-20', trackingSince: '2026-12-20' }), days: day('bb') })
    const local = data({ challenge: challenge({ log: { '2027-01-01': { series: [serie('a')] } } }), challengeDirty: true })
    const { data: next } = reconcile(local, server, 'u1')
    expect(next.challenge!.startDate).toBe('2026-12-20')
    expect(ids(next)).toEqual(['a', 'bb'])
  })

  it('propage les annulations dans les deux sens', () => {
    const local = data({ owner: 'u1', removed: ['a'], challenge: challenge({ log: { '2027-01-01': { series: [serie('bb')] } } }) })
    const server = remote({ challenge: challenge(), days: day('a'), deleted: ['bb'] })
    const { data: next, upload } = reconcile(local, server, 'u1')
    expect(ids(next)).toEqual([])
    expect(upload.removed).toEqual(['a'])
    expect(upload.series).toEqual([])
  })

  it('envoie le passage sur les genoux d’une série déjà connue', () => {
    const local = data({ owner: 'u1', dirtySeries: ['a'], challenge: challenge({ log: { '2027-01-01': { series: [{ ...serie('a'), knees: true }] } } }) })
    const server = remote({ challenge: challenge(), days: day('a') })
    const { upload } = reconcile(local, server, 'u1')
    expect(upload.series).toMatchObject([{ id: 'a', knees: true }])
    expect(settle(local, local, server, 'u1', upload)).toMatchObject({ dirtySeries: [] })
  })

  it('reçoit le passage sur les genoux fait sur un autre appareil', () => {
    const local = data({ owner: 'u1', challenge: challenge({ log: { '2027-01-01': { series: [serie('a')] } } }) })
    const server = remote({ challenge: challenge(), days: { '2027-01-01': { series: [{ ...serie('a'), knees: true }], mode: null } } })
    const { data: next, upload } = reconcile(local, server, 'u1')
    expect(next.challenge!.log['2027-01-01']!.series[0]!.knees).toBe(true)
    expect(upload.series).toEqual([])
  })

  it('n’envoie jamais les données d’un autre compte', () => {
    const local = data({ owner: 'u1', challenge: challenge({ log: { '2027-01-01': { series: [serie('a')] } } }) })
    const { data: next, upload } = reconcile(local, remote(), 'u2')
    expect(next.challenge).toBeNull()
    expect(upload.series).toEqual([])
  })

  it('suit un effacement fait sur un autre appareil', () => {
    expect(reconcile(data({ owner: 'u1' }), remote(), 'u1').data.challenge).toBeNull()
  })

  it('garde ce qui a été saisi pendant l’envoi', () => {
    const sent = data({ owner: 'u1', challenge: challenge({ log: { '2027-01-01': { series: [serie('a')] } } }) })
    const server = remote({ challenge: challenge() })
    const { upload } = reconcile(sent, server, 'u1')
    const current = data({ owner: 'u1', removed: ['a'], challenge: challenge({ log: { '2027-01-01': { series: [serie('bb')] } } }) })
    const next = settle(current, sent, server, 'u1', upload)
    expect(ids(next)).toEqual(['bb'])
    expect(next.removed).toEqual(['a'])
  })
})
