import 'modeles.dart';

/// Fenêtre (en secondes) avant la fin où « Épisode suivant » est proposé.
const fenetreSuivant = 25.0;

/// Segment en cours à l'instant [t] (secondes), ou null.
Segment? segmentCourant(List<Segment> segments, double t) {
  for (final s in segments) {
    if (t >= s.debut && t < s.fin - 0.5) return s;
  }
  return null;
}

/// Libellé du bouton pour passer un segment (opening ou resume).
String libellePasser(Segment s) => s.type == 'resume' ? 'Passer le résumé' : "Passer l'intro";

/// Épisode suivant de [film] : même titre, même propriétaire, saison/épisode suivants, prêt.
Film? episodeSuivant(Film film, List<Film> tous) => _voisin(film, tous, 1);

/// Épisode précédent de [film] (même règle), ou null pour le premier.
Film? episodePrecedent(Film film, List<Film> tous) => _voisin(film, tous, -1);

Film? _voisin(Film film, List<Film> tous, int sens) {
  if (film.saison == null) return null;
  String cle(Film f) => '${f.proprietaireId}|${f.titre.trim().toLowerCase()}';
  final k = cle(film);
  final eps = tous.where((f) => f.saison != null && f.pret && cle(f) == k).toList()
    ..sort((a, b) => (a.saison ?? 0) - (b.saison ?? 0) != 0
        ? (a.saison ?? 0) - (b.saison ?? 0)
        : (a.episode ?? 0) - (b.episode ?? 0));
  final i = eps.indexWhere((f) => f.id == film.id);
  final j = i + sens;
  return i >= 0 && j >= 0 && j < eps.length ? eps[j] : null;
}

/// Vrai s'il faut proposer l'épisode suivant.
bool proposerSuivant({
  required bool aSuivant,
  required double duree,
  required double temps,
  required bool termine,
  required Segment? segment,
}) =>
    aSuivant && duree > 0 && (termine || segment?.type == 'ending' || (temps > 0 && duree - temps <= fenetreSuivant));
