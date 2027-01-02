// Configure le projet Supabase depuis GitHub Actions : tables, règles d'accès, inscription.
// Les journaux de ce dépôt sont publics : ne jamais y écrire une réponse complète de l'API.
import { readFileSync } from 'node:fs'

const token = process.env.SUPABASE_ACCESS_TOKEN
const api = process.env.SUPABASE_API ?? 'https://api.supabase.com'
const site = 'https://jgresse.github.io/karma-100/'
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const ref = read('../src/config.ts').match(/https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1]

function stop(message) {
  console.error(message)
  process.exit(1)
}

if (!token) stop('Le secret SUPABASE_ACCESS_TOKEN est absent (Settings > Secrets and variables > Actions).')
if (!ref) stop('Adresse du projet introuvable dans src/config.ts.')

async function call(step, method, path, body) {
  const res = await fetch(`${api}/v1/projects/${ref}/${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) stop(`${step} : échec (${res.status}) ${String(data?.message ?? '').slice(0, 500)}`)
  return data
}

const sql = (step, query) => call(step, 'POST', 'database/query', { query })

const [before] = await sql('Lecture de la base', "select to_regclass('public.profiles') is not null as applied")
if (before.applied) {
  console.log('Base : déjà en place, rien à créer.')
} else {
  // Envoyé en une fois : Postgres annule tout si une instruction échoue.
  await sql('Création de la base', read('./migrations/20270101000000_init.sql'))
  console.log('Base : tables et règles d’accès créées.')
}

// Les migrations suivantes sont rejouables : on les applique à chaque fois.
await sql('Suppression de groupe', read('./migrations/20270101000001_delete_group.sql'))
console.log('Base : suppression de groupe autorisée à son créateur.')
await sql('Modification des commentaires', read('./migrations/20270101000002_edit_comment.sql'))
console.log('Base : modification de commentaire autorisée à son auteur.')
await sql('Pompes sur les genoux', read('./migrations/20270101000003_knees.sql'))
console.log('Base : séries « sur les genoux » enregistrables.')

const [check] = await sql(
  'Vérification',
  "select count(*)::int as tables, count(*) filter (where rowsecurity)::int as protected from pg_tables where schemaname = 'public' and tablename in ('profiles','groups','members','challenges','series','day_modes','reactions','comments')",
)
if (check.tables !== 8 || check.protected !== 8) stop(`Vérification : ${check.tables} tables sur 8, ${check.protected} protégées.`)
console.log('Vérification : 8 tables, toutes protégées.')

await call('Réglage de l’inscription', 'PATCH', 'config/auth', {
  mailer_autoconfirm: true,
  site_url: site,
  uri_allow_list: site,
})
console.log('Inscription : sans confirmation par e-mail, adresse du site déclarée.')
