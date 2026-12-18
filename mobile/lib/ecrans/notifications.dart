import 'package:flutter/material.dart';

import '../api_donnees.dart';
import '../avis.dart';
import '../formats.dart';
import '../modeles_seance.dart';
import '../session.dart';
import '../ui.dart';
import 'seances.dart';

/// Notifications dans l'appli, calculées à partir des séances et des téléchargements.
class NotificationsEcran extends StatelessWidget {
  const NotificationsEcran({super.key, required this.session});
  final Session session;

  Future<List<Avis>> _charger() async {
    final r = await Future.wait([
      session.api.seances(),
      session.api.torrents().catchError((_) => <String, dynamic>{}),
    ]);
    final tel = (((r[1] as Map<String, dynamic>)['telechargements'] as List?) ?? const []).cast<Map<String, dynamic>>();
    return construireAvis(seances: r[0] as ListeSeances, moiId: session.compte.id, telechargements: tel);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Notifications')),
      body: Chargeur<List<Avis>>(
        charger: _charger,
        construire: (context, l, actualiser) {
          if (l.isEmpty) {
            return ListView(children: const [EtatVide(icone: Icons.notifications_none, titre: 'Rien de nouveau', texte: 'Séances en cours, séances proches et téléchargements terminés apparaissent ici.')]);
          }
          final t = Theme.of(context);
          return ListView(children: [
            for (final a in l)
              ListTile(
                leading: Icon(switch (a.type) {
                  TypeAvis.enCours => Icons.sensors,
                  TypeAvis.aVenir => Icons.event,
                  TypeAvis.invitation => Icons.mail_outline,
                  TypeAvis.telechargement => Icons.download_done,
                }),
                title: Text(a.titre),
                subtitle: Text('${a.corps}\n${formaterRelatif(a.date.toIso8601String())}', style: TextStyle(color: t.colorScheme.secondary)),
                isThreeLine: true,
                onTap: a.seanceId == null ? null : () => ouvrir(context, SeanceEcran(session: session, seanceId: a.seanceId!)),
              ),
          ]);
        },
      ),
    );
  }
}
