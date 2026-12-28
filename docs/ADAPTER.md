# Adapter Lab in Pocket à une autre discipline

Guide pour une personne et son agent de code. L'exemple est la chimie ; il vaut pour toute discipline.

## L'ordre à suivre, pour l'agent

1. **Ne pas retirer l'optique à la main.** La commande du § 1 fait une copie propre, qui compile. La construire avant d'écrire quoi que ce soit : une erreur ultérieure viendra alors du nouveau code.
2. **Demander à la personne**, en une fois, ce que le code ne dit pas :
   - trois à cinq calculs qu'elle refait souvent ;
   - pour chacun, ce qu'elle connaît d'habitude et ce qu'elle cherche ;
   - ses unités de travail ;
   - un exemple dont elle connaît le résultat (cours, table, cahier de laboratoire). Il devient le test.
3. **Un outil à la fois** : le calcul et son test, l'écran, les textes dans les deux langues, la construction. Montrer, puis passer au suivant.
4. **Retirer la dilution** une fois le premier outil en place, si elle ne sert pas : § 5.
5. **Dire ce qui n'est pas vérifié.** Une formule sans valeur de référence se signale à la personne, elle ne se devine pas.

## 1. Partir d'une copie sans optique

```sh
python3 android/tools/new-field.py ../chem-in-pocket --name "Chem in Pocket" --id org.example.cheminpocket --field Chemistry
```

- `--name` : le nom sous l'icône.
- `--field` : la discipline, en un mot anglais (`Computing`, `Fluids`, `Biology`). Elle nomme les fichiers ; sans cette option, `Chemistry`.
- `--id` : l'identifiant Android, propre à cette application. Il ne change plus jamais : le changer efface les données des utilisateurs.

La copie compile telle quelle et contient un outil, la dilution. L'original n'est pas modifié. Elle repart en version 0.1.0 et n'est pas encore un dépôt : `git init` d'abord, pour que `private/` soit ignoré. Construire avant d'écrire quoi que ce soit :

```sh
LABTOOLS_ONLINE=1 android/tools/build-android.sh   # la première fois
```

## 2. Ce qui est commun, ce qui est la discipline

**Une seule ligne désigne la discipline**, dans `android/lip-android/src/main/java/fr/labtools/app/ui/ToolRegistry.kt` :

```kotlin
val field: Field = Chemistry
```

`Chemistry` est dans `fields/Chemistry.kt` : la liste des outils. Le catalogue, la recherche, les favoris, les langues, les unités et le carnet de demandes lisent cette liste et ne connaissent rien d'autre.

## 3. Écrire un outil

Copier la dilution, fichier par fichier. Sous `android/` :

| Fichier | Contenu |
|---|---|
| `lip-engine/src/main/kotlin/fr/labtools/app/tools/<outil>/<Outil>Math.kt` | le calcul, en unités SI, sans Android ; les menus d'unités |
| `lip-engine/src/test/kotlin/fr/labtools/app/<Outil>Test.kt` | une valeur connue par ailleurs, chaque sens du calcul, chaque refus |
| `lip-android/src/main/java/fr/labtools/app/tools/<outil>/<Outil>Screen.kt` | l'écran : champs liés, résultat, formule |
| `lip-android/src/main/res/values/chemistry.xml` et `values-fr/chemistry.xml` | les textes, anglais et français, mêmes clés |
| `lip-android/src/main/java/fr/labtools/app/fields/Chemistry.kt` | une ligne de plus dans la liste |

Facultatif : une fonction dans `LipEngine.kt`, pour qu'un autre programme Kotlin ou Java se serve du calcul sans l'application. `LipEngineExample.java` en appelle une, n'importe laquelle, pour prouver que la bibliothèque marche seule.

Les briques à employer, dans `fr.labtools.app.ui` :

- `rememberLinkedInputs` et `LinkedField` : des champs liés. On remplit ceux que l'on connaît, le plus ancien se recalcule. La fonction donnée reçoit le numéro de la grandeur cherchée et toutes les valeurs, en SI.
- `unitMenu` : un menu d'unités. La première nommée est celle de départ ; le menu se trie seul.
- **Un paramètre qui a une valeur de départ** (`defaults`) compte comme le plus ancien : c'est lui qui serait recalculé en premier. L'en empêcher en nommant les grandeurs qui peuvent l'être : `state.restrictCalculationTo(1, 3)`.
- `ResultPanel` et `result` : un résultat qui n'est pas un champ, avec sa copie.
- `Method` : la formule et ses hypothèses, repliées. Texte simple, pas de LaTeX : `_{…}` pour un indice, `^{…}` pour un exposant, comme `t = t_{0} + 8 S / D`.
- `InputError` : dit pourquoi le calcul est refusé.

### Ce que ces briques ne font pas

- **Un champ lié est un nombre réel, dans une unité proportionnelle à l'unité SI.** Les °C n'en sont pas une : travailler en kelvins, ou convertir dans l'écran. Un pH est un nombre sans unité (menu vide, `emptyList()`, qui affiche « 1 ») ; un gain en dB ou un nombre de bits prend un menu à une seule unité. Le logarithme est dans le calcul.
- **Le symbole d'une unité ne se traduit pas tout seul** : c'est aussi ce que l'application retient. Pour Mo en français et MB en anglais, garder `MB` dans le menu et remplacer `LinkedField` par `NumberField`, avec les noms traduits : `units = state.menu(i).map { noms.getValue(it.symbol) }, selectedUnit = state.selectedIndex(i), onUnitChange = { state.unit(i, it) }`.
- **Un texte n'est pas un nombre** : hexadécimal, binaire, adresse, formule chimique. Il faut un champ de texte ordinaire et un écran à soi, avec les mêmes `ToolPage`, `ResultPanel` et `Method`.
- **L'affichage arrondit à quatre chiffres.** Un entier exact (nombre d'octets, d'adresses, de cellules) s'écrit en toutes lettres : `ResultLine(nom, valeur.toString())` au lieu de `result`. Au-delà de 2⁵³, un `Double` ne compte plus juste : `Long` ou `BigInteger`.
- **Une grandeur entière peut se calculer non entière** : 12,2 caractères, 3,4 tours. Laisser le champ exact et afficher dessous, dans `ResultPanel`, l'entier à prendre.
- **Ni réseau, ni fichier, ni base de données.** C'est voulu, et contrôlé à la construction.

## 4. Règles à tenir

1. **Le calcul ne lit jamais un nombre affiché.** L'écran montre quatre chiffres, le calcul garde la valeur exacte. Les champs liés le font d'eux-mêmes.
2. **Hors de son domaine, un calcul refuse et dit pourquoi**, en français et en anglais (`requireThat`, `positive`, `nonNegative`). Il ne rend jamais un nombre faux.
3. **Une inversion qui a deux solutions ne choisit pas à la place de l'utilisateur** : elle les nomme.
4. **L'identifiant d'un outil ne change plus** : les favoris et les demandes le retiennent.
5. **Aucune mesure, aucun catalogue, aucune valeur d'un fabricant dans le code.** Une valeur proposée est générique et se modifie. Des données privées vont dans `private/`, que git ignore.
6. **Les hypothèses sont écrites** : unités, conventions de signe, domaine de validité, source de la formule.
7. **Un dessin seulement s'il aide à comprendre.** Une conversion simple n'en a pas besoin.

## 5. Ce qu'il reste à personnaliser

- La dilution, quand elle ne sert plus : `tools/dilution/` (calcul et écran), `DilutionTest.kt`, ses textes, sa ligne dans `fields/Chemistry.kt`. Quatre fichiers s'en servent encore ; y mettre à la place le premier outil écrit : `FieldTest.kt`, `LipEngine.kt`, `LipEngineExample.java`, `HostIntegration.kt`.
- L'icône : `android/app/src/main/res/drawable*/` et `mipmap*/`. Elle représente encore un guide d'onde.
- Le numéro et la date de version : `android/app/build.gradle.kts`. `versionCode` augmente à chaque version installée.
- La ligne « D'après lab-in-pocket » du menu : `app_version`, dans les deux `strings.xml` de `android/app`. Y ajouter son nom.
- `README.md` et `AGENTS.md` : les vôtres.
- Les paquets Kotlin gardent leur nom d'origine (`fr.labtools.app`) : personne ne les voit, et les renommer n'apporte rien.

La licence Apache 2.0 demande de garder `LICENSE` et `NOTICE`, et de dire ce qui a été changé : une phrase dans le `README.md` suffit.

## 6. Par où commencer, selon la discipline

Des idées, pas une liste imposée. Les formules sont ici en LaTeX pour la lecture ; dans l'application, en texte simple. À vérifier dans un ouvrage avant d'écrire.

| Discipline (`--field`) | Premiers outils | Pièges |
|---|---|---|
| Chimie (`Chemistry`) | pH d'un acide faible, $h^2+K_a h-K_a C=0$ ; Nernst ; Arrhenius ; Beer-Lambert, $A=\varepsilon\ell c$ | températures en kelvins ; une seule racine positive ; $C$ en mol/L dans un logarithme |
| Informatique (`Computing`) | durée d'un transfert, $t=t_0+\frac{8S}{D}$ ; capacité de Shannon, $C=B\log_2\left(1+\frac SN\right)$ ; force d'un mot de passe, $H=L\log_2N$ ; collisions, $p\simeq1-e^{-n^2/2N}$ | octet et bit ; Mo ($10^6$) et Mio ($2^{20}$) ; entiers exacts ; bases 2 et 16, qui sont du texte |
| Mécanique des fluides (`Fluids`) | Reynolds ; débit et vitesse ; pertes de charge, $\Delta p=f\frac LD\frac{\rho v^2}2$ ; Bernoulli | régime laminaire ou turbulent : refuser hors du domaine ; pression absolue ou relative |
| Électronique (`Electronics`) | pont diviseur ; coupure d'un RC, $f_c=\frac1{2\pi RC}$ ; puissance et tension ; gain en dB | valeur efficace ou crête ; 10 ou 20 devant le logarithme |
| Biologie (`Biology`) | dilution en série ; accélération d'une centrifugeuse, en nombre de $g$, $\frac{\omega^2r}{9{,}81}$ ; Michaelis-Menten ; croissance exponentielle | tours par minute et accélération ; cellules comptées, donc entières |

## 7. Vérifier

`android/tools/build-android.sh` lance les tests, l'analyse Android, puis contrôle le paquet : identité, aucune permission, aucun fichier privé. Un contrôle rouge arrête tout. Regarder ensuite chaque écran sur un téléphone, clavier ouvert, dans les deux thèmes et les deux langues.

## Garder l'optique et ajouter une discipline

Sans copie : écrire `fields/Chemistry.kt`, puis réunir les deux listes dans un nouvel objet `Field` dont `tools` vaut `Optics.tools + Chemistry.tools`, et qui renvoie `Session`, `Screen`, `canonicalId` et `licences` à `Optics`.
