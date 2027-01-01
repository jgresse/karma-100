import { useState, type FormEvent } from 'react'
import type { Cloud } from '../cloud/useCloud'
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
  cloud: Cloud
}

function Pseudo({ cloud }: { cloud: Cloud }) {
  // null tant qu'on n'a rien tapé : le champ suit alors le pseudo enregistré.
  const [draft, setDraft] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const name = draft?.trim()

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!name) return
    try {
      await cloud.rename(name)
      setDraft(null)
      setMessage('Pseudo modifié.')
    } catch {
      setMessage('Impossible de changer le pseudo : vérifie ta connexion.')
    }
  }

  return (
    <>
      <form className="inline" onSubmit={save}>
        <input aria-label="Pseudo" autoComplete="nickname" required maxLength={30} value={draft ?? cloud.name} onChange={(e) => { setDraft(e.target.value); setMessage('') }} />
        <button className="light" disabled={!name || name === cloud.name}>Enregistrer</button>
      </form>
      <p role="status" className="small">{message}</p>
    </>
  )
}

const PASSWORD_ERRORS: [RegExp, string][] = [
  [/invalid login/i, 'Mot de passe actuel incorrect.'],
  [/different from the old/i, 'Le nouveau mot de passe doit être différent de l’ancien.'],
  [/at least|weak/i, 'Nouveau mot de passe trop faible (6 caractères minimum).'],
  [/rate limit|too many|security purposes/i, 'Trop d’essais. Réessaie dans quelques minutes.'],
]

function Password({ cloud }: { cloud: Cloud }) {
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const close = () => {
    setOpen(false)
    setCurrent('')
    setNext('')
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMessage('')
    try {
      await cloud.changePassword(current, next)
      close()
      setMessage('Mot de passe modifié.')
    } catch (error) {
      setMessage(PASSWORD_ERRORS.find(([re]) => re.test(String(error)))?.[1] ?? 'Impossible pour le moment. Vérifie ta connexion.')
    }
    setBusy(false)
  }

  return (
    <>
      {!open ? (
        <button className="outline" onClick={() => { setOpen(true); setMessage('') }}>Changer le mot de passe</button>
      ) : (
        <form className="card" onSubmit={save}>
          {/* Indique au trousseau du téléphone quel compte mettre à jour. */}
          <input type="email" autoComplete="username" value={cloud.email} readOnly tabIndex={-1} aria-hidden="true" className="visually-hidden" />
          <input type="password" aria-label="Mot de passe actuel" placeholder="Mot de passe actuel" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
          <input type="password" aria-label="Nouveau mot de passe" placeholder="Nouveau mot de passe (6 caractères min.)" autoComplete="new-password" required minLength={6} value={next} onChange={(e) => setNext(e.target.value)} />
          <div className="two">
            <button type="button" className="outline" onClick={close}>Annuler</button>
            <button className="light" disabled={busy}>Valider</button>
          </div>
        </form>
      )}
      <p role="status" className="small">{message}</p>
    </>
  )
}

export function Settings({ data, challenge, update, cloud }: Props) {
  const [message, setMessage] = useState('')
  const { rules } = challenge

  // Dans un groupe, les règles sont celles du groupe : seul son créateur les change.
  const group = cloud.groups.find((g) => g.id === challenge.groupId)
  const locked = Boolean(challenge.groupId) && (!group || group.owner_id !== cloud.userId)

  const setRule = (key: keyof Rules, value: number) => {
    if (group) {
      cloud.setGroupRules(group.id, { ...rules, [key]: value }).catch(() => setMessage('Impossible de changer la règle : vérifie ta connexion.'))
    } else {
      update((d) =>
        d.challenge
          ? { ...d, challenge: { ...d.challenge, rules: { ...d.challenge.rules, [key]: value } }, challengeDirty: true }
          : d,
      )
    }
  }

  const exportData = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'karma-100.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }

  const importData = async (file: File) => {
    const next = parseData(await file.text())
    if (!next?.challenge) return setMessage("Ce fichier n'est pas une sauvegarde Karma 100.")
    if (!confirm('Remplacer tes données actuelles par cette sauvegarde ?')) return
    // La sauvegarde reste rattachée au compte actuel.
    update((d) => ({ ...next, owner: d.owner, removed: [], dirtyModes: [], challengeDirty: true }))
    setMessage('Sauvegarde restaurée.')
  }

  return (
    <div className="screen">
      <h1>RÉGLAGES</h1>
      <p className="muted small">Jour 1 : {formatDay(challenge.startDate)}</p>

      <h2 className="label">{group ? `Règles du groupe ${group.name}` : 'Règles'}</h2>
      <section className="card">
        {FIELDS.map((f) => (
          <div key={f.key} className="stepper">
            <span>{f.label}</span>
            <button aria-label={`Diminuer : ${f.label}`} disabled={locked || rules[f.key] <= f.min} onClick={() => setRule(f.key, Math.max(f.min, rules[f.key] - f.step))}>−</button>
            <b>{rules[f.key]}</b>
            <button aria-label={`Augmenter : ${f.label}`} disabled={locked || rules[f.key] >= f.max} onClick={() => setRule(f.key, Math.min(f.max, rules[f.key] + f.step))}>+</button>
          </div>
        ))}
        <p className="muted small">
          3 jours loupés de suite : {rules.baseGoal + 3 * rules.penalty} pompes à la reprise. Un changement recalcule aussi les jours passés.
          {locked && ' Seul le créateur du groupe peut les changer.'}
        </p>
      </section>

      {cloud.userId && (
        <>
          <h2 className="label">Compte</h2>
          <Pseudo cloud={cloud} />
          <p className="muted small">
            {cloud.state === 'syncing' ? 'Synchronisation…' : cloud.state === 'error' ? 'En attente de connexion' : 'Synchronisé'}
          </p>
          <Password cloud={cloud} />
          <button className="outline" onClick={() => void cloud.signOut()}>Se déconnecter</button>
        </>
      )}

      <h2 className="label">Sauvegarde</h2>
      <p className="muted small">
        {cloud.userId ? 'Tes pompes sont aussi enregistrées sur ton compte.' : 'Tes pompes restent uniquement sur ce téléphone.'}
      </p>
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
        onClick={() =>
          confirm('Effacer toutes tes pompes et recommencer ? Tes groupes sont conservés.') &&
          cloud.reset().catch(() => setMessage('Impossible d’effacer : vérifie ta connexion.'))
        }
      >
        Effacer et recommencer
      </button>
    </div>
  )
}
