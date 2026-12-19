# Fleuris : conception (19/12/2026)

## Objectif
Identifier une plante ou un arbre à partir d'une photo prise avec le téléphone et afficher son nom.

## Périmètre
- Inclus : photo ou galerie, choix de l'organe (auto, feuille, fleur, fruit, écorce), 3 espèces les plus probables avec nom français, nom latin, famille, confiance, lien Wikipédia ; historique local (50 dernières).
- Exclu pour l'instant : comptes utilisateurs, synchronisation, mode hors ligne, publication sur les stores, iPhone.

## Conception
- Appli Expo (React Native), Android d'abord ; même code pour iPhone plus tard.
- Photo redimensionnée à 1280 px (taille utilisée par Pl@ntNet) avant envoi ; vignette 160 px en base64 pour l'historique (AsyncStorage).
- Relais Cloudflare Worker : la clé Pl@ntNet n'est jamais dans l'APK. Jeton `APP_TOKEN` optionnel pour limiter les appels au relais.
- APK construit par GitHub Actions et publié en release `v1.0.<run>`.

## Gestion des erreurs
- Pas de plante reconnue (404 Pl@ntNet) : message « aucune plante reconnue » avec conseils.
- Quota du jour atteint (429) : message dédié.
- Réseau, clé refusée, autre erreur : message clair, retour à l'accueil.
- Permissions refusées : alerte avec lien vers les réglages.

## Vérification
- Tests unitaires du Worker (`worker/test`) : simplification de la réponse, relais, erreurs, jeton.
- Types de l'appli et du Worker ; bundle Android (`expo export`) ; build APK en CI.

## Décisions
- Pl@ntNet plutôt que Plant.id : gratuit jusqu'à 500/jour, bon sur la flore européenne, noms français.
- Expo plutôt que Kotlin natif : iPhone ensuite sans réécriture.
