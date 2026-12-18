import 'package:flutter/material.dart';

import '../api_donnees.dart';
import '../formats.dart';
import '../modeles.dart';
import '../session.dart';
import '../ui.dart';

Future<String?> _saisirNom(BuildContext context, String titre, [String initial = '']) {
  final c = TextEditingController(text: initial);
  return showDialog<String>(
    context: context,
    builder: (d) => AlertDialog(
      title: Text(titre),
      content: TextField(controller: c, autofocus: true, decoration: const InputDecoration(hintText: 'Nom'), onSubmitted: (v) => Navigator.pop(d, v)),
      actions: [
        TextButton(onPressed: () => Navigator.pop(d), child: const Text('Annuler')),
        TextButton(onPressed: () => Navigator.pop(d, c.text), child: const Text('Valider')),
      ],
    ),
  );
}

/// Choix d'une playlist (ou création) pour y ajouter [film].
Future<void> ajouterAUnePlaylist(BuildContext context, Session session, Film film) async {
  final l = await session.api.playlists().catchError((_) => <Playlist>[]);
  if (!context.mounted) return;
  final choix = await showModalBottomSheet<String>(
    context: context,
    showDragHandle: true,
    builder: (c) => SafeArea(
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        ListTile(leading: const Icon(Icons.add), title: const Text('Nouvelle playlist'), onTap: () => Navigator.pop(c, '')),
        for (final p in l) ListTile(leading: const Icon(Icons.queue_music), title: Text(p.nom), onTap: () => Navigator.pop(c, p.id)),
      ]),
    ),
  );
  if (choix == null || !context.mounted) return;
  String id = choix;
  if (choix.isEmpty) {
    final nom = await _saisirNom(context, 'Nouvelle playlist');
    if (nom == null || nom.trim().isEmpty || !context.mounted) return;
    try {
      id = (await session.api.creerPlaylist(nom.trim())).id;
    } catch (e) {
      if (context.mounted) annoncer(context, messageErreur(e), erreur: true);
      return;
    }
  }
  if (context.mounted) await faire(context, () => session.api.ajouterAPlaylist(id, film.id), succes: 'Ajouté à la playlist.');
}

class PlaylistsEcran extends StatelessWidget {
  const PlaylistsEcran({super.key, required this.session});
  final Session session;

  @override
  Widget build(BuildContext context) {
    return Chargeur<List<Playlist>>(
      charger: session.api.playlists,
      construire: (context, l, actualiser) => Scaffold(
        appBar: AppBar(title: const Text('Playlists')),
        floatingActionButton: FloatingActionButton(
          tooltip: 'Nouvelle playlist',
          onPressed: () async {
            final nom = await _saisirNom(context, 'Nouvelle playlist');
            if (nom == null || nom.trim().isEmpty || !context.mounted) return;
            if (await faire(context, () => session.api.creerPlaylist(nom.trim()), succes: 'Playlist créée.')) actualiser();
          },
          child: const Icon(Icons.add),
        ),
        body: l.isEmpty
            ? ListView(children: const [EtatVide(icone: Icons.queue_music, titre: 'Aucune playlist', texte: 'Créez une playlist pour regrouper vos films ou vos morceaux.')])
            : ListView(children: [
                for (final p in l)
                  ListTile(
                    leading: const Icon(Icons.queue_music),
                    title: Text(p.nom),
                    subtitle: Text('${p.nbFilms} élément${p.nbFilms > 1 ? 's' : ''}${p.duree > 0 ? ' · ${formaterDuree(p.duree)}' : ''}'),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () async {
                      await ouvrir(context, PlaylistEcran(session: session, id: p.id));
                      actualiser();
                    },
                  ),
              ]),
      ),
    );
  }
}

class PlaylistEcran extends StatelessWidget {
  const PlaylistEcran({super.key, required this.session, required this.id});
  final Session session;
  final String id;

  @override
  Widget build(BuildContext context) {
    return Chargeur<Playlist>(
      charger: () => session.api.playlist(id),
      construire: (context, p, actualiser) => Scaffold(
        appBar: AppBar(title: Text(p.nom), actions: [
          if (p.films.any((f) => f.categorie == 'musique'))
            IconButton(
              tooltip: 'Écouter',
              icon: const Icon(Icons.play_arrow),
              onPressed: () => session.musique.jouer(p.films.where((f) => f.categorie == 'musique').toList(), 0),
            ),
          PopupMenuButton<String>(
            onSelected: (a) async {
              if (a == 'renommer') {
                final nom = await _saisirNom(context, 'Renommer', p.nom);
                if (nom != null && nom.trim().isNotEmpty && context.mounted) {
                  if (await faire(context, () => session.api.modifierPlaylist(id, nom: nom.trim()))) actualiser();
                }
              } else if (await confirmer(context, 'Supprimer la playlist ?', 'Les films ne sont pas supprimés.', bouton: 'Supprimer')) {
                if (context.mounted && await faire(context, () => session.api.supprimerPlaylist(id), succes: 'Playlist supprimée.') && context.mounted) {
                  Navigator.pop(context);
                }
              }
            },
            itemBuilder: (_) => const [
              PopupMenuItem(value: 'renommer', child: Text('Renommer')),
              PopupMenuItem(value: 'supprimer', child: Text('Supprimer')),
            ],
          ),
        ]),
        body: p.films.isEmpty
            ? ListView(children: const [EtatVide(icone: Icons.queue_music, titre: 'Playlist vide', texte: 'Ajoutez des films depuis leur fiche, ou des morceaux depuis l’onglet Musique.')])
            : ListView(children: [
                for (var i = 0; i < p.films.length; i++)
                  ListTile(
                    title: Text(p.films[i].titre, maxLines: 1, overflow: TextOverflow.ellipsis),
                    subtitle: Text([if (p.films[i].artiste != null) p.films[i].artiste!, if (p.films[i].dureeTexte.isNotEmpty) p.films[i].dureeTexte].join(' · ')),
                    onTap: p.films[i].categorie == 'musique' ? () => session.musique.jouer(p.films.where((f) => f.categorie == 'musique').toList(), p.films.where((f) => f.categorie == 'musique').toList().indexWhere((f) => f.id == p.films[i].id)) : null,
                    trailing: IconButton(
                      icon: const Icon(Icons.close, size: 18),
                      tooltip: 'Retirer',
                      onPressed: () async {
                        final restants = [for (final f in p.films) if (f.id != p.films[i].id) f.id];
                        if (await faire(context, () => session.api.modifierPlaylist(id, filmIds: restants))) actualiser();
                      },
                    ),
                  ),
              ]),
      ),
    );
  }
}
