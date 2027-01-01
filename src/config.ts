// Adresse et clé publique du projet Supabase. La clé « anon / publishable » est faite pour
// être publiée : la sécurité vient des règles de supabase/migrations. Ne jamais mettre ici
// la clé « service_role / secret ».
// Tant que ces valeurs sont vides, l'appli fonctionne sans compte ni groupes.
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? ''
export const SUPABASE_KEY: string = import.meta.env.VITE_SUPABASE_KEY ?? ''
/** À activer une fois le fournisseur Google configuré dans Supabase. */
export const GOOGLE_LOGIN = false
