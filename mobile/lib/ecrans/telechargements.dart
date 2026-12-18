import 'package:flutter/material.dart';

import '../api_donnees.dart';
import '../formats.dart';
import '../modeles_torrent.dart';
import '../session.dart';
import '../ui.dart';

class TelechargementsEcran extends StatefulWidget {
  const TelechargementsEcran({super.key, required this.session});
  final Session session;

  @override
  State<TelechargementsEcran> createState() => _TelechargementsEcranState();
}

class _TelechargementsEcranState extends State<TelechargementsEcran> {
  final _cle = GlobalKey<ChargeurEtat<Map<String, dynamic>>>();

  Future<void> _ajouterLien() async {
    final c = TextEditingController();
    final lien = await showDialog<String>(
      context: context,
      builder: (d) => AlertDialog(
        title: const Text('Ajouter par lien'),
        content: TextField(controller: c, autofocus: true, decoration: const InputDecoration(hintText: 'Lien magnet ou adresse .torrent')),
        actions: [
          TextButton(onPressed: () => Navigator.pop(d), child: const Text('Annuler')),
          TextButton(onPressed: () => Navigator.pop(d, c.text.trim()), child: const Text('Ajouter')),
        ],
      ),
    );
    if (lien == null || lien.isEmpty || !mounted) return;
    if (await faire(context, () => widget.session.api.ajouterTorrent(lien), succes: 'Téléchargement ajouté.')) {
      _cle.currentState?.actualiser();
    }
  }

  @override
  Widget build(BuildContext context) {
    final api = widget.session.api;
    return Scaffold(
      appBar: AppBar(title: const Text('Téléchargements')),
      body: Chargeur<Map<String, dynamic>>(
        key: _cle,
        charger: api.torrents,
        intervalle: const Duration(seconds: 4),
        construire: (context, j, actualiser) {
          final peut = (j['peutAjouter'] as bool?) ?? false;
          final l = ((j['telechargements'] as List?) ?? const []).map((e) => Telechargement.depuisJson(e as Map<String, dynamic>)).toList();
          final t = Theme.of(context);
          return ListView(padding: const EdgeInsets.only(bottom: 32), physics: const AlwaysScrollableScrollPhysics(), children: [
            if (peut)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
                child: Row(children: [
                  Expanded(
                    child: FilledButton.icon(
                      onPressed: () async {
                        await ouvrir(context, RechercheTorrentEcran(session: widget.session));
                        actualiser();
                      },
                      icon: const Icon(Icons.search),
                      label: const Text('Rechercher'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: _ajouterLien,
                      icon: const Icon(Icons.link),
                      label: const Text('Par lien'),
                      style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(48)),
                    ),
                  ),
                ]),
              )
            else
              Padding(
                padding: const EdgeInsets.all(16),
                child: Text('Votre compte ne peut pas ajouter de téléchargement.', style: TextStyle(color: t.colorScheme.secondary)),
              ),
            if (l.isEmpty)
              const EtatVide(icone: Icons.download_outlined, titre: 'Aucun téléchargement', texte: 'Recherchez un film ou une série, ou collez un lien magnet. Le suivi se met à jour tout seul.')
            else
              for (final d in l) _LigneTelechargement(session: widget.session, d: d, apres: actualiser),
          ]);
        },
      ),
    );
  }
}

class _LigneTelechargement extends StatelessWidget {
  const _LigneTelechargement({required this.session, required this.d, required this.apres});
  final Session session;
  final Telechargement d;
  final Future<void> Function() apres;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final detail = [
      d.libelleEtat,
      if (d.etat == 'telechargement') ...[
        '${(d.progression * 100).round()} %',
        if (d.debit > 0) formaterDebit(d.debit),
        if (d.resteSecondes != null) 'reste ${formaterDuree(d.resteSecondes!)}',
      ],
      if (d.octetsTotal != null && d.etat != 'telechargement') formaterOctets(d.octetsTotal!),
    ];
    return Carte(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Expanded(child: Text(d.nom, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600))),
          if (d.etat == 'telechargement' || d.enPause)
            IconButton(
              tooltip: d.enPause ? 'Reprendre' : 'Mettre en pause',
              icon: Icon(d.enPause ? Icons.play_arrow : Icons.pause, size: 20),
              onPressed: () async {
                await faire(context, () => session.api.controlerTorrent(d.id, pause: !d.enPause));
                apres();
              },
            ),
          IconButton(
            tooltip: 'Retirer',
            icon: const Icon(Icons.close, size: 20),
            onPressed: () async {
              if (await confirmer(context, 'Retirer ce téléchargement ?', d.etat == 'termine' ? 'Le film reste dans la galerie.' : 'Les données partielles seront effacées.', bouton: 'Retirer')) {
                if (context.mounted) await faire(context, () => session.api.supprimerTorrent(d.id), succes: 'Retiré.');
                apres();
              }
            },
          ),
        ]),
        if (d.actif || d.enPause) Padding(padding: const EdgeInsets.symmetric(vertical: 6), child: Avancement(d.progression)),
        Text(detail.join(' · '), style: TextStyle(color: d.etat == 'erreur' ? t.colorScheme.error : t.colorScheme.secondary, fontSize: 12)),
        if (d.etat == 'erreur' && d.erreur != null) Padding(padding: const EdgeInsets.only(top: 4), child: Text(d.erreur!, style: TextStyle(color: t.colorScheme.error, fontSize: 12))),
      ]),
    );
  }
}

class RechercheTorrentEcran extends StatefulWidget {
  const RechercheTorrentEcran({super.key, required this.session});
  final Session session;

  @override
  State<RechercheTorrentEcran> createState() => _RechercheTorrentEcranState();
}

class _RechercheTorrentEcranState extends State<RechercheTorrentEcran> {
  final _q = TextEditingController();
  String _type = 'film';
  bool _fr = true;
  bool _charge = false;
  String? _erreur;
  List<ResultatTorrent>? _res;
  final Set<String> _ajoutes = {};

  @override
  void dispose() {
    _q.dispose();
    super.dispose();
  }

  Future<void> _chercher() async {
    final q = _q.text.trim();
    if (q.length < 2) return;
    setState(() { _charge = true; _erreur = null; });
    try {
      final j = await widget.session.api.recherche(q, type: _type, fr: _fr);
      final l = ((j['resultats'] as List?) ?? const []).map((e) => ResultatTorrent.depuisJson(e as Map<String, dynamic>)).toList();
      if (mounted) setState(() { _res = l; _charge = false; });
    } catch (e) {
      if (mounted) setState(() { _erreur = messageErreur(e); _charge = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('Rechercher')),
      body: Column(children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
          child: TextField(
            controller: _q,
            textInputAction: TextInputAction.search,
            onSubmitted: (_) => _chercher(),
            decoration: InputDecoration(
              hintText: 'Titre d’un film ou d’une série',
              prefixIcon: const Icon(Icons.search, size: 20),
              isDense: true,
              suffixIcon: IconButton(icon: const Icon(Icons.arrow_forward), tooltip: 'Chercher', onPressed: _chercher),
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Wrap(spacing: 8, children: [
            ChoiceChip(label: const Text('Films'), selected: _type == 'film', showCheckmark: false, onSelected: (_) { setState(() => _type = 'film'); _chercher(); }),
            ChoiceChip(label: const Text('Séries'), selected: _type == 'serie', showCheckmark: false, onSelected: (_) { setState(() => _type = 'serie'); _chercher(); }),
            FilterChip(label: const Text('En français'), selected: _fr, showCheckmark: false, onSelected: (v) { setState(() => _fr = v); _chercher(); }),
          ]),
        ),
        Expanded(
          child: _charge
              ? const Center(child: CircularProgressIndicator())
              : _erreur != null
                  ? ListView(children: [ErreurVue(message: _erreur!, reessayer: _chercher)])
                  : _res == null
                      ? ListView(children: const [EtatVide(icone: Icons.search, titre: 'Cherchez un titre', texte: 'Les résultats montrent la version, la taille et le nombre de sources.')])
                      : _res!.isEmpty
                          ? ListView(children: const [EtatVide(icone: Icons.search_off, titre: 'Aucun résultat', texte: 'Essayez un autre titre ou retirez le filtre français.')])
                          : ListView.builder(
                              itemCount: _res!.length,
                              itemBuilder: (_, i) {
                                final r = _res![i];
                                final ajoute = _ajoutes.contains(r.id);
                                return ListTile(
                                  title: Text(r.titre, maxLines: 2, overflow: TextOverflow.ellipsis),
                                  subtitle: Text(
                                    [if (r.annee != null) '${r.annee}', if (r.versionLangue != null) r.versionLangue!, formaterOctets(r.taille), '${r.seeders} sources'].join(' · '),
                                    style: TextStyle(color: t.colorScheme.secondary, fontSize: 12),
                                  ),
                                  trailing: ajoute
                                      ? const Icon(Icons.check)
                                      : IconButton(
                                          tooltip: 'Télécharger',
                                          icon: const Icon(Icons.download),
                                          onPressed: () async {
                                            if (await faire(context, () => widget.session.api.ajouterTorrent(r.magnet), succes: 'Téléchargement ajouté.')) {
                                              setState(() => _ajoutes.add(r.id));
                                            }
                                          },
                                        ),
                                );
                              },
                            ),
        ),
      ]),
    );
  }
}
