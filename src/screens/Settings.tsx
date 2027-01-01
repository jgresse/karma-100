import { useState } from 'react'
import type { Challenge, Rules } from '../domain/challenge'
import { formatDay } from '../domain/dates'
import { parseData, type AppData } from '../store'

const FIELDS: { key: keyof Rules; label: string; step: number; min: number; max: number }[] = [
  { key: 'baseGoal', label: 'Pompes par jour', step: 10, min: 10, max: 500 },
  { key: 'days', label: 'Durée (jours)', step: 10, min: 10, max: 360 },
  { key: 'penalty', label: 'Pénalité par jour loupé', step: 5, min: 0, max: 100 },
]

interface Props {
  data: AppData
  challenge: Challenge
  update: (change: (d: AppData) => AppData) => void
}

export function Settings({ data, challenge, update }: Props) {
  const [message, setMessage] = useState('')
  const { rules } = challenge

  const setRule = (key: keyof Rules, value: number) =>
    update((d) => (d.challenge ? { ...d, challenge: { ...d.challenge, rules: { ...d.challenge.rules, [key]: value } } } : d))

  const exportData = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'push-ups-club.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }

  const importData = async (file: File) => {
    const next = parseData(await file.text())
    if (!next?.challenge) return setMessage("Ce fichier n'est pas une sauvegarde Push-Ups Club.")
    if (!confirm('Remplacer tes données actuelles par cette sauvegarde ?')) return
    update(() => next)
    setMessage('Sauvegarde restaurée.')
  }

  return (
    <div className="screen">
      <h1>RÉGLAGES</h1>
      <p className="muted small">Jour 1 : {formatDay(challenge.startDate)}</p>

      <h2 className="label">Règles</h2>
      <section className="card">
        {FIELDS.map((f) => (
          <div key={f.key} className="stepper">
            <span>{f.label}</span>
            <button aria-label={`Diminuer : ${f.label}`} disabled={rules[f.key] <= f.min} onClick={() => setRule(f.key, Math.max(f.min, rules[f.key] - f.step))}>−</button>
            <b>{rules[f.key]}</b>
            <button aria-label={`Augmenter : ${f.label}`} disabled={rules[f.key] >= f.max} onClick={() => setRule(f.key, Math.min(f.max, rules[f.key] + f.step))}>+</button>
          </div>
        ))}
        <p className="muted small">
          3 jours loupés de suite : {rules.baseGoal + 3 * rules.penalty} pompes à la reprise. Un changement recalcule aussi les jours passés.
        </p>
      </section>

      <h2 className="label">Sauvegarde</h2>
      <p className="muted small">Pour l'instant, tes pompes restent uniquement sur ce téléphone.</p>
      <div className="two">
        <button className="outline" onClick={exportData}>Exporter</button>
        <label className="outline">
          Importer
          <input
            type="file"
            accept="application/json,.json"
            className="visually-hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) void importData(file)
            }}
          />
        </label>
      </div>
      <p role="status" className="small">{message}</p>

      <button
        className="text danger"
        onClick={() => confirm('Effacer toutes tes pompes et recommencer ?') && update((d) => ({ ...d, challenge: null }))}
      >
        Effacer et recommencer
      </button>
    </div>
  )
}
