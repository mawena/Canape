# Canapé mobile (iOS)

Application Flutter native (sans WebView) pour Canapé, au niveau du site : connexion, cinq onglets
(Films, Séries, Soirées, Musique, Compte), lecteur HLS plein écran (`video_player`, cookie
`canape_session` en en-tête).
Charte « Graphite », thèmes clair et sombre. Identifiant : `cloud.mawena.canape`.

## Fonctions
- **Films** : galerie, recherche, filtres (tous, ma liste, les miens, partagés), « Reprendre », fiche.
- **Séries** : saisons, épisodes, reprise, épisode suivant, passer l'intro.
- **Soirées** : créer, rejoindre par code ou lien, salle synchronisée (WebSocket), chat, réactions, entracte.
- **Musique** : artistes, albums, titres, playlists, lecture en arrière-plan (`just_audio`).
- **Compte** : profil, mot de passe, historique, playlists, téléchargements (recherche et lien magnet),
  notifications dans l'appli, administration (membres, invitations, stockage).

## Limites connues
- Pas de notifications système (APNs) : les avis sont calculés dans l'appli à partir des séances et téléchargements.
- Pas de liens universels : coller le lien d'invitation dans « Rejoindre ».
- Salle : pas de sous-titres, de discussion audio ou vidéo, ni de plein écran paysage dédié.
- Pas d'envoi de fichiers ni de suppression du compte ; administration limitée (pas de conversions).

## Construire
Le dossier `ios/` ne contient que `Info.plist` et `AppDelegate.swift`. Le projet Xcode se génère :

    flutter create --platforms=ios --org cloud.mawena --project-name canape_mobile .
    flutter pub get && flutter test
    flutter build ios --no-codesign

(`flutter create .` ne remplace pas les fichiers existants ; vérifier que `PRODUCT_BUNDLE_IDENTIFIER`
vaut `cloud.mawena.canape`.)
