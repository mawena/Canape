import 'package:flutter/material.dart';

import '../api_donnees.dart';
import '../formats.dart';
import '../modeles.dart';
import '../session.dart';
import '../ui.dart';
import 'galerie.dart' show Affiche;
import 'lecteur.dart';
import 'seances.dart';

class FicheEcran extends StatefulWidget {
  const FicheEcran({super.key, required this.session, required this.film});
  final Session session;
  final Film film;

  @override
  State<FicheEcran> createState() => _FicheEcranState();
}

class _FicheEcranState extends State<FicheEcran> {
  late Film _film = widget.film;
  Suivi? _suivi;

  @override
  void initState() {
    super.initState();
    _recharger();
  }

  Future<void> _recharger() async {
    try {
      final api = widget.session.api;
      final f = await api.film(_film.id);
      final s = await api.suivis([_film.id]);
      if (mounted) setState(() { _film = f; _suivi = s[_film.id]; });
    } catch (_) {}
  }

  Future<void> _basculerEnvie() async {
    final avant = _film;
    final ok = await faire(context, () => widget.session.api.basculerEnvie(avant),
        succes: avant.envie ? 'Retiré de votre liste.' : 'Ajouté à votre liste.');
    if (ok) await _recharger();
  }

  Future<void> _lire({double? debut}) async {
    await ouvrir(context, LecteurEcran(api: widget.session.api, film: _film, debut: debut));
    _recharger();
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final film = _film;
    final meta = [if (film.annee != null) '${film.annee}', if (film.dureeTexte.isNotEmpty) film.dureeTexte];
    final s = _suivi;
    final reprise = s != null && !s.termine && s.position >= 5 ? s : null;
    return Scaffold(
      appBar: AppBar(actions: [
        IconButton(
          tooltip: film.envie ? 'Retirer de ma liste' : 'Ajouter à ma liste',
          icon: Icon(film.envie ? Icons.bookmark : Icons.bookmark_border),
          onPressed: _basculerEnvie,
        ),
      ]),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
        children: [
          Align(alignment: Alignment.centerLeft, child: SizedBox(width: 180, child: Affiche(api: widget.session.api, film: film))),
          const SizedBox(height: 16),
          Text(film.titre, style: t.textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w700)),
          if (film.estEpisode)
            Padding(
              padding: const EdgeInsets.only(top: 4),
              child: Text(codeEpisode(film.saison, film.episode), style: TextStyle(color: t.colorScheme.secondary)),
            ),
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
            onPressed: film.pret ? () => _lire(debut: reprise?.position) : null,
            icon: const Icon(Icons.play_arrow),
            label: Text(!film.pret ? 'Pas encore prêt' : (reprise != null ? 'Reprendre à ${formaterTemps(reprise.position)}' : 'Lire')),
          ),
          if (reprise != null) ...[
            const SizedBox(height: 8),
            Avancement(reprise.fraction),
          ],
          const SizedBox(height: 10),
          OutlinedButton.icon(
            onPressed: film.pret ? () => ouvrir(context, NouvelleSeanceEcran(session: widget.session, filmInitial: film)) : null,
            icon: const Icon(Icons.groups_outlined),
            label: const Text('Lancer une séance'),
            style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(48)),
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
