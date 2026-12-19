import 'modeles.dart';

/// « Pour toi » : films pas encore vus, classés selon les genres déjà regardés (terminés ×2, commencés ×1),
/// avec un léger bonus aux films récents. Une série n'apparaît qu'une fois, et seulement si elle n'est pas entamée.
List<Film> pourToi(List<Film> films, List<Progression> suivis, {int max = 8, int? anneeCourante}) {
  final parId = {for (final f in films) f.id: f};
  final vus = {for (final s in suivis) if (s.termine) s.film.id};
  final commences = {for (final s in suivis) if (!s.termine && s.position > 0) s.film.id};
  String cle(Film f) => '${f.proprietaireId}|${f.titre.trim().toLowerCase()}';
  final affinite = <String, double>{};
  final seriesVues = <String>{};
  for (final s in suivis) {
    final f = parId[s.film.id] ?? s.film;
    final poids = s.termine ? 2.0 : (s.position > 0 ? 1.0 : 0.0);
    for (final g in f.genres) {
      affinite[g] = (affinite[g] ?? 0) + poids;
    }
    if (f.saison != null) seriesVues.add(cle(f));
  }
  if (affinite.isEmpty) return const [];
  final total = affinite.values.reduce((a, b) => a > b ? a : b);
  if (total <= 0) return const [];
  final annee = anneeCourante ?? DateTime.now().year;
  final dejaSerie = <String>{};
  final notes = <(Film, double)>[];
  for (final f in films) {
    if (!f.pret || f.categorie != 'film' || vus.contains(f.id) || commences.contains(f.id)) continue;
    if (f.saison != null) {
      final k = cle(f);
      if (!dejaSerie.add(k) || seriesVues.contains(k)) continue;
    }
    var note = f.genres.fold<double>(0, (n, g) => n + (affinite[g] ?? 0) / total);
    if (note <= 0) continue;
    if (f.annee != null) {
      final r = 1 - (annee - f.annee!) / 30;
      note += (r < 0 ? 0 : r) * 0.5;
    }
    notes.add((f, note));
  }
  notes.sort((a, b) => b.$2.compareTo(a.$2));
  return [for (final n in notes.take(max)) n.$1];
}
