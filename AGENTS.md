# Lab in Pocket — repères du projet

## On te demande une autre discipline ?

Chimie, informatique, fluides, biologie… Lire `docs/ADAPTER.md` d'abord. Ne pas effacer l'optique ici : `python3 android/tools/new-field.py <dossier neuf> --name … --id … --field …` en fait une copie propre, et le travail se fait dans cette copie.

## État courant

- Version **0.17.1** (28 décembre 2026) : première version publique. Optique et photonique, 18 outils, français et anglais. `versionCode` 21 ; moteurs de calcul en 0.14.0.
- **Dépôt public** : `luyi-louis/lab-in-pocket`, Apache 2.0, ouvert à neuf le 28 décembre 2026, sans l'historique antérieur.
- **But** (ℓouis, 28 décembre 2026) : être décliné par filière. Un chimiste reprend le code et demande à son agent d'enlever l'optique et de mettre sa discipline : `docs/ADAPTER.md`, `android/tools/new-field.py`. Toute modification doit garder cette séparation : ce qui est d'optique tient dans des fichiers entiers, reconnus par `OPTICS` dans `new-field.py`.
- Reste à faire : repenser l'étalement modal ; préciser le « mode mesure » du coupleur ; relire les titres anglais ; signature de publication (aujourd'hui, version d'essai).
- Sur le poste de l'auteur, l'historique détaillé des versions, les demandes et les preuves sont dans `private/notes/`, hors de git.

## Structure

- `android/lip-engine` : calculs Kotlin, sans Android ; `verifyJvmBoundary` le contrôle. `android/lip-android` : écrans et catalogue. `android/ticket-engine` : carnet de demandes, sans rien d'optique. `android/app` : la coquille. `engines/javascript` : relations des outils des pages.
- **La discipline est choisie par une ligne**, `ToolRegistry.field` ; `fields/Optics.kt` donne ses outils, ses anciens identifiants, ses licences.
- Ne pas coupler les outils entre eux. Un outil : ses fonctions pures, son écran, ses textes, une ligne dans la liste.
- Une autre application intègre `fr.labinpocket.android.LipTools` et `fr.labinpocket.engine.LipEngine`, jamais `app`.

## Calculs

- Unités, conventions de signe et domaines sont déclarés. La mise en forme ne sert jamais d'entrée au calcul : quatre chiffres affichés, la valeur exacte gardée à côté.
- Les champs liés sont réciproques : les dernières saisies l'emportent, la plus ancienne grandeur se recalcule. Ne jamais choisir une racine ni un signe à la place de l'utilisateur.
- Ne pas confondre dBm, dB/m, énergie et éclairement. Une unité changée garde la grandeur physique.
- Les références numériques des tests restent hors du code de production.

## Écran

- Direct, minimal : un titre sur une ligne, fond continu, ni carte ni gros bloc de saisie. Favoris en tête, puis ordre alphabétique ; aucun regroupement par famille.
- **Une langue par écran** : tout texte natif va dans `res/values` (anglais) et `res/values-fr` ; tout texte d'une page passe par `labtoolsT` ou `labtoolsI18nText`, avec son entrée dans `tools/photonics/i18n/`.
- **Un dessin seulement s'il aide à comprendre.** Il garde sa taille quand le clavier s'ouvre ; toucher un objet choisit son champ ; axes et graduations restent visibles.
- Un `<select>` d'une page ne reçoit jamais le doigt : le menu de l'application s'ouvre à sa place.
- Portrait seulement. Aucun nom de famille dans l'application ; l'auteur s'écrit ℓouis.

## Données

- L'application démarre sans mesure, sans courbe, hors ligne, sans aucune permission. Ni catalogue commercial, ni nom de fabricant, ni valeur de démonstration inventée. Des paramètres génériques préremplis sont permis, toujours modifiables.
- Les données propriétaires vont dans `private/`, ignoré par git et absent de l'APK. **Ce dépôt est public** : relire chaque commit avant de l'envoyer, fichiers ajoutés un par un.
- La WebView n'a que sa liste blanche d'assets : ni réseau, ni fichier, ni stockage, ni pont vers Android.

## Les deux pages d'optique

- `android/lip-android/src/main/assets/photonics/*.html` sont produites par `android/tools/import-photonics.py` depuis Photonics Suite, projet privé de l'auteur, en lecture seule. Ne jamais les corriger à la main : changer `android/tools/photonics/`, réimporter, puis `python3 -B android/tools/photonics/manifest.py`.
- Sans Photonics Suite, elles servent telles quelles ; `--verify` contrôle le reste.
- Les noms à ne jamais laisser passer sont dans `private/photonics/names-kept-out.json` ; sans ce fichier, l'import refuse.

## Commandes

- Tout construire, contrôler, livrer : `android/tools/build-android.sh` ; `LABTOOLS_ONLINE=1` la première fois.
- Contrôles des pages d'optique : `android/tools/photonics/check-all.sh`, lancé par la recette. Un contrôle rouge arrête la livraison.
- Version : `app`, `lip-android` et `lip-engine` (`build.gradle.kts`), l'en-tête de `build-android.sh`, les deux en-têtes d'`import-photonics.py`, qui obligent à réimporter.
- Essai de la copie pour une autre discipline, après tout changement de structure : `python3 -B android/tools/new-field.py <dossier neuf>`, puis sa recette.
- Scripts ponctuels : `sandbox-disposable/`, hors de git.
