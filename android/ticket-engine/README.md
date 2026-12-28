# Moteur de tickets Android

## État courant

Le système de reports de vers sans blason est extrait en bibliothèque Android,
à la demande de ℓouis du 19 novembre 2026. Le module ne dépend ni de labtools,
ni des poèmes, ni du serveur ou de la synchronisation de VSB. La coquille fournit
sa clé stable, son nom affiché, les outils proposés, l’outil courant, son thème,
le dossier privé de stockage et une capture facultative.

Formulaire sans sujet, historique indépendant, pièces jointes explicites,
miniatures et zoom sont implémentés. Les échanges JSON/ZIP et les migrations
sont contrôlés par les tests JVM ; la vérification visuelle Android appartient
à la recette de la coquille. Dernier tour : extraction, compatibilité historique
et échanges avec le consommateur Python, 19 novembre 2026.

## Contrat avant implémentation

- Formulaire directement ouvert, note sans sujet, type, priorité, plateforme
  Android détectée, outil modifiable. Historique dans une fenêtre indépendante
  qui conserve la note et les images en attente. Aucune suppression de report.
- Une image est jointe uniquement sur action : presse-papiers, capture proposée,
  galerie. PNG, JPEG, GIF et WebP reconnus à leurs octets ; 12 images par ticket,
  10 Mio chacune. Miniatures et visionneuse zoomable ; ajout ultérieur possible.
- Les anciens `labtools-tickets-1` restent lus pour la clé stable `labtools`
  uniquement, même quand le nom affiché est `lab-in-pocket`. Identifiants, titres techniques,
  demandes, origines initiales et événements existants ne sont jamais réécrits.
  Un changement d’outil ou un ajout d’images est un nouvel événement ; les quatre
  états historiques restent disponibles. Le titre technique des nouvelles
  demandes est dérivé, sans champ utilisateur.
- Format enrichi : `ticket-engine-1`, `format_version: 1`, `app` et `tickets`.
  Les records et événements anciens gardent leurs clés. Un événement optionnel
  `action: tool` porte `tool` ; `action: images` porte `images`, liste de
  `{name,type,size,sha256}`. Même identifiant de demande ou d’événement avec des
  données divergentes : import refusé. Union idempotente des événements.
  Les métadonnées inconnues des records/événements sont conservées ; les clés
  supplémentaires d’une image sont refusées. `images: []` explicite reste
  distinct d’une clé absente. UTF-8 invalide, demi-surrogates, doublons de clés
  JSON et nombres non finis sont refusés ; les textes sont bornés à 10 000
  unités UTF-16, les historiques à 1000 tickets et 500 événements par ticket.
- Images nommées comme dans VSB : `NN-<12 premiers hex SHA-256>.<extension>`.
  Leur dossier est le SHA-256 UTF-8 de l’identifiant du ticket : un identifiant
  historique ne devient jamais directement un chemin.
- ZIP : `manifest.json`, `tickets.json`, `images/<hash-id>/<nom>`.
  Manifeste `ticket-engine-archive`, version 1, `app`, `files` contenant
  `{path,size,sha256}` pour chaque autre entrée. Liste exacte, limites 256 Mio,
  1000 entrées, JSON 4 Mio, contrôle des empreintes et signatures. Aucun chemin
  absolu, traversée, antislash, lien ou doublon accepté. Tout est vérifié avant
  enregistrement ; un fichier illisible ou un import invalide reste inchangé.
- Les images sont écrites avant le registre qui les référence ; aucune image
  différente n’écrase un fichier existant. Les précédentes révisions du registre
  sont conservées. Les échanges passent par les sélecteurs Android explicites.
- Un JSON contenant des références à des images ne peut être importé seul que
  si ces images exactes sont déjà dans le stockage de destination. Le ZIP est
  l’échange autonome des tickets et de leurs fichiers. Le JSON historique reste
  exportable tant qu’aucun nouvel événement d’outil ou d’image ne l’enrichit.

## Intégration dans une coquille

La dépendance est `implementation(project(":ticket-engine"))`. La coquille
active Compose, fournit un `MaterialTheme`, et choisit un dossier dans son
stockage privé. Android 26 au minimum, aucune permission réseau ou stockage.

```kotlin
val repository = remember {
    TicketRepository(File(context.filesDir, "tickets"), appKey = "labtools", author = "Utilisateur")
}
val config = TicketConfig(
    appKey = "labtools", appLabel = "lab-in-pocket",
    tools = toolTitles, initialTool = currentTool,
)
TicketsScreen(config, repository, onClose, capturedImage = captured)
```

API publique par partie :

- `core` : `Ticket`, `TicketEvent`, `TicketImage`, `newTicket`, `mergeTickets`,
  validation et signatures. Aucun calcul photonique ni classe Android.
- `storage` : `TicketRepository`, `TicketJson`, `TicketArchive`, écritures
  atomiques et sauvegardes. `save` refuse aussi toute suppression ou réécriture
  d’un record/événement déjà présent. Imports prévalidés avant écriture.
- `attachments` : `TicketAttachments`, attente de pièces jointes, sélecteurs
  `content://`, transcodage HEIF si Android le décode ; `TicketCapture`.
- `ui` : `TicketConfig`, `TicketsScreen`, `ZoomImage`. Le thème et les polices
  viennent de l’application hôte. Aucun import du catalogue de lab-in-pocket.

La capture est un hook fourni par la coquille : avant d’ouvrir sa fenêtre de
tickets, elle peut appeler `TicketCapture.capture(context)` depuis une coroutine
sur le thread principal. Le résultat est un `ByteArray?` PNG ; passer ce résultat
à `capturedImage`. Il reste proposé jusqu’au geste « Capture », sans ajout
automatique à la demande. `null` masque cette possibilité.

L’adaptateur historique dans `app/.../tickets/` ne contient que les types alias,
la clé `labtools`, le nom affiché, le dossier privé et les titres de
`ToolRegistry.matching("")`. Un autre projet remplace ces quelques valeurs.
Les noms de fichiers exportés utilisent le nom affiché ; jamais la clé de fusion.

## Provenance et réemploi

Code de ℓouis repris et adapté de son application Vers sans blason, `android/app/src/main/java/fr/verssansblason/app/` :

- `ui/TicketsScreen.kt` : ordre du formulaire, historique distinct et images.
- `ui/Phone.kt` : lecture bornée, presse-papiers explicite, images en attente.
- `phone/PhoneBundle.kt` : `TicketIds` et `TicketImages`, signatures et noms.
- `ui/ZoomImage.kt` : gestes, centrage, limites du zoom (copie de son moteur).
- `texts/Json.kt` : lecteur/écrivain Kotlin, exécutable aussi dans les tests JVM.
- `phone/PhoneStore.kt` : contrôle des images avant stockage et écriture atomique.

Les fonctions réellement copiées gardent leur auteur et leur provenance dans
leur source. Le format historique de labtools et ses événements sont conservés
par un adaptateur ; le format VSB de poèmes/paquets n’est pas importé. Aucun
fichier de données, police ou image de démonstration n’appartient à ce module.
Les tests originaux `JsonTest` et `ZoomImageTest` sont copiés avec leur provenance,
sans retrait de cas. Les adaptations locales ajoutent la validation stricte du
JSON, les archives indépendantes des poèmes, l’historique append-only labtools,
les clés d’application et l’absence de purge. Elles ne constituent pas une
réécriture des formats VSB `PhoneBundle` ou de la synchronisation.

## Vérification

Depuis `android/` :

```sh
./gradlew --offline --no-daemon :ticket-engine:testDebugUnitTest :ticket-engine:lintDebug
python3 -B -m unittest discover -s tools/tickets -p 'test_*.py'
```

Les tests couvrent la migration de l’ancien JSON avec sauvegarde exacte,
la conservation des titres/demandes/événements et métadonnées, les conflits,
les changements d’outil, les ajouts d’images, les imports répétés, les images
manquantes/corrompues, limites/signatures/empreintes et les archives avec chemin
absolu, traversée, antislash, doublon ou lien. Les calculs de zoom et le lecteur
JSON restent vérifiés par les tests de VSB.

Le test d’échange écrit une archive synthétique à
`build/interoperability/kotlin-tickets.zip` pour une lecture croisée par le
consommateur Python `tools/tickets/exchange.py`. Les fixtures et rapports restent
dans `build/`, hors sources et sans données de l’application.

## Limites

Module Android/Compose réutilisable ; le noyau et les archives utilisent Kotlin
et Java sans activité Android. Ce n’est pas un service réseau ni une application
de bureau. Les GIF sont montrés sous forme d’image fixe. La signature de fichier
ne prouve pas que chaque image est décodable ; l’affichage gère cet échec.
Pas de suppression automatique des anciens tickets, captures ou brouillons.
Les images en attente et les sauvegardes accumulées ne sont pas purgées ; la
coquille peut prévoir ultérieurement une commande explicite de gestion de place.
Le brouillon est conservé pendant l’ouverture de l’historique et la recréation
de l’écran par Android, pas après fermeture volontaire de la fenêtre de tickets.
