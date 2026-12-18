import 'package:flutter/material.dart';

import '../api_donnees.dart';
import '../formats.dart';
import '../modeles.dart';
import '../musique.dart';
import '../session.dart';
import '../ui.dart';
import 'galerie.dart' show Affiche;
import 'playlists.dart';

/// Onglet Musique : artistes, albums, titres, recherche et lecteur.
class MusiqueEcran extends StatefulWidget {
  const MusiqueEcran({super.key, required this.session});
  final Session session;

  @override
  State<MusiqueEcran> createState() => _MusiqueEcranState();
}

class _MusiqueEcranState extends State<MusiqueEcran> {
  String _mode = 'artistes';
  String _q = '';

  @override
  Widget build(BuildContext context) {
    final s = widget.session;
    return Scaffold(
      appBar: AppBar(title: const Text('Musique')),
      body: Chargeur<List<Film>>(
        charger: () => s.api.filmsVue(categorie: 'musique'),
        construire: (context, tous, actualiser) {
          if (tous.isEmpty) {
            return ListView(children: const [EtatVide(icone: Icons.library_music_outlined, titre: 'Aucune musique', texte: 'Les morceaux ajoutés à la bibliothèque apparaissent ici.')]);
          }
          final titres = chercherTitres(tous, _q);
          return ListView(physics: const AlwaysScrollableScrollPhysics(), padding: const EdgeInsets.only(bottom: 24), children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
              child: TextField(
                onChanged: (v) => setState(() => _q = v),
                decoration: const InputDecoration(hintText: 'Titre, artiste, album', prefixIcon: Icon(Icons.search, size: 20), isDense: true),
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Wrap(spacing: 8, children: [
                for (final m in const [('artistes', 'Artistes'), ('albums', 'Albums'), ('titres', 'Titres')])
                  ChoiceChip(label: Text(m.$2), selected: _mode == m.$1, showCheckmark: false, onSelected: (_) => setState(() => _mode = m.$1)),
              ]),
            ),
            if (titres.isEmpty)
              const EtatVide(icone: Icons.search_off, titre: 'Aucun résultat', texte: 'Essayez un autre mot.')
            else if (_mode == 'titres')
              ..._lignesTitres(trierTitres(titres))
            else
              for (final g in (_mode == 'artistes' ? artistes(titres) : albums(titres)))
                ListTile(
                  leading: SizedBox(width: 48, height: 48, child: ClipRRect(borderRadius: BorderRadius.circular(6), child: Affiche(api: s.api, film: g.representant))),
                  title: Text(g.nom, maxLines: 1, overflow: TextOverflow.ellipsis),
                  subtitle: Text(
                    _mode == 'artistes'
                        ? '${g.albums} album${g.albums > 1 ? 's' : ''} · ${g.titres.length} titres'
                        : '${g.artiste ?? 'Artiste inconnu'} · ${g.titres.length} titres',
                  ),
                  trailing: IconButton(tooltip: 'Écouter', icon: const Icon(Icons.play_arrow), onPressed: () => s.musique.jouer(_mode == 'albums' ? g.titres : trierTitres(g.titres), 0)),
                  onTap: () => ouvrir(context, GroupeEcran(session: s, groupe: g)),
                ),
          ]);
        },
      ),
    );
  }

  List<Widget> _lignesTitres(List<Film> l) => [
        for (var i = 0; i < l.length; i++) LigneTitre(session: widget.session, titre: l[i], surTap: () => widget.session.musique.jouer(l, i)),
      ];
}

class LigneTitre extends StatelessWidget {
  const LigneTitre({super.key, required this.session, required this.titre, required this.surTap});
  final Session session;
  final Film titre;
  final VoidCallback surTap;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    return ListenableBuilder(
      listenable: session.musique,
      builder: (_, __) {
        final en = session.musique.courant?.id == titre.id;
        return ListTile(
          dense: true,
          leading: Icon(en ? Icons.graphic_eq : Icons.music_note, size: 20, color: en ? t.colorScheme.onSurface : t.colorScheme.secondary),
          title: Text(titre.titre, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontWeight: en ? FontWeight.w700 : FontWeight.w400)),
          subtitle: Text([if (titre.artiste != null) titre.artiste!, if (titre.album != null) titre.album!].join(' · '), maxLines: 1, overflow: TextOverflow.ellipsis),
          trailing: Row(mainAxisSize: MainAxisSize.min, children: [
            if (titre.duree != null) Text(formaterTemps(titre.duree!), style: TextStyle(color: t.colorScheme.secondary, fontSize: 12)),
            IconButton(tooltip: 'Ajouter à une playlist', icon: const Icon(Icons.playlist_add, size: 20), onPressed: () => ajouterAUnePlaylist(context, session, titre)),
          ]),
          onTap: surTap,
        );
      },
    );
  }
}

class GroupeEcran extends StatelessWidget {
  const GroupeEcran({super.key, required this.session, required this.groupe});
  final Session session;
  final GroupeMusique groupe;

  @override
  Widget build(BuildContext context) {
    final l = trierTitres(groupe.titres);
    return Scaffold(
      appBar: AppBar(title: Text(groupe.nom)),
      body: ListView(padding: const EdgeInsets.only(bottom: 24), children: [
        Padding(
          padding: const EdgeInsets.all(16),
          child: Row(children: [
            Expanded(child: FilledButton.icon(onPressed: () => session.musique.jouer(l, 0), icon: const Icon(Icons.play_arrow), label: const Text('Écouter'))),
            const SizedBox(width: 10),
            Expanded(
              child: OutlinedButton.icon(
                onPressed: () => session.musique.jouer([...l]..shuffle(), 0),
                icon: const Icon(Icons.shuffle),
                label: const Text('Aléatoire'),
                style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(48)),
              ),
            ),
          ]),
        ),
        for (var i = 0; i < l.length; i++) LigneTitre(session: session, titre: l[i], surTap: () => session.musique.jouer(l, i)),
      ]),
    );
  }
}

/// Mini-lecteur au-dessus de la barre de navigation.
class MiniLecteur extends StatelessWidget {
  const MiniLecteur({super.key, required this.session});
  final Session session;

  @override
  Widget build(BuildContext context) {
    final m = session.musique;
    return ListenableBuilder(
      listenable: m,
      builder: (context, _) {
        final c = m.courant;
        if (c == null) return const SizedBox.shrink();
        final t = Theme.of(context);
        return Material(
          color: t.colorScheme.surfaceContainerHighest,
          child: InkWell(
            onTap: () => ouvrir(context, LecteurMusiqueEcran(session: session)),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
              child: Row(children: [
                SizedBox(width: 40, height: 40, child: ClipRRect(borderRadius: BorderRadius.circular(6), child: Affiche(api: session.api, film: c))),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
                    Text(c.titre, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600)),
                    if (c.artiste != null) Text(c.artiste!, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(color: t.colorScheme.secondary, fontSize: 12)),
                  ]),
                ),
                IconButton(tooltip: m.lecture ? 'Pause' : 'Lecture', icon: Icon(m.lecture ? Icons.pause : Icons.play_arrow), onPressed: m.basculer),
                IconButton(tooltip: 'Suivant', icon: const Icon(Icons.skip_next), onPressed: m.aSuivant ? m.suivant : null),
              ]),
            ),
          ),
        );
      },
    );
  }
}

class LecteurMusiqueEcran extends StatelessWidget {
  const LecteurMusiqueEcran({super.key, required this.session});
  final Session session;

  @override
  Widget build(BuildContext context) {
    final m = session.musique;
    return Scaffold(
      appBar: AppBar(title: const Text('Lecture en cours')),
      body: ListenableBuilder(
        listenable: m,
        builder: (context, _) {
          final c = m.courant;
          if (c == null) return const EtatVide(icone: Icons.music_off, titre: 'Rien en lecture', texte: 'Choisissez un morceau dans l’onglet Musique.');
          final t = Theme.of(context);
          return ListView(padding: const EdgeInsets.all(20), children: [
            AspectRatio(aspectRatio: 1, child: ClipRRect(borderRadius: BorderRadius.circular(12), child: Affiche(api: session.api, film: c))),
            const SizedBox(height: 20),
            Text(c.titre, style: t.textTheme.titleLarge),
            if (c.artiste != null) Text([c.artiste!, if (c.album != null) c.album!].join(' · '), style: TextStyle(color: t.colorScheme.secondary)),
            const SizedBox(height: 12),
            StreamBuilder<Duration>(
              stream: m.position,
              builder: (_, s) {
                final p = s.data ?? Duration.zero;
                final d = m.duree ?? Duration.zero;
                final max = d.inMilliseconds.toDouble();
                return Column(children: [
                  Slider(
                    value: max <= 0 ? 0 : p.inMilliseconds.clamp(0, d.inMilliseconds).toDouble(),
                    max: max <= 0 ? 1 : max,
                    onChanged: max <= 0 ? null : (v) => m.aller(Duration(milliseconds: v.round())),
                  ),
                  Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                    Text(formaterTemps(p.inSeconds.toDouble()), style: const TextStyle(fontSize: 12)),
                    Text(formaterTemps(d.inSeconds.toDouble()), style: const TextStyle(fontSize: 12)),
                  ]),
                ]);
              },
            ),
            Row(mainAxisAlignment: MainAxisAlignment.center, children: [
              IconButton(iconSize: 36, tooltip: 'Précédent', icon: const Icon(Icons.skip_previous), onPressed: m.aPrecedent ? m.precedent : null),
              IconButton.filled(iconSize: 40, tooltip: m.lecture ? 'Pause' : 'Lecture', icon: Icon(m.lecture ? Icons.pause : Icons.play_arrow), onPressed: m.basculer),
              IconButton(iconSize: 36, tooltip: 'Suivant', icon: const Icon(Icons.skip_next), onPressed: m.aSuivant ? m.suivant : null),
            ]),
            if (m.erreur != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(m.erreur!, style: TextStyle(color: t.colorScheme.error))),
            const EnTete('File d’attente'),
            for (var i = 0; i < m.file.length; i++)
              ListTile(
                dense: true,
                selected: i == m.index,
                title: Text(m.file[i].titre, maxLines: 1, overflow: TextOverflow.ellipsis),
                subtitle: m.file[i].artiste == null ? null : Text(m.file[i].artiste!),
                onTap: () => m.jouer(m.file, i),
              ),
          ]);
        },
      ),
    );
  }
}
