# Karma 100 : plan de développement

Appli web installable (PWA), iPhone et Android, en services gratuits.
Maquettes : https://claude.ai/artifact/RbsvwN4i9D1m14Ea2epimq

## Règles retenues
- 100 pompes par jour pendant 90 jours, chacun son Jour 1.
- Objectif = 100 + 10 par jour loupé consécutif ; retour à 100 après un jour réussi. Réglable.
- Un objectif (majoré) non atteint compte comme un jour loupé. Pas de plafond.
- Les jours loupés ne prolongent pas les 90 jours.
- La veille reste modifiable jusqu'à midi.
- Les jours d'avant la première utilisation de l'appli ne sont jamais pénalisés.
- `-s` si les séries sont espacées de 15 minutes au plus, sinon `-d` ; corrigeable.

## Étapes
- [x] **1. Utilisable seul** : Jour 1, saisie des séries, objectif et pénalités, message du jour.
- [x] **1 bis. Avancé depuis la suite** : compteur au nez, calendrier et graphique, hors ligne, export/import.
- [ ] **2. Comptes et synchronisation** : Supabase, connexion Google, reprise des données locales.
- [ ] **3. Groupes** : plusieurs groupes, invitation, règles par groupe, fil, emojis, commentaires.
- [ ] **4. Rappel du soir** : notifications web.
- [ ] **5. Stats, classement et badges** : tels que sur les maquettes.

## À vérifier sur de vrais téléphones
- Compteur : le toucher au nez, le bip, l'écran qui reste allumé.
- Ajout à l'écran d'accueil sur iPhone, puis réouverture hors ligne.
- Dès l'étape 2 : la connexion Google depuis l'appli installée.

## Choix techniques
- React, TypeScript, Vite, `vite-plugin-pwa`.
- Règles dans `src/domain/` (fonctions pures, testées).
- V1 : données dans le stockage local (`src/store.ts`), à synchroniser à l'étape 2.
- Supabase : isolation des groupes par Row Level Security.
- Hébergement : GitHub Pages (dépôt public), déployé par GitHub Actions.
