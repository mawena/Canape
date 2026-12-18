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
      );

  bool get pret => etat == 'pret';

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
