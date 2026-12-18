/// Un téléchargement par torrent (ligne de `GET /api/torrents`).
class Telechargement {
  final String id;
  final String nom;
  final String etat;
  final double progression;
  final int octetsRecus;
  final int? octetsTotal;
  final int debit;
  final int pairs;
  final int? resteSecondes;
  final String? erreur;
  final String proprietairePrenom;
  final List<String> filmIds;

  const Telechargement({
    required this.id,
    this.nom = '',
    this.etat = 'metadonnees',
    this.progression = 0,
    this.octetsRecus = 0,
    this.octetsTotal,
    this.debit = 0,
    this.pairs = 0,
    this.resteSecondes,
    this.erreur,
    this.proprietairePrenom = '',
    this.filmIds = const [],
  });

  factory Telechargement.depuisJson(Map<String, dynamic> j) => Telechargement(
        id: j['id'] as String,
        nom: (j['nom'] as String?) ?? 'Récupération des informations…',
        etat: (j['etat'] as String?) ?? 'metadonnees',
        progression: ((j['progression'] as num?)?.toDouble() ?? 0).clamp(0.0, 1.0),
        octetsRecus: (j['octetsRecus'] as num?)?.toInt() ?? 0,
        octetsTotal: (j['octetsTotal'] as num?)?.toInt(),
        debit: (j['debit'] as num?)?.toInt() ?? 0,
        pairs: (j['pairs'] as num?)?.toInt() ?? 0,
        resteSecondes: (j['resteSecondes'] as num?)?.toInt(),
        erreur: j['erreur'] as String?,
        proprietairePrenom: (j['proprietairePrenom'] as String?) ?? '',
        filmIds: ((j['filmIds'] as List?) ?? const []).map((e) => '$e').toList(),
      );

  bool get actif => etat == 'metadonnees' || etat == 'telechargement' || etat == 'import';
  bool get enPause => etat == 'pause';

  String get libelleEtat => switch (etat) {
        'metadonnees' => 'Recherche des informations',
        'telechargement' => 'Téléchargement',
        'pause' => 'En pause',
        'import' => 'Ajout à la galerie',
        'termine' => 'Terminé',
        'erreur' => 'Erreur',
        'annule' => 'Annulé',
        _ => etat,
      };
}

/// Résultat de la recherche de torrents (`GET /api/recherche`).
class ResultatTorrent {
  final String id;
  final String nom;
  final String titre;
  final int? annee;
  final int taille;
  final int seeders;
  final int leechers;
  final String? versionLangue;
  final String? indexeur;
  final String magnet;

  const ResultatTorrent({
    required this.id,
    required this.nom,
    required this.titre,
    this.annee,
    this.taille = 0,
    this.seeders = 0,
    this.leechers = 0,
    this.versionLangue,
    this.indexeur,
    required this.magnet,
  });

  factory ResultatTorrent.depuisJson(Map<String, dynamic> j) => ResultatTorrent(
        id: '${j['id']}',
        nom: (j['nom'] as String?) ?? '',
        titre: ((j['titre'] as String?) ?? '').isEmpty ? ((j['nom'] as String?) ?? '') : j['titre'] as String,
        annee: (j['annee'] as num?)?.toInt(),
        taille: (j['taille'] as num?)?.toInt() ?? 0,
        seeders: (j['seeders'] as num?)?.toInt() ?? 0,
        leechers: (j['leechers'] as num?)?.toInt() ?? 0,
        versionLangue: j['versionLangue'] as String?,
        indexeur: j['indexeur'] as String?,
        magnet: (j['magnet'] as String?) ?? '',
      );
}
