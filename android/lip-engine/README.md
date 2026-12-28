# Moteur de calcul de Lab in Pocket

`fr.labinpocket:lip-engine:0.17.1` : les calculs, pour Kotlin et Java, sans Android. Puissance, atténuation, photon, réfraction, Fresnel, temps de parcours dans une fibre.

## API

L’entrée destinée à une autre application est
[`fr.labinpocket.engine.LipEngine`](src/main/kotlin/fr/labinpocket/engine/LipEngine.kt).
Ses méthodes sont statiques pour Java et accessibles par `LipEngine` en Kotlin.
Les énumérations nomment les grandeurs et évitent les indices de tableaux dans
l’API publique. Les résultats sont des objets numériques, jamais du texte formaté.

| Appel | Entrées et résultat | Domaine et limites |
|---|---|---|
| `powerDbm(milliwatts)` | mW → dBm, référence 1 mW | Puissance finie ≥ 0 ; zéro donne −∞ dBm |
| `powerMilliwatts(dbm)` | dBm → mW | dBm fini ; résultat positif représentable |
| `attenuation(source, value)` | `LOSS_PERCENT`, `TRANSMISSION_PERCENT` ou `ATTENUATION_DB` → dB, perte %, transmission % | Pourcentages entre 0 et 100 ; dB ≥ 0 et fini. Perte totale donne +∞ dB |
| `photon(source, value)` | Longueur d’onde dans le vide en m, fréquence en Hz ou énergie en J → les trois | Une seule mesure indépendante, finie et strictement positive |
| `refraction(n1, n2, angleDegrees)` | Indices sans dimension, angle depuis la normale → angles incident, transmis et critique en degrés | Indices positifs, angle entre 0° et 90°. Angle transmis absent en réflexion totale ; angle critique absent si n1 ≤ n2 |
| `fresnel(n1, n2, incidentDegrees)` | Coefficients de puissance s, p et non polarisés à l’interface de deux diélectriques transparents | Angles en degrés, indices positifs, réflexion et transmission complémentaires |
| `solveRefraction(target, n1, n2, incidentDegrees, transmittedDegrees)` | Une grandeur déduite des trois autres | L’argument désigné par `target` est ignoré. Deux angles non nuls sont nécessaires pour déterminer un indice |
| `fiberTransitSeconds(lengthMetres, groupIndex, trip)` | Longueur géométrique aller simple, indice de groupe, type de trajet → temps en s | Longueur ≥ 0 ; indice fini positif |
| `fiberLengthMetres(seconds, groupIndex, trip)` | Temps mesuré en s → longueur géométrique aller simple en m | Temps ≥ 0 ; indice fini positif |
| `fiberGroupIndex(lengthMetres, seconds, trip)` | Longueur et temps → indice de groupe | Les deux mesures doivent être strictement positives |

`FiberTrip.ONE_WAY` est la valeur par défaut ; `ROUND_TRIP` double le trajet, pas
la longueur retournée. La vitesse dans le vide, la constante de Planck et la
conversion eV/J sont exposées avec leurs unités dans leur nom.

Les nombres non finis, les domaines interdits et les résultats qui débordent ou
sous-débordent lèvent `IllegalArgumentException`, sauf les limites infinies
explicitement indiquées ci-dessus. Ces limites sont des résultats : les méthodes
inverses n’acceptent pas une entrée infinie. Les valeurs d’énumération et les
objets ne doivent jamais être `null`. Le texte des erreurs est explicatif et ne
constitue pas une clé d’API à analyser.

Les calculs utilisent des `Double`. La couche appelante choisit les unités
d’affichage, arrondit pour l’écran et conserve séparément les valeurs canoniques.
Elle ne doit pas réinjecter un résultat formaté dans une chaîne de calcul.

La fibre suppose un indice de groupe uniforme et une impulsion indéformable :
aucun modèle de dispersion chromatique, modale ou non linéaire n’est ajouté ici.
Les coefficients de Fresnel supposent une interface plane sans absorption entre milieux isotropes. Les tests numériques ne constituent pas une validation
scientifique exhaustive des situations expérimentales.

## Construire et vérifier

Depuis `android/`, avec le JDK 21 :

```bash
./gradlew :lip-engine:check :lip-engine:publishLocal
```

`check` lance les tests, vérifie que le JAR ne dépend pas d'Android, puis compile et exécute un exemple Java contre le JAR seul : [`examples/jvm/LipEngineExample.java`](examples/jvm/LipEngineExample.java). `publishLocal` écrit un dépôt Maven dans `build/repository/`. Rien n'est envoyé en ligne.

Une rupture de l'API demande une nouvelle version mineure ; un correctif numérique dit quel domaine il touche et garde un test.
