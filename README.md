# Canapé

**Regarder un film à deux (ou à quelques-uns), chacun chez soi, en se voyant et en s'entendant.**

Production : <https://canape.mawena.cloud> (privée, sur invitation) · Dépôt : <https://github.com/mawena/Canape>

Canapé est une petite plateforme privée que l'on héberge soi-même sur un serveur (VPS) : on y range ses films, on invite
ses proches, et on les regarde ensemble, au même instant, avec les caméras et les voix. L'ambiance visée : un salon la
nuit, une lampe allumée, l'écran qui éclaire les visages.

## À quoi ça sert

Regarder un film à distance avec Google Meet, c'est partager son écran : l'image est saccadée, le son du film écrase la
voix (ou l'inverse), et la qualité dépend de la connexion de celui qui partage.

Avec Canapé, **personne ne partage son écran**. Chaque navigateur lit le film directement depuis le serveur, à sa
propre qualité, et la lecture est synchronisée (lecture, pause, déplacement). Le son du film **et** la voix passent en
même temps, chacun avec son volume. Les caméras et les micros circulent directement entre les participants.

## Fonctions

**Comptes et accès**
- Inscription libre (réglable) : n'importe qui peut créer son compte sur `/inscription` ; l'administrateur peut aussi inviter par lien (valable 7 jours, usage unique), fermer les inscriptions ou fixer leurs limites.
- Connexion facultative par **Portier** (OpenID Connect, second facteur) en plus du mot de passe, pour les comptes liés ; désactivée par défaut.
- Deux rôles : `admin` et `viewer` ; quota d'espace par compte, droit de téléverser retirable.
- Un film est privé par défaut ; son propriétaire le partage avec certains comptes ou avec tous.

**Films**
- Galeries (grille d'affiches, recherche, filtres), affiches et résumés via TMDB si l'on fournit une clé.
- Téléversement par morceaux (protocole tus) : pause, reprise, coupure de connexion sans tout recommencer.
- Lecture de tous les formats sans conversion à la main : lecture directe quand c'est possible, sinon conversion du
  son, ou de l'image à la volée en HLS (HDR converti en SDR), et préparation à l'avance des films lourds.
- Versions allégées 480p, 720p et 1080p tirées d'un film préparé, et choix de la qualité à la lecture (retenu par
  appareil ; automatique selon la connexion).
- Ajout d'un film par lien magnet ou fichier `.torrent` : téléchargement suivi, plus gros film et sous-titres choisis.
  **Transmission** (`transmission-daemon`, sur le serveur) télécharge tous les torrents, y compris ceux des trackers
  privés, et les partage ; WebTorrent (processus enfant) ne sert plus qu'en secours. Voir « Torrents et Transmission ».
- Recherche de films et séries sur les sources publiques (The Pirate Bay via APIBay, EZTV) depuis la page Recherche, avec
  un bouton « Ajouter » qui les envoie directement dans la galerie. Facultativement, une recherche assistée par IA
  comprend une phrase vague, lance d'autres requêtes dont des françaises, et classe les résultats (voir « Recherche de
  torrents »).
- **Musique et sagas** : onglet « Musique » (titres audio avec lecteur fixe, clips vidéo ; étiquettes et pochette lues dans les fichiers) ; les films d'une même saga (« Dune », « Dune : Deuxième partie »…) se regroupent en une carte « Saga ».
- **Sagas manuelles** : regroupe des films de titres différents dans des sagas, avec sous-sagas imbriquées ; création, renommage, suppression et rangement depuis la galerie (menu « ⋯ », sélection multiple).
- **Playlists et lecture enchaînée** : listes de films personnelles (onglet « Playlists »), à lire d'une traite ou à lancer en soirée. La page `/regarder` enchaîne les films avec le bandeau « À suivre » façon Netflix (épisode suivant automatique, annulable) ; Précédent et Suivant pendant une lecture enchaînent sans retoucher « Lecture ». La position et le « vu » sont retenus par compte : les séries proposent « Reprendre S01E03 », « Regarder la saison » et l'avancement de chaque épisode.
- Sous-titres intégrés extraits à la demande ; choix de la langue et des sous-titres.

**Séances et salle**
- Séance créée en choisissant un film, avec un lien à envoyer aux invités ; l'hôte retrouve ce lien à tout moment, même film lancé (bouton « Inviter » de la salle et du sas, « Copier le lien » dans la liste des séances) sans interrompre la lecture.
- Gestion des séances : l'hôte supprime ses séances depuis la liste (avec confirmation) ; un administrateur peut tout faire (voir « Toutes les séances », modifier, supprimer). Une séance non lancée passe dans « Passées » 4 h après l'heure prévue.
- Soirée à plusieurs films : dans « Nouvelle séance », « Ajouter un autre film » construit le programme (ordre réglable par les boutons monter et descendre, au clavier aussi). Entre deux films, un entracte de 5 minutes chez tout le monde, avec l'affiche du film suivant et le même compte à rebours pour tous (même après un rechargement) ; l'hôte peut « Lancer maintenant » ou ajouter 5 minutes, et à zéro le film suivant démarre pour tous. Le chat, les caméras et les réactions continuent pendant l'entracte. Dans la salle, le panneau « Programme de la soirée » montre les films (l'hôte y ajoute, retire ou réordonne les films à venir, et peut passer au film suivant). L'écran de fin n'arrive qu'après le dernier film. Une séance prévue pour un seul film peut devenir une soirée en cours de route : l'hôte y a aussi le bouton « Programme » et ajoute un film depuis la salle, sans recréer la séance (les invités voient le bouton à partir de deux films).
- Lecture synchronisée, appel vidéo WebRTC, chat, réactions qui flottent, compte à rebours, indicateur de synchro.
- Langue partagée par tous ; sous-titres choisis par chacun, rien que pour soi (sans mettre les autres en pause), avec leur taille (petits, normaux, grands). L'appareil retient la langue des sous-titres d'un film à l'autre ; sans choix, les sous-titres « forcés » de la langue du film s'affichent tout seuls. Sous-titres décalés ? « Plus tôt » / « Plus tard » les recale par pas de 0,5 s, rien que pour soi, et l'appareil retient le réglage pour ce film. Libellés en clair : « Français (sourds et malentendants) », « Français 1 » et « Français 2 » pour deux pistes de même nom.
- Agenda : « Ajouter à l'agenda » (liste des séances, séance créée, carte de l'accueil) télécharge un fichier `.ics` (RFC 5545) : date prévue, durée du film (2 h si inconnue), rappel 15 minutes avant, adresse de la séance (jamais le lien d'invitation).
- Notifications (Web Push) : « Camille est dans la salle » quand quelqu'un entre dans une séance où tu n'es pas encore. Accord explicite, appareil par appareil, dans Compte, « Notifications sur cet appareil » (interrupteur, essai). Au plus une notification par personne et par séance toutes les 10 minutes. La notification, chiffrée, ne contient que le prénom, le titre et l'adresse de la séance, et ne passe que par le service de notifications du navigateur de la personne. Sur iPhone : seulement une fois Canapé ajouté à l'écran d'accueil.
- Reprise là où l'on s'était arrêté, historique des séances.
- Films à voir ensemble : dans la galerie, le cœur posé sur chaque affiche dit « J'ai envie de le voir » (le même bouton est sur la fiche du film), avec le nombre de personnes qui en ont envie. L'accueil montre dans « À voir ensemble » les films qui plaisent, ceux voulus par plusieurs en tête, avec qui en a envie ; « Lancer une séance » ouvre la création pré-remplie avec le film et les personnes intéressées. L'envie disparaît quand tu as regardé le film jusqu'au bout pendant une séance. Un film privé n'est jamais montré à qui ne peut pas le voir ; les envies de personnes que tu ne connais pas ne sont ni montrées ni comptées.
- Fin de séance : à la fin du film (ou quand l'hôte termine la séance), un écran « C'était bien. 1 h 52 ensemble » avec les présents et une note d'un mot (coup de cœur, bien, bof) que chacun voit arriver en direct ; « Revoir la fin » le ferme, il ne revient pas tout seul. L'historique garde le souvenir de chaque séance (présents, temps ensemble, notes) et permet de noter après coup.

**Application**
- Interface en français, installable sur téléphone et ordinateur (PWA). Thème clair par défaut, façon programme de cinéma imprimé (papier crème, encre noire, accent rouge), sombre en option ou selon l'appareil ; direction artistique dans `docs/DESIGN.md`.
- Mise en production automatique par GitHub Actions, avec retour arrière automatique en cas d'échec.

## Comment ça marche

```
 Navigateurs ──HTTPS / WebSocket──▶ nginx ──▶ Canapé (Node.js) ──▶ ffmpeg
      │                                            │                (conversion à la volée,
      │                                            │                 préparation, sous-titres)
      │                                            ├── SQLite (comptes, films, séances)
      │                                            └── films, cache, téléversements (disque)
      │
      └──── WebRTC, pair à pair : caméras et voix ────▶ autres navigateurs
                      (relais TURN si le réseau l'empêche)
```

- Les films, le chat et la synchronisation passent par le serveur ; les caméras et les voix vont d'un navigateur à
  l'autre. Le serveur ne fait que donner l'adresse des serveurs STUN/TURN.
- nginx est devant : il porte le HTTPS, le téléversement sans tampon, la lecture des médias et les WebSocket.
- La lecture « universelle » (direct, son converti, image convertie, préparation) est décrite dans
  [`docs/CONCEPTION.md`](docs/CONCEPTION.md), section « Lecture universelle ».

## Prérequis du serveur

- Un VPS **Ubuntu** avec accès root, **nginx** et **certbot** (certificat Let's Encrypt) ; un nom de domaine qui pointe
  dessus. Canapé peut cohabiter avec d'autres sites : l'installation ne redémarre jamais nginx et le service tourne en
  basse priorité.
- **Node.js 26** (Node exécute le TypeScript directement, rien n'est compilé sur le serveur). Le script d'installation
  n'installe jamais Node : on lui indique le Node à copier (`--node`).
- **ffmpeg** et **ffprobe**.
- De la place disque pour les films, le cache de conversion et les téléversements.
- **Processeur** : la conversion à la volée demande un processeur correct. D'après les mesures de
  [`docs/RECHERCHE-TECHNIQUE.md`](docs/RECHERCHE-TECHNIQUE.md) (4 fils de calcul) : un film 1080p se convertit à
  environ 73 images par seconde, un film **4K HDR** vers du SDR 1080p à environ 27 images par seconde, soit à peine plus
  que le temps réel. Sur un petit VPS, **préparez les films 4K HDR à l'avance** (la préparation automatique s'en
  charge, `CANAPE_PREPARATION_AUTO`) plutôt que de les convertir pendant la séance. Les films lisibles directement
  (H.264 8 bits dans un MP4, par exemple) ne coûtent presque rien au serveur.
- Facultatif : un relais **TURN** (coturn) pour les réseaux qui bloquent l'appel pair à pair.

## Installation sur le VPS

Résumé ; le guide complet est [`docs/DEPLOIEMENT.md`](docs/DEPLOIEMENT.md) (disposition des fichiers, garanties pour
nginx, retour arrière, désinstallation).

```bash
git clone git@github.com:mawena/Canape.git && cd Canape
sudo ./deploiement/installer-serveur.sh --domaine canape.exemple.fr --port 8780 --node /chemin/vers/node
```

Options : `--domaine`, `--port`, `--node`, `--paquet <canape-x.y.z.tar.gz>`, `--essai` (décrit ce qui serait fait sans
rien modifier), `--desinstaller`. Sans `--paquet`, le script télécharge le paquet de la dernière release GitHub et
vérifie son `SHA256SUMS` : rien n'est construit sur le serveur. Le script peut être relancé.

Il installe le service systemd `canape`, la configuration `/etc/canape/canape.conf`, la commande `canape`, et ajoute le
site à nginx (avec `nginx -t` avant et après, et retour à l'état d'origine si la configuration est refusée).

Vérifier : `systemctl status canape`, `journalctl -u canape -f`, `curl -s http://127.0.0.1:8780/api/etat`.

## Mise à niveau depuis la 0.1

La 0.1 (salon à mot de passe commun) a disparu. Pour passer à la 1.0 : relancer **la même commande**
`installer-serveur.sh --domaine <votre-domaine> --port <votre-port> …`. Le script garde le port, les dossiers et le
certificat, met la configuration à niveau (le mot de passe commun et le secret de la 0.1 n'existent plus), remplace
l'unité systemd et complète nginx.

Les films posés à plat dans le dossier des films ne sont **pas** déplacés : après avoir créé le compte admin, les
importer dans sa galerie.

```bash
sudo canape films importer /srv/canape/films --proprietaire <identifiant-admin>            # les déplace
sudo canape films importer /srv/canape/films --proprietaire <identifiant-admin> --copier   # les copie
```

## Premier compte administrateur

À la fin de l'installation, le script lance `canape admin inviter --role admin` et affiche le **lien d'invitation de
l'administrateur** (au premier démarrage sans compte, le serveur l'écrit aussi dans son journal : `journalctl -u canape`) : l'ouvrir dans le navigateur et
choisir son identifiant et son mot de passe. Pour en recréer un :

```bash
sudo canape admin inviter --role admin
```

## Mise en production automatique

Un push sur `main` met la production à jour : GitHub Actions vérifie (types, tests, construction), construit le paquet
`canape-<version>.tar.gz` avec son `SHA256SUMS`, l'envoie au serveur par SSH avec une clé qui ne peut faire que cela, et
le serveur bascule sur la nouvelle version (sauvegarde de la base, vérification de `/api/etat`, **retour arrière
automatique** si ça échoue). Un tag `v*` publie en plus la release GitHub.

Préparation, une seule fois :

1. Sur le poste : `ssh-keygen -t ed25519 -N "" -C canape-deploiement -f ~/.ssh/canape-deploiement`
2. Sur le VPS : `sudo /opt/canape/deploiement/preparer-deploiement-auto.sh <clé-publique.pub>` (option `--essai` pour
   voir sans rien modifier, `--retirer` pour tout défaire).
3. Dans GitHub, environnement `production`, les secrets `VPS_HOTE`, `VPS_PORT`, `VPS_UTILISATEUR`, `VPS_CLE_SSH` et
   `VPS_EMPREINTE_HOTE`.

Le détail (valeurs des secrets, ce que fait chaque étape, codes de sortie) est dans
[`docs/DEPLOIEMENT.md`](docs/DEPLOIEMENT.md), section « Déploiement automatique ».

## Sauvegarde de la base

Chaque nuit vers 4 h 30, `canape-sauvegarde.timer` lance `deploiement/sauvegarder` : copie cohérente de la base
SQLite (sans arrêter le service), contrôle d'intégrité, compression zstd, envoi par rclone vers
`storagebox:canape/sauvegardes` (Storage Box Hetzner), puis **relecture de la copie envoyée** et nouveau contrôle.
Les copies de plus de 30 jours sont effacées. Réglages par l'environnement : `CANAPE_SAUVEGARDE_DEST`,
`CANAPE_SAUVEGARDE_JOURS`, `CANAPE_RCLONE_CONF`.

```bash
# installation (une fois)
sudo install -m 644 /opt/canape/actuelle/deploiement/canape-sauvegarde.{service,timer} /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now canape-sauvegarde.timer
# sauvegarde à la main, et journal
sudo systemctl start canape-sauvegarde.service && journalctl -u canape-sauvegarde -n 5
```

Restaurer : récupérer le fichier (`rclone --config /etc/canape/rclone.conf copyto storagebox:canape/sauvegardes/<fichier>.zst
/tmp/b.zst`), `zstd -d /tmp/b.zst`, arrêter `canape`, remplacer `canape.sqlite` dans le dossier des données (en
retirant `-wal` et `-shm`), relancer `canape`.

## Mise en ligne web

Canapé est une **application privée** : elle n'est pas indexée (`noindex` en balise, en-tête `X-Robots-Tag` et
`robots.txt` qui interdit tout), et il n'y a pas de sitemap. Le reste suit les règles de mise en ligne communes :

- **Pages légales** publiques : `/mentions-legales`, `/confidentialite`, `/cgu` (liées en pied de page et à
  l'inscription).
- **Vraies 404** : le serveur connaît la liste des routes du client (`serveur/src/commun/routes-client.ts`, vérifiée
  par un test qui parcourt `client/src/routes`) ; une adresse inconnue répond 404 avec la page d'erreur du client.
  Quand Node ne répond pas, nginx sert sa page d'attente `50x.html`.
- **Mesure d'audience** Umami (stats.mawena.cloud) : sans cookie, anonyme, Do Not Track respecté, identifiants retirés
  des adresses avant envoi ; autorisée dans la CSP (`script-src`, `connect-src`).
- **En-têtes** : CSP stricte à hachages, HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy` ; nginx compresse
  (gzip) et masque sa version.

## Utilisation

**Inviter quelqu'un** : en tant qu'admin, ouvrir l'administration, page Invitations, choisir le rôle (viewer en
général) et envoyer le lien. En ligne de commande : `sudo canape admin inviter` (ou `--role admin`, `--jours 7`). Pour un
mot de passe oublié : `sudo canape admin reinitialiser <identifiant>`.

**Ajouter un film** : dans une galerie, glisser-déposer le fichier. Le téléversement peut être mis en pause et repris. La
fiche du film permet de le partager, de choisir les pistes et de le préparer à l'avance.

**Chercher un film à ajouter** : page Recherche, tape un titre (ajoute « french » pour une VF) et « Ajouter » sur la
bonne ligne. « Avec l'IA », si elle est configurée, accepte une phrase vague (« le film avec Sigourney Weaver où
l'alien sort du ventre »), écrit elle-même les requêtes et explique ses choix.

**Lancer une séance** : depuis l'accueil, toucher un film puis « Lancer » : la séance est créée et le lien est là (les réglages de date et d'invités sont dans « Plus d'options »). L'accueil montre d'abord la séance en cours ou la prochaine, les films à reprendre et les téléchargements en cours. Il suffit ensuite d'envoyer le lien de la séance aux invités (ou les
inviter parmi les comptes). Chacun rejoint la salle, autorise sa caméra et son micro, et la lecture démarre pour tous.

**Soirée de plusieurs films** : dans « Séances », « Lancer une séance », choisir un premier film puis « Ajouter un autre
film » et cocher les suivants ; leur ordre se règle avec les flèches de la liste « Les films de la soirée ». La liste des
séances, la carte de l'accueil et le sas annoncent « 2 films : … ». Dans la salle, le bouton « Programme de la soirée »
de la barre (icône de liste) ouvre le programme (en lecture seule pour les invités). À la fin d'un film, l'entracte s'ouvre chez tout le monde ;
l'hôte peut lancer le film suivant tout de suite ou rallonger l'entracte de 5 minutes. Chaque film vu entre dans
l'historique, et l'écran de fin, après le dernier film, demande « Un mot sur cette soirée ? ».

**Agenda et notifications** : sur une séance qui a une date, « Ajouter à l'agenda » donne un fichier `.ics` que l'agenda de l'appareil ouvre. Pour être prévenu quand quelqu'un entre dans la salle : Compte, « Notifications sur cet appareil », activer l'interrupteur (le navigateur demande alors sa permission), puis « Envoyer un essai ». Aucune configuration serveur : les clés VAPID sont créées au premier démarrage et gardées en base (ne jamais les supprimer : tous les abonnements deviendraient muets). Le serveur doit pouvoir joindre en HTTPS les services de notifications des navigateurs (Mozilla, Google, Apple).

**Conseils**
- **Casque conseillé** : sans casque, le micro reprend le son du film et renvoie de l'écho aux autres.
- **HTTPS obligatoire** : les navigateurs refusent la caméra et le micro hors HTTPS (sauf sur `localhost`).
- **L'appel ne passe pas** (réseau d'entreprise, 4G stricte…) : configurer un relais TURN (`CANAPE_TURN_URLS` et
  `CANAPE_TURN_SECRET`, voir ci-dessous).
- Les films lourds (4K, HDR) se préparent à l'avance depuis leur fiche ou automatiquement quand le serveur est calme.

**Inscription libre, côté visiteur** : sur `/connexion`, le lien « Créer un compte » (visible seulement quand c'est ouvert)
mène à `/inscription` : prénom, identifiant, mot de passe (au moins 10 caractères, jauge et confirmation), couleur, et la
case « J'accepte les règles d'usage » (page `/regles`, lisible sans compte). Une fois inscrit, il arrive connecté sur
l'accueil avec les premiers pas. Si l'administrateur a fermé les inscriptions (ou si le maximum est atteint), la page
l'explique. Ses films restent privés tant qu'il ne les partage pas.

**Inscription libre** : page Réglages de l'administration (ou `sudo canape admin inscriptions ouvrir|fermer`) :
`inscriptionsOuvertes` (défaut : oui), `quotaInscriptionOctets` (défaut 20 Go par inscrit), `torrentsInscrits` (défaut :
non, un inconnu ne fait pas télécharger de torrents au serveur sans ton accord ; le droit se donne compte par compte
dans la page Comptes) et `maxComptesInscrits` (défaut 100). Un inscrit ne voit pas les autres comptes : il retrouve
quelqu'un par son identifiant exact pour partager un film ou l'inviter à une séance.

## Configuration

Réglages dans `/etc/canape/canape.conf` (format `CLÉ=valeur`, `#` pour un commentaire ; modèle commenté :
[`deploiement/canape.conf.exemple`](deploiement/canape.conf.exemple)), ou en variables d'environnement `CANAPE_*`
(prioritaires sur le fichier). Le fichier se désigne par `--config <fichier>` ou `CANAPE_CONFIG`. Après modification :
`sudo systemctl restart canape`. Les tailles s'écrivent `100G`, `512M`, `1.5 Go`…

| Variable | Défaut | Rôle |
|---|---|---|
| `CANAPE_HOTE` | `127.0.0.1` | adresse d'écoute (derrière nginx, laisser en local) |
| `CANAPE_PORT` | `8080` | port d'écoute |
| `CANAPE_URL_PUBLIQUE` | `http://localhost:8080` | adresse publique : liens d'invitation, contrôle d'`Origin`, cookie `Secure` si HTTPS |
| `CANAPE_DERRIERE_PROXY` | `0` | `1` : faire confiance aux en-têtes `X-Forwarded-*` de nginx |
| `CANAPE_DONNEES` | `./donnees` | base SQLite et sauvegardes |
| `CANAPE_FILMS` | `./films` | films |
| `CANAPE_CACHE` | `./cache` | segments HLS, sous-titres extraits, index d'images clés |
| `CANAPE_TELEVERSEMENTS` | `./televersements` | téléversements en cours |
| `CANAPE_TORRENTS` | `1` | `0` désactive l'ajout par torrent |
| `CANAPE_TELECHARGEMENTS` | à côté de `CANAPE_TELEVERSEMENTS` (VPS : `/srv/canape/telechargements`) | données des torrents en cours et `.torrent` gardés |
| `CANAPE_TORRENT_MOTEUR` | `auto` | `auto` : Transmission s'il répond, sinon WebTorrent ; `transmission` ; `webtorrent` |
| `CANAPE_TRANSMISSION_URL` | `http://127.0.0.1:9091/transmission/rpc` | RPC de Transmission (avec `CANAPE_TRANSMISSION_UTILISATEUR` et `CANAPE_TRANSMISSION_MOT_DE_PASSE`) |
| `CANAPE_TORRENT_PARTAGE_PRIVES` | `toujours` | torrents privés : partagés jusqu'à ce qu'on les retire (`toujours`) ou jusqu'à un ratio |
| `CANAPE_TORRENT_SIMULTANES` | `2` | téléchargements actifs en même temps (les autres attendent) |
| `CANAPE_TORRENT_PARTIEL` | vide | dossier local des téléchargements en cours (évite d’écrire pièce par pièce sur un disque réseau) |
| `CANAPE_TORRENT_DEBIT_MAX` | `0` | octets/s reçus au plus (`0` = sans limite ; `20M` accepté) |
| `CANAPE_TORRENT_ENVOI_MAX` | `1M` | octets/s envoyés au plus |
| `CANAPE_TORRENT_PARTAGE` | `0` | torrents publics : ratio de partage après la fin (`0` = retiré de Transmission dès la fin ; sinon gardé jusqu'au ratio, 24 h au plus) |
| `CANAPE_TORRENT_PORT` | `0` | port d'écoute des pairs (`0` = au hasard ; un port fixe ouvert dans le pare-feu aide) |
| `CANAPE_IA_ADRESSE` | vide | service d'IA compatible OpenAI pour la recherche assistée (vide : bouton « Avec l'IA » masqué) |
| `CANAPE_TORZNAB_URL`, `CANAPE_TORZNAB_CLE` | vides | flux Torznab de Prowlarr ou Jackett (un par indexeur, séparés par des virgules) pour les sources francophones ; vide : source désactivée |
| `CANAPE_IA_MODELE` | `llama-3.3-70b` | modèle demandé au service |
| `CANAPE_IA_CLE` | vide | clé du service (Bearer, facultative) |
| `CANAPE_TELEVERSEMENT_MAX` | `100G` | taille maximale d'un téléversement |
| `CANAPE_QUOTA_DEFAUT` | `100G` | quota par défaut d'un compte |
| `CANAPE_CACHE_MAX` | `20G` | taille maximale du cache |
| `CANAPE_TRANSCODAGE_FILS` | moitié des cœurs (au moins 1) | fils de calcul de ffmpeg (1 à 256) |
| `CANAPE_TRANSCODAGE_PRIORITE` | `10` | priorité `nice` de ffmpeg (0 à 19) |
| `CANAPE_PREPARATION_AUTO` | `1` | préparer automatiquement les films qui ne se lisent pas directement |
| `CANAPE_REMPLACER_ORIGINAUX` | `oui` | une fois la version préparée prête, y ajouter les pistes audio et sous-titres de l'original puis le supprimer (jamais pendant un partage) ; `non`, ou l'identifiant d'un film pour l'essayer en gardant l'original |
| `CANAPE_QUALITES_CHARGE` | `0,8` | charge par cœur au-delà de laquelle préparations et versions allégées automatiques attendent (10 min au plus) |
| `CANAPE_TMDB_CLE` | vide | clé TMDB (affiches et résumés) |
| `CANAPE_MUSICBRAINZ` | `1` | retrouver en ligne (iTunes puis MusicBrainz) artiste, titre, album, année et genre des clips et morceaux ; `0` pour couper |
| `CANAPE_ICE` | STUN public de Google | serveurs STUN/TURN donnés aux navigateurs (liste JSON) |
| `CANAPE_TURN_URLS` | vide | URL du relais TURN, séparées par des virgules |
| `CANAPE_TURN_SECRET` | vide | secret partagé avec coturn (identifiants temporaires par navigateur) |
| `CANAPE_TLS_CERT`, `CANAPE_TLS_CLE` | vides | HTTPS servi directement par Node (inutile derrière nginx) |
| `CANAPE_PORTIER` | `0` | `1` : bouton « Se connecter via Portier » en plus du mot de passe (voir ci-dessous) |
| `CANAPE_PORTIER_EMETTEUR` | `https://portier.mawena.cloud` | émetteur OpenID Connect de Portier |
| `CANAPE_PORTIER_CLIENT_ID` | `canape` | client déclaré dans Portier |
| `CANAPE_PORTIER_SECRET` ou `CANAPE_PORTIER_SECRET_FICHIER` | vides | secret du client (ou fichier qui le contient) |
| `CANAPE_PORTIER_RETOUR` | `<CANAPE_URL_PUBLIQUE>/api/portier/retour` | adresse de retour à déclarer dans Portier |
| `CANAPE_PORTIER_COMPTES` | vide | comptes liés : `nom-portier:identifiant-canape`, séparés par des virgules |

Le contrat complet est dans [`docs/CONCEPTION.md`](docs/CONCEPTION.md), section « Configuration ».

### Connexion par Portier (facultative)

Avec `CANAPE_PORTIER=1`, la page de connexion propose aussi **« Se connecter via Portier »** (OpenID Connect,
mot de passe + second facteur chez Portier). L'identifiant et le mot de passe Canapé marchent toujours. Aucun compte
n'est créé : la personne Portier doit être liée à un compte Canapé existant par `CANAPE_PORTIER_COMPTES`
(ex. `charles-gamligo:charles`), sinon la connexion est refusée. Adresse de retour à déclarer dans Portier :
`https://<votre-domaine>/api/portier/retour`. Mise en place pas à pas : [`docs/PORTIER.md`](docs/PORTIER.md).

## Torrents et Transmission

Les trackers privés n'acceptent que des logiciels connus : Canapé **pilote Transmission** (RPC JSON, en local) pour tous
les torrents. Il n'y a jamais deux
exemplaires d'un film : tant que le torrent est partagé, le film est lu dans le dossier des téléchargements ; à l'arrêt
du partage (bouton « Arrêter de partager », ratio atteint ou durée maximale), il est déplacé dans le dossier des films.
Un torrent privé reste partagé jusqu'à cet arrêt ; un public est retiré dès l'import (`CANAPE_TORRENT_PARTAGE` pour le
partager un peu). Supprimer un film partagé arrête son partage. Les sources web
(`url-list`, `httpseeds`) et les trackers qui pointent vers le serveur lui-même ou son réseau sont retirés avant de
donner un torrent à Transmission. Sans Transmission (développement), le moteur WebTorrent intégré prend le relais.

Installer Transmission sur un serveur où Canapé est déjà installé (une commande, idempotente, `--essai` pour voir) :

```bash
sudo /opt/canape/actuelle/deploiement/installer-transmission.sh
```

Détails, vérifications et ouverture du port dans le pare-feu : `docs/DEPLOIEMENT.md`.

### Recherche de torrents

La page **Recherche** interroge The Pirate Bay (API APIBay) et EZTV et présente les torrents trouvés (taille, sources
actives, langue devinée dans le nom) ; « Ajouter » les envoie dans la galerie par le circuit normal. Le serveur ne fait
jamais confiance aux sources : il ne garde que les empreintes hexadécimales de 40 caractères et les catégories vidéo,
reconstruit lui-même les liens magnet avec des trackers publics, les revalide, dédoublonne et plafonne à 100 résultats.
Connexion requise et même droit que l'ajout par torrent ; 30 recherches par minute et par compte.

La **recherche assistée par IA** (bouton « Avec l'IA ») demande d'abord à un modèle de comprendre la phrase (titre,
année, film ou série, doutes), puis de classer les résultats avec une raison ; le serveur garde le dernier mot (les
identifiants inventés sont écartés, le reste est trié par sources actives). Sans adresse d'IA configurée, le bouton
n'apparaît pas et la recherche normale suffit. Réglages dans l'administration, page Réglages, « Recherche assistée par
IA » (`iaAdresse`, `iaModele`, `iaCle`, en variables `CANAPE_IA_ADRESSE`, `CANAPE_IA_MODELE`, `CANAPE_IA_CLE` par
défaut) : un service compatible OpenAI (Venice, OpenRouter, Mistral, modèle local). La clé reste sur le serveur.

## Ligne de commande `canape`

```
canape [--config <fichier>] <commande>

  serve                                              démarre le serveur
  admin inviter [--role admin|viewer] [--jours 7]    crée un lien d'invitation
  admin inscriptions [ouvrir|fermer]                 ouvre ou ferme l'inscription libre (sans argument : état)
  admin reinitialiser <identifiant>                  crée un lien de réinitialisation de mot de passe
  films importer <dossier> --proprietaire <identifiant> [--copier]
                                                     importe des films existants (déplacés, ou copiés avec --copier)
  --version, --aide
```

Sur le serveur, la commande est installée dans `/usr/local/bin/canape` (à lancer en `sudo`, pour lire la configuration et
écrire dans la base). En développement : `bin/canape`.

## Développement

Prérequis : Node.js 26 et ffmpeg/ffprobe.

```bash
npm ci                 # installe les dépendances (serveur, client, partage)
npm run dev:serveur    # serveur sur le port 8080, données dans ./dev/ (relancé à chaque modification)
npm run dev:client     # interface SvelteKit sur http://localhost:5173
npm run typecheck      # tsc (serveur, partage) et svelte-check (client)
npm test               # tests node:test (serveur et logique du client)
                       # sur une machine partagée, limiter la concurrence : node --test --test-concurrency=2 …
npm run build          # construit le client
npm run paquet         # construit dist/canape-<version>.tar.gz et dist/SHA256SUMS
```

Essais de bout en bout (Playwright, Chromium, Firefox et WebKit, caméras simulées) : installer d'abord les navigateurs,
puis lancer les essais.

```bash
npx playwright install --with-deps chromium firefox webkit
npm run e2e                          # tous les navigateurs
npm run e2e -- --project=chromium    # un seul
```

Pour les essais seulement, `CANAPE_ENTRACTE_SECONDES` raccourcit l'entracte d'une soirée (300 s par défaut ; « +5 min »
ajoute la même durée) : `e2e/soiree.spec.ts` s'en sert pour ne pas attendre 5 minutes. À ne pas régler en production.

Les tests, les essais Playwright et la construction sont des travaux lourds ; sur un poste modeste, ne pas les lancer en
parallèle. Les scripts de déploiement se rejouent sans root avec `deploiement/essais/*.sh` (faux chemins et fausses
commandes, rien n'est modifié).

Le projet suit git flow : travail sur `feature/*`, intégration dans `develop`, versions sur `main`. La CI
(`.github/workflows/ci.yml`) tourne sur `develop` et sur les pull requests.

## Structure du dépôt

```
bin/canape            point d'entrée de la ligne de commande
serveur/              serveur Node.js (Fastify, SQLite) : src/ (modules comptes, mediatheque, lecture, seances),
                      migrations/, tests/
client/               interface Svelte 5 / SvelteKit (application monopage, PWA) : src/, static/
partage/              types et protocole WebSocket partagés entre serveur et client
e2e/                  essais Playwright
deploiement/          installation, mise à jour, déploiement automatique, modèle nginx, services systemd
                      (dont la sauvegarde quotidienne), essais
scripts/paquet.sh     construction du paquet de livraison
.github/              workflows (CI, déploiement) et scripts
docs/                 conception, design, recherche technique, guide de déploiement, maquette
```

## Documents

- [`docs/CONCEPTION.md`](docs/CONCEPTION.md) : le contrat de la 1.0 (technologies, configuration, données, droits,
  routes, lecture universelle, livraison).
- [`docs/DESIGN.md`](docs/DESIGN.md) : direction artistique et produit (maquette : `docs/maquettes/canape.html`).
- [`docs/RECHERCHE-TECHNIQUE.md`](docs/RECHERCHE-TECHNIQUE.md) : recherche et mesures (conversion, écho, TURN…).
- [`docs/DEPLOIEMENT.md`](docs/DEPLOIEMENT.md) : guide d'exploitation du serveur.
- [`docs/PORTIER.md`](docs/PORTIER.md) : connexion facultative par Portier (OpenID Connect).
- [`ROADMAP.md`](ROADMAP.md) : feuille de route.
- [`CHANGELOG.md`](CHANGELOG.md) : journal des versions.

## Licence

[MIT](LICENSE) © 2026 mawena
