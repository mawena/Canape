/// Film renvoyé par `GET /api/films` (voir partage/src/films.ts).
class Film {
  final String id;
  final String titre;
  final int? annee;
  final String? resume;
  final List<String> genres;
  final int? duree;
  final String etat;
  final bool aAffiche;
  final int versionImages;
  final int? proprietaireId;
  final int? saison;
  final int? episode;
  final String categorie;
  final String? artiste;
  final String? album;
  final int? piste;
  final String proprietairePrenom;
  final String ajouteLe;
  final bool envie;
  final int nbEnvies;
  final bool modifiable;

  const Film({
    required this.id,
    required this.titre,
    this.annee,
    this.resume,
    this.genres = const [],
    this.duree,
    this.etat = 'pret',
    this.aAffiche = false,
    this.versionImages = 0,
    this.proprietaireId,
    this.saison,
    this.episode,
    this.categorie = 'film',
    this.artiste,
    this.album,
    this.piste,
    this.proprietairePrenom = '',
    this.ajouteLe = '',
    this.envie = false,
    this.nbEnvies = 0,
    this.modifiable = false,
  });

  factory Film.depuisJson(Map<String, dynamic> j) => Film(
        id: j['id'] as String,
        titre: (j['titre'] as String?) ?? '',
        annee: (j['annee'] as num?)?.toInt(),
        resume: j['resume'] as String?,
        genres: ((j['genres'] as List?) ?? const []).map((e) => '$e').toList(),
        duree: (j['duree'] as num?)?.toInt(),
        etat: (j['etat'] as String?) ?? 'pret',
        aAffiche: (j['aAffiche'] as bool?) ?? false,
        versionImages: (j['versionImages'] as num?)?.toInt() ?? 0,
        proprietaireId: (j['proprietaireId'] as num?)?.toInt(),
        saison: (j['saison'] as num?)?.toInt(),
        episode: (j['episode'] as num?)?.toInt(),
        categorie: (j['categorie'] as String?) ?? 'film',
        artiste: j['artiste'] as String?,
        album: j['album'] as String?,
        piste: (j['piste'] as num?)?.toInt(),
        proprietairePrenom: (j['proprietairePrenom'] as String?) ?? '',
        ajouteLe: (j['ajouteLe'] as String?) ?? '',
        envie: (j['envie'] as bool?) ?? false,
        nbEnvies: (j['nbEnvies'] as num?)?.toInt() ?? 0,
        modifiable: (j['modifiable'] as bool?) ?? false,
      );

  bool get pret => etat == 'pret';

  bool get estEpisode => saison != null;

  /// « 1 h 42 » à partir d'une durée en secondes.
  String get dureeTexte {
    final d = duree;
    if (d == null || d <= 0) return '';
    final m = (d / 60).round();
    return m >= 60 ? '${m ~/ 60} h ${(m % 60).toString().padLeft(2, '0')}' : '$m min';
  }
}

/// Plan de lecture renvoyé par `GET /api/films/:id/lecture`.
class PlanDeLecture {
  final String mode;
  final String url;
  final double duree;

  const PlanDeLecture({required this.mode, required this.url, required this.duree});

  factory PlanDeLecture.depuisJson(Map<String, dynamic> j) => PlanDeLecture(
        mode: (j['mode'] as String?) ?? 'hls',
        url: j['url'] as String,
        duree: (j['duree'] as num?)?.toDouble() ?? 0,
      );
}

/// Segment repéré par les chapitres : `opening`, `ending` ou `resume` (bornes en secondes).
class Segment {
  final String type;
  final double debut;
  final double fin;

  const Segment({required this.type, required this.debut, required this.fin});

  factory Segment.depuisJson(Map<String, dynamic> j) => Segment(
        type: (j['type'] as String?) ?? '',
        debut: (j['debut'] as num?)?.toDouble() ?? 0,
        fin: (j['fin'] as num?)?.toDouble() ?? 0,
      );
}

/// Personne vue par les autres comptes (`UtilisateurPublic`).
class Personne {
  final int id;
  final String prenom;
  final String? couleur;

  const Personne({required this.id, required this.prenom, this.couleur});

  factory Personne.depuisJson(Map<String, dynamic> j) => Personne(
        id: (j['id'] as num).toInt(),
        prenom: (j['prenom'] as String?) ?? '',
        couleur: j['couleur'] as String?,
      );
}

/// Compte connecté (`GET /api/etat` puis `GET /api/compte`).
class Compte {
  final int id;
  final String prenom;
  final String identifiant;
  final String role;
  final String? couleur;
  final bool peutTeleverser;
  final bool peutTorrent;
  final int? quotaOctets;
  final int octetsUtilises;

  const Compte({
    required this.id,
    required this.prenom,
    this.identifiant = '',
    this.role = 'viewer',
    this.couleur,
    this.peutTeleverser = false,
    this.peutTorrent = false,
    this.quotaOctets,
    this.octetsUtilises = 0,
  });

  factory Compte.depuisJson(Map<String, dynamic> j) => Compte(
        id: (j['id'] as num).toInt(),
        prenom: (j['prenom'] as String?) ?? '',
        identifiant: (j['identifiant'] as String?) ?? '',
        role: (j['role'] as String?) ?? 'viewer',
        couleur: j['couleur'] as String?,
        peutTeleverser: (j['peutTeleverser'] as bool?) ?? false,
        peutTorrent: (j['peutTorrent'] as bool?) ?? false,
        quotaOctets: (j['quotaOctets'] as num?)?.toInt(),
        octetsUtilises: (j['octetsUtilises'] as num?)?.toInt() ?? 0,
      );

  bool get estAdmin => role == 'admin';
}

/// Où j'en suis dans un film (`GET /api/suivi`, `PUT /api/films/:id/suivi`).
class Suivi {
  final String filmId;
  final double position;
  final double? duree;
  final bool termine;

  const Suivi({required this.filmId, required this.position, this.duree, this.termine = false});

  factory Suivi.depuisJson(Map<String, dynamic> j) => Suivi(
        filmId: j['filmId'] as String,
        position: (j['position'] as num?)?.toDouble() ?? 0,
        duree: (j['duree'] as num?)?.toDouble(),
        termine: (j['termine'] as bool?) ?? false,
      );

  /// Avancement de 0 à 1 (0 si la durée est inconnue).
  double get fraction => duree != null && duree! > 0 ? (position / duree!).clamp(0.0, 1.0) : 0;
}

/// Note d'un mot donnée à une séance.
const notesSeance = {'coeur': 'Coup de cœur', 'bien': 'Bien', 'bof': 'Bof'};

class PersonneSouvenir {
  final Personne personne;
  final bool present;
  final String? note;

  const PersonneSouvenir({required this.personne, required this.present, this.note});

  factory PersonneSouvenir.depuisJson(Map<String, dynamic> j) => PersonneSouvenir(
        personne: Personne.depuisJson(j['utilisateur'] as Map<String, dynamic>),
        present: (j['present'] as bool?) ?? false,
        note: j['note'] as String?,
      );
}

/// Ce qu'on garde d'une séance (`GET /api/seances/:id/souvenir`).
class Souvenir {
  final String seanceId;
  final int secondesEnsemble;
  final int nbFilms;
  final List<PersonneSouvenir> personnes;

  const Souvenir({required this.seanceId, this.secondesEnsemble = 0, this.nbFilms = 0, this.personnes = const []});

  factory Souvenir.depuisJson(Map<String, dynamic> j) => Souvenir(
        seanceId: j['seanceId'] as String,
        secondesEnsemble: (j['secondesEnsemble'] as num?)?.toInt() ?? 0,
        nbFilms: (j['nbFilms'] as num?)?.toInt() ?? 0,
        personnes: ((j['personnes'] as List?) ?? const [])
            .map((e) => PersonneSouvenir.depuisJson(e as Map<String, dynamic>))
            .toList(),
      );
}

/// Ligne de `GET /api/reprendre` et `GET /api/historique`.
class Progression {
  final Film film;
  final double position;
  final double? duree;
  final String? seanceId;
  final bool termine;
  final String vuLe;
  final Souvenir? souvenir;

  const Progression({
    required this.film,
    required this.position,
    this.duree,
    this.seanceId,
    this.termine = false,
    this.vuLe = '',
    this.souvenir,
  });

  factory Progression.depuisJson(Map<String, dynamic> j) => Progression(
        film: Film.depuisJson(j['film'] as Map<String, dynamic>),
        position: (j['position'] as num?)?.toDouble() ?? 0,
        duree: (j['duree'] as num?)?.toDouble(),
        seanceId: j['seanceId'] as String?,
        termine: (j['termine'] as bool?) ?? false,
        vuLe: (j['vuLe'] as String?) ?? '',
        souvenir: j['souvenir'] is Map<String, dynamic> ? Souvenir.depuisJson(j['souvenir'] as Map<String, dynamic>) : null,
      );

  double get fraction => duree != null && duree! > 0 ? (position / duree!).clamp(0.0, 1.0) : 0;
}

/// Playlist (`GET /api/playlists` : sans films ; `GET /api/playlists/:id` : avec).
class Playlist {
  final String id;
  final String nom;
  final int nbFilms;
  final double duree;
  final List<Film> films;

  const Playlist({required this.id, required this.nom, this.nbFilms = 0, this.duree = 0, this.films = const []});

  factory Playlist.depuisJson(Map<String, dynamic> j) {
    final films = ((j['films'] as List?) ?? const []).map((e) => Film.depuisJson(e as Map<String, dynamic>)).toList();
    return Playlist(
      id: j['id'] as String,
      nom: (j['nom'] as String?) ?? '',
      nbFilms: (j['nbFilms'] as num?)?.toInt() ?? films.length,
      duree: (j['duree'] as num?)?.toDouble() ?? 0,
      films: films,
    );
  }
}


/// Planche d'aperçus (une image découpée en grille) pour la barre de temps.
class Vignettes {
  final String url;
  final int intervalle, colonnes, lignes, largeur, hauteur;
  const Vignettes({required this.url, required this.intervalle, required this.colonnes, required this.lignes, required this.largeur, required this.hauteur});

  factory Vignettes.depuisJson(Map<String, dynamic> j) => Vignettes(
        url: j['url'] as String,
        intervalle: (j['intervalle'] as num).toInt(),
        colonnes: (j['colonnes'] as num).toInt(),
        lignes: (j['lignes'] as num).toInt(),
        largeur: (j['largeur'] as num).toInt(),
        hauteur: (j['hauteur'] as num).toInt(),
      );

  /// Position (colonne, ligne) de la case de l'instant [t] (secondes).
  (int, int) case_(double t) {
    final n = (t / intervalle).floor().clamp(0, colonnes * lignes - 1);
    return (n % colonnes, n ~/ colonnes);
  }
}
