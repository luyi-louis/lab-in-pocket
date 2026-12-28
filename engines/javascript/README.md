# Moteur JavaScript lab-in-pocket

## État courant

Version 0.10.0. API sans DOM ni dépendance npm. Les pages Android embarquent ces
mêmes fichiers ; leurs adaptateurs lisent les champs et présentent les résultats.
Les mesures et courbes sont fournies par l’appelant, jamais par le paquet.
Le passage d’une largeur spectrale à l’autre conserve la longueur d’onde centrale. La lentille mince de l’application utilise le mode d’imagerie géométrique. Les clients JavaScript peuvent toujours demander les autres modes.

## Contrat

`require('./engines/javascript')` donne `LipEngine`. Dans un navigateur, charger
`relations.js`, `diagnostics.js` puis `index.js` expose le même objet sous ce nom.

- `solve(tool, target, values, options)` déduit une grandeur depuis une relation
  entièrement renseignée. La dispersion peut également combiner plusieurs relations
  en conservant les valeurs imposées. Les cas invalides, insuffisants ou ambigus
  lèvent `Error`.
- `propagate(tool, {given, order, source}, options)` applique les priorités de
  saisie et retourne `{values, given, errors}`. L’objet reçu n’est pas modifié.
  `order` classe les saisies de la plus ancienne à la plus récente.
- `derivedResults(tool, values)` produit les sorties secondaires finies lorsque
  leurs entrées sont disponibles ; les entrées absentes ou hors domaine n’engendrent
  aucune sortie. Ces valeurs servent aux figures sans dupliquer leurs calculs.
- `createModels(options)` décrit les relations, sorties et paramètres génériques
  modifiables. Chaque appel produit un registre indépendant.
- `lensAtFocus(focal, object, image?)` reconnaît la coïncidence de deux distances
  signées finies, non nulles et exprimées en mètres. Si la troisième valeur est une
  distance image finie, elle fait autorité et le prédicat renvoie `false`.
- `dispersionDurationsValid(input, output)` accepte deux durées positives et finies
  en secondes si la sortie est au moins aussi longue que l’entrée, aux arrondis
  de conversion près.
- `dispersionProfileValid(values)` vérifie en plus la compatibilité des durées
  avec les valeurs connues de λ, D, β₂, L et GDD. Une clé absente ou une valeur
  `null` représente une inconnue. Si seul le signe de la dispersion manque, les
  durées déterminent quand même les profils. Le tracé de sortie et le facteur
  d’élargissement suivent ce prédicat.
- `createCurveModels(curves)` décrit les relations sur les courbes importées.
  `curves` contient `unit` et `data` : lignes `[longueurOndeNm, absorption, émission]`.
  L’adaptateur peut fournir une fonction renvoyant le jeu courant ; le moteur
  n’accède lui-même à aucun fichier, stockage ou réseau.
- `diagnostics` expose courbure, soudure, Fresnel et étalement modal, avec leurs
  inverses définis et branches explicites.

Options : `pulseShape` (`rect` ou `gauss`), `beamProfile` (`gauss` ou `flattop`),
`lensMode` (`ray`, `focus`, `collim`), `curves`. Les calculs ne dépendent pas de
l’existence d’un champ HTML. Les identifiants historiques des grandeurs sont
conservés comme clés d’API afin de garantir la continuité des adaptateurs.

## Unités des principales relations

| Outil | Grandeurs canoniques |
|---|---|
| `power` | `pw-mW` mW, `pw-W` W, `pw-dBm` dBm |
| `loss` | `ls-T` %, `ls-dB` dB |
| `converter` | `cv-lam` nm, `cv-freq` Hz, `cv-energy` J |
| `proptime` | `pt-L` m, `pt-t` et `pt-dt` s ; `pt-n` indice de phase du cœur, `pt-na` sans dimension |
| `snell` | indices sans dimension ; angles en degrés |
| `lens` (ray) | `ln-f`, `ln-s`, `ln-image` en m |
| `gbeam` | `gb-w0` µm, `gb-lam` nm, `gb-zr` m, `gb-div` rad |
| `fibre` | `fb-a` µm, `fb-lam` nm, `fb-mfd` µm ; NA et V sans dimension |
| `coupler` | puissances mW, ratio %, pertes dB |
| `pulsedmg` | répétition Hz, durée s, puissances W, énergie J, rayon m, fluence J/cm² |
| `dispersion` | longueur/λ m, durée s, β₂ s²/m, D s/m², GDD s² |
| `pumpabs` | puissance W, longueur m, absorption Np/m, rendement entre 0 et 1 |
| `satpower` | λ/MFD m, section efficace m², durée de vie s, puissance W |
| `sbs`, `srs` | MFD µm, longueur m, atténuation dB/km, gain m/W, largeurs Hz, seuil W |
| `linewidth` | λ et Δλ m, Δν Hz, cohérence m et s |

Les spécifications `outputs` exposent unité d’affichage et facteur de passage à
la grandeur canonique (`scale`). Le moteur conserve les conventions historiques :
un nom de paramètre ne suffit pas à supposer une unité SI. Les relations et tests
de référence font partie du contrat ; les domaines sont déclarés par équation.

Dans la relation D/β₂, les deux représentations ont priorité comme cibles de
recalcul lorsque λ est renseigné. La dernière saisie D ou β₂ fait autorité,
y compris après une modification de λ. Si λ manque et que les deux paramètres
sont fournis, l’inversion usuelle reste disponible et refuse les cas ambigus.
Conversions : 1 ps/(nm·km) = 10⁻⁶ s/m² ; 1 ps²/km = 10⁻²⁷ s²/m.

Pour propager les saisies de dispersion, le moteur relie D et λ à β₂, puis
la dispersion cumulée GDD = β₂ L aux deux durées d’intensité. Si les deux durées
ont été saisies après la longueur, elles permettent de recalculer L avec le
coefficient connu. Avec 5 ps, 15 ps, 1 550 nm et D = ±17 ps/(nm·km), la longueur
vaut environ 1 176,218 m. Si L a été confirmée après l’entrée, puis la sortie
modifiée, le moteur conserve L et la sortie. Avec L = 0 et une sortie de 15 ps,
il retrouve ainsi une entrée de 15 ps. Une longueur positive et une GDD signée
entrées successivement, dans l’un ou l’autre ordre, déterminent β₂ et permettent
de réviser une ancienne valeur de D. Si les durées et la longueur sont les
seules données, les deux signes restent possibles pour un élargissement strict.

Deux durées égales imposent GDD = 0. Une dispersion β₂ non nulle impose alors
une longueur nulle. Avec β₂ = 0, toute longueur admissible convient et le moteur
laisse la longueur libre. Pour une GDD non nulle et une durée de sortie imposée,
la durée de sortie minimale vaut √(8 ln 2 |GDD|). En dessous de cette limite,
il n’existe aucune durée d’entrée. À la limite, τ₀ = τ/√2. Au-dessus, deux
durées d’entrée sont possibles et le champ calculé reste vide.

Confirmer D = 0 puis saisir une sortie de 15 ps donne une entrée de 15 ps.
Confirmer en plus l’entrée de 5 ps entre ces deux saisies impose des durées
incompatibles avec une dispersion nulle. La sortie reste éditable, le profil
d’entrée et les axes restent visibles et le calcul signale cette incompatibilité.

La conjugaison de la lentille mince emploie 1/f = 1/s + 1/s′. Un objet réel
a s > 0 et une image réelle a s′ > 0. Les trois distances se déduisent par
leurs expressions algébriques signées. Avec f = 50 mm et s′ = 10⁶ m, le moteur
calcule s ≈ 0,050000002500000125 m. Si s′ est tellement grand que s s’arrondit
à f, l’écran conserve la distance image fournie et signale la limite de précision.
Quand seules f et s sont imposées au foyer, il indique une image à l’infini.

Les champs en mm, cm et m passent par trois arrondis binaires au plus par
valeur, pour le nombre décimal, le facteur d’unité puis leur produit. Pour les
nombres normaux, chaque arrondi relatif est au plus u = ε/2, avec ε =
`Number.EPSILON`. Deux écritures de la même distance ont donc un écart rapporté à
la plus grande de leurs valeurs absolues au plus égal à 1 − ((1−u)/(1+u))³,
inférieur à 6u. Le test prend 4ε, avec un plancher absolu de quatre fois
`Number.MIN_VALUE` pour les sous-normaux. Il exige le même signe. Le moteur
emploie ce critère sur les deux distances qui annulent le dénominateur de
chacune des trois inversions.

Les sorties de `derivedResults` ont les unités suivantes :

| Outil | Sorties secondaires |
|---|---|
| `pulsedmg` | `pl-duty` = fτ sans dimension ; `pl-period` s |
| `pumpabs` | `pa-totalabs` dB ; `pa-residual` et `pa-absorbed` W ; `pa-fraction` % |
| `satpower` | `sp-area` µm² ; `sp-photon` J ; `sp-intensity` W/cm² ; `sp-fluence` J/cm² |
| `dispersion` | `dp-spectral` s ; `dp-length` m ; `dp-factor` sans dimension |
| `lens` | `ln-magnification` = −s′/s, sans dimension |

La pompe absorbée est distincte de la puissance convertie : le rendement ne
s’applique qu’à cette dernière. Les constantes historiques de saturation
(h = 6,626 × 10⁻³⁴ J·s et c = 3 × 10⁸ m/s) restent identiques au moteur original.
La dispersion emploie une durée d’intensité FWHM ; sa longueur de dispersion
vaut τ₀²/(4 ln 2 |β₂|). L’estimation spectrale |D| L Δλ reste séparée du modèle
gaussien initialement sans chirp ; les deux élargissements ne sont pas additionnés.
Une sortie saisie plus courte que l’entrée conserve le champ édité, les axes et
le profil d’entrée. Le profil de sortie réapparaît dès que la durée est admissible,
y compris lorsque les deux signes de β₂ sont possibles.

## Portée et limites

L’inversion numérique explore le domaine déclaré, vérifie chaque racine par
substitution et refuse les branches multiples trouvées. Ce n’est pas une preuve
symbolique de complétude. Les courbes sont interpolées segment par segment, sans
extrapolation ; les plateaux et branches multiples ne choisissent pas une racine.
Les approximations optiques historiques restent à adapter au dispositif étudié.
L’étalement modal conserve un modèle géométrique à saut d’indice ; il ne remplace
pas le calcul natif du temps de vol d’une impulsion avec son indice de groupe.

Les tests `test-api.cjs` appellent l’API sans `document` ni `window`, puis les
contrôles réciproques historiques recoupent les références physiques. Ils ne
constituent pas une validation scientifique exhaustive des modèles.

```sh
node engines/javascript/test-api.cjs
node android/tools/photonics/checks/check-reciprocal.cjs
node android/tools/photonics/checks/check-diagnostics.cjs
```
