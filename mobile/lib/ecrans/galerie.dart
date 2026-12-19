import 'dart:async';

import 'package:flutter/material.dart';

import '../api.dart';
import '../api_donnees.dart';
import '../formats.dart';
import '../modeles.dart';
import '../pour_toi.dart';
import '../session.dart';
import '../ui.dart';
import 'fiche.dart';
import 'lecteur.dart';

/// Onglet Films : « reprendre », recherche, filtres et grille d'affiches.
class GalerieEcran extends StatefulWidget {
  const GalerieEcran({super.key, required this.session});
  final Session session;

  @override
  State<GalerieEcran> createState() => _GalerieEcranState();
}

class _GalerieEcranState extends State<GalerieEcran> {
  List<Film>? _films;
  List<Progression> _reprise = const [];
  List<Film> _pourToi = const [];
  String? _erreur;
  Timer? _delai;
  String _q = '';
  String _vue = 'tous';

  Api get api => widget.session.api;

  @override
  void initState() {
    super.initState();
    _charger();
  }

  @override
  void dispose() {
    _delai?.cancel();
    super.dispose();
  }

  Future<void> _charger() async {
    try {
      final f = await api.filmsVue(vue: _vue == 'envies' ? 'tous' : _vue, q: _q);
      final nonEpisodes = f.where((x) => !x.estEpisode && (_vue != 'envies' || x.envie)).toList();
      List<Progression> r = _reprise;
      if (_q.isEmpty && _vue == 'tous') {
        try {
          r = await api.reprendre();
        } catch (_) {}
      }
      var pt = _pourToi;
      if (_q.isEmpty && _vue == 'tous') {
        try {
          pt = pourToi(f, await api.historique());
        } catch (_) {}
      }
      if (mounted) setState(() { _films = nonEpisodes; _reprise = r; _pourToi = pt; _erreur = null; });
    } on ErreurApi catch (e) {
      if (mounted) setState(() => _erreur = e.message);
    }
  }

  void _filtrer(String vue) {
    setState(() { _vue = vue; _films = null; });
    _charger();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Films'),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(60),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
            child: TextField(
              onChanged: (v) {
                _delai?.cancel();
                _delai = Timer(const Duration(milliseconds: 350), () {
                  _q = v.trim();
                  _charger();
                });
              },
              textInputAction: TextInputAction.search,
              decoration: const InputDecoration(hintText: 'Rechercher un film', prefixIcon: Icon(Icons.search, size: 20), isDense: true),
            ),
          ),
        ),
      ),
      body: RefreshIndicator(onRefresh: _charger, child: _corps(context)),
    );
  }

  Widget _corps(BuildContext context) {
    final t = Theme.of(context);
    final films = _films;
    if (_erreur != null && films == null) {
      return ListView(children: [ErreurVue(message: _erreur!, reessayer: _charger)]);
    }
    if (films == null) return const Center(child: CircularProgressIndicator());
    final largeur = MediaQuery.sizeOf(context).width;
    return CustomScrollView(
      physics: const AlwaysScrollableScrollPhysics(),
      slivers: [
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
            child: Wrap(spacing: 8, children: [
              for (final v in const [('tous', 'Tous'), ('envies', 'Ma liste'), ('miens', 'Les miens'), ('partages', 'Partagés')])
                ChoiceChip(
                  label: Text(v.$2),
                  selected: _vue == v.$1,
                  onSelected: (_) => _filtrer(v.$1),
                  showCheckmark: false,
                ),
            ]),
          ),
        ),
        if (_reprise.isNotEmpty && _q.isEmpty && _vue == 'tous') ...[
          const SliverToBoxAdapter(child: EnTete('Reprendre')),
          SliverToBoxAdapter(
            child: SizedBox(
              height: 190,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.symmetric(horizontal: 16),
                itemCount: _reprise.length,
                separatorBuilder: (_, __) => const SizedBox(width: 12),
                itemBuilder: (_, i) => _CarteReprise(session: widget.session, p: _reprise[i], apres: _charger),
              ),
            ),
          ),
        ],
        if (_pourToi.isNotEmpty && _q.isEmpty && _vue == 'tous') ...[
          const SliverToBoxAdapter(child: EnTete('Pour toi')),
          SliverToBoxAdapter(
            child: SizedBox(
              height: 230,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.symmetric(horizontal: 16),
                itemCount: _pourToi.length,
                separatorBuilder: (_, __) => const SizedBox(width: 12),
                itemBuilder: (_, i) => SizedBox(
                  width: 120,
                  child: CarteFilm(session: widget.session, film: _pourToi[i], apres: _charger),
                ),
              ),
            ),
          ),
        ],
        if (_q.isEmpty && _vue == 'tous' && (_reprise.isNotEmpty || _pourToi.isNotEmpty))
          const SliverToBoxAdapter(child: EnTete('Bibliothèque')),
        if (films.isEmpty)
          SliverToBoxAdapter(
            child: EtatVide(
              icone: Icons.movie_outlined,
              titre: _q.isNotEmpty ? 'Aucun résultat' : (_vue == 'envies' ? 'Votre liste est vide' : 'Aucun film pour le moment'),
              texte: _q.isNotEmpty
                  ? 'Essayez un autre titre.'
                  : (_vue == 'envies' ? 'Ajoutez des films à votre liste depuis leur fiche.' : 'Les films ajoutés apparaîtront ici.'),
            ),
          )
        else
          SliverPadding(
            padding: const EdgeInsets.all(16),
            sliver: SliverGrid.builder(
              gridDelegate: SliverGridDelegateWithMaxCrossAxisExtent(
                maxCrossAxisExtent: largeur > 700 ? 200 : 170,
                childAspectRatio: 0.52,
                crossAxisSpacing: 12,
                mainAxisSpacing: 16,
              ),
              itemCount: films.length,
              itemBuilder: (_, i) => CarteFilm(session: widget.session, film: films[i], apres: _charger),
            ),
          ),
        SliverToBoxAdapter(child: SizedBox(height: 16, child: ColoredBox(color: t.scaffoldBackgroundColor))),
      ],
    );
  }
}

class _CarteReprise extends StatelessWidget {
  const _CarteReprise({required this.session, required this.p, required this.apres});
  final Session session;
  final Progression p;
  final Future<void> Function() apres;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    return SizedBox(
      width: 110,
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: () async {
          await ouvrir(context, LecteurEcran(api: session.api, film: p.film, debut: p.position));
          apres();
        },
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Stack(children: [
            Affiche(api: session.api, film: p.film),
            Positioned(left: 8, right: 8, bottom: 8, child: Avancement(p.fraction)),
          ]),
          const SizedBox(height: 6),
          Text(p.film.titre, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
          Text('à ${formaterTemps(p.position)}', style: TextStyle(fontSize: 11, color: t.colorScheme.secondary)),
        ]),
      ),
    );
  }
}

class Affiche extends StatelessWidget {
  const Affiche({super.key, required this.api, required this.film});
  final Api api;
  final Film film;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final vide = Container(
      color: t.colorScheme.surfaceContainerHighest,
      alignment: Alignment.center,
      padding: const EdgeInsets.all(8),
      child: Text(film.titre, textAlign: TextAlign.center, style: TextStyle(color: t.colorScheme.secondary)),
    );
    return ClipRRect(
      borderRadius: BorderRadius.circular(12),
      child: AspectRatio(
        aspectRatio: 2 / 3,
        child: film.aAffiche
            ? Image.network(api.afficheUrl(film), headers: api.enTetes, fit: BoxFit.cover, errorBuilder: (_, __, ___) => vide)
            : vide,
      ),
    );
  }
}

class CarteFilm extends StatelessWidget {
  const CarteFilm({super.key, required this.session, required this.film, this.apres});
  final Session session;
  final Film film;
  final Future<void> Function()? apres;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    return InkWell(
      borderRadius: BorderRadius.circular(12),
      onTap: () async {
        await ouvrir(context, FicheEcran(session: session, film: film));
        apres?.call();
      },
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Affiche(api: session.api, film: film),
          const SizedBox(height: 8),
          Text(film.titre, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14)),
          if (film.annee != null) Text('${film.annee}', style: TextStyle(color: t.colorScheme.secondary, fontSize: 12)),
        ],
      ),
    );
  }
}
