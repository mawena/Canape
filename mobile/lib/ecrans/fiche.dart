import 'package:flutter/material.dart';

import '../api.dart';
import '../modeles.dart';
import 'galerie.dart' show Affiche;
import 'lecteur.dart';

class FicheEcran extends StatelessWidget {
  const FicheEcran({super.key, required this.api, required this.film});
  final Api api;
  final Film film;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final meta = [if (film.annee != null) '${film.annee}', if (film.dureeTexte.isNotEmpty) film.dureeTexte];
    return Scaffold(
      appBar: AppBar(),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
        children: [
          Align(
            alignment: Alignment.centerLeft,
            child: SizedBox(width: 180, child: Affiche(api: api, film: film)),
          ),
          const SizedBox(height: 16),
          Text(film.titre, style: t.textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w700)),
          if (meta.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 4),
              child: Text(meta.join(' · '), style: TextStyle(color: t.colorScheme.secondary)),
            ),
          if (film.genres.isNotEmpty) ...[
            const SizedBox(height: 12),
            Wrap(spacing: 8, runSpacing: 8, children: [for (final g in film.genres) Chip(label: Text(g))]),
          ],
          const SizedBox(height: 20),
          FilledButton.icon(
            onPressed: film.pret
                ? () => Navigator.of(context).push(
                    MaterialPageRoute(fullscreenDialog: true, builder: (_) => LecteurEcran(api: api, film: film)))
                : null,
            icon: const Icon(Icons.play_arrow),
            label: Text(film.pret ? 'Lire' : 'Pas encore prêt'),
          ),
          if (film.resume != null && film.resume!.isNotEmpty) ...[
            const SizedBox(height: 20),
            Text(film.resume!, style: t.textTheme.bodyLarge?.copyWith(height: 1.45)),
          ],
        ],
      ),
    );
  }
}
