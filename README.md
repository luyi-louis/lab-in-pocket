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

Chimie, informatique, mécanique des fluides, biologie : l'application est faite pour être reprise, avec ou sans savoir programmer. Le plus simple est de le demander à un agent de code (Claude Code, Codex ou autre) :

> Clone https://github.com/luyi-louis/lab-in-pocket et lis `docs/ADAPTER.md`. Fais-en une application de **chimie**, sans l'optique. Commence par me demander quels calculs je fais souvent, avec un exemple dont je connais le résultat.

Le même message vaut pour l'informatique ou toute autre discipline : seul le mot change. Exemples de premières demandes :

| Discipline | À demander à l'agent |
|---|---|
| Chimie | le pH d'un acide faible, la loi d'Arrhenius, la loi de Beer-Lambert |
| Informatique | la durée d'un transfert, la capacité d'un canal, la force d'un mot de passe |
| Mécanique des fluides | le nombre de Reynolds, les pertes de charge d'une conduite |
| Biologie | une dilution en série, l'accélération d'une centrifugeuse |

### Pour l'agent

```sh
git clone https://github.com/luyi-louis/lab-in-pocket && cd lab-in-pocket
python3 android/tools/new-field.py ../code-in-pocket --name "Code in Pocket" --id org.example.codeinpocket --field Computing
```

- La copie n'a plus d'optique et compile telle quelle, avec un outil modèle à imiter, la dilution. L'original n'est pas touché.
- [`docs/ADAPTER.md`](docs/ADAPTER.md) dit le reste : l'ordre à suivre, quoi demander à la personne, les fichiers d'un outil, les briques et ce qu'elles ne font pas, les pièges par discipline.
- [`AGENTS.md`](AGENTS.md) donne les règles du projet : unités SI, domaine de validité, aucune donnée privée.
- Déjà là, à ne pas refaire : catalogue, recherche, favoris, champs liés, menus d'unités, deux langues, thème sombre, carnet de demandes avec captures d'écran.

## Construire

Il faut le JDK 21, le SDK Android (plateforme 37, Build Tools 36.0.0) et Python 3. Les pages d'optique demandent en plus Node.js avec `acorn` et un navigateur Chromium, pour leurs contrôles ; une copie pour une autre discipline s'en passe.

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
