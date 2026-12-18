import 'package:flutter/foundation.dart';

import 'api.dart';
import 'lecteur_musique.dart';
import 'modeles.dart';

/// Ce que partagent tous les écrans une fois connecté.
class Session {
  Session({required this.api, required this.compte, required this.surDeconnexion, LecteurMusique? musique})
      : musique = musique ?? LecteurMusique(api);

  final Api api;
  Compte compte;
  final VoidCallback surDeconnexion;
  final LecteurMusique musique;

  bool get admin => compte.estAdmin;

  Future<void> deconnecter() async {
    await musique.arreter();
    await api.deconnexion();
    surDeconnexion();
  }
}
