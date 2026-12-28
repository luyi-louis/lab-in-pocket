# Écrans et catalogue de Lab in Pocket

Bibliothèque Android : les outils, leurs textes en français et en anglais, les deux pages d'optique et leurs ressources. Elle s'emploie dans une autre application sans la coquille `app`.

## L'API

`fr.labinpocket.android.LipTools` :

- `catalogue` : la liste des outils, identifiant, titre et sous-titre ;
- `find(id)` : un outil, ou `null` ; les anciens identifiants sont acceptés ;
- `Tool(id, modifier)` : l'écran d'un seul outil, dans une zone de taille bornée. Un identifiant inconnu lève `IllegalArgumentException` ;
- `Session { … }` : garde les saisies des pages tant que l'on navigue à l'intérieur ;
- `Theme(dark) { … }` : couleurs et police, facultatives ;
- `Localized(locale) { … }` : la langue au-dessous de ce point.

```kotlin
dependencies { implementation(project(":lip-android")) }

LipTools.Theme(dark) { LipTools.Session { LipTools.Tool("power", Modifier.fillMaxSize()) } }
```

`integration-sample` est un exemple compilé à chaque construction.

## La discipline

`ui/ToolRegistry.kt` désigne la discipline en une ligne ; `fields/Optics.kt` la décrit. Pour en changer : [docs/ADAPTER.md](../../docs/ADAPTER.md).

## Les pages

Les pages d'optique s'affichent dans une WebView qui n'ouvre que les ressources d'une liste exacte : ni réseau, ni fichier, ni stockage, ni pont vers Android. L'import et l'export CSV passent par les sélecteurs d'Android, sur un geste de l'utilisateur ; l'application hôte doit donc être une `ComponentActivity`. Ne pas remplacer le dossier `photonics/` des ressources par un dossier du même nom.

Les bibliothèques et la police embarquées gardent leurs licences : `src/main/assets/`, et [NOTICE](../../NOTICE).
