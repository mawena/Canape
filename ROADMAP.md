# Feuille de route — Canapé

Canapé sert à regarder un film à deux, chacun chez soi, en se voyant et en s'entendant. Le film est sur le
serveur et chaque navigateur le lit lui-même : plus de partage d'écran saccadé, et le son du film et la voix
passent en même temps. Conception : [docs/CONCEPTION.md](docs/CONCEPTION.md). Détail de chaque version : [CHANGELOG.md](CHANGELOG.md).

## Phases terminées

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
- [x] 1.18.0 — mise en ligne web : pages légales, vraies 404, mesure d'audience sans cookie, `noindex`, gzip, sauvegarde quotidienne de la base (phase 31)
- [x] 1.19.0 — recherche de films et séries, avec ou sans IA (phase 33)
- [x] 1.20.0 — versions allégées (480p, 720p, 1080p) et choix de la qualité (phase 34)
- [x] 1.21.0 — source Torznab (Prowlarr), export et suppression du compte, purge des sessions (phase 32)
- [x] 1.22.0 — lecteur vidéo complet : commandes propres, vitesse, raccourcis, reprise, double-tap (phase 35)
- [x] 1.22.1 — essais Transmission : attente de l'effacement des données après un retrait (échecs intermittents) ; CI par navigateur, sélecteurs d'essai à jour ; essais WebKit sans « réseau au repos »
- [x] 1.23.0 à 1.23.2 — application iPhone (Flutter), recherche de torrents façon C411, ajout par lien (phase 36)
- [x] 1.24.0 — vrai nom de l'indexeur dans la recherche, trois téléchargements en parallèle
- [x] 1.25.0 et 1.25.1 — séries reconnues à l'ajout et regroupées, une page par série
- [x] 1.26.0 — playlists, suivi de lecture côté serveur, lecture enchaînée et lecture de saison (phase 37)
- [x] 1.27.0 — sélection multiple dans la galerie, torrents à plusieurs fichiers complets (phase 38)
- [x] 1.28.0 — section Musique et lecteur audio, sagas, nouvelle icône (phase 39)
- [x] 1.29.0 et 1.29.1 — renommer et regrouper les séries (phase 40)
- [x] 1.30.0 à 1.31.1 — films, séries et musique séparés, changement de section (phase 41)
- [x] 1.32.0 — menu au clic droit, sélection multiple étendue (phase 42)
- [x] 1.33.0 — « Déplacer vers… » Films / Séries / Musique
- [x] 1.34.0 — renommer une saga
- [x] 1.35.0 et 1.35.1 — musique par artistes et albums ; nom de saga sur la carte, renommer au clic droit
- [x] 1.36.0 et 1.36.1 — plus de doublons ; page de détail redessinée, cartes toujours ouvertes
- [x] 1.37.0 — page Téléchargements à onglets, musique en continu entre les pages
- [x] 1.38.0 — fiche d'un film : lecteur en tête, sur toute la largeur, chargé seulement à la lecture ; qualité toujours proposée (Auto, Originale, 720p, 480p)
- [x] 1.39.0 — sources et demandeurs sur chaque ligne en partage
- [x] 1.40.0 — refonte de l'interface (charte Graphite) et nouvelle icône canapé
- [x] 1.41.0 — génériques reconnus (passer l'intro, ending) et bouton « Épisode suivant » (web et iPhone)
- [x] 1.42.0 — appli iPhone complète : séries, soirées et salle synchronisée, musique en arrière-plan, historique, téléchargements, compte, notifications, administration
- [x] 1.43.0 — charte Graphite complète (web et iPhone), icône de l'appli iPhone
- [x] 1.44.0 à 1.46.0 — précédent/suivant, plein écran continu, liste de lecture, épisode suivant préchargé, intro et décalage retenus par série, aléatoire et boucle
- [x] 1.47.0 — aperçus sur la barre de temps (lecteur et salle), « Pour toi », épisodes manquants, doublons et purge du cache en administration, CI réparée

## Phase 32 — Restes à traiter

- [ ] Premier déploiement automatique sur https://canape.mawena.cloud, vérifié (en attente : facturation GitHub Actions)
- [x] Client `canape` déclaré dans Portier et activé sur le VPS (vérifié le 21/12)
- [ ] Essais Transmission : surveiller le symptôme « jamais terminé en 40 s » (le dossier encore présent après un retrait est corrigé depuis le 17/12)
- [ ] Recherche : lancer la VF de « Doomsday » quand une source se présente (le WEB-DL « complet » du 16/12 était
  la bande-annonce ; vraie recherche relancée le soir du 17/12)
- [ ] Recherche : configurer l'IA de production si Charles veut l'activer (adresse, modèle, clé dans Réglages)
- [ ] Appli iPhone : installer l'IPA sur l'iPhone de Charles et l'essayer avec la production (Charles, Codemagic compte 3)

## Phase 44 — Les 22 idées du 19/12 (en cours)

- [x] 1 Épisode suivant préchargé · 2 Intro retenue par série · 4 Aléatoire et boucle · 6 Décalage des sous-titres par série (1.46.0)
- [x] 3 Aperçus sur la barre de temps · 7 Salle : même barre (aperçus compris) · 8 « Pour toi » · 9 Doublons (administration) · 10 Épisodes manquants + « Chercher » · 19 CI · 21 Purge du cache à la demande (1.47.0)
- [x] 5 « Reprendre » (existait) · 11 Fiche automatique par TMDB (existait)
- [x] 12 Musique : torrent, lien direct, ligne de commande, étiquettes MusicBrainz (1.55.0)
- [x] 18 Vigie surveille la sauvegarde de Canapé · 22 La sauvegarde compare les lignes des tables clés avec la base en service (1.48.0)
- [ ] 13 Hangar → Canapé · 14 Catalogue commun Novela/Canapé · 15 Relais SMS · 16 Résumé « Précédemment… » (Lecteur) · 17 Lucarne comme source · 20 Parité iPhone (« Pour toi », épisode précédent/suivant, aperçus de la barre : fait en 1.49.0 ; IPA à construire et installer)

## Amélioration de la qualité du code (21/12, en cours)

- [x] Tailles et pourcentages : plus de « 1 024 Ko » ni de « NaN » (admin, téléchargements, quotas)
- [x] Retour après connexion : refus des adresses à caractères de contrôle (`/\t/site.exemple` était lu comme externe)
- [x] Agenda `.ics` : le point-virgule est échappé (RFC 5545) ; un test enregistrait l'erreur
- [x] Nouvelle séance : date vidée = « Choisis une date et une heure. » au lieu d'une erreur générique
- [x] Salle : logique du chat et du compte à rebours sortie de `salle.svelte.ts` dans `chat.ts`, testée
- [x] Tests ajoutés : formats de lecture, lecture du fichier de réglages, libellés de pistes, validation des comptes, limite d'essais, images perdues
- [x] Limite d'essais : `restants([])` renvoyait l'infini ; renvoie maintenant le maximum (testé)
- [x] Salle : suivi des images perdues sorti dans `pairs.ts`, testé
- [x] Téléchargements : bouton « Relancer » sur une ligne en erreur (`POST /api/torrents/:id/relancer` : reprise de l'import ou retour en file), testé serveur et client
- [ ] Poursuivre le découpage de `salle.svelte.ts` (≈ 950 lignes) et de `Lecteur.svelte` (raccourcis clavier)

## Versions 1.60.0 et 1.60.1 : un seul exemplaire par film

- [x] Torrent partagé : film lu dans les téléchargements, déplacé à la fin du partage ; bouton « Arrêter le partage »

## Plus tard (éventuel)

- [ ] Appli iPhone : notifications système (APNs), liens universels, sous-titres en salle, discussion audio et vidéo, ajout de fichiers, administration avancée (voir `mobile/README.md`)

## Version 1.61.0 : la version préparée devient le seul fichier

- [x] Ajouter toutes les pistes audio et les sous-titres texte à la version préparée, puis supprimer l'original
- [x] Essai sur un seul film en production, original gardé
- [x] Film d’essai écouté et validé par Charles (son, langues, sous-titres), original supprimé
- [x] Étendu à tous les films (le 25/12/2026)
- [x] Fin de la conversion vérifiée le 27/12 (118 titres, tous présents, aucun original en double)
- [x] 1.61.1 : loader du lecteur, galeries sans transferts terminés, pas de remplacement pendant une lecture
- [x] 1.61.2 : Précédent et Suivant gardent la lecture en cours
- [x] 1.61.3 : suivant et précédent depuis les touches multimédia, CCS et Jarvis
- [x] 1.61.4 : bouton « ⋯ » des cartes, clips en 16/9, en-tête de Musique

## Version 1.62.0 : fiches des clips et des séries

- [x] 1.62.1 : titre de série identique préféré

- [x] Clips : artiste, album, année, genre ; épisodes : titre et résumé ; reprise des fiches manquantes au démarrage

## Version 1.63.0 : musique par genre, déploiement automatique

- [x] Genres, « Tout lire », « Aléatoire » ; clips dans la lecture enchaînée ; CI réparée
- [ ] Salle sous Safari et Firefox : la lecture peut rester bloquée sur « On attend… » après un rechargement (à vérifier sur un vrai appareil)
