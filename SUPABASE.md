# Activer les comptes et les groupes

1. https://supabase.com > New project (région en Europe).
2. SQL Editor : coller tout `supabase/migrations/20270101000000_init.sql`, puis Run.
3. Authentication > Sign In / Providers > Email : désactiver « Confirm email ».
4. Authentication > URL Configuration > Site URL : `https://jgresse.github.io/karma-100/`.
5. Renseigner dans `src/config.ts` l'adresse du projet et la clé **publishable** (ou « anon »).
   Jamais la clé « secret » ni « service_role ».

Sans confirmation d'e-mail, n'importe qui peut créer un compte, mais un compte ne voit
que les groupes dont il a le code d'invitation. Le mot de passe oublié n'est pas encore géré.

Tester les règles d'accès sur un Postgres local : `supabase/tests/run.sh`.
