// Supprime les comptes créés par un test (adresses « k100-e2e-… ») et tout ce qui en dépend.
// Ne journalise que des nombres : les journaux du dépôt sont publics.
import { readFileSync } from 'node:fs'

const token = process.env.SUPABASE_ACCESS_TOKEN
const ref = readFileSync(new URL('../src/config.ts', import.meta.url), 'utf8').match(/https:\/\/([a-z0-9]+)\.supabase\.co/)[1]

async function sql(query) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ query }),
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    console.error(`Échec (${res.status}) ${String(data?.message ?? '').slice(0, 300)}`)
    process.exit(1)
  }
  return data
}

const test = "email like 'k100-e2e-%@example.com'"
const [gone] = await sql(`with d as (delete from auth.users where ${test} returning 1) select count(*)::int as n from d`)
const [left] = await sql(
  `select (select count(*) from auth.users where ${test})::int as accounts,
          (select count(*) from public.groups where name like 'ZZ test %')::int as groups`,
)
console.log(`Nettoyage : ${gone.n} comptes de test supprimés, restent ${left.accounts} compte(s) et ${left.groups} groupe(s) de test.`)
if (left.accounts || left.groups) process.exit(1)
