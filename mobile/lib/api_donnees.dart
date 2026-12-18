import 'api.dart';
import 'modeles.dart';
import 'modeles_seance.dart';

List<T> _liste<T>(dynamic j, T Function(Map<String, dynamic>) f, [String? cle]) {
  final l = j is List ? j : (cle != null && j is Map ? j[cle] : null);
  return ((l as List?) ?? const []).map((e) => f(e as Map<String, dynamic>)).toList();
}

/// Points d'accès typés du serveur.
extension ApiDonnees on Api {
  Future<Compte> etat() async {
    final j = await obtenir('/api/etat') as Map<String, dynamic>;
    return Compte.depuisJson((j['utilisateur'] ?? j) as Map<String, dynamic>);
  }

  Future<Compte> compte() async => Compte.depuisJson(await obtenir('/api/compte') as Map<String, dynamic>);

  Future<void> modifierCompte({String? prenom, String? couleur, String? ancienMdp, String? nouveauMdp}) =>
      envoyer('PATCH', '/api/compte', corps: {
        if (prenom != null) 'prenom': prenom,
        if (couleur != null) 'couleur': couleur,
        if (nouveauMdp != null) 'motDePasse': {'actuel': ancienMdp ?? '', 'nouveau': nouveauMdp},
      });

  Future<List<Personne>> utilisateurs() async =>
      _liste(await obtenir('/api/utilisateurs'), Personne.depuisJson, 'utilisateurs');

  Future<List<Film>> filmsVue({String vue = 'tous', String q = '', String tri = 'recents', String? categorie}) async {
    final j = await obtenir('/api/films', {'vue': vue, 'q': q, 'tri': tri, if (categorie != null) 'categorie': categorie});
    return _liste(j, Film.depuisJson, 'films');
  }

  Future<void> basculerEnvie(Film f) => envoyer(f.envie ? 'DELETE' : 'PUT', '/api/films/${f.id}/envie');

  Future<Map<String, Suivi>> suivis(List<String> ids) async {
    if (ids.isEmpty) return {};
    final j = await obtenir('/api/suivi', {'ids': ids.join(',')});
    final l = j is List ? j : ((j is Map ? j['suivis'] : null) as List? ?? const []);
    final m = <String, Suivi>{};
    for (final e in l) {
      final s = Suivi.depuisJson(e as Map<String, dynamic>);
      m[s.filmId] = s;
    }
    return m;
  }

  Future<void> enregistrerSuivi(String filmId, double position, {double? duree, bool termine = false}) =>
      envoyer('PUT', '/api/films/$filmId/suivi', corps: {
        'position': position,
        if (duree != null && duree > 0) 'duree': duree,
        if (termine) 'termine': true,
      });

  Future<void> oublierSuivi(String filmId) => envoyer('DELETE', '/api/films/$filmId/suivi');

  Future<List<Progression>> reprendre() async => _liste(await obtenir('/api/reprendre'), Progression.depuisJson, 'films');

  Future<List<Progression>> historique() async =>
      _liste(await obtenir('/api/historique'), Progression.depuisJson, 'historique');

  // Playlists
  Future<List<Playlist>> playlists() async => _liste(await obtenir('/api/playlists'), Playlist.depuisJson, 'playlists');

  Future<Playlist> playlist(String id) async => Playlist.depuisJson(await obtenir('/api/playlists/$id') as Map<String, dynamic>);

  Future<Playlist> creerPlaylist(String nom) async =>
      Playlist.depuisJson(await envoyer('POST', '/api/playlists', corps: {'nom': nom}) as Map<String, dynamic>);

  Future<void> modifierPlaylist(String id, {String? nom, List<String>? filmIds}) =>
      envoyer('PATCH', '/api/playlists/$id', corps: {if (nom != null) 'nom': nom, if (filmIds != null) 'filmIds': filmIds});

  Future<void> supprimerPlaylist(String id) => envoyer('DELETE', '/api/playlists/$id');

  Future<void> ajouterAPlaylist(String id, String filmId) => envoyer('POST', '/api/playlists/$id/films/$filmId');

  // Séances
  Future<ListeSeances> seances() async => ListeSeances.depuisJson(await obtenir('/api/seances') as Map<String, dynamic>);

  Future<Seance> seance(String id) async => Seance.depuisJson(await obtenir('/api/seances/$id') as Map<String, dynamic>);

  Future<Seance> creerSeance({
    required List<String> filmIds,
    String? titre,
    DateTime? prevueLe,
    List<int> invites = const [],
  }) async {
    final j = await envoyer('POST', '/api/seances', corps: {
      if (filmIds.length == 1) 'filmId': filmIds.first else 'filmIds': filmIds,
      if (titre != null && titre.trim().isNotEmpty) 'titre': titre.trim(),
      if (prevueLe != null) 'prevueLe': prevueLe.toUtc().toIso8601String(),
      'invites': invites,
    });
    return Seance.depuisJson(j as Map<String, dynamic>);
  }

  Future<void> terminerSeance(String id) => envoyer('PATCH', '/api/seances/$id', corps: {'terminee': true});

  Future<void> supprimerSeance(String id) => envoyer('DELETE', '/api/seances/$id');

  Future<void> definirProgramme(String id, List<String> filmIds) =>
      envoyer('PUT', '/api/seances/$id/programme', corps: {'filmIds': filmIds});

  Future<String> creerLien(String id) async {
    final j = await envoyer('POST', '/api/seances/$id/lien') as Map<String, dynamic>;
    return j['lien'] as String;
  }

  Future<void> retirerLien(String id) => envoyer('DELETE', '/api/seances/$id/lien');

  Future<String> rejoindreParJeton(String jeton) async {
    final j = await envoyer('POST', '/api/rejoindre/${Uri.encodeComponent(jeton)}') as Map<String, dynamic>;
    return j['seanceId'] as String;
  }

  Future<Souvenir> souvenir(String id) async => Souvenir.depuisJson(await obtenir('/api/seances/$id/souvenir') as Map<String, dynamic>);

  Future<void> noterSeance(String id, String? note) => envoyer('PUT', '/api/seances/$id/note', corps: {'note': note});

  // Téléchargements
  Future<Map<String, dynamic>> torrents() async => (await obtenir('/api/torrents') as Map<String, dynamic>);

  Future<void> ajouterTorrent(String lienOuMagnet) => envoyer('POST', '/api/torrents',
      corps: lienOuMagnet.startsWith('magnet:') ? {'magnet': lienOuMagnet} : {'lien': lienOuMagnet});

  Future<void> controlerTorrent(String id, {bool? pause}) =>
      envoyer('PATCH', '/api/torrents/$id', corps: {if (pause != null) 'pause': pause});

  Future<void> supprimerTorrent(String id) => envoyer('DELETE', '/api/torrents/$id');

  Future<Map<String, dynamic>> recherche(String q, {String type = 'film', bool fr = true}) async =>
      await obtenir('/api/recherche', {'q': q, 'type': type, if (fr) 'fr': '1'}) as Map<String, dynamic>;

  // Administration
  Future<List<Map<String, dynamic>>> adminUtilisateurs() async {
    final j = await obtenir('/api/admin/utilisateurs');
    final l = j is List ? j : ((j is Map ? j['utilisateurs'] : null) as List? ?? const []);
    return l.cast<Map<String, dynamic>>();
  }

  Future<void> adminModifier(int id, Map<String, dynamic> champs) => envoyer('PATCH', '/api/admin/utilisateurs/$id', corps: champs);

  Future<String> adminReinitialiser(int id) async {
    final j = await envoyer('POST', '/api/admin/utilisateurs/$id/reinitialisation');
    return j is Map ? (j['lien'] as String? ?? '') : '';
  }

  Future<List<Map<String, dynamic>>> adminInvitations() async {
    final j = await obtenir('/api/admin/invitations');
    final l = j is List ? j : ((j is Map ? j['invitations'] : null) as List? ?? const []);
    return l.cast<Map<String, dynamic>>();
  }

  Future<String> adminCreerInvitation({String role = 'viewer', String prenom = '', int jours = 7}) async {
    final j = await envoyer('POST', '/api/admin/invitations',
        corps: {'role': role, if (prenom.isNotEmpty) 'prenomSuggere': prenom, 'dureeJours': jours}) as Map<String, dynamic>;
    return j['lien'] as String;
  }

  Future<void> adminSupprimerInvitation(dynamic id) => envoyer('DELETE', '/api/admin/invitations/$id');

  Future<Map<String, dynamic>> adminStockage() async => await obtenir('/api/admin/stockage') as Map<String, dynamic>;

  /// URL de la salle (WebSocket) pour une séance.
  Uri urlSalle(String seanceId) {
    final u = url('/ws/seances/$seanceId');
    return u.replace(scheme: u.scheme == 'https' ? 'wss' : 'ws');
  }

  /// URL du flux audio d'un titre de musique.
  String urlAudio(String filmId) => url('/api/films/$filmId/audio').toString();
}
