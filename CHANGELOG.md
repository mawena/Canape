# Journal des versions — Canapé

Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/) ; versions selon [SemVer](https://semver.org/lang/fr/).

## [1.63.0] - 2026-12-27

### Ajouté
- Musique : filtres par genre, « Tout lire » et « Aléatoire » pour les titres et les clips.

### Corrigé
- La lecture enchaînée et les playlists lisent aussi les clips (« Rien à lire » auparavant).
- MusicBrainz indisponible : l'artiste lu dans le nom du fichier est gardé, et la recherche est retentée.
- Essais instables sous Firefox et WebKit : le déploiement automatique n'est plus bloqué par eux.

## [1.62.1] - 2026-12-26

### Corrigé
- Séries : le titre identique est préféré au premier résultat de TMDB.

## [1.62.0] - 2026-12-26

### Ajouté
- Clips et morceaux : artiste, titre propre, album, année et genre retrouvés en ligne (iTunes, puis MusicBrainz), pochette pour les titres sans image.
- Épisodes de séries : titre et résumé de chaque épisode (TMDB), résumé de la série sur sa page.
- Au démarrage, les fiches manquantes (films, épisodes, clips) sont reprises.

### Corrigé
- « Retrouver la fiche sur TMDB » cherche une série, et non un film, pour un épisode.

## [1.61.4] - 2026-12-26

### Corrigé
- Le bouton « ⋯ » des cartes reste dans le coin de l'image au lieu de chevaucher le titre.
- Clips en vignettes 16/9, au lieu d'affiches verticales recadrées.
- Musique : champ de recherche aligné avec « Ajouter », onglets sur une seule ligne au téléphone.

## [1.61.3] - 2026-12-26

### Corrigé
- Épisode ou film suivant et précédent par les touches multimédia de l'ordinateur, CCS et Jarvis. Sur iPhone et iPad, l'écran verrouillé garde ±10 s.

## [1.61.2] - 2026-12-26

### Corrigé
- Précédent, Suivant et la liste de lecture : si la vidéo jouait, la suivante démarre toute seule.

## [1.61.1] - 2026-12-25

### Corrigé
- Le cercle de chargement restait affiché pendant que la vidéo jouait.
- Films, Séries et Musique n'affichent plus les téléchargements ni les envois terminés : ils restent dans « Téléchargements ».
- Le remplacement d'un original attend 30 minutes après la dernière lecture du film.

## [1.61.0] - 2026-12-25

### Ajouté
- Un seul fichier par film une fois préparé : la version préparée reçoit toutes les pistes audio (AAC stéréo) et les sous-titres texte de l'original, puis l'original est supprimé. Jamais tant qu'il est partagé, et seulement après vérification des pistes et de la durée. Les sous-titres en image ne sont pas repris (ils ne s'affichaient déjà pas).
- `CANAPE_REMPLACER_ORIGINAUX` : `oui` (défaut), `non`, ou l'identifiant d'un film pour l'essayer en gardant son original.

## [1.60.1] - 2026-12-25

### Corrigé
- Deux boutons faisaient la même chose sur un téléchargement partagé : seul « Arrêter de partager » (avec sa confirmation) reste. Il déplace bien le film dans la vidéothèque.
- Essais périmés (réglages du lecteur, liste des migrations, partage simulé dans le navigateur).

## [1.60.0] - 2026-12-25

### Ajouté
- Second bouton d'arrêt du partage (retiré en 1.60.1 : « Arrêter de partager » existait déjà).

### Modifié
- Plus de doublons : tant qu'un torrent est partagé, le film est lu dans le dossier des téléchargements, sans copie dans la vidéothèque. À la fin du partage, il y est déplacé. Supprimer un film partagé arrête son partage.

## [1.59.2] - 2026-12-24

### Modifié
- Plus aucune lecture de la Storage Box pour afficher la liste des films : la date des images (`?v=`) est gardée en base (colonne `images_version`, mise à jour à l'écriture des images), et les chapitres d'un film (génériques) sont lus une seule fois puis gardés en base (colonne `segments`). Remplace la mémoire temporaire de la 1.59.1.

## [1.59.1] - 2026-12-24

### Corrigé
- La liste des films était très lente (5 s en moyenne, jusqu'à 23 s) et gelait le serveur, streaming compris : elle lisait la date de chaque affiche et de chaque fond sur la Storage Box, film par film. Ces dates sont maintenant gardées en mémoire (rafraîchies en arrière-plan toutes les minutes).

## [1.59.0] - 2026-12-24

### Ajouté
- Bouton « Télécharger » sur la fiche d'un film, d'un épisode ou d'un titre, et sur chaque épisode de la page d'une série : récupère le fichier d'origine (réservé aux personnes qui ont accès au film).

## [1.58.4] - 2026-12-23

### Corrigé
- Les versions allégées (480p, 720p) n'avaient pas de son : la piste audio était mal désignée à ffmpeg. Corrigé, et toutes les versions déjà créées sont refaites automatiquement en arrière-plan (la version 1080p n'était pas touchée).

## [1.58.3] - 2026-12-22

### Corrigé
- Espace disque : la barre, le texte et le bouton ne débordent plus de la carte (libellés raccourcis, les cartes gardent la largeur de leur colonne).

## [1.58.2] - 2026-12-21

### Ajouté
- Bouton « Lire » dans la barre de sélection (galerie et saga) : lit les films cochés à la suite, dans l'ordre affiché.

## [1.58.1] - 2026-12-21

### Corrigé
- Un film dont le titre commence par le nom d'une saga y reste (« X-Men Origins : Wolverine » dans « X-Men »), même si TMDB le classe dans une autre collection.

## [1.58.0] - 2026-12-21

### Ajouté
- Collection TMDB des films (« Saga Harry Potter ») : récupérée à l'ajout et rattrapée en arrière-plan pour les films existants. Les sagas dont les titres n'ont pas de base commune (Harry Potter en français, etc.) se regroupent désormais d'elles-mêmes, et la saga prend le nom de la collection.

## [1.57.2] - 2026-12-21

### Corrigé
- Regroupement automatique des sagas : un film dont le titre commence par le nom d'une saga (« X-Men The Last Stand », « X-Men Origins : Wolverine ») rejoint désormais « X-Men », dans la galerie comme sur la page de la saga.

## [1.57.1] - 2026-12-21

### Modifié
- « Ranger dans une saga » : un seul champ avec complétion. En tapant, les sagas existantes se filtrent (accents et casse ignorés) ; un clic ou Entrée sur un nom identique range dans la saga existante, sinon le bouton propose de créer « … » et d'y ranger.

## [1.57.0] - 2026-12-21

### Ajouté
- Réalisateurs, acteurs, pays et genres : remplis par TMDB (crédits), modifiables à la main dans « Modifier la fiche » (`PATCH /api/films/:id`). La fiche les affiche en liens ; la galerie filtre par genre et par personne (`?genre=`, `?personne=`) et la recherche trouve aussi un nom d'acteur ou de réalisateur. Les films déjà fichés sont complétés au démarrage, en arrière-plan.

### Corrigé
- « Transmission ne répond pas à temps » : Transmission écrivait chaque morceau directement sur la Storage Box (disque réseau), ce qui bloquait ses réponses. Les téléchargements en cours s'écrivent maintenant sur un disque local (`CANAPE_TORRENT_PARTIEL`), le cache disque passe de 4 à 64 Mo et le délai des appels à Transmission de 10 à 30 s.

## [1.56.0] - 2026-12-21

### Ajouté
- File d'attente des téléchargements : chaque torrent a une place (« n° 1 », « n° 2 »…) et se déplace avec les flèches haut et bas du panneau Téléchargements. Un torrent remonté devant les autres prend la place du dernier actif, qui passe en attente sans perdre ses données (`POST /api/torrents/:id/deplacer`).

### Modifié
- Deux téléchargements en parallèle au plus (au lieu de trois) : `CANAPE_TORRENT_SIMULTANES` vaut `2` par défaut.

## [1.55.0] - 2026-12-21

### Ajouté
- Musique par torrent : un album (lien magnet ou `.torrent`) se télécharge et ses morceaux arrivent dans la section Musique ; les fichiers audio sont cochés par défaut, pochettes et `.cue` laissés de côté.
- Musique par lien direct : l'adresse d'un fichier audio est acceptée par « Par lien direct ».
- Page Musique : le bouton « Ajouter » propose l'ordinateur, le lien direct et le torrent, avec le panneau de suivi des téléchargements.
- Ligne de commande : `canape musique importer <dossier> --proprietaire <identifiant> [--copier]`.
- Étiquettes en ligne (MusicBrainz, gratuit, sans clé) : un morceau sans artiste reçoit artiste, album, piste et année trouvés d'après son titre (score d'au moins 90, un appel par seconde). Désactivable par `CANAPE_MUSICBRAINZ=0`.

## [1.54.0] - 2026-12-21

### Ajouté
- Sélection multiple : option « Partager » (qui peut voir les films choisis), et sélection multiple sur la page d'une saga.

### Modifié
- Barre de sélection refaite et commune à la galerie et aux sagas : boutons avec icônes, grille de 3 sur téléphone, suppression en rouge.
- Fiche d'un film : les cartes du bas ont la même hauteur.

## [1.53.1] - 2026-12-21

### Corrigé
- « Relancer » : si les fichiers de la ligne en erreur ont disparu du dossier (dossier vide), le torrent est retéléchargé au lieu de refaire l'import qui échouait de la même façon.

## [1.53.0] - 2026-12-21

### Ajouté
- Téléchargements : bouton « Relancer » sur une ligne en erreur (reprise de l'ajout à la galerie depuis les fichiers déjà présents, ou retour du torrent dans la file), avec retour visuel et message d'erreur lisible.

### Corrigé
- Tailles et pourcentages (plus de « 1 024 Ko » ni de « NaN »), retour de connexion refusant les caractères de contrôle, point-virgule échappé dans l'agenda `.ics`, message clair pour une date de séance vidée, limite d'essais.

### Modifié
- Salle : logique du chat, du compte à rebours et des images perdues sortie dans des modules testés.

## [1.52.0] (2026-12-21)

### Ajouté
- Téléchargements : choix du partage dès l'ajout d'un torrent (moi seul, certaines personnes, tous les inscrits), appliqué aux films à leur arrivée. Bouton « Partager » sur chaque ligne, puce « Partagé avec N ».
- Sélection multiple dans les téléchargements et les partages : partager, pause, reprendre, retirer en une fois, avec « Tout sélectionner » et barre d'actions fixe. Débit total affiché. Migration 131.

## [1.51.1] (2026-12-21)

### Corrigé
- Ajout par torrent : on peut maintenant coller plusieurs liens magnet (un par ligne) ou choisir/déposer plusieurs fichiers `.torrent` en une fois.

## [1.51.0] (2026-12-21)

### Ajouté
- Sagas manuelles : créer, renommer et supprimer des sagas, y ranger des films de titres quelconques (menu « ⋯ », sélection multiple ou bouton « Ajouter / retirer des films »), et créer des sous-sagas imbriquées (fil d'Ariane, page `/galerie/sagas?id=…`). Supprimer une saga garde les films et remonte les sous-sagas d'un niveau. Migration 130.

## [1.50.0] (2026-12-21)

### Ajouté
- Lecteur : interrupteur « Lecture auto du suivant » dans les réglages. Désactivé, l'épisode suivant n'est plus lancé tout seul à la fin (le bouton « Suivant » reste proposé). Choix retenu sur l'appareil.

## [1.49.1] (2026-12-21)

### Corrigé
- Suppression introuvable sur téléphone : un bouton « ⋯ » (actions : supprimer, déplacer, renommer, playlist) est maintenant visible sur chaque affiche (films, séries, sagas) et chaque titre de musique, sans dépendre du clic droit.

## [1.49.0] (2026-12-19)

### Ajouté
- Appli iPhone : rangée « Pour toi », boutons épisode précédent et suivant dans le lecteur, aperçus de l'image sur la barre de temps.

## [1.48.0] - 2026-12-19

### Ajouté
- **Sauvegarde** : après la relecture de la copie, le nombre de lignes des tables clés (utilisateurs, films, séances) est comparé à la base en service ; une copie vide ou tronquée fait échouer la sauvegarde.
- **Surveillance** : la sauvegarde réussie écrit une marque (`/var/lib/canape-sauvegarde/ok`) que Vigie contrôle (alerte au-delà de 30 h).

## [1.47.0] - 2026-12-19

### Ajouté
- **Aperçus sur la barre de temps** : au survol, une vignette de l'image à cet instant (lecteur seul et salle). Les planches sont fabriquées à la demande, images clés seulement, à basse priorité, et gardées dans le cache.
- **« Pour toi »** sur l'accueil : des films pas encore vus, choisis d'après les genres de ce que tu regardes.
- **Épisodes manquants** dans la page d'une série, avec un lien « Chercher » vers la recherche.
- **Administration → Espace disque** : liste des doublons (même fichier ou même épisode) avec « Retirer les doublons », et « Vider la moitié du cache » (les moins regardés d'abord).

### Corrigé
- Les pages `/musique`, `/series` et `/telechargements` répondaient 404 quand on les ouvrait directement.
- Essais : liste des migrations et essais de torrents à jour (un même fichier ne se rajoute plus deux fois).

## [1.46.0] - 2026-12-19

### Ajouté
- **Épisode suivant préparé d'avance** : dans les 40 dernières secondes, le plan, la liste HLS et les premiers segments du suivant sont chargés ; « Suivant » démarre tout de suite.
- **Intro retenue par série** : « Marquer la fin de l'intro ici » dans les réglages ; « Passer l'intro » apparaît ensuite au début de chaque épisode (sans chapitres dans le fichier).
- **Décalage des sous-titres retenu par série**, plus par épisode.
- **Aléatoire et boucle** dans la liste de lecture.

## [1.45.0] - 2026-12-19

### Ajouté
- **Liste de lecture dans le lecteur** : un bouton ouvre la liste des épisodes ou des films de la file, visible aussi en plein écran, pour en choisir un sans quitter le lecteur.

## [1.44.2] - 2026-12-19

### Corrigé
- **Plein écran sans coupure** : Suivant et Précédent restent en plein écran, sans sortir ni rentrer (le plein écran porte sur la page entière, le lecteur le remplit).
- **Un épisode se regarde sous « Séries »** dans le menu (il restait sous « Films »), sur la page de lecture et sur la fiche de l'épisode.

## [1.44.1] - 2026-12-19

### Corrigé
- **Plein écran conservé** quand on passe à l'épisode précédent ou suivant (le lecteur y revient tout seul).

## [1.44.0] - 2026-12-19

### Ajouté
- **Boutons Précédent et Suivant dans le lecteur vidéo** (barre de commandes) : épisode ou film d'avant et d'après, dans les séries comme dans les files de lecture. La musique les avait déjà.

## [1.43.0] - 2026-12-18

### Modifié
- **Charte Graphite appliquée jusqu'au bout.** Web : les anciennes couleurs de secours (violet, rouge, bleu) sont retirées des composants, tout passe par les jetons. iPhone : thème complet (barre d'onglets, boutons, cartes, fenêtres, feuilles, messages, interrupteurs, bouton flottant) en gris neutres, sans teinte.
- **Icône de l'appli iPhone** : le canapé Graphite (fond #0e0e10, motif #ececee), ajoutée à l'IPA à la construction.

## [1.42.0] - 2026-12-18

### Ajouté
- **Appli iPhone complète**, au niveau du site, avec une barre d'onglets (Films, Séries, Soirées, Musique, Compte).
  - Films : « Reprendre », ma liste, filtres, fiche avec reprise et lancement d'une séance.
  - Séries : saisons, épisodes, reprise de l'épisode en cours.
  - Soirées : créer une séance, rejoindre par code ou lien d'invitation, salle synchronisée à deux par WebSocket (lecture, pause, saut, vitesse corrigée, chat, réactions, entracte, compte à rebours).
  - Musique : artistes, albums, titres, recherche, mini-lecteur et lecture en arrière-plan (écran verrouillé).
  - Compte : prénom, couleur, mot de passe, déconnexion, historique, playlists, téléchargements (recherche de torrents, ajout par lien, pause, retrait), notifications dans l'appli et administration (membres, invitations, stockage).
- Tests unitaires et de widgets de l'appli.

## [1.41.0] - 2026-12-18

### Ajouté
- **Génériques reconnus** : le lecteur repère l'opening, l'ending et le résumé « précédemment » grâce aux chapitres du fichier (Opening, OP, Ending, Credits, Recap…). Un bouton « Passer l'intro » ou « Passer le résumé » apparaît pendant ces passages.
- **Bouton « Épisode suivant » comme sur Netflix**, sur la fiche d'un épisode comme dans la lecture enchaînée : il s'affiche pendant l'ending, dans les dernières secondes ou à la fin, et l'épisode suivant démarre seul après 8 s (annulable).
- Appli iPhone : mêmes boutons « Passer l'intro » et « Épisode suivant ».
- Nouvelle route `GET /api/films/:id/segments`.

## [1.40.0] - 2026-12-18

### Modifié
- **Nouvelle interface sur tout le site**, dans la charte « Graphite » : gris neutres, accent encre, plus de rouge ni de titres à empattements. Le texte est en Inter et les chiffres (durées, débits, minuteurs) en JetBrains Mono. Plus de halos ni de dégradés.
- **Nouvelle navigation.**
  - Sur ordinateur : un menu latéral groupé (Regarder, Ensemble, Outils), avec « Ajouter un film » toujours à portée et le compte en bas.
  - Sur téléphone : une barre haute et cinq onglets en bas (Accueil, Bibliothèque, Séances, Chercher, Moi). Des pastilles mènent à Films, Séries, Musique et Playlists.
- **Toutes les pages refaites sur toute la largeur** : accueil (séance du soir en carte), galerie, fiche d'un film, séries, séances, salle et sas, compte, administration, recherche, téléchargements, musique, pages légales et page d'erreur.
- **Connexion en deux colonnes** : ce que fait Canapé à gauche, le formulaire à droite.
- **Nouvelle icône** : un canapé, décliné pour l'onglet du navigateur, l'application installée et l'écran d'accueil iPhone.
- La barre de musique se cale à côté du menu sur ordinateur et au-dessus des onglets sur téléphone.

### Retiré
- Les polices Figtree et Instrument Serif (fichiers plus servis).

## [1.39.0] - 2026-12-18

### Ajouté
- **Sources et demandeurs sur chaque ligne en partage** (moteur Transmission), d'après le tracker : par exemple « 281 sources · 2 demandeurs ». Une infobulle explique qu'un ratio qui ne monte pas veut souvent dire que personne ne demande le fichier, et non que le partage est en panne. Les chiffres sont absents quand le tracker ne les donne pas ou avec le moteur intégré.

## [1.38.0] - 2026-12-18

### Modifié
- **Fiche d'un film : on regarde tout de suite.** Le lecteur est en tête de page, sur toute la largeur, sans passer par « Regarder seul ». Il prend presque toute la hauteur de l'écran et laisse voir le titre dessous. Avant la lecture, il montre l'image du film, sa durée et l'endroit où l'on reprendra. Rien n'est téléchargé ni converti tant qu'on n'a pas appuyé sur Lecture, et lancer la vidéo met la musique en pause.
- Un titre de musique sans image s'écoute depuis sa fiche avec « Écouter », dans la barre de musique.
- Le cadre du lecteur est en 16:9 dès le départ : la page ne saute plus quand la vidéo se charge.
- **Qualité toujours proposée** dans les réglages du lecteur et de la salle : Auto, Originale (avec sa hauteur), 720p, 480p. Une version pas encore prête reste visible, grisée, avec son état (« 720p en préparation (50 %) », « Après la préparation du film (42 %) »). Les états sont relus à chaque ouverture des réglages, sans couper la vidéo.
- En Auto, une bonne connexion lit la version originale ; la plus légère n'est prise que sur un réseau faible ou en économie de données.
- Les films préparés avant l'arrivée des versions allégées les reçoivent à leur prochaine lecture.

### Corrigé
- Un clic sur le gros bouton Lecture lançait la vidéo puis la remettait aussitôt en pause.
- Une position de reprise reçue en retard du serveur ne relance plus le chargement de la vidéo.
- La durée du film retombait à 0:00 après un changement de volume, de son coupé ou de vitesse.
- La reprise se perdait après un rechargement de la page : la position est envoyée tout de suite à la pause et à la sortie, et une position du serveur toute au début ne l'emporte plus sur celle de l'appareil.

## [1.37.0] - 2026-12-18

### Ajouté
- **Page Téléchargements** (menu, et « Moi » sur téléphone) avec trois onglets : En cours, Partagés (torrents en seed, arrêt du partage) et Envois (fichiers envoyés depuis l'appareil).

### Modifié
- La galerie ne montre plus que les téléchargements en cours, avec un lien vers les partagés ; l'accueil renvoie vers la nouvelle page.
- Menu du haut : libellés sur une ligne, espacement adapté à la largeur.

### Corrigé
- La musique continue quand on change de page, même si le cadre de l'application change (elle se met en pause pendant une séance).

## [1.36.1] - 2026-12-18

### Modifié
- Page de détail : les panneaux repliés et vides deviennent des cartes toujours ouvertes (pistes, détails techniques, préparation, partage), lignes audio et sous-titres séparées, bouton « retirer » lisible, affiche plus grande, boutons principaux à la même hauteur.

## [1.36.0] - 2026-12-18

### Ajouté
- **Plus de doublons** : un fichier déjà présent (même nom et même taille, ou même épisode) est refusé à l'envoi, par lien, par torrent et à l'import ; les fiches en double existantes sont nettoyées au démarrage.

### Modifié
- Page d'un film ou d'un épisode : pleine largeur, affiche fixe à gauche, actions principales en grand (séance, lecteur, envie) et actions secondaires discrètes, panneaux en colonnes.

## [1.35.1] - 2026-12-18

### Corrigé
- Une carte de saga porte le nom de la saga (« Dune »), plus le titre d'un de ses films (« Dune Part Two »).

### Ajouté
- **Renommer** au clic droit sur une saga ou une série.

## [1.35.0] - 2026-12-18

### Ajouté
- **Musique : artistes et albums.** Nouveaux onglets Artistes et Albums (pochettes, nombre de titres), page d'un artiste (ses albums et titres) ou d'un album (titres dans l'ordre des pistes), « Tout lire » et « Aléatoire », **Renommer** un artiste ou un album (regroupe aussi les doublons).
- **Classement des titres** : par artiste, album, titre, ajout récent ou durée.

## [1.34.0] - 2026-12-18

### Ajouté
- **Renommer une saga** : bouton « Renommer » sur la page de la saga ; le nouveau nom remplace le début du titre de chaque film du groupe.

## [1.33.0] - 2026-12-17

### Ajouté
- **Déplacer vers…** (menu au clic droit et sélection multiple) : Films, Séries (titre, saison, premier épisode ; les épisodes sont numérotés à la suite) ou Musique. Le serveur accepte `saison` et `episode` dans la modification d'une fiche.

## [1.32.0] - 2026-12-17

### Ajouté
- **Menu au clic droit** sur un film, une série, une saga ou un morceau : Lire, Ouvrir la fiche, Lancer une séance, Ajouter à une playlist, Déplacer vers la Musique ou les Films, Supprimer (série et saga : tous leurs fichiers).
- **Sélection multiple** : « Déplacer vers la Musique » et « Lancer une séance » s'ajoutent à la barre.

### Modifié
- Les envois et téléchargements en cours s'affichent désormais sous le catalogue.

## [1.31.1] - 2026-12-17

### Corrigé
- **Envois de musique repris après un rechargement** : ils gardent leur section (Musique), s'affichent dans l'onglet Musique et sont rangés comme musique à l'arrivée, au lieu de passer pour des films.

## [1.31.0] - 2026-12-17

### Ajouté
- **Changer de section** : « Modifier la fiche » propose « Films et séries » ou « Musique », pour corriger un fichier que Canapé a mal rangé (un clip pris pour un film, par exemple).

### Corrigé
- Erreurs de types de la 1.30.2 (fiche : nom de l'élément).

## [1.30.2] - 2026-12-17

### Corrigé
- **Envois** : le panneau d'envois de la musique n'apparaît plus sur les pages Films et Séries (et inversement).
- **Fiche** : les textes parlent du bon élément (« ce morceau », « cet épisode », « ce film ») au lieu de toujours dire « ce film ».

## [1.30.1] - 2026-12-17

### Corrigé
- **Clips et titres de musique** : leur fiche s'ouvre dans l'onglet Musique (retour vers la musique, plus de recherche TMDB, suppression qui ramène à la musique), et non plus comme un film.

## [1.30.0] - 2026-12-17

### Modifié
- **Films et séries séparés** : un onglet « Séries » (`/series`) a sa propre page ; l'onglet « Films » ne montre plus que les films. Même recherche, tri, sélection et ajout dans les deux.

## [1.29.1] - 2026-12-17

### Corrigé
- **Musique** : titre de page et recherche alignés (en-tête de page commun), icône de note dans l'état vide, plus d'icône de film.
- **Mise en page** : le contenu occupe toute la largeur de l'écran, aligné à gauche, au lieu d'une colonne centrée.

## [1.29.0] - 2026-12-17

### Ajouté
- **Renommer ou regrouper des séries** : sur la page d'une série, « Renommer / regrouper » change le titre de tous ses épisodes ; choisir le titre d'une autre série (liste de suggestions) fusionne les deux (« Rick and Morty » + « Rick et Morty »). Réservé au propriétaire.

## [1.28.0] - 2026-12-17

### Ajouté
- **Section Musique** (`/musique`) : titres audio et clips vidéo, envoi par la page, titre, artiste, album, piste et pochette lus dans les fichiers ; recherche et tri par artiste.
- **Lecteur de musique** fixe en bas : file, précédent/suivant, position, arrêt, commandes système (Media Session).
- **Sagas** : les films d'un même titre de base (« Dune », « Dune : Deuxième partie », « Dune Partie 3 », « Iron Man 3 »…) se regroupent en une carte « Saga » avec sa page.
- Migration `120_musique` (catégorie, artiste, album, piste).

### Modifié
- Nouvelle icône de l'application (favicon, iOS, Android, écrans de démarrage).
- La galerie, l'accueil et les playlists n'affichent plus la musique.

## [1.27.0] - 2026-12-17

### Ajouté
- **Sélection multiple** dans la galerie : bouton « Sélectionner », cases sur les affiches (une série coche tous ses épisodes), « Tout cocher », ajout à une playlist et suppression en lot.
- Choix des fichiers d'un torrent : « Tout cocher / Tout décocher » et compteur.

### Modifié
- **Torrents à plusieurs fichiers** : toutes les vidéos (hors échantillons) et leurs sous-titres sont choisies par défaut, au lieu de la plus grosse seule.
- Page série : épisodes en lignes pleine largeur (code, titre, durée, avancement, lecture et vu), affiche plus grande.

## [1.26.0] - 2026-12-17

### Ajouté
- **Playlists** : listes de films personnelles dans l'ordre voulu (onglet « Playlists », ajout depuis une fiche ou une série, renommer, réordonner, retirer, supprimer). « Tout lire » les enchaîne, « Lancer une séance » en fait une soirée.
- **Lecture façon Netflix** : page `/regarder` (lecteur et file « À suivre »), bandeau « À suivre » avec compte à rebours à la fin d'un épisode, passage automatique au suivant, boutons Précédent et Suivant.
- **Suivi de lecture par film** (serveur) : position et « vu » retenus pour chaque compte, partout. Les séries proposent « Reprendre S01E03 », barre d'avancement et pastille « vu » par épisode, « Regarder la saison ».

### Corrigé
- Le serveur renvoyait le statut 404 pour la page `/recherche/titre` : routes du client mises à jour.

## [1.25.1] - 2026-12-17

### Corrigé
- **Torrents** : un téléchargement sans aucun pair n'occupe plus l'une des 3 places au-delà de 2 minutes ; les suivants de la file démarrent au lieu d'attendre.
- **Paquet** : les droits des fichiers ne dépendent plus de l'umask de la machine qui construit (un umask 0077 rendait le paquet illisible par le service).

## [1.25.0] - 2026-12-17

### Ajouté
- **Séries** : les épisodes (`S01E06`, `1x06`) sont reconnus à l'ajout ; la galerie les regroupe en une carte « Série », avec une page par série (saisons, épisodes). Fiche TMDB de la série (affiche, résumé, genres). Les épisodes déjà présents sont rattrapés au démarrage.

## [1.24.0] - 2026-12-17

### Ajouté
- Recherche de torrents : le filtre « Site » et les pastilles montrent le vrai indexeur (C411, Torrent9…) au lieu de « Torznab ».

### Modifié
- Trois téléchargements torrent en parallèle par défaut (au lieu de deux).

## [1.23.2] — 2026-12-17

### Ajouté

- **Ajout par lien : flux HLS publics (`.m3u8`)** : le serveur vérifie la playlist (adresses publiques seulement, pas de
  DRM), choisit la meilleure variante et l'assemble en `.mp4` avec ffmpeg, sans ré-encodage. Les flux dont le jeton est
  lié à l'adresse IP de l'utilisateur ne sont pas accessibles depuis le serveur.

## [1.23.1] — 2026-12-17

### Corrigé

- **Téléversements depuis l'ordinateur** : les fichiers choisis sont gardés dans le navigateur (IndexedDB) ; après un
  rechargement de la page, l'envoi reprend tout seul là où il s'était arrêté, sans rechoisir le fichier.

## [1.23.0] — 2026-12-17

### Ajouté

- **Application iPhone native (`mobile/`, Flutter)** : connexion (identifiant et mot de passe, ou Portier par le
  navigateur intégré dont le cookie de session est repris), galerie d'affiches avec recherche, fiche film et lecteur
  HLS plein écran, en charte « Graphite » clair et sombre. Sans WebView pour l'interface.
- Construction sur Codemagic (`codemagic.yaml`, `mac_mini_m2`, sans signature — l'`.ipa` est signé sur le téléphone),
  et `scripts/ipa-installer.sh` pour la télécharger sur lp-work et l'installer par plumesign.
- **Recherche de torrents refaite** : résultats regroupés par titre avec affiches (TMDB, servies par Canapé), version
  analysée depuis le nom de la release (résolution, source, codec, HDR, audio, équipe, langue), six tris, filtres avec
  compteurs gardés dans l'URL, page de détails des versions rangées par résolution ou par saison/épisode. Plafond
  de 200 résultats partagé entre les sources.
- **Source C411** par Prowlarr/Torznab (HTTP/2 désactivé côté Prowlarr, qui provoquait des erreurs).
- **Ajout par lien** : un lien vers un fichier `.torrent` (téléchargé par le serveur) dans « Ajouter par torrent », et
  « Par lien direct » dans la galerie pour télécharger un fichier vidéo ; adresses publiques seulement.

## [1.22.1] — 2026-12-17

### Corrigé

- Essais Transmission : l'attente de l'effacement des données après un retrait (Transmission les supprime après avoir
  répondu) remplace une vérification immédiate, source d'échecs intermittents.

### Essais et intégration continue

- La CI vérifie types, tests et construction, puis lance les essais de bout en bout dans cinq navigateurs, un travail
  par navigateur, sans annulation entre eux et avec un délai propre à chacun (45 min pour WebKit). Un push sur
  `develop` annule seulement le passage précédent de cette branche ; sur `main` et sur un tag, rien n'est annulé.
- Deux sélecteurs de l'essai d'inscription suivaient l'ancien écran (lien des règles, bouton d'enregistrement de la
  carte « Inscriptions libres ») ; l'essai des liens de séance réagit au film court en cas de fin pendant les
  contrôles, et l'essai de partage attend l'analyse du film.
- Essais sous WebKit (moteur de Safari) : la fin d'un film est provoquée par un événement `ended` explicite — WebKit
  ne l'émet pas quand la vidéo est amenée pile à sa durée, et la soirée restait alors ouverte.
- Essais sous WebKit : plus d'attente « réseau au repos », qui ne se stabilise pas toujours avec le
  service worker et la vidéo ; une même attente à l'état `load`. Les essais d'accessibilité, du téléphone et des
  captures s'y tiennent. L'essai de soirée ferme l'écran de fin avant d'ouvrir le programme (vidéo et voile le
  recouvrent), l'essai d'installation attend le bouton de déconnexion, l'essai d'inscription recharge la galerie si
  le retour arrière la rend vide, et l'essai de partage rouvre la page si la galerie se retrouve vide.

## [1.22.0] — 2026-12-17

### Ajouté

- **Lecteur vidéo (« Regarder seul ») refait**, avec ses propres commandes : barre de temps avec infobulle au survol et
  tampon, ±10 s, volume (retenu par appareil), vitesse de 0,5× à 2×, langue, qualité, sous-titres (choix, taille,
  décalage), image dans l'image, plein écran, indicateur de chargement, commandes qui se masquent pendant la lecture.
- Raccourcis clavier : espace/K, ←/→ (5 s), J/L (10 s), ↑/↓ (volume), M, 0-9 (position), < > (vitesse), C
  (sous-titres), F, P, ? (aide).
- Téléphone : double-tap à gauche/droite pour ±10 s, au centre pour le plein écran ; un tap montre ou masque les commandes.
- **Reprise** là où on s'était arrêté (par appareil), avec un bouton « Recommencer ».
- Commandes du système (écran verrouillé, touches multimédia) par Media Session.

## [1.21.0] — 2026-12-16

### Ajouté

- **Source de recherche Torznab** (Prowlarr, Jackett) pour trouver des versions françaises : une adresse par indexeur
  dans `CANAPE_TORZNAB_URL` (séparées par des virgules) et la clé dans `CANAPE_TORZNAB_CLE`. Les liens sans hash sont
  résolus en magnet, uniquement vers l'adresse de l'indexeur. Désactivée par défaut.
- **Mes données** (page compte) : export JSON de tout ce que Canapé garde sur toi, et suppression de ton compte
  (mot de passe demandé, films et fichiers effacés ; le dernier administrateur ne peut pas partir).
- Sessions expirées (et leurs adresses IP) purgées toutes les heures ; durée des journaux fixée à 30 jours
  (`deploiement/journald-canape.conf`).

### Corrigé

- Accessibilité : un titre `h1` sur /regles, un seul `<main>` sur la page compte.

## [1.20.0] — 2026-12-16

### Ajouté

- **Versions allégées** : une version préparée produit ensuite des versions plus légères (480p, 720p, 1080p),
  seulement sous sa hauteur. Elles sont écrites une à une, à basse priorité, et jamais pendant une conversion
  à la volée ou une préparation.
- **Choix de la qualité** dans la lecture (barre du lecteur et commandes de la séance) : une qualité précise,
  ou automatique — la plus légère prête sur un réseau faible, la meilleure sinon. Le choix est retenu par appareil.
- L'administration liste les versions allégées de chaque film (état, progression, erreur).

### Modifié

- Le plan de lecture annonce les versions prêtes ; une qualité demandée mais non prête retombe sur la version
  préparée, sans erreur pour le spectateur.

## [1.19.0] — 2026-12-16

### Ajouté

- **Page Recherche** : on cherche un film ou une série par son titre (filtré sur film, série, VF ou VOSTFR) sur
  The Pirate Bay et EZTV réunis, et on l'envoie d'un geste dans sa galerie.
- **Recherche assistée par IA** (facultative) : une phrase vague est comprise, l'IA lance aussi des requêtes
  françaises, écarte ce qui n'a rien à voir et explique son classement ; sans IA, la recherche fonctionne à
  l'identique en mots-clés.
- **Réglages de l'IA** dans l'administration (adresse, modèle, clé, gardée sur le serveur), avec les variables
  `CANAPE_IA_ADRESSE`, `CANAPE_IA_MODELE` et `CANAPE_IA_CLE` en repli.

### Modifié

- Le choix de la version voulue (VF, VOSTFR) est visible en permanence sur la page Recherche, plus seulement
  avec l'IA : une VF demandée remonte les noms français et écarte ceux sans langue.

## [1.18.0] — 2026-12-13

### Ajouté

- **Pages légales** : mentions légales, politique de confidentialité et conditions d'utilisation, dans la DA
  « éditorial cinéma », liées en pied de page, depuis le compte et à l'inscription.
- **Page d'erreur** soignée (404 « Cette scène a été coupée au montage », 500 avec « Réessayer ») et **page
  d'attente nginx** (« Entracte ») quand Canapé redémarre.
- **Mesure d'audience Umami** (stats.mawena.cloud) : sans cookie, anonyme, Do Not Track respecté ; les identifiants
  de séance et de film sont retirés des adresses avant envoi.
- **Aperçu de partage** (Open Graph) et titre de page.
- **Sauvegarde quotidienne de la base** vers la Storage Box (`deploiement/sauvegarder`, minuteur systemd
  `canape-sauvegarde.timer`) : copie cohérente, compression, relecture de la copie envoyée, 30 jours gardés.

### Modifié

- **Vraies 404** : une adresse inconnue répond 404 (la page du client affiche l'erreur) au lieu de 200.
- **Appli privée non indexée** : `noindex` en balise, en en-tête `X-Robots-Tag` et dans `robots.txt`.
- **nginx** : compression gzip des réponses de Node, version de nginx masquée.

## [1.17.1] — 2026-11-18

### Modifié

- **Nouveau logo « la séance »** : un écran rouge cinéma, et devant, deux personnes sur un canapé vu de dos. Il dit
  ce qu'est Canapé (regarder un film ensemble, chez soi) et reste lisible en tout petit. Bandeau, favicon, icônes de
  l'application et écrans de démarrage refaits.

## [1.17.0] — 2026-11-18

### Ajouté

- **Supprimer une séance** depuis la liste des séances (bouton « Supprimer », avec confirmation) : l'hôte supprime les
  siennes, un administrateur n'importe laquelle. Les invités ne voient pas le bouton.
- **Administrateur : « Toutes les séances »** dans la liste, pour voir et gérer les séances de tout le monde.

### Corrigé

- Une séance dont l'heure est passée restait « à venir » : elle passe dans « Passées » 4 h après l'heure prévue (12 h
  après sa création pour une séance sans date) si elle n'a pas été lancée.
- Un administrateur invité à une séance perdait ses droits d'hôte (modifier, supprimer, gérer le programme) : il les a
  toujours, comme partout ailleurs.

## [1.16.0] — 2026-11-18

Nouvelle direction artistique : « éditorial cinéma ». La 1.15.0 changeait trop peu à l'écran ; Canapé se lit maintenant
comme un programme de cinéma imprimé, toujours sobre.

### Modifié

- **Couleurs** : papier crème, encre noire, un seul accent **rouge cinéma** ; thème sombre en noir chaud. « L'autre
  personne » passe du rose au bleu. Contrastes AA vérifiés par script.
- **Typographie** : tous les titres en serif (pages, sections, films, séances) ; surtitres, navigation, onglets et puces
  en capitales espacées.
- **Composition** : sections en rubriques sur un filet d'encre ; listes séparées par des filets ; presque plus d'ombres ;
  angles vifs ; boutons en aplat rouge ou au trait.
- **Navigation** : bandeau de journal en haut, pied de page imprimé sur téléphone ; page courante soulignée de rouge.
- **Accueil** : « À l'affiche » sur le papier, grande affiche et très grand titre ; affiches plus grandes partout.
- **Fiche film** : plus de fond flou coloré ; grand titre sur filet. **Séances** : liste de programme (date en grand).
- **Pages publiques** sur papier ; **salle, sas, lecteur** en noir chaud. Logo, icônes, favicon et écrans de démarrage
  refaits (papier, encre, rouge).

## [1.15.0] — 2026-11-17

Nouvelle direction artistique, sobre : « la nuit, une lampe allumée ».

### Modifié

- **Couleurs** : papier chaud au lieu du gris bleuté, texte bleu nuit, **indigo** comme seule couleur d'action, un point
  de lampe ambre discret (logo, page courante). Thème sombre accordé (nuit bleutée, blanc chaud, pervenche). Contrastes AA
  vérifiés par script.
- **Kit** : boutons en léger relief, champs blancs avec anneau de focus, onglets et barre du haut en segments, menus et
  notifications en verre dépoli, modales sur voile flouté, affiches avec filet intérieur et lueur légère au survol, états
  vides plus calmes, surtitres discrets.
- **Téléphone** : barre d'onglets en capsule flottante ; notifications placées au-dessus.
- **Carte « Ce soir »**, connexion, inscription, invitation et règles : fond nuit uni (grain de film très léger sur les
  pages publiques).
- **Transitions de page** : le contenu arrive en fondu court (Web Animations, sans bloquer les clics), coupé en mouvement réduit et autour de la salle.
- **Icônes, favicon et écrans de démarrage iOS** redessinés (fond nuit, point de lampe) ; les écrans de démarrage
  n'ont plus de coins noirs. `theme-color` et manifeste suivent les nouveaux fonds.

## [1.14.0] — 2026-11-17

Se connecter via Portier.

### Ajouté

- **« Se connecter via Portier »** sur la page de connexion, **en plus** de l'identifiant et du mot de passe (qui
  marchent comme avant). Portier (OpenID Connect, mot de passe + second facteur) ouvre la session Canapé habituelle du
  compte lié par `CANAPE_PORTIER_COMPTES` (nom Portier ou e-mail vérifié) ; aucun compte n'est créé, une personne non
  liée est refusée avec un message clair. Flux Authorization Code + PKCE S256, `state` et `nonce`, jeton d'identité
  RS256 vérifié par Canapé lui-même (sans nouvelle dépendance).
- Réglages `CANAPE_PORTIER`, `CANAPE_PORTIER_EMETTEUR`, `CANAPE_PORTIER_CLIENT_ID`, `CANAPE_PORTIER_SECRET` (ou
  `CANAPE_PORTIER_SECRET_FICHIER`), `CANAPE_PORTIER_RETOUR`, `CANAPE_PORTIER_COMPTES` ; désactivé par défaut, et alors
  rien ne change. Mise en place : `docs/PORTIER.md` (adresse de retour à déclarer : `<adresse publique>/api/portier/retour`).

## [1.13.0] — 2026-11-16

Recaler ses sous-titres.

### Ajouté

- **Décalage des sous-titres**, rien que pour soi : dans la salle (menu « Langue et sous-titres ») et dans « Regarder
  seul », « Plus tôt » et « Plus tard » recalent les sous-titres affichés par pas de 0,5 s (jusqu'à ± 60 s),
  « Remettre à zéro » annule. Les autres ne voient rien changer. L'appareil retient le réglage pour ce film et cette
  piste.

## [1.12.0] — 2026-11-16

Les sous-titres pour chacun.

### Modifié

- **Sous-titres choisis par chacun** : dans la salle, le menu « Langue et sous-titres » change les sous-titres rien que
  pour soi. Les autres ne sont plus mis en pause et ne voient rien changer ; la langue du film, elle, reste commune.
- L'appareil **retient le choix** d'un film à l'autre (la langue et sa variante), dans les séances comme dans « Regarder
  seul ». Sans choix, les sous-titres « forcés » de la langue du film s'affichent tout seuls ; « Aucun » les retire.
- Libellés en clair : « sourds et malentendants » au lieu de « SDH », et deux pistes de même nom deviennent
  « Français 1 » et « Français 2 ».

### Ajouté

- **Taille des sous-titres** (petits, normaux, grands), réglée par chacun et retenue par l'appareil.

### Corrigé

- Essais Transmission : deux vérifications faites trop tôt échouaient au hasard.

### Technique

- `EtatSeance.sousTitres` et `Seance.sousTitres` retirés ; le message `sous_titres` d'un ancien client est ignoré
  (colonne `seances.sous_titres` laissée en place, inutilisée).

## [1.11.0] — 2026-11-15

Les films à voir ensemble.

### Ajouté

- **« J'ai envie de le voir »** : dans la galerie, un cœur posé sur chaque affiche marque le film d'un toucher, sans
  ouvrir la fiche ; le même bouton est sur la fiche du film. Le nombre à côté du cœur dit combien de personnes en ont
  envie.
- **« À voir ensemble » sur l'accueil** : les films qui plaisent, ceux voulus par plusieurs en tête, avec les personnes
  qui en ont envie. « Lancer une séance » ouvre la création déjà remplie avec le film et les personnes intéressées ; on
  peut aussi retirer son envie depuis la liste, avec « Annuler » pour la remettre.
- L'envie disparaît toute seule quand on a regardé le film jusqu'au bout pendant une séance.
- Vie privée : un film privé n'apparaît jamais chez qui ne peut pas le voir, et les envies des personnes qu'on ne
  connaît pas ne sont ni montrées ni comptées.

## [1.10.0] — 2026-11-15

Le programme dans toute séance.

### Ajouté

- **Ajouter un film à une séance d'un seul film**, depuis la salle : l'hôte a maintenant le bouton « Programme » dans
  la barre même quand la séance n'a qu'un film. Il y ajoute un deuxième film (puis d'autres) sans recréer la séance ;
  elle devient alors une soirée, avec l'entracte entre deux films. Les invités ne voient le bouton qu'à partir de deux
  films ; si l'hôte retire les films ajoutés, il disparaît de nouveau chez eux.
- Le panneau s'appelle « Programme de la séance » tant qu'il n'y a qu'un film, et explique ce que fait l'ajout.

### Modifié

- Le programme d'une séance terminée ne se modifie plus, et le film en cours ne peut pas être remis à la suite de
  lui-même (le serveur refuse avec un message clair).

### Corrigé

- Le panneau du programme ne déborde plus de l'écran quand la fenêtre change de largeur pendant qu'il est ouvert.

## [1.9.0] — 2026-11-13

Une soirée à plusieurs films.

### Ajouté

- **Programme de la soirée** : à la création d'une séance, « Ajouter un autre film » permet d'en choisir plusieurs,
  dans l'ordre voulu (monter, descendre, retirer, au clavier comme à la souris) ; le bouton devient « Créer la
  soirée ».
- **Panneau « Programme de la soirée »** dans la salle (bouton de la barre, seulement quand il y a plusieurs
  films) : film en cours et films suivants ; l'hôte peut ajouter un film, retirer ou réordonner les suivants et
  « Passer au film suivant » ; les invités voient le programme sans les actions. Il ne met pas le film en pause,
  marche en plein écran et s'ouvre en bas de l'écran sur téléphone.
- **Entracte de 5 minutes** entre deux films, chez tout le monde : affiche et titre du film suivant, compte à
  rebours tenu par le serveur (le même pour tous, même après un rechargement ou une arrivée en cours d'entracte).
  L'hôte peut « Lancer maintenant » ou ajouter 5 minutes. Le chat, les caméras et les réactions continuent. Le film
  suivant part pour tous avec le compte à rebours habituel.
- **Fin de soirée** : l'écran de fin n'arrive qu'après le dernier film et demande « Un mot sur cette soirée ? » ; le
  temps ensemble couvre toute la soirée.
- La liste des séances, la carte de l'accueil et le sas annoncent le programme (« 2 films : … »). Une séance d'un
  seul film reste exactement comme avant.

### Base de données

- Migration `080_programme.sql`, appliquée toute seule au démarrage (la mise à jour sauvegarde la base avant) :
  colonne `seances.rang_courant` et table `seances_programme` ; chaque séance existante reçoit un programme d'un
  film, le sien.

## [1.8.0] — 2026-11-13

Agenda et notifications.

### Ajouté

- **« Ajouter à l'agenda »** sur chaque séance qui a une date (liste des séances, séance tout juste créée, carte de
  l'accueil) : un fichier `.ics` que tous les agendas savent lire, avec un rappel 15 minutes avant et le lien vers la
  séance (jamais le lien d'invitation).
- **Notifications « Camille est dans la salle »** : quand quelqu'un entre dans la salle, les autres participants de
  la séance qui l'ont accepté sont prévenus sur leurs appareils. Une seule notification par personne et par séance
  toutes les 10 minutes ; rien pour qui est déjà dans la salle.
- **Notifications sur cet appareil**, dans la page Compte : un interrupteur par appareil, un bouton pour s'envoyer
  un essai, et un état clair (refusé par le navigateur, non pris en charge, iPhone : seulement une fois Canapé ajouté
  à l'écran d'accueil). La permission n'est demandée qu'au clic.

### Sécurité

- Notifications Web Push écrites sans nouvelle dépendance (VAPID et chiffrement `aes128gcm` de `node:crypto`,
  vérifiés sur l'exemple de la RFC 8291) ; le contenu est chiffré pour l'appareil : prénom, titre et adresse de la
  séance seulement.
- En production, le serveur n'envoie qu'aux services de notifications des navigateurs (Google, Mozilla, Apple,
  Microsoft), sans suivre de redirection et avec un délai maximal : l'inscription étant libre, il ne peut pas servir
  de relais vers un autre site.

### Base de données

- Migration `070_notifications.sql`, appliquée toute seule au démarrage : clés du serveur (créées une fois, à ne
  jamais supprimer : sinon les appareils abonnés ne reçoivent plus rien), abonnements, derniers envois.

## [1.7.0] — 2026-11-13

Fin de séance et souvenirs.

### Ajouté

- **Écran de fin** dans la salle, quand le film arrive à la fin ou quand l'hôte termine la séance : « C'était
  bien. », le temps passé ensemble (« 1 h 52 ensemble », ou « Tu as regardé seul·e »), les personnes présentes et
  une note d'un mot : coup de cœur, bien ou bof. La note des autres apparaît en direct sur leur avatar. « Revoir la
  fin » ferme l'écran sans qu'il revienne ; « Quitter la salle » sort.
- **Souvenirs dans l'historique** : chaque séance passée montre qui était là, le temps passé ensemble et la note de
  chacun ; on peut noter (ou changer sa note) après coup.
- Le **temps ensemble** est mesuré par le serveur de salle : il compte les moments où au moins deux personnes sont
  dans la salle, et survit aux allers-retours.

### Modifié

- Quand le film arrive à la fin, il est marqué « terminé » dans l'historique de toutes les personnes présentes, et
  plus seulement de celle dont le lecteur a signalé la fin.

### Base de données

- Migration `060_souvenirs.sql`, appliquée toute seule au démarrage (la mise à jour sauvegarde la base avant) :
  colonne `seances.ensemble_secondes`, tables `seances_presences` et `seances_notes`.

## [1.6.0] — 2026-11-13

Un accueil qui va droit au but.

### Ajouté

- **Lancement rapide** : sur l'accueil, touche un film puis « Lancer » : la séance est créée tout de suite, avec son
  lien, « Copier le lien », « Partager le message » et « Entrer dans la salle ». « Plus d'options » mène toujours au
  formulaire complet (date, invités).
- **Téléchargements en cours** sur l'accueil : nom, avancement, débit et temps restant de chaque torrent, avec un
  lien vers la galerie ; rien ne s'affiche quand il n'y en a pas.
- **« Reprendre » en un geste** : chaque film commencé a sa ligne avec miniature, « Arrêté à… », barre de progression
  et bouton de lecture.

### Modifié

- L'accueil est réorganisé par ordre d'importance : la séance en cours (« Rejoindre ») ou la prochaine (« Entrer
  dans la salle », « Copier le lien ») d'abord, ou le lancement rapide s'il n'y en a pas ; puis « Reprendre », les
  téléchargements, les ajouts récents ; « Pour bien démarrer » passe en bas, sauf pour un compte neuf où il guide
  les premiers pas.
- Sur téléphone, la carte de la séance tient dans le premier écran (affiche réduite à côté du titre), et ses
  boutons ne passent plus sous la barre du bas.

Rien ne change côté serveur, base de données ou déploiement : la mise à jour se fait comme d'habitude.

## [1.5.0] — 2026-11-12

Inviter quelqu'un pendant la séance, même quand le film est déjà lancé.

### Ajouté

- **Bouton « Inviter » dans la salle**, pour l'hôte de la séance : il s'utilise pendant le film, sans le mettre en
  pause ni toucher à la synchronisation, et marche aussi en plein écran. Il ouvre un petit panneau avec le lien de la
  séance, « Copier le lien » et, sur téléphone, « Partager… » (le panneau s'ouvre alors en bas de l'écran). Échap le
  ferme.
- La même option dans le sas, avant d'entrer dans la salle.
- **« Copier le lien »** dans la liste des séances, sur chaque séance prévue ou en cours dont tu es l'hôte.
- La personne qui ouvre le lien pendant le film arrive directement dans la salle, au même moment du film que les
  autres (vérifié par un nouvel essai Playwright, sous Chromium et Firefox : un troisième compte rejoint en pleine
  lecture).

Rien ne change côté serveur, base de données ou déploiement : la mise à jour se fait comme d'habitude.

## [1.4.1] — 2026-11-12

Correctif : Transmission peut écrire dans les dossiers de téléchargement.

### Corrigé

- **« Transmission n'a pas le droit d'écrire dans le dossier des téléchargements (… Permission denied) »** : en
  production, le durcissement du service (`RestrictSUIDSGID=true`) refusait à Canapé le `chmod 2770` du dossier de
  chaque téléchargement, qui restait en `2750`, fermé à Transmission. Canapé crée maintenant ce dossier directement
  en `2770` (sous un umask `007`, le bit setgid hérité du dossier parent), sans chmod ; vérifié dans le même bac à
  sable systemd que le service.
- Un dossier de téléchargement qui existe déjà (laissé par la 1.4.0, ou commencé par WebTorrent avant le passage à
  Transmission) est rouvert au groupe avant d'être confié à Transmission ; WebTorrent écrit désormais ses fichiers
  ouverts au groupe.
- `mettre-a-jour` ne remet plus `/srv/canape/telechargements` en `0750` : il le garde en `2770` et rouvre au groupe
  les dossiers et fichiers laissés fermés par la 1.4.0.
- Canapé signale dans son journal un dossier des téléchargements qui n'est pas en `2770`.

## [1.4.0] — 2026-11-12

Les torrents passent par **Transmission** : les trackers privés (qui refusaient WebTorrent) marchent, et les torrents
privés restent partagés comme ils le demandent.

### Ajouté

- **Moteur Transmission** : Canapé pilote `transmission-daemon`, installé sur le même serveur, par son RPC local
  (identifiant et mot de passe, jamais exposé) pour tous les torrents, publics comme privés. WebTorrent ne sert plus
  qu'en secours quand Transmission n'est pas installé (`CANAPE_TORRENT_MOTEUR` : `auto`, `transmission`,
  `webtorrent`). Les téléchargements WebTorrent en cours passent à Transmission dès qu'il répond, sans tout reprendre
  de zéro.
- **Le film ne prend pas de place en plus** : à la fin, il entre dans la galerie par un lien physique vers le fichier
  téléchargé (copie seulement en dernier recours).
- **Torrents privés partagés** jusqu'à ce que tu les retires (`CANAPE_TORRENT_PARTAGE_PRIVES`, `toujours` par défaut,
  ou un ratio) ; les torrents publics s'arrêtent dès que le film est dans la galerie (`CANAPE_TORRENT_PARTAGE`).
- **Panneau « Téléchargements »** : pastille « Privé » avec une aide ; partie « Partagés » avec « En partage · ratio
  1,24 · 480 Ko/s envoyés » et le bouton « Arrêter de partager » (le film reste dans ta galerie) ; réponse du tracker
  en clair (« Le tracker a refusé : … ») ; « En attente des pairs… » au lieu d'une attente muette.
- **Installation de Transmission en une commande** sur un serveur déjà en place :
  `deploiement/installer-transmission.sh` (`--essai` pour voir ce qu'il ferait). RPC sur 127.0.0.1 seulement, mot de
  passe généré dans `canape.conf`, Transmission dans le groupe `canape`, Canapé démarre après lui ; ni nginx ni le
  pare-feu ne sont touchés (le port des pairs à ouvrir est affiché). Il refuse de modifier un Transmission réglé par
  quelqu'un d'autre sans `--remplacer`. Aussi appelé par `installer-serveur.sh`.

### Sécurité

- Avant d'être confié à Transmission, un `.torrent` perd ses sources web (`url-list`, `httpseeds`) et ses trackers
  qui visent le serveur lui-même ou un réseau privé (bouclage, adresses privées, lien local, noms internes) ; même
  filtre pour les liens magnet. Personne ne peut ainsi faire appeler les services internes du serveur.
- La clé personnelle d'un tracker privé n'apparaît jamais dans les journaux ni dans les messages affichés.

### Essais

- 391 tests serveur et client, dont des essais avec un faux Transmission et avec un **vrai Transmission 4.0.5 en
  local** (sans Internet ni vrai torrent) : ajout, choix des fichiers, pause, reprise, fin, lien physique, partage d'un
  privé jusqu'au retrait, sources web et trackers internes retirés ; essais de l'installateur (27 vérifications) ;
  essais Playwright du panneau.

## [1.3.0] — 2026-11-12

Inscription libre : n'importe qui peut venir sur le site, créer son compte et ajouter ses films, sans invitation.

### Ajouté

- **Page « Créer un compte »** (`/inscription`, lien sur la connexion) : prénom, identifiant (lettres, chiffres,
  `.`, `_`, `-`, ou une adresse e-mail), mot de passe d'au moins 10 caractères avec sa jauge, couleur, acceptation des
  **règles d'usage** (nouvelle page `/regles`). Erreurs claires sous chaque champ ; « Les inscriptions sont fermées »
  ou « complètes » quand c'est le cas.
- **Garde-fous** : jeton anti-robot signé et horodaté, champ piège invisible, 3 inscriptions par heure et par adresse
  IP, 30 par jour en tout, 100 comptes inscrits au plus.
- **Réglages de l'administration** : ouvrir ou fermer les inscriptions (aussi `canape admin inscriptions
  ouvrir|fermer` sur le serveur), quota de chaque inscrit (20 Go par défaut), torrents pour les inscrits (fermés par
  défaut : un inconnu ne fait pas télécharger de torrents au serveur sans ton accord), nombre maximal de comptes.
  La liste des comptes montre leur origine (installation, invitation, inscription) et le droit aux torrents de
  chacun.
- **Partager un film ou inviter à une séance par identifiant** (« Ajouter quelqu'un : son identifiant »), en plus de
  la liste des personnes que tu connais déjà.

### Changé

- **Vie privée entre inconnus** : un spectateur ne voit plus la liste de tous les comptes, seulement ceux qu'il connaît
  (films partagés, séances, la personne qui l'a invité, les administrateurs) ; la recherche ne trouve que l'identifiant
  exact. La visibilité « tous » d'un film s'appelle « Tous les inscrits » et prévient que ce sont des inconnus quand les
  inscriptions sont ouvertes.
- L'ajout par torrent demande aussi le droit aux torrents du compte (accordé aux comptes invités et à l'administrateur).

### Essais

- 319 tests serveur et client ; essais Playwright de l'inscription, des droits et de la vie privée sur Chromium et
  Firefox.

## [1.2.0] — 2026-11-12

Nouveau design : plus lumineux, plus professionnel, plus facile à prendre en main.

### Changé

- **Thème clair par défaut, à dominante bleue** : fond clair légèrement bleuté, cartes blanches, bleu franc pour toutes
  les actions, dégradé bleu → violet pour ce qui compte (séance du soir, connexion, bouton principal), ombres douces ;
  contrastes calculés, au niveau AA partout.
- **Thème sombre bleu nuit en option** : « Clair / Sombre / Comme mon appareil » dans le menu du compte et dans
  « Mon compte » (clair par défaut). La salle reste sombre dans les deux thèmes, pour regarder le film.
- **Typographie** : Figtree pour toute l'interface ; Instrument Serif seulement pour les grands titres et les noms de
  films.
- **Composants refaits** : boutons, champs, cartes d'affiche, onglets en segments, modales, menus, panneaux, états
  vides et chargements ; verre dépoli sur ce qui flotte au-dessus du film ; navigation plus nette.
- **Écrans repris un par un** : accueil, connexion et invitation, galerie et fiche d'un film, téléchargements,
  séances et nouvelle séance (trois étapes), sas et salle, historique, compte, administration ; cibles tactiles d'au
  moins 44 px.
- Icônes, manifeste et écrans de démarrage de l'application installable aux nouvelles couleurs.

### Ajouté

- **Premiers pas guidés** sur l'accueil d'un compte neuf : ajouter un film, inviter quelqu'un, lancer une séance ;
  les étapes se cochent d'elles-mêmes et le guide se referme.

## [1.1.0] — 2026-11-12

Ajouter un film à sa galerie par torrent (lien magnet ou fichier `.torrent`) et suivre son téléchargement.

### Ajouté

- **Films par torrent** : dans la galerie, « Ajouter un film » propose « Depuis mon ordinateur » ou « Par torrent » ;
  coller un lien magnet ou déposer un `.torrent` (aussi par glisser-déposer sur la galerie). À la fin, le film entre
  seul dans la galerie, avec les sous-titres `.srt`/`.vtt` de son dossier, puis passe par la lecture universelle.
- **Panneau « Téléchargements »** : progression, reçu / total, débit, temps restant, pairs, état en clair ; pause,
  reprise, annulation, « Choisir les fichiers » quand le torrent contient plusieurs vidéos ; notification « … est dans
  ta galerie » ; feuille du bas sur téléphone.
- **Moteur WebTorrent dans un processus séparé** : un plantage ou une charge du moteur ne touche ni les séances ni
  l'API ; relancé seul, il reprend les téléchargements là où ils étaient (morceaux reçus revérifiés).
- **Règles** : seule la plus grosse vidéo et ses sous-titres sont choisis d'office (jamais les « sample ») ; quota
  compté dès que la taille est connue ; au plus deux téléchargements à la fois, à basse priorité, débits plafonnés
  (envoi 1 Mo/s) ; le torrent cesse d'être partagé dès la fin (`CANAPE_TORRENT_PARTAGE` pour continuer) ; liens
  magnet nettoyés, jamais de source web donnée par un utilisateur ; `CANAPE_TORRENTS=0` coupe la fonction.
- **Réglages** `CANAPE_TORRENTS`, `CANAPE_TELECHARGEMENTS`, `CANAPE_TORRENT_SIMULTANES`, `CANAPE_TORRENT_DEBIT_MAX`,
  `CANAPE_TORRENT_ENVOI_MAX`, `CANAPE_TORRENT_PARTAGE`, `CANAPE_TORRENT_PORT` ; dossier `/srv/canape/telechargements`
  créé par l'installateur et par `mettre-a-jour`.
- **Essais** : 20 tests serveur des torrents avec un vrai pair local (sans Internet) ; essais Playwright des torrents
  sur Chromium et Firefox (magnet, `.torrent`, pause, reprise, annulation, choix des fichiers, erreurs, droits).

## [1.0.0] — 2026-11-12

Canapé devient une plateforme privée : comptes, galeries, envoi de n'importe quel fichier vidéo, lecture de tous les
formats sans conversion à la main, séances avec lien, salle refaite, mise en production automatique.

### Changé (incompatible avec la 0.1)

- **Comptes au lieu du mot de passe commun** : un administrateur et des viewers, invités par lien (7 jours, usage
  unique) ; plus de salon unique, des **séances**. Les films de la 0.1 se reprennent avec
  `canape films importer <dossier> --proprietaire <identifiant> [--copier]`.
- **Nouvelle pile** : Node.js 26 qui exécute directement le TypeScript, Fastify 5, SQLite intégré à Node (`node:sqlite`),
  Svelte 5 + SvelteKit 2 ; configuration `CANAPE_*` revue (voir le README).
- **`canape-convertir` retiré** : le serveur lit tout seul tous les formats (voir « Lecture universelle »).
- **Déploiement revu** : paquet `canape-<version>.tar.gz`, versions côte à côte dans `/opt/canape/versions/`, données dans
  `/srv/canape/` ; `installer-serveur.sh` met à niveau une installation 0.1 en place. `deployer.sh` est retiré.

### Ajouté

- **Comptes** : connexion protégée par Argon2id (5 essais par minute), sessions de 30 jours glissants, réinitialisation
  du mot de passe par lien, couleur de chacun ; administration des comptes, invitations, quotas, droit d'envoyer des
  films, espace disque et réglages ; le dernier admin ne peut pas être retiré ; `canape admin inviter` et
  `canape admin reinitialiser` ; lien admin écrit dans le journal au premier démarrage.
- **Médiathèque** : chacun sa galerie ; envoi par morceaux (tus) avec pause, reprise, débit et temps restant, par le
  bouton ou par glisser-déposer, dans la limite de son quota ; analyse du fichier, titre et année tirés du nom, affiche
  et image de fond tirées du film (couleurs HDR corrigées), couleur dominante pour la « lueur » ; fiches TMDB si une clé
  est configurée ; films privés par défaut, partagés avec certains comptes ou avec tous ; sous-titres `.srt`/`.vtt` à
  ajouter ; recherche, filtres, tri.
- **Lecture universelle** : lecture directe quand le navigateur sait lire le fichier ; sinon le son seul est converti,
  ou l'image est convertie pendant la lecture (HLS par morceaux de 6 s, saut n'importe où, une seule conversion par film
  partagée par tous, priorité basse pour ne pas gêner les autres sites, préréglage choisi d'après la vitesse mesurée) ;
  HDR → SDR (`zscale` + `tonemap` mobius) ; préparation à l'avance des films lourds quand le serveur est calme ;
  sous-titres intégrés extraits en WebVTT ; page d'administration des conversions ; « Regarder seul » sur la fiche.
- **Séances** : séance tout de suite ou prévue, invités, lien pour rejoindre (stable tant qu'on ne le retire pas),
  chat, réactions, reprise là où on s'est arrêté, historique, identifiants TURN temporaires.
- **Salle** : sas avant d'entrer (aperçu de la caméra, micro, casque) ; lecture synchronisée (rattrapage par vitesse ou
  par saut, attente mutuelle avec « Ne plus attendre … », pause pour tous quand quelqu'un perd la connexion, reprise
  même sur les navigateurs qui ne chargent pas un film en pause) ; compte à rebours « Lancer ensemble » ; langue et
  sous-titres choisis pour tous ; chaque geste dit qui l'a fait ; appel vidéo pair à pair jusqu'à 8 avec vignettes
  déplaçables ou en rangée, volumes film / voix / par personne, film baissé quand quelqu'un parle, conseil du casque ;
  chat repliable, réactions qui flottent, « Je reviens dans 5 min », écran de fin ; plein écran, raccourcis clavier,
  téléphone en portrait et en paysage.
- **Interface** : direction artistique « un salon la nuit, une lampe allumée » (nuit prune, lampe ambre, rose pour
  l'autre, Instrument Serif et Hanken Grotesk servies par l'application, icônes Lucide), accueil « Ce soir », reprise,
  ajouts récents, historique ; accessible (WCAG 2.2 AA visé, mouvement réduit respecté) ; installable (PWA) sans jamais
  mettre en cache les films ni l'API.
- **Mise en production automatique** : GitHub Actions (vérifications sur `develop`, déploiement sur `main` par une clé
  SSH à commande forcée, release GitHub du tag avec le paquet) ; `mettre-a-jour` sauvegarde la base, bascule de
  version, vérifie que le service répond et revient seul à l'ancienne version sinon ; garde 3 versions ;
  `preparer-deploiement-auto.sh` prépare le VPS. Guide : `docs/DEPLOIEMENT.md`.
- **Documents** : conception (`docs/CONCEPTION.md`), direction artistique et maquette (`docs/DESIGN.md`,
  `docs/maquettes/canape.html`), recherche technique chiffrée (`docs/RECHERCHE-TECHNIQUE.md`), README réécrit.
- **Essais** : 274 tests Node du serveur et de la logique du client ; 70 essais de bout en bout Playwright dans
  Chromium, Firefox, WebKit, Chrome et sur téléphone, à deux avec caméras simulées ; essais du déploiement (mise à jour,
  installation, nginx) sans root.

## [0.1.0] — 2026-11-12

Première version : regarder un film à deux, chacun chez soi, en se voyant et en s'entendant, sans le partage
d'écran saccadé de Google Meet, avec le son du film et la voix en même temps.

### Ajouté

- **Serveur Node.js** : connexion par mot de passe commun (cookie signé, 5 essais par minute), liste des films avec
  leurs sous-titres et leur compatibilité navigateur (ffprobe), envoi des films avec requêtes `Range`, sans sortie du
  dossier des films, sous-titres `.srt` convertis en WebVTT.
- **Salon synchronisé** : lecture, pause, déplacement et choix du film partagés ; rattrapage de l'écart (moins de
  0,5 s) ; attente mutuelle quand l'un charge le film ; bouton « Reprendre ici » si le navigateur bloque la lecture.
- **Appel vidéo** WebRTC pair à pair, jusqu'à 4 personnes : vignettes des caméras sur le film, couper le micro et la
  caméra, volumes du film et des voix séparés, film baissé quand l'autre parle, conseil du casque contre l'écho ;
  identifiants TURN temporaires pour coturn.
- **Interface** « salle de cinéma » en français : plein écran avec les caméras, mise en page téléphone.
- **`canape-convertir`** : convertit un film pour le navigateur (H.264 + AAC, `faststart`) et extrait ses
  sous-titres en `.vtt`.
- **Déploiement sur un VPS derrière nginx** : `deploiement/installer-serveur.sh` (sur le serveur, depuis un clone) et
  `deploiement/deployer.sh` (depuis le poste), service systemd durci, HTTPS Let's Encrypt. Il ne touche pas aux
  autres sites : `nginx -t` avant et après, retour arrière automatique, rechargement et jamais redémarrage, port libre
  choisi seul, Node.js de nvm copié dans `/opt/canape/node`. Désinstallation avec `--desinstaller`.
- **Tests** : 29 tests Node (unitaires et intégration), essai de bout en bout dans Chrome à deux participants
  (`npm run essai-navigateur`), essai nginx du déploiement (70 vérifications) ; passés sous Node 18 et Node 26.

[1.2.0]: https://github.com/mawena/Canape/releases/tag/v1.2.0
[1.1.0]: https://github.com/mawena/Canape/releases/tag/v1.1.0
[1.0.0]: https://github.com/mawena/Canape/releases/tag/v1.0.0
[0.1.0]: https://github.com/mawena/Canape/releases/tag/v0.1.0
