# Suivi 12 semaines

Application de suivi quotidien, en français, installable sur téléphone et utilisable hors connexion.

## Lancer sur l'ordinateur

Il faut Node.js 22 ou plus.

- `npm install` : installe les bibliothèques (la première fois).
- `npm run dev` : ouvre l'app en mode développement.
- `npm test` : vérifie les calculs du plan et la sauvegarde.
- `npm run build` : prépare la version à mettre en ligne, dans `dist/`.

## Modifier le plan

Tout vient de `src/data/plan.json` : menus, courses, séances, routines. Modifie ce fichier, puis lance `npm test` et `npm run build`.
Garde l'ordre des étapes, des articles et des lignes d'`echanges` : les cases déjà cochées et les échanges proposés s'appuient dessus.

## Sauvegarder mes données

Les données restent dans le navigateur du téléphone, jamais dans ce dossier.
Dans l'app : **Réglages**, **Mes données**, **Exporter mes données**. Pour tout récupérer : **Importer une sauvegarde**.
Le fichier exporté contient des données de santé : ne le mets pas dans ce dossier ni sur un site public.

## Organisation

- `src/logic` : règles du plan, sans interface. Réutilisable dans une app native.
- `src/db` : enregistrement, export et import.
- `src/ui` : écrans.

## Mise en ligne

L'app est servie par GitHub Pages depuis la branche `gh-pages`, qui contient seulement le dossier `dist/`. Le code est sur `main`.
Pour mettre à jour : `npm test`, `npm run build`, puis envoyer le contenu de `dist/` sur `gh-pages`. Le téléphone prend la nouvelle version au lancement suivant.
