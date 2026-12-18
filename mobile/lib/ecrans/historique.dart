import 'package:flutter/material.dart';

import '../api_donnees.dart';
import '../formats.dart';
import '../modeles.dart';
import '../session.dart';
import '../ui.dart';
import 'galerie.dart' show Affiche;
import 'lecteur.dart';

/// Historique : ce qui a été regardé, avec reprise d'un clic.
class HistoriqueEcran extends StatelessWidget {
  const HistoriqueEcran({super.key, required this.session});
  final Session session;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Historique')),
      body: Chargeur<List<Progression>>(
        charger: session.api.historique,
        construire: (context, l, actualiser) {
          if (l.isEmpty) {
            return ListView(children: const [
              EtatVide(icone: Icons.history, titre: 'Rien regardé pour le moment', texte: 'Les films que vous regardez apparaissent ici, avec l’endroit où vous en êtes.'),
            ]);
          }
          final t = Theme.of(context);
          return ListView.builder(
            itemCount: l.length,
            itemBuilder: (_, i) {
              final p = l[i];
              return ListTile(
                leading: SizedBox(width: 44, child: Affiche(api: session.api, film: p.film)),
                title: Text(p.film.titre, maxLines: 1, overflow: TextOverflow.ellipsis),
                subtitle: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(
                    [
                      if (p.film.estEpisode) codeEpisode(p.film.saison, p.film.episode),
                      p.termine ? 'Terminé' : 'à ${formaterTemps(p.position)}',
                      formaterRelatif(p.vuLe),
                      if (p.seanceId != null) 'en séance',
                    ].where((x) => x.isNotEmpty).join(' · '),
                    style: TextStyle(color: t.colorScheme.secondary, fontSize: 12),
                  ),
                  if (!p.termine && p.fraction > 0) Padding(padding: const EdgeInsets.only(top: 4), child: Avancement(p.fraction)),
                ]),
                onTap: p.film.pret
                    ? () async {
                        await ouvrir(context, LecteurEcran(api: session.api, film: p.film, debut: p.termine ? null : p.position));
                        actualiser();
                      }
                    : null,
              );
            },
          );
        },
      ),
    );
  }
}
