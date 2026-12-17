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
