# Canapé mobile (iOS)

Application Flutter native (sans WebView) pour Canapé : connexion, galerie d'affiches avec
recherche, fiche film, lecteur HLS plein écran (`video_player`, cookie `canape_session` en en-tête).
Charte « Graphite », thèmes clair et sombre. Identifiant : `cloud.mawena.canape`.

## Construire
Le dossier `ios/` ne contient que `Info.plist` et `AppDelegate.swift`. Le projet Xcode se génère :

    flutter create --platforms=ios --org cloud.mawena --project-name canape_mobile .
    flutter pub get && flutter test
    flutter build ios --no-codesign

(`flutter create .` ne remplace pas les fichiers existants ; vérifier que `PRODUCT_BUNDLE_IDENTIFIER`
vaut `cloud.mawena.canape`.)
