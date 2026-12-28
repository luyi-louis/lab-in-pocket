# Lab in Pocket

**Les calculs du labo, sur le téléphone. Aujourd'hui l'optique et la photonique ; demain, ta discipline.**

Une application Android gratuite. Ni publicité, ni compte, ni connexion, ni donnée recueillie. En français et en anglais.

*In English: a free, offline Android application for laboratory calculations, in French and English. It ships with optics and photonics; one command starts a copy for another field (see [Pour une autre discipline](#pour-une-autre-discipline)).*

![Le catalogue, les modes d'une fibre, la réfraction](docs/images/ecrans.png)

## Ce qu'elle calcule

| Outil | Contenu |
|---|---|
| Convertisseur | λ, fréquence, énergie du photon ; mW et dBm ; perte, transmission, dB ; pouce et cm ; m⁻¹ et dB/m |
| Snell et Fresnel | angles, indices, Brewster, réflexion totale, coefficients de puissance |
| Faisceau gaussien, lentille mince | waist, divergence, longueur de Rayleigh, collimation ; conjugaison et grandissement |
| Fibres | modes, diamètre de mode, courbure, soudure, coupleur à deux ou trois sorties, délai de propagation, étalement modal |
| Impulsions | énergie, puissance crête, fluence, dispersion chromatique, longueur de cohérence |
| Lasers et amplificateurs | absorption de pompe, puissance de saturation, bilan d'énergie |
| Seuils non linéaires | Brillouin et Raman stimulés |
| Références | glossaire, sections efficaces tracées depuis un fichier CSV |

Tous les champs sont liés : on remplit ceux que l'on connaît, le dernier se calcule. Chaque outil donne sa formule et ses hypothèses.

**L'application est livrée sans mesure ni catalogue de produits.** Les valeurs proposées sont génériques et se modifient.

## Avertissement

Les calculs sont testés automatiquement, mais aucun outil n'a été validé pour toutes les situations expérimentales. Avant de dimensionner un montage ou de régler un laser, vérifier dans un ouvrage de référence. Le code a été écrit avec l'aide d'intelligences artificielles (Claude, d'Anthropic, et Codex, d'OpenAI).

## Installer

[Releases](https://github.com/luyi-louis/lab-in-pocket/releases/latest) : télécharger le fichier `.apk` sur le téléphone et l'ouvrir. Android 8 ou plus. Version d'essai : Android demande d'autoriser l'installation.

## Pour une autre discipline

Chimie, mécanique des fluides, biologie : l'application est faite pour être reprise. Une commande en fait une copie sans l'optique, avec un premier outil de chimie (la dilution) à imiter :

```sh
git clone https://github.com/luyi-louis/lab-in-pocket
cd lab-in-pocket
python3 android/tools/new-field.py ../chem-in-pocket --name "Chem in Pocket" --id org.example.cheminpocket
```

Ensuite, demander à son agent (Claude Code, Codex ou autre), dans le nouveau dossier :

> Lis docs/ADAPTER.md. Fais-moi un outil pour le pH d'un acide faible et un pour la loi d'Arrhenius, sur le modèle de la dilution, avec leurs tests.

Tout le reste est déjà là : catalogue, recherche, favoris, champs liés, menus d'unités, deux langues, thème sombre, carnet de demandes avec captures d'écran. Le guide : [docs/ADAPTER.md](docs/ADAPTER.md).

## Construire

Il faut le JDK 21, le SDK Android (plateforme 37, Build Tools 36.0.0), Python 3, Node.js avec `acorn`, et un navigateur Chromium pour les contrôles des pages.

```sh
LABTOOLS_ONLINE=1 android/tools/build-android.sh   # la première fois, Gradle télécharge ce qui lui manque
android/tools/build-android.sh                     # ensuite, hors ligne
```

Pour l'application seule, sans les contrôles : `cd android && ./gradlew :app:assembleDebug`.

| Dossier | Rôle |
|---|---|
| [`android/lip-engine`](android/lip-engine/README.md) | les calculs, en Kotlin, sans Android |
| [`android/lip-android`](android/lip-android/README.md) | les écrans des outils et leur catalogue, à intégrer dans une autre application |
| [`android/ticket-engine`](android/ticket-engine/README.md) | le carnet de demandes |
| `android/app` | l'application : navigation, favoris, réglages |
| [`engines/javascript`](engines/javascript/README.md) | les relations réciproques des outils d'optique, sans page |

Deux pages d'optique, sous `android/lip-android/src/main/assets/photonics`, sont produites depuis un autre projet de l'auteur, resté privé. Elles sont livrées toutes faites : rien ne manque pour construire l'application.

## Signaler une erreur

Onglet **Issues** : le nom de l'outil, les valeurs entrées, le résultat attendu. Aucun besoin de savoir programmer.

## Du même auteur

[Mordicus](https://github.com/luyi-louis/mordicus), formulaire de prépa et de licence, gratuit lui aussi. [Fibre Simulators](https://github.com/luyi-louis/fibre-simulators), la lumière dans les fibres, sur ordinateur.

## Licence

Apache 2.0, ℓouis : voir [LICENSE](LICENSE) et [NOTICE](NOTICE). Usage, modification et redistribution libres, y compris dans un cadre commercial, à condition de garder la licence et les mentions, et de dire ce qui a été changé.
