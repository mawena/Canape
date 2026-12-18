import 'package:flutter/material.dart';

import '../api_donnees.dart';
import '../formats.dart';
import '../modeles.dart';
import '../series.dart';
import '../session.dart';
import '../ui.dart';
import 'fiche.dart';
import 'galerie.dart' show Affiche;
import 'lecteur.dart';

/// Onglet Séries : grille des séries, puis saisons et épisodes.
class SeriesEcran extends StatefulWidget {
  const SeriesEcran({super.key, required this.session});
  final Session session;

  @override
  State<SeriesEcran> createState() => _SeriesEcranState();
}

class _SeriesEcranState extends State<SeriesEcran> {
  String _q = '';

  @override
  Widget build(BuildContext context) {
    final largeur = MediaQuery.sizeOf(context).width;
    return Scaffold(
      appBar: AppBar(
        title: const Text('Séries'),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(60),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
            child: TextField(
              onChanged: (v) => setState(() => _q = v.trim().toLowerCase()),
              decoration: const InputDecoration(hintText: 'Rechercher une série', prefixIcon: Icon(Icons.search, size: 20), isDense: true),
            ),
          ),
        ),
      ),
      body: Chargeur<List<Serie>>(
        charger: () async => regrouperSeries(await widget.session.api.filmsVue()),
        construire: (context, series, actualiser) {
          final l = series.where((s) => s.titre.toLowerCase().contains(_q)).toList();
          if (l.isEmpty) {
            return ListView(children: [
              EtatVide(
                icone: Icons.tv_outlined,
                titre: _q.isEmpty ? 'Aucune série pour le moment' : 'Aucun résultat',
                texte: _q.isEmpty ? 'Les séries ajoutées (avec saison et épisode) apparaîtront ici.' : 'Essayez un autre titre.',
              ),
            ]);
          }
          return GridView.builder(
            padding: const EdgeInsets.all(16),
            physics: const AlwaysScrollableScrollPhysics(),
            gridDelegate: SliverGridDelegateWithMaxCrossAxisExtent(
              maxCrossAxisExtent: largeur > 700 ? 200 : 170,
              childAspectRatio: 0.5,
              crossAxisSpacing: 12,
              mainAxisSpacing: 16,
            ),
            itemCount: l.length,
            itemBuilder: (_, i) {
              final s = l[i];
              return InkWell(
                borderRadius: BorderRadius.circular(12),
                onTap: () async {
                  await ouvrir(context, SerieEcran(session: widget.session, serie: s));
                  actualiser();
                },
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Affiche(api: widget.session.api, film: s.representant),
                  const SizedBox(height: 8),
                  Text(s.titre, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14)),
                  Text(s.resumeTexte, style: TextStyle(color: Theme.of(context).colorScheme.secondary, fontSize: 12)),
                ]),
              );
            },
          );
        },
      ),
    );
  }
}

class SerieEcran extends StatefulWidget {
  const SerieEcran({super.key, required this.session, required this.serie});
  final Session session;
  final Serie serie;

  @override
  State<SerieEcran> createState() => _SerieEcranState();
}

class _SerieEcranState extends State<SerieEcran> {
  late int _saison = widget.serie.saisons.first;
  Map<String, Suivi> _suivis = {};

  @override
  void initState() {
    super.initState();
    _charger();
  }

  Future<void> _charger() async {
    try {
      final s = await widget.session.api.suivis(widget.serie.episodes.map((e) => e.id).toList());
      if (mounted) setState(() => _suivis = s);
    } catch (_) {}
  }

  Future<void> _lire(Film f) async {
    await ouvrir(context, LecteurEcran(api: widget.session.api, film: f, debut: _debut(f)));
    _charger();
  }

  double? _debut(Film f) {
    final s = _suivis[f.id];
    return s != null && !s.termine && s.position >= 5 ? s.position : null;
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final serie = widget.serie;
    final suite = episodeAReprendre(serie, _suivis);
    final eps = serie.episodesDe(_saison);
    return Scaffold(
      appBar: AppBar(),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
        children: [
          Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            SizedBox(width: 110, child: Affiche(api: widget.session.api, film: serie.representant)),
            const SizedBox(width: 14),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(serie.titre, style: t.textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w700)),
                const SizedBox(height: 4),
                Text(serie.resumeTexte, style: TextStyle(color: t.colorScheme.secondary)),
              ]),
            ),
          ]),
          if (serie.representant.resume != null && serie.representant.resume!.isNotEmpty) ...[
            const SizedBox(height: 14),
            Text(serie.representant.resume!, style: t.textTheme.bodyMedium?.copyWith(height: 1.4)),
          ],
          const SizedBox(height: 16),
          if (suite != null)
            FilledButton.icon(
              onPressed: () => _lire(suite),
              icon: const Icon(Icons.play_arrow),
              label: Text(_debut(suite) != null
                  ? 'Reprendre ${codeEpisode(suite.saison, suite.episode)}'
                  : 'Lire ${codeEpisode(suite.saison, suite.episode)}'),
            ),
          const SizedBox(height: 12),
          if (serie.saisons.length > 1)
            SizedBox(
              height: 40,
              child: ListView(scrollDirection: Axis.horizontal, children: [
                for (final s in serie.saisons)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(s == 0 ? 'Hors saison' : 'Saison $s'),
                      selected: s == _saison,
                      showCheckmark: false,
                      onSelected: (_) => setState(() => _saison = s),
                    ),
                  ),
              ]),
            ),
          const SizedBox(height: 4),
          for (final e in eps) _LigneEpisode(
            film: e,
            suivi: _suivis[e.id],
            surTap: () => _lire(e),
            surFiche: () => ouvrir(context, FicheEcran(session: widget.session, film: e)),
          ),
        ],
      ),
    );
  }
}

class _LigneEpisode extends StatelessWidget {
  const _LigneEpisode({required this.film, required this.suivi, required this.surTap, required this.surFiche});
  final Film film;
  final Suivi? suivi;
  final VoidCallback surTap;
  final VoidCallback surFiche;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final vu = suivi?.termine ?? false;
    final encours = suivi != null && !vu && suivi!.position >= 5;
    return ListTile(
      contentPadding: EdgeInsets.zero,
      onTap: film.pret ? surTap : null,
      onLongPress: surFiche,
      leading: SizedBox(
        width: 44,
        child: Text('${film.episode ?? ''}', textAlign: TextAlign.center, style: TextStyle(fontSize: 20, fontWeight: FontWeight.w600, color: t.colorScheme.secondary)),
      ),
      title: Text(film.titre, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(color: vu ? t.colorScheme.secondary : null)),
      subtitle: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text([codeEpisode(film.saison, film.episode), if (film.dureeTexte.isNotEmpty) film.dureeTexte, if (!film.pret) 'pas encore prêt'].join(' · '),
            style: TextStyle(color: t.colorScheme.secondary, fontSize: 12)),
        if (encours) Padding(padding: const EdgeInsets.only(top: 4), child: Avancement(suivi!.fraction)),
      ]),
      trailing: vu ? Icon(Icons.check, size: 18, color: t.colorScheme.secondary) : const Icon(Icons.play_arrow_outlined, size: 20),
    );
  }
}
