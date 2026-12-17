import 'dart:async';

import 'package:flutter/material.dart';

import '../api.dart';
import '../modeles.dart';
import 'fiche.dart';

class GalerieEcran extends StatefulWidget {
  const GalerieEcran({super.key, required this.api, required this.surDeconnexion});
  final Api api;
  final VoidCallback surDeconnexion;

  @override
  State<GalerieEcran> createState() => _GalerieEcranState();
}

class _GalerieEcranState extends State<GalerieEcran> {
  List<Film>? _films;
  String? _erreur;
  Timer? _delai;

  @override
  void initState() {
    super.initState();
    _charger('');
  }

  @override
  void dispose() {
    _delai?.cancel();
    super.dispose();
  }

  Future<void> _charger(String q) async {
    try {
      final f = await widget.api.films(q: q);
      if (mounted) setState(() { _films = f; _erreur = null; });
    } on ErreurApi catch (e) {
      if (e.statut == 401) return widget.surDeconnexion();
      if (mounted) setState(() => _erreur = e.message);
    }
  }

  Future<void> _quitter() async {
    await widget.api.deconnexion();
    widget.surDeconnexion();
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    return Scaffold(
      appBar: AppBar(
        title: const Text('Canapé'),
        actions: [
          IconButton(tooltip: 'Se déconnecter', icon: const Icon(Icons.logout, size: 20), onPressed: _quitter),
        ],
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(60),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
            child: TextField(
              onChanged: (v) {
                _delai?.cancel();
                _delai = Timer(const Duration(milliseconds: 350), () => _charger(v.trim()));
              },
              textInputAction: TextInputAction.search,
              decoration: const InputDecoration(
                hintText: 'Rechercher un film',
                prefixIcon: Icon(Icons.search, size: 20),
                isDense: true,
              ),
            ),
          ),
        ),
      ),
      body: RefreshIndicator(
        onRefresh: () => _charger(''),
        child: _corps(t),
      ),
    );
  }

  Widget _corps(ThemeData t) {
    if (_erreur != null && _films == null) {
      return ListView(children: [
        Padding(padding: const EdgeInsets.all(32), child: Text(_erreur!, style: TextStyle(color: t.colorScheme.error))),
      ]);
    }
    final films = _films;
    if (films == null) return const Center(child: CircularProgressIndicator());
    if (films.isEmpty) {
      return ListView(children: [
        Padding(
          padding: const EdgeInsets.all(32),
          child: Text('Aucun film pour le moment.', style: TextStyle(color: t.colorScheme.secondary)),
        ),
      ]);
    }
    final largeur = MediaQuery.sizeOf(context).width;
    return GridView.builder(
      padding: const EdgeInsets.all(16),
      gridDelegate: SliverGridDelegateWithMaxCrossAxisExtent(
        maxCrossAxisExtent: largeur > 700 ? 200 : 170,
        childAspectRatio: 0.52,
        crossAxisSpacing: 12,
        mainAxisSpacing: 16,
      ),
      itemCount: films.length,
      itemBuilder: (_, i) => _Carte(api: widget.api, film: films[i]),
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
            ? Image.network(api.afficheUrl(film), headers: api.enTetes, fit: BoxFit.cover,
                errorBuilder: (_, __, ___) => vide)
            : vide,
      ),
    );
  }
}

class _Carte extends StatelessWidget {
  const _Carte({required this.api, required this.film});
  final Api api;
  final Film film;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    return InkWell(
      borderRadius: BorderRadius.circular(12),
      onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => FicheEcran(api: api, film: film))),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Affiche(api: api, film: film),
          const SizedBox(height: 8),
          Text(film.titre, maxLines: 2, overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14)),
          if (film.annee != null)
            Text('${film.annee}', style: TextStyle(color: t.colorScheme.secondary, fontSize: 12)),
        ],
      ),
    );
  }
}
