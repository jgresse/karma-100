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
- [x] **1. Utilisable seul** : Jour 1, saisie des séries, objectif et pénalités.
- [x] **1 bis. Avancé depuis la suite** : compteur au nez, calendrier et graphique, hors ligne, export/import.
- [x] **2. Comptes et synchronisation** : e-mail et mot de passe, reprise des données locales.
- [x] **3. Groupes** : plusieurs groupes, invitation, règles par groupe, journées, emojis, commentaires.
- [x] **Activer 2 et 3** : projet Supabase configuré ([SUPABASE.md](SUPABASE.md)). Connexion Google et mot de passe oublié plus tard.
- [ ] **4. Rappel du soir** : notifications web.
- [x] **5a. Badges** : ceux des maquettes et 9 ajoutés ensuite (« Personne derrière » retiré), l'écran « Badge débloqué » et son partage au groupe.
- [x] **5b. Stats et Trophées** : trois onglets de stats, classement du groupe et badges.

## À vérifier sur de vrais téléphones
- Compteur : le toucher au nez, le bip, l'écran qui reste allumé.
- Ajout à l'écran d'accueil sur iPhone, puis réouverture hors ligne.
- La création de compte et la synchronisation entre deux téléphones.

## Choix techniques
- React, TypeScript, Vite, `vite-plugin-pwa`.
- Règles dans `src/domain/` (fonctions pures, testées).
- Données d'abord sur le téléphone (`src/store.ts`), synchronisées avec le compte (`src/cloud/`).
- Supabase : isolation des groupes par Row Level Security.
- Hébergement : GitHub Pages (dépôt public), déployé par GitHub Actions.
