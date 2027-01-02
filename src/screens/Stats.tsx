import { useState } from 'react'
import type { Cloud } from '../cloud/useCloud'
import { records, timeline, type Challenge, type Day } from '../domain/challenge'
import { addDays, formatDay, type DateKey } from '../domain/dates'
import { bestSoFar, ranked, seriesStats, standing, successRate, type Player } from '../domain/stats'
import { Bars, BLUE, GREY, KNEE, Legend, ORANGE, Split, Tiles } from './Charts'
import { Crew } from './Crew'

const TABS = [
  { id: 'series', label: 'Mes séries' },
  { id: 'progress', label: 'Progression' },
  { id: 'group', label: 'Groupe' },
] as const

const LABEL = { done: 'réussi', missed: 'raté', pending: 'en cours', untracked: "avant l'appli" }

const describe = (d: Day) => `Jour ${d.number}, ${formatDay(d.date)} : ${d.total} / ${d.goal} · ${LABEL[d.status]}`

const number = (n: number) => n.toLocaleString('fr-FR')
const plural = (n: number, word: string) => `${number(n)} ${word}${n > 1 ? 's' : ''}`
const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0)

interface Props {
  challenge: Challenge
  today: DateKey
  cloud: Cloud
  onGroup: () => void
}

export function Stats({ challenge, today, cloud, onGroup }: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('series')
  const days = timeline(challenge, today)

  return (
    <div className="screen">
      <h1>STATS</h1>
      <div className="segmented" role="group" aria-label="Statistiques">
        {TABS.map((t) => (
          <button key={t.id} aria-pressed={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>
      {tab === 'series' && <MySeries days={days} log={challenge.log} />}
      {tab === 'progress' && <MyProgress challenge={challenge} days={days} />}
      {tab === 'group' && (
        <Crew cloud={cloud} challenge={challenge} today={today} onGroup={onGroup}>
          {(players) => <GroupStats players={players} today={today} />}
        </Crew>
      )}
    </div>
  )
}

function MySeries({ days, log }: { days: Day[]; log: Challenge['log'] }) {
  const s = seriesStats(days, log)
  const peak = Math.max(1, ...s.sizes.map((x) => x.classic + x.knees))
  const modeDays = s.sessions + s.spread
  const pumps = s.classic + s.knees

  if (!s.count) return <p className="muted">Ajoute ta première série : tes stats apparaîtront ici.</p>

  return (
    <>
      <Tiles items={[[number(s.count), s.count > 1 ? 'séries' : 'série'], [s.average, 'pompes par série'], [s.best, 'meilleure série']]} />
      <section className="card">
        <div className="card-head"><h2>Taille de tes séries</h2><span className="muted small">nombre de séries</span></div>
        <ul className="histogram">
          {s.sizes.map((x) => (
            <li key={x.label} aria-label={`${x.label} pompes : ${plural(x.classic + x.knees, 'série')}${x.knees ? `, dont ${x.knees} sur les genoux` : ''}`}>
              <strong aria-hidden="true">{x.classic + x.knees}</strong>
              {x.knees > 0 && <span style={{ height: `${(x.knees / peak) * 96}px`, background: KNEE }} />}
              {x.classic > 0 && <span style={{ height: `${(x.classic / peak) * 96}px`, background: ORANGE }} />}
              <span className="tick" aria-hidden="true">{x.label}</span>
            </li>
          ))}
        </ul>
        <Legend items={[{ label: 'Classiques', color: ORANGE }, { label: 'Genoux', color: KNEE }]} />
      </section>
      <section className="card">
        <div className="card-head"><h2>Quand tu pompes</h2><span className="muted small">nombre de séries</span></div>
        <Bars rows={s.moments.map((m) => ({ label: m.label, value: m.count }))} />
      </section>
      <section className="card">
        <h2>En une session ou sur la journée</h2>
        <Split
          parts={[
            { value: s.sessions, color: BLUE, label: `⚡ 1 session : ${plural(s.sessions, 'jour')} (${percent(s.sessions, modeDays)} %)` },
            { value: s.spread, color: ORANGE, label: `🕒 Journée : ${plural(s.spread, 'jour')} (${percent(s.spread, modeDays)} %)` },
          ]}
        />
      </section>
      <section className="card">
        <h2>Classiques ou genoux</h2>
        <Split
          parts={[
            { value: s.classic, color: ORANGE, label: plural(s.classic, 'classique') },
            { value: s.knees, color: KNEE, label: `${number(s.knees)} sur les genoux (${percent(s.knees, pumps)} %)` },
          ]}
        />
      </section>
    </>
  )
}

function MyProgress({ challenge, days }: { challenge: Challenge; days: Day[] }) {
  const stats = records(days, challenge.log)
  const done = days.filter((d) => d.status === 'done').length
  const missed = days.filter((d) => d.status === 'missed').length
  const recent = days.slice(-12)
  const [picked, setPicked] = useState<DateKey | null>(null)
  const shown = recent.find((d) => d.date === picked) ?? recent.at(-1)
  const max = Math.max(challenge.rules.baseGoal, ...recent.map((d) => Math.max(d.total, d.goal)))

  return (
    <>
      <Tiles items={[[stats.streak, 'jours de suite'], [number(stats.total), 'pompes'], [done, done > 1 ? 'jours réussis' : 'jour réussi']]} />

      {shown && (
        <section className="card">
          <div className="card-head"><h2>Pompes par jour</h2><span className="muted small">touche une barre</span></div>
          <p className="muted small">{describe(shown)}</p>
          <div className="chart">
            {recent.map((d) => (
              <button key={d.date} aria-label={describe(d)} aria-pressed={d === shown} onClick={() => setPicked(d.date)}>
                <span className="plot">
                  <span className={`column ${d.status}`} style={{ height: `${(d.total / max) * 100}%` }} />
                  <span className="target" style={{ bottom: `${(d.goal / max) * 100}%` }} />
                </span>
                <span className="tick">{d.number}</span>
              </button>
            ))}
          </div>
          <p className="muted small">Le trait marque l'objectif du jour.</p>
        </section>
      )}

      <section className="card">
        <div className="card-head">
          <h2>Tes {challenge.rules.days} jours</h2>
          <span className="muted small">{plural(done, 'réussi')}, {plural(missed, 'raté')}</span>
        </div>
        <ol className="calendar">
          {Array.from({ length: challenge.rules.days }, (_, i) => {
            const date = addDays(challenge.startDate, i)
            const day = days[i]
            return (
              <li key={date} className={day?.status ?? 'future'} aria-label={day ? describe(day) : `Jour ${i + 1}, à venir`}>
                {day?.status === 'missed' ? '×' : i + 1}
              </li>
            )
          })}
        </ol>
        <p className="muted small">Plein : réussi. × : raté. Pointillés : en cours. Rayé : avant l'appli.</p>
      </section>

      <Curve points={bestSoFar(days, challenge.log)} />
    </>
  )
}

/** La meilleure série classique, jour après jour, face aux 100. */
function Curve({ points }: { points: number[] }) {
  const best = points.at(-1) ?? 0
  const top = Math.max(100, best)
  const x = (i: number) => (points.length > 1 ? 6 + (i / (points.length - 1)) * 297 : 303)
  const y = (v: number) => 108 - (v / top) * 100

  return (
    <section className="card">
      <div className="card-head"><h2>Vers les 100 d'affilée</h2><span className="muted small">record : {best}</span></div>
      <svg className="curve" viewBox="0 0 318 116" role="img" aria-label={`Meilleure série classique : ${best}, objectif 100`}>
        <path d={`M0 ${y(100)}H318`} stroke="#c9ccd1" strokeDasharray="5 4" />
        <text x="318" y={y(100) + 14} textAnchor="end" fontSize="11" fill="#a7abb1">objectif 100</text>
        <path d="M0 110H318" stroke="#33373d" />
        {best > 0 && (
          <>
            <polyline points={points.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={ORANGE} strokeWidth="2.5" strokeLinejoin="round" />
            <circle cx={x(points.length - 1)} cy={y(best)} r="5" fill={ORANGE} stroke="#1b1d20" strokeWidth="2" />
            <text x="296" y={Math.max(30, y(best) - 6)} textAnchor="end" fontSize="13" fontWeight="700" fill="#f4f2ee">{best}</text>
          </>
        )}
      </svg>
      <p className="muted small">Séries classiques seulement.</p>
    </section>
  )
}

const DAY_STATE = { done: 'réussi', missed: 'raté', pending: 'en cours' } as const

/** « L 28 » : initiale du jour et quantième. */
function shortDay(date: DateKey): string {
  const d = new Date(`${date}T12:00:00`)
  return `${'DLMMJVS'[d.getDay()]} ${d.getDate()}`
}

function GroupStats({ players, today }: { players: Player[]; today: DateKey }) {
  const totals = ranked(players.map((p) => ({ ...p, total: standing(p).total })), (p) => p.total)
  const sum = totals.reduce((n, p) => n + p.total, 0)
  const rate = successRate(players)
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))

  return (
    <>
      <Tiles items={[[number(sum), 'pompes du groupe'], [rate === null ? '–' : `${rate} %`, 'des jours réussis']]} />
      <section className="card">
        <div className="card-head"><h2>Total cumulé</h2><span className="muted small">pompes</span></div>
        <Bars rows={totals.map((p) => ({ label: p.name, value: p.total, color: p.me ? ORANGE : GREY }))} />
      </section>
      <section className="card">
        <h2>Les 7 derniers jours</h2>
        <table className="week">
          <thead>
            <tr>
              <td />
              {week.map((d) => <th key={d} scope="col">{shortDay(d)}</th>)}
            </tr>
          </thead>
          <tbody>
            {players.map((p) => (
              <tr key={p.id}>
                <th scope="row">{p.name}</th>
                {week.map((date) => {
                  const day = p.days.find((d) => d.date === date)
                  // Avant le Jour 1 ou avant l'appli : rien à montrer.
                  const state = day && day.status !== 'untracked' ? day.status : null
                  return (
                    <td key={date}>
                      {state ? (
                        <span className={`mark ${state}`} role="img" aria-label={DAY_STATE[state]}>
                          {state === 'done' ? '✓' : state === 'missed' ? '×' : ''}
                        </span>
                      ) : (
                        <span className="muted" role="img" aria-label="pas de challenge">–</span>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <Legend items={[{ label: 'Réussi', color: '#e8601f' }, { label: 'Raté', mark: 'missed' }, { label: 'En cours', mark: 'pending' }]} />
      </section>
    </>
  )
}
