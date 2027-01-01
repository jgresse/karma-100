import { createClient } from '@supabase/supabase-js'
import { SUPABASE_KEY, SUPABASE_URL } from '../config'

/** null tant qu'aucun projet Supabase n'est configuré. */
export const supabase = SUPABASE_URL && SUPABASE_KEY ? createClient(SUPABASE_URL, SUPABASE_KEY) : null
export type Client = NonNullable<typeof supabase>

/** Transforme une réponse Supabase en valeur ou en exception. */
export async function must<T>(request: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await request
  if (error) throw new Error(error.message)
  return data
}
