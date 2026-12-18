import 'modeles.dart';

/// Une série : tous les épisodes d'un même titre chez un même propriétaire.
class Serie {
  final String cle;
  final String titre;
  final List<Film> episodes;
  final Film representant;

  const Serie({required this.cle, required this.titre, required this.episodes, required this.representant});

  /// Numéros de saison présents, du plus petit au plus grand.
  List<int> get saisons => (episodes.map((e) => e.saison ?? 0).toSet().toList()..sort());

  List<Film> episodesDe(int saison) => episodes.where((e) => (e.saison ?? 0) == saison).toList();

  String get resumeTexte {
    final s = saisons.length;
    final e = episodes.length;
    return '$s saison${s > 1 ? 's' : ''} · $e épisode${e > 1 ? 's' : ''}';
  }
}

String cleSerie(Film f) => '${f.proprietaireId}|${f.titre.trim().toLowerCase()}';

int parSaisonEpisode(Film a, Film b) {
  final s = (a.saison ?? 0) - (b.saison ?? 0);
  return s != 0 ? s : (a.episode ?? 0) - (b.episode ?? 0);
}

/// Regroupe les épisodes (`saison` non nul) en séries ; garde l'ordre de la liste.
List<Serie> regrouperSeries(List<Film> films) {
  final m = <String, Serie>{};
  final ordre = <String>[];
  for (final f in films.where((f) => f.estEpisode && f.categorie == 'film')) {
    final c = cleSerie(f);
    final s = m[c];
    if (s == null) {
      m[c] = Serie(cle: c, titre: f.titre, episodes: [f], representant: f);
      ordre.add(c);
    } else {
      s.episodes.add(f);
    }
  }
  final sortie = <Serie>[];
  for (final c in ordre) {
    final s = m[c]!;
    s.episodes.sort(parSaisonEpisode);
    final rep = s.episodes.firstWhere((e) => e.aAffiche, orElse: () => s.episodes.first);
    sortie.add(Serie(cle: s.cle, titre: s.titre, episodes: s.episodes, representant: rep));
  }
  return sortie;
}

/// Épisode à proposer pour « reprendre » : le premier non terminé et commencé, sinon le premier non vu,
/// sinon le premier. [suivis] associe l'identifiant d'un film à son suivi.
Film? episodeAReprendre(Serie serie, Map<String, Suivi> suivis) {
  final prets = serie.episodes.where((e) => e.pret).toList();
  if (prets.isEmpty) return null;
  for (final e in prets) {
    final s = suivis[e.id];
    if (s != null && !s.termine && s.position >= 5) return e;
  }
  for (final e in prets) {
    final s = suivis[e.id];
    if (s == null || !s.termine) return e;
  }
  return prets.first;
}
