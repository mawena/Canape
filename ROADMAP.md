# Feuille de route — Canapé

Canapé sert à regarder un film à deux, chacun chez soi, en se voyant et en s'entendant. Le film est sur le
serveur et chaque navigateur le lit lui-même : plus de partage d'écran saccadé, et le son du film et la voix
passent en même temps. Conception : [docs/CONCEPTION.md](docs/CONCEPTION.md). Détail de chaque version : [CHANGELOG.md](CHANGELOG.md).

## Phases terminées (1 à 30)

- [x] 0.1.0 — serveur Node.js, salon synchronisé, appel vidéo, déploiement nginx (phases 1 à 6)
- [x] 1.0.0 — plateforme privée : comptes, nouvelle pile Fastify + SvelteKit, galerie, séances (phases 7 à 12)
- [x] 1.1.0 — films par torrent (WebTorrent dans un processus séparé), panneau « Téléchargements » (phase 13)
- [x] 1.2.0 — nouveau design, thème clair et thème sombre (phase 14)
- [x] 1.3.0 — inscription libre avec garde-fous, réglages de l'administration (phase 15)
- [x] 1.4.0 et 1.4.1 — moteur Transmission, torrents privés partagés ; correctif de droits d'écriture (phase 16)
- [x] 1.5.0 — inviter pendant la séance, « Copier le lien » (phase 17)
- [x] 1.6.0 — accueil plus pratique : lancement rapide, « Reprendre » en un geste (phase 18)
- [x] 1.7.0 — écran de fin et souvenirs dans l'historique (phase 19)
- [x] 1.8.0 — agenda (« Ajouter à l'agenda ») et notifications (phase 20)
- [x] 1.9.0 — soirée à plusieurs films, programme, entracte (phase 21)
- [x] 1.10.0 — programme dans toute séance (phase 22)
- [x] 1.11.0 — films à voir ensemble (phase 23)
- [x] 1.12.0 — sous-titres choisis par chacun, taille réglable (phase 24)
- [x] 1.13.0 — recaler ses sous-titres (phase 25)
- [x] 1.14.0 — « Se connecter via Portier », en plus du mot de passe (phase 26)
- [x] 1.15.0 — direction artistique « la nuit, une lampe allumée » (phase 27)
- [x] 1.16.0 — direction artistique « éditorial cinéma » (phase 28)
- [x] 1.17.0 — gestion des séances : suppression, « Toutes les séances » pour l'administrateur (phase 29)
- [x] 1.17.1 — logo « la séance » (phase 30)
- [x] 1.19.0 — recherche de films et séries, avec ou sans IA (phase 33)
- [x] 1.20.0 — versions allégées (480p, 720p, 1080p) et choix de la qualité (phase 34)
- [x] 1.21.0 — source Torznab (Prowlarr), export et suppression du compte, purge des sessions (phase 32)
- [x] 1.22.0 — lecteur vidéo complet : commandes propres, vitesse, raccourcis, reprise, double-tap (phase 35)
- [x] 1.22.1 — essais Transmission : attente de l'effacement des données après un retrait (échecs intermittents) ; CI par navigateur, sélecteurs d'essai à jour ; essais WebKit sans « réseau au repos »

## Phase 31 — Mise en ligne web (1.18.0)

- [x] Pages légales : mentions légales, confidentialité, CGU, liées en pied de page et à l'inscription
- [x] Vraies 404 (le serveur connaît les routes du client), page d'erreur soignée, page d'attente nginx (502/503/504)
- [x] Mesure d'audience Umami sans cookie (Do Not Track respecté, identifiants retirés des adresses), CSP ajustée
- [x] Appli privée : `noindex` (balise, en-tête `X-Robots-Tag`, robots.txt), pas de sitemap ; aperçu de partage (Open Graph)
- [x] nginx : compression gzip, `server_tokens off`
- [x] Sauvegarde quotidienne de la base vers la Storage Box (30 jours), relue et contrôlée à chaque fois

## Phase 32 — Restes à traiter

- [ ] Premier déploiement automatique sur https://canape.mawena.cloud, vérifié (en attente : facturation GitHub Actions)
- [x] Essais Transmission : échec intermittent sur le dossier de téléchargement encore présent après un retrait — corrigé le 17/12 (le test attend désormais l'effacement ; 7 passages du vrai Transmission verts), reste le symptôme « jamais terminé en 40 s » à surveiller
- [ ] Déclarer le client `canape` dans Portier, activer sur le VPS (Charles)
- [x] Données personnelles : sessions expirées purgées toutes les heures ; journaux limités à 30 jours (`deploiement/journald-canape.conf`, à installer par root)
- [x] Compte : export JSON et suppression par l utilisateur lui-même (page compte)
- [x] Accessibilité : un titre `h1` sur /regles, un seul `<main>` sur la page compte

## Phase 33 — Recherche de films et séries (1.19.0)

- [x] Sources publiques (APIBay, EZTV) relues et filtrées par le serveur, magnets reconstruits et revalidés, doublons retirés
- [x] `GET /api/recherche` protégée (connexion, droit torrent, 30/min), page Recherche avec filtres film/série et langue
- [x] Recherche assistée par IA facultative (phrase comprise, requêtes françaises, classement expliqué), repli sans IA
- [x] Réglages admin de l'IA, variables `CANAPE_IA_*`, tests unitaires des sources et de l'IA
- [x] Essai réel sur « Doomsday » en VF (VF trouvée et classée en tête ; les deux torrents 2008 ont été retirés
  faute de sources)
- [ ] Lancer la VF quand une source se présente (le WEB-DL « complet » du 16/12 était en fait la bande-annonce,
  5 min ; supprimé, vraie recherche relancée le soir du 17/12)
- [x] Source Torznab (Jackett/Prowlarr) prête dans la recherche : `CANAPE_TORZNAB_URL` + `CANAPE_TORZNAB_CLE`, inactive par défaut
- [x] Prowlarr déployé (docker, `~/prowlarr`, 127.0.0.1:9696 ; Torrent9 et World-torrent) et relié à Canapé en production (16/12/2026)
- [ ] Configurer l'IA de production si Charles veut l'activer (adresse, modèle, clé dans Réglages)

## Phase 34 — Versions allégées (1.20.0)

- [x] Après préparation en MP4, produire les versions 480p, 720p, 1080p sous la hauteur préparée, une à la fois, à basse priorité
- [x] Plan de lecture avec les versions prêtes, `?qualite=` et repli sur le préparé
- [x] Choix de la qualité par le spectateur, retenu par appareil ; automatique selon la connexion
- [x] Administration : suivi des versions allégées ; tests unitaires et de bout en bout

## Phase 35 — Lecteur vidéo complet (1.22.0)

- [x] Commandes propres : lecture, barre de temps (infobulle, tampon), ±10 s, volume, vitesse, image dans l'image, plein écran
- [x] Réglages : langue, qualité, sous-titres (choix, taille, décalage) ; raccourcis clavier et aide (?)
- [x] Téléphone : double-tap ±10 s / plein écran ; reprise de la lecture par appareil ; Media Session
- [x] La salle partage déjà la barre de temps (tampon), le double-clic plein écran, les raccourcis, le volume et les sous-titres ; vitesse et image dans l image volontairement absentes (lecture synchronisée)
- [ ] Éventuel : même barre de commandes améliorée dans la salle (vitesse locale impossible : lecture synchronisée)

## Phase 36 — Application iPhone, recherche façon C411, ajout par lien (1.23.0)

- [x] Appli Flutter native : connexion (mot de passe, et Portier par le navigateur intégré), galerie, fiche, lecteur HLS
- [x] Charte « Graphite » claire et sombre, identifiant `cloud.mawena.canape`
- [x] Essai Flutter du client d'API, construction sur Codemagic sans signature, `scripts/ipa-installer.sh`
- [x] Recherche de torrents : affiches, versions groupées, tris, filtres, page de détails, source C411
- [x] Ajout par lien : .torrent par adresse, fichier vidéo direct
- [ ] Installer l'IPA sur l'iPhone de Charles et essayer avec la production (Charles, Codemagic compte 3)
- [ ] Éventuel : soirées et salle dans l'appli (aujourd'hui : galerie, fiche et lecture seule)

## Phase 37 — Playlists et lecture de saison (1.26.0)

- [x] Playlists personnelles : création, ajout depuis fiche et série, ordre, renommage, suppression
- [x] Suivi de lecture serveur par film (position, vu) et reprise
- [x] Lecture enchaînée `/regarder`, bandeau « À suivre » et épisode suivant automatique
- [x] Série : reprendre, regarder la saison, avancement par épisode
- [x] Playlist → séance (soirée) par `?films=`
- [x] Tests serveur, client et e2e

## Phase 38 — Sélection multiple et torrents complets (1.27.0)

- [x] Galerie : sélection multiple, ajout à une playlist et suppression en lot
- [x] Torrent à plusieurs fichiers : tout choisi par défaut, « Tout cocher »
- [x] Page série : liste d'épisodes refaite

## Phase 39 — Musique, sagas et nouvelle icône (1.28.0)

- [x] Section Musique : titres audio (mp3, flac, m4a…) et clips vidéo, étiquettes et pochette lues par ffprobe/ffmpeg
- [x] Lecteur audio fixe (file, précédent/suivant, position, Media Session)
- [x] Sagas : « Dune », « Dune : Deuxième partie », « Dune Partie 3 »… regroupés en une carte « Saga »
- [x] Nouvelle icône de l'application
- [x] Tests : titre de base de saga, nom de morceau
- [ ] Musique : torrents, lien direct et ligne de commande


## Phase 40 — Renommer et regrouper les séries (1.29.0)

- [x] Bouton « Renommer / regrouper » sur la page série (fusion par titre existant)

## Phase 41 — Films et séries séparés (1.30.0)
- [x] Onglet « Séries » (`/series`), la galerie ne montre que les films
- [x] Séparation Films / Séries / Musique, fiches de clips, envois par section, changement de section (1.30.1 à 1.31.1)

## Phase 42 — Menu au clic droit (1.32.0)
- [x] Menu contextuel (lire, séance, playlist, déplacer, supprimer) ; sélection multiple étendue ; envois sous le catalogue
- [x] « Déplacer vers… » Films / Séries / Musique (1.33.0)
- [x] Renommer une saga (1.34.0)
- [x] Musique : onglets Artistes et Albums, classement, renommer artiste/album (1.35.0)
- [x] Plus de doublons et page de détail redessinée (1.36.0)
- [x] Page de détail : cartes toujours ouvertes (1.36.1)
- [x] Page Téléchargements à onglets, musique en continu (1.37.0)
- [ ] Musique : trouver les étiquettes manquantes en ligne (MusicBrainz) et ranger les fichiers par Artiste/Album
