# Karma 100

100 pompes par jour pendant 90 jours. Voir [PLAN.md](PLAN.md) et les [maquettes](maquettes/).

## Développer
Node 22 ou plus récent.

    npm install
    npm run dev      # serveur local
    npm test         # tests des règles
    npm run build    # version de production dans dist/

## Mettre en ligne (Cloudflare Pages, gratuit)
1. Cloudflare > Workers & Pages > créer une application Pages > connecter ce dépôt.
2. Commande de build : `npm run build`. Dossier de sortie : `dist`.
3. Ouvrir l'adresse obtenue sur le téléphone.

## Installer sur le téléphone
- iPhone (Safari) : Partager > « Sur l'écran d'accueil ».
- Android (Chrome) : menu > « Installer l'application ».

Dans cette V1, les données restent sur le téléphone.
Installer l'appli avant de commencer à saisir, et exporter une sauvegarde de temps en temps (Réglages).
