import { useState, type FormEvent } from 'react'
import { supabase } from '../cloud/client'
import { GOOGLE_LOGIN } from '../config'

const MESSAGES: [RegExp, string][] = [
  [/invalid login/i, 'E-mail ou mot de passe incorrect.'],
  [/already registered/i, 'Un compte existe déjà avec cet e-mail.'],
  [/at least/i, 'Mot de passe trop court (6 caractères minimum).'],
  [/not confirmed/i, "Confirme d'abord ton e-mail avec le lien reçu."],
  [/rate limit|too many/i, 'Trop d’essais. Réessaie dans quelques minutes.'],
  [/fetch|network/i, 'Pas de connexion.'],
]

const here = () => window.location.origin + import.meta.env.BASE_URL

export function AuthForm({ initial = 'signup' }: { initial?: 'signup' | 'signin' }) {
  const [mode, setMode] = useState(initial)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  if (!supabase) return null
  const client = supabase

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMessage('')
    const { data, error } =
      mode === 'signup'
        ? await client.auth.signUp({ email, password, options: { data: { name: name.trim() }, emailRedirectTo: here() } })
        : await client.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (error) setMessage(MESSAGES.find(([re]) => re.test(error.message))?.[1] ?? error.message)
    else if (!data.session) setMessage('Compte créé. Confirme ton e-mail avec le lien reçu, puis connecte-toi.')
  }

  return (
    <form className="auth" onSubmit={submit}>
      <div className="segmented">
        <button type="button" aria-pressed={mode === 'signup'} onClick={() => setMode('signup')}>Créer un compte</button>
        <button type="button" aria-pressed={mode === 'signin'} onClick={() => setMode('signin')}>J'ai un compte</button>
      </div>
      {mode === 'signup' && (
        <input aria-label="Prénom ou pseudo" placeholder="Prénom ou pseudo" autoComplete="nickname" required maxLength={30} pattern=".*\S.*" value={name} onChange={(e) => setName(e.target.value)} />
      )}
      <input aria-label="E-mail" placeholder="E-mail" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      <input aria-label="Mot de passe" placeholder="Mot de passe" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
      <button className="primary" disabled={busy}>{mode === 'signup' ? "C'EST PARTI" : 'SE CONNECTER'}</button>
      {GOOGLE_LOGIN && (
        <button type="button" className="outline" onClick={() => client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: here() } })}>
          Continuer avec Google
        </button>
      )}
      <p role="status" className="small">{message}</p>
    </form>
  )
}
