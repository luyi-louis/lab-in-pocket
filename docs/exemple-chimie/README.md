# @NAME@

Fait à partir de [lab-in-pocket](https://github.com/luyi-louis/lab-in-pocket) de ℓouis, Apache 2.0. Changements : l'optique a été retirée, un outil « Dilution » a été ajouté comme modèle. Dire ici ce qui change ensuite.

Pour écrire d'autres outils : `docs/ADAPTER.md`.

## Construire

Il faut le JDK 21, le SDK Android (plateforme 37, Build Tools 36.0.0) et Python 3.

```sh
LABTOOLS_ONLINE=1 android/tools/build-android.sh   # la première fois, Gradle télécharge ce qui lui manque
android/tools/build-android.sh                     # ensuite, hors ligne
```

L'application se trouve dans `android/app/build/outputs/apk/debug/`.
