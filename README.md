# Fleuris

Appli mobile (Android d'abord, iPhone ensuite) : on photographie une plante ou un arbre, l'appli donne son nom en français, son nom latin, sa famille et un indice de confiance. Historique des identifications sur le téléphone.

## Architecture

```
Appli Expo (React Native)  ──photo──▶  Worker Cloudflare (worker/)  ──▶  API Pl@ntNet
                                       garde la clé PLANTNET_API_KEY
```

- `App.tsx`, `src/` : l'appli (écran unique : choix de l'organe, photo ou galerie, résultats, historique).
- `worker/` : relais Cloudflare. `POST /identify` (multipart, champ `image`, champ optionnel `organ` = auto|leaf|flower|fruit|bark), `GET /health`.
- Reconnaissance : [Pl@ntNet](https://my.plantnet.org), offre gratuite 500 identifications/jour.

## Mise en route

1. Créer une clé gratuite sur https://my.plantnet.org (compte → API key).
2. Dans GitHub, *Settings → Secrets and variables → Actions*, ajouter :
   - `CLOUDFLARE_API_TOKEN` (modèle « Edit Cloudflare Workers ») et `CLOUDFLARE_ACCOUNT_ID` ;
   - `PLANTNET_API_KEY` ;
   - optionnel `APP_TOKEN` (une chaîne aléatoire, partagée entre l'appli et le relais) ;
   - variable optionnelle `API_URL` si le Worker n'est pas sur `https://fleuris.abdenour-amroun.workers.dev`.
3. Lancer le workflow « Relais Cloudflare (Worker) » puis « Build APK Android ».
4. Télécharger `Fleuris.apk` depuis la dernière release et l'installer sur le téléphone.

Le déploiement du Worker peut aussi se faire à la main : `cd worker && npx wrangler deploy && npx wrangler secret put PLANTNET_API_KEY`.

## Développement

```bash
npm install
npx tsc --noEmit              # types de l'appli
npx expo start                # appli de dev (Expo Go ou build de dev)
cd worker && npm install && npm test && npm run typecheck
```

Les dossiers `android/` et `ios/` sont générés par `npx expo prebuild` et ne sont pas versionnés.

## Signature de l'APK

L'APK est signé avec la clé de debug fournie par le gabarit Expo : suffisant pour installer et mettre à jour l'appli à la main. Avant une publication sur le Play Store, passer à une clé de signature dédiée.
