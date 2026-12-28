# @NAME@ — repères du projet

## État courant

- Copie de [lab-in-pocket](https://github.com/luyi-louis/lab-in-pocket), sans l'optique. Un seul outil, la dilution, qui sert de modèle.
- **À faire** : demander à la personne ses calculs et un exemple connu pour chacun, puis écrire les outils un par un. L'ordre, les fichiers, les briques et leurs limites : `docs/ADAPTER.md`, à lire avant d'écrire.
- Tenir cette section à jour : version, outils, ce qui reste, ce qui n'est pas vérifié.

## Structure

- `android/lip-engine` : calculs Kotlin, sans Android. `android/lip-android` : écrans et catalogue. `android/ticket-engine` : carnet de demandes. `android/app` : la coquille.
- La discipline est choisie par une ligne, `ToolRegistry.field` ; `fields/Chemistry.kt` donne ses outils.
- Un outil : ses fonctions pures, leur test, son écran, ses textes, une ligne dans la liste. Aucun outil n'en appelle un autre.

## Règles

- Calcul en unités SI, valeur exacte ; l'écran montre quatre chiffres, et le calcul ne les relit jamais.
- Hors de son domaine, un calcul refuse et dit pourquoi, en français et en anglais. Deux solutions possibles : les nommer, ne pas choisir.
- Chaque formule a un test avec une valeur connue par ailleurs. Sans elle, le dire à la personne.
- Tout texte affiché va dans `res/values` (anglais) et `res/values-fr`, mêmes clés.
- Aucune permission, aucune connexion. Données privées dans `private/`, ignoré par git, jamais dans l'application.
- L'identifiant d'un outil et celui de l'application ne changent plus après la première installation.

## Commandes

- Tout construire et contrôler : `android/tools/build-android.sh` ; `LABTOOLS_ONLINE=1` devant, la première fois.
- Les calculs seuls, en quelques secondes : `cd android && ./gradlew :lip-engine:test`.
- Garder `LICENSE` et `NOTICE`, et dire ce qui a été changé : la licence Apache 2.0 le demande.
