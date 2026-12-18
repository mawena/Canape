import 'modeles_seance.dart';

enum TypeAvis { enCours, aVenir, invitation, telechargement }

/// Notification affichée dans l'appli (pas de notification système : voir le README).
class Avis {
  final TypeAvis type;
  final String titre;
  final String corps;
  final String? seanceId;
  final String? filmId;
  final DateTime date;

  const Avis({required this.type, required this.titre, required this.corps, this.seanceId, this.filmId, required this.date});
}

/// Construit la liste des avis à partir des séances et des téléchargements :
/// séances en cours (personnes présentes), séances prévues dans les prochaines 24 h,
/// téléchargements terminés ou en erreur. Les plus récents d'abord.
List<Avis> construireAvis({
  required ListeSeances seances,
  required int moiId,
  required List<Map<String, dynamic>> telechargements,
  DateTime? maintenant,
}) {
  final n = maintenant ?? DateTime.now();
  final avis = <Avis>[];
  for (final s in seances.enCours) {
    final hote = s.hoteId == moiId ? 'Votre séance' : '${s.hotePrenom} a lancé';
    avis.add(Avis(
      type: TypeAvis.enCours,
      titre: s.hoteId == moiId ? 'Votre séance est ouverte' : '${s.hotePrenom} regarde ${s.nom}',
      corps: s.presents > 0
          ? '$hote · ${s.presents} dans la salle. Rejoignez-la.'
          : '$hote · la salle est ouverte.',
      seanceId: s.id,
      date: s.prevueLe ?? n,
    ));
  }
  for (final s in seances.aVenir) {
    final d = s.prevueLe;
    if (d == null) continue;
    final reste = d.difference(n);
    if (reste.isNegative || reste.inHours >= 24) continue;
    avis.add(Avis(
      type: TypeAvis.aVenir,
      titre: '${s.nom} commence bientôt',
      corps: reste.inMinutes < 60 ? 'Dans ${reste.inMinutes} min.' : 'Dans ${reste.inHours} h.',
      seanceId: s.id,
      date: d,
    ));
  }
  for (final t in telechargements) {
    final etat = t['etat'];
    final nom = (t['nom'] as String?) ?? 'Téléchargement';
    final date = DateTime.tryParse((t['termineLe'] as String?) ?? (t['creeLe'] as String?) ?? '')?.toLocal() ?? n;
    if (n.difference(date).inDays > 3) continue;
    if (etat == 'termine') {
      final ids = (t['filmIds'] as List?) ?? const [];
      avis.add(Avis(
        type: TypeAvis.telechargement,
        titre: 'Téléchargement terminé',
        corps: nom,
        filmId: ids.isNotEmpty ? '${ids.first}' : null,
        date: date,
      ));
    } else if (etat == 'erreur') {
      avis.add(Avis(
        type: TypeAvis.telechargement,
        titre: 'Téléchargement en erreur',
        corps: '$nom — ${(t['erreur'] as String?) ?? 'échec'}',
        date: date,
      ));
    }
  }
  avis.sort((a, b) => b.date.compareTo(a.date));
  return avis;
}
