# Échanges des tickets avec le développement

## État courant

Le script local accepte les exports JSON historiques `labtools-tickets-1`, le
JSON `ticket-engine-1` et les ZIP `ticket-engine-archive` du module Android.
La clé d’application demeure **labtools**, indépendamment du nom lab-in-pocket.
Les demandes, événements et images sont conservés dans `private/tickets/`.
Aucun serveur ni mécanisme de synchronisation n’est utilisé.

## Utilisation

Depuis la racine du projet :

```sh
python3 -B android/tools/tickets/manage.py merge chemin/export.json chemin/export.zip
python3 -B android/tools/tickets/manage.py list
python3 -B android/tools/tickets/test_merge.py
```

Une commande portant sur plusieurs fichiers valide l’ensemble avant de changer
le registre. Un JSON contenant des références d’images exige que leurs fichiers
exacts soient déjà présents localement ; sinon, importer le ZIP qui les contient.
Les anciennes commandes `add` et `respond` restent disponibles. `respond`
accepte `--author` (défaut : Codex) pour nommer qui répond, et date toujours sa
réponse après le dernier événement du ticket : les dates sont à la seconde, et une
réponse écrite dans la même seconde que la demande pouvait être triée avant elle et
laisser le ticket « ouvert ». `--app` permet
de choisir une autre identité pour une intégration du moteur ; le format ancien
est exclusivement réservé à `labtools`.

`exchange.py` ne dépend que de Python standard et n’écrit aucun fichier. Il
expose la validation, la lecture JSON/ZIP, les chemins d’images et l’union des
événements. `manage.py` ajoute le stockage local et la projection Markdown.
Les fonctions `save` et `import_files` acceptent un chemin de registre explicite
pour leur intégration et leurs tests ; la commande emploie celui du projet.

## Conservation et frontière des fichiers

Le contrat des données est décrit dans
[`android/ticket-engine/README.md`](../../ticket-engine/README.md). Les champs
inconnus des demandes et événements sont conservés et participent à la
détection des conflits. Les demandes originales sont immuables ; seule l’union
des événements est permise. L’ordre de présentation suit leur date et leur
identifiant. Même la présence explicite d’une liste d’images vide est conservée :
ajouter ou retirer cette clé d’un événement existant est un conflit.

Les règles de reconnaissance des images, leurs noms et leurs limites viennent
du code de ℓouis dans vers-sans-blason, `TicketImages` de
`android/app/src/main/java/fr/verssansblason/app/phone/PhoneBundle.kt`, lui-même
adapté de `tickets.py`. Il s’agit de signatures PNG/JPEG/GIF/WebP, pas d’un
décodage complet d’image. Le dossier d’une pièce jointe est calculé avec le
SHA-256 de l’identifiant UTF-8 ; l’identifiant ne devient jamais un chemin brut.

Le ZIP doit déclarer exactement chaque membre dans son manifeste. Noms,
tailles, empreintes, signatures, liens symboliques, doublons, identité de
l’application et limites décompressées sont vérifiés avant toute écriture.
Les limites sont de 4 000 000 octets par JSON, 10 Mio par image, 12 images par
ticket, 1 000 membres et 256 Mio par archive et son contenu décompressé.
Les destinations locales symboliques et les fichiers d’image divergents sont
refusés. Aucune extraction générique d’archive n’est effectuée.

Les écritures sont sérialisées par un verrou local. Une copie vérifiée de
l’ancien JSON précède chaque enregistrement. Les images nouvelles sont écrites
sans écrasement, puis le registre est remplacé atomiquement : ce remplacement
constitue la validation de la transaction. `HISTORY.md`, dérivé du registre,
montre l’outil courant et les liens locaux des photos. Si le remplacement JSON
échoue, son ancienne version demeure intacte et la vue Markdown est restaurée.
Après un échec d’entrée/sortie, des fichiers d’image valides sans référence et
des fichiers de préparation peuvent rester : aucun ancien fichier n’est supprimé.
Un arrêt brutal entre les deux remplacements peut laisser la vue Markdown en
avance ; le JSON demeure la référence, et le prochain enregistrement régénère
la vue. Les deux fichiers ne sont pas présentés comme une transaction système
unique.

## Vérification

Les tests utilisent uniquement des tickets synthétiques sous
`android/build/verification/ticket-python-*`, jamais le registre privé réel.
Leurs fichiers restent disponibles pour inspection. Ils vérifient notamment
les anciens exports, l’idempotence, les conflits, les images absentes, les
empreintes, les signatures, les limites ZIP, les chemins dangereux, les liens,
les doublons et le maintien du registre en cas d’échec de validation ou de
remplacement. Aucun paquet Python externe n’est requis.

Si les tests JVM de `ticket-engine` ont produit
`android/ticket-engine/build/interoperability/kotlin-tickets.zip`, les tests
Python importent aussi cet export Kotlin, vérifient les images et répètent la
fusion. Sans cette sortie de construction, seul ce test d’interopérabilité est
annoncé comme ignoré ; les autres contrôles restent indépendants d’Android.
