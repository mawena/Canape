import 'package:flutter/material.dart';

import '../api_donnees.dart';
import '../formats.dart';
import '../invitation.dart';
import '../modeles.dart';
import '../modeles_seance.dart';
import '../session.dart';
import '../ui.dart';
import 'salle.dart';

/// Onglet Soirées : en cours, à venir, récentes.
class SeancesEcran extends StatelessWidget {
  const SeancesEcran({super.key, required this.session});
  final Session session;

  @override
  Widget build(BuildContext context) {
    return Chargeur<ListeSeances>(
      key: const ValueKey('liste-seances'),
      charger: session.api.seances,
      intervalle: const Duration(seconds: 20),
      construire: (context, l, actualiser) => _Liste(session: session, l: l, actualiser: actualiser),
    );
  }
}

class _Liste extends StatelessWidget {
  const _Liste({required this.session, required this.l, required this.actualiser});
  final Session session;
  final ListeSeances l;
  final Future<void> Function() actualiser;

  @override
  Widget build(BuildContext context) {
    Widget section(String titre, List<Seance> s) => s.isEmpty
        ? const SizedBox.shrink()
        : Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            EnTete(titre),
            for (final x in s) _CarteSeance(session: session, s: x, apres: actualiser),
          ]);
    return Scaffold(
      appBar: AppBar(
        title: const Text('Soirées'),
        actions: [
          IconButton(
            tooltip: 'Rejoindre avec un code ou un lien',
            icon: const Icon(Icons.login),
            onPressed: () async {
              await rejoindre(context, session);
              actualiser();
            },
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () async {
          await ouvrir(context, NouvelleSeanceEcran(session: session));
          actualiser();
        },
        icon: const Icon(Icons.add),
        label: const Text('Nouvelle séance'),
      ),
      body: ListView(
        padding: const EdgeInsets.only(bottom: 96),
        physics: const AlwaysScrollableScrollPhysics(),
        children: [
          if (l.vide)
            EtatVide(
              icone: Icons.groups_outlined,
              titre: 'Pas encore de séance',
              texte: 'Lancez un film à deux, ou une soirée avec plusieurs films, puis invitez vos proches. Le film reste synchronisé pour tous.',
              action: () => ouvrir(context, NouvelleSeanceEcran(session: session)).then((_) => actualiser()),
              libelleAction: 'Créer une séance',
            ),
          section('En cours', l.enCours),
          section('À venir', l.aVenir),
          section('Récentes', l.recentes),
        ],
      ),
    );
  }
}

class _CarteSeance extends StatelessWidget {
  const _CarteSeance({required this.session, required this.s, required this.apres});
  final Session session;
  final Seance s;
  final Future<void> Function() apres;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final info = [
      if (s.prevueLe != null) formaterDateHeure(s.prevueLe!),
      if (s.hoteId != session.compte.id) 'avec ${s.hotePrenom}',
      if (s.estSoiree) '${s.programme.length} films',
      if (s.presents > 0) '${s.presents} dans la salle',
    ];
    return Carte(
      surTap: () async {
        await ouvrir(context, SeanceEcran(session: session, seanceId: s.id));
        apres();
      },
      child: Row(children: [
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(s.nom, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 16)),
            if (s.filmTitre != null && s.titre != null && s.titre!.isNotEmpty)
              Text(s.filmTitre!, style: TextStyle(color: t.colorScheme.secondary, fontSize: 13)),
            if (info.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 4), child: Text(info.join(' · '), style: TextStyle(color: t.colorScheme.secondary, fontSize: 12))),
          ]),
        ),
        Icon(Icons.chevron_right, color: t.colorScheme.secondary),
      ]),
    );
  }
}

/// Saisie d'un code, d'un lien ou d'un identifiant, puis entrée dans la séance.
Future<void> rejoindre(BuildContext context, Session session) async {
  final c = TextEditingController();
  final texte = await showDialog<String>(
    context: context,
    builder: (d) => AlertDialog(
      title: const Text('Rejoindre une séance'),
      content: TextField(
        controller: c,
        autofocus: true,
        decoration: const InputDecoration(hintText: 'Lien d’invitation ou code'),
        onSubmitted: (v) => Navigator.pop(d, v),
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(d), child: const Text('Annuler')),
        TextButton(onPressed: () => Navigator.pop(d, c.text), child: const Text('Rejoindre')),
      ],
    ),
  );
  if (texte == null || !context.mounted) return;
  final code = lireCodeRejoindre(texte);
  if (code == null) {
    annoncer(context, 'Ce lien ou ce code n’est pas valide.', erreur: true);
    return;
  }
  String? id;
  if (code.jeton != null) {
    try {
      id = await session.api.rejoindreParJeton(code.jeton!);
    } catch (e) {
      if (code.seanceId == null) {
        if (context.mounted) annoncer(context, messageErreur(e), erreur: true);
        return;
      }
    }
  }
  id ??= code.seanceId;
  if (id != null && context.mounted) {
    await ouvrir(context, SeanceEcran(session: session, seanceId: id));
  }
}

class NouvelleSeanceEcran extends StatefulWidget {
  const NouvelleSeanceEcran({super.key, required this.session, this.filmInitial});
  final Session session;
  final Film? filmInitial;

  @override
  State<NouvelleSeanceEcran> createState() => _NouvelleSeanceEcranState();
}

class _NouvelleSeanceEcranState extends State<NouvelleSeanceEcran> {
  final _titre = TextEditingController();
  late final List<Film> _films = [if (widget.filmInitial != null) widget.filmInitial!];
  final Set<int> _invites = {};
  DateTime? _date;
  bool _envoi = false;
  List<Personne> _personnes = const [];

  @override
  void initState() {
    super.initState();
    widget.session.api.utilisateurs().then((l) {
      if (mounted) setState(() => _personnes = l.where((p) => p.id != widget.session.compte.id).toList());
    }, onError: (_) {});
  }

  @override
  void dispose() {
    _titre.dispose();
    super.dispose();
  }

  Future<void> _ajouterFilm() async {
    final f = await showModalBottomSheet<Film>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => _ChoixFilm(session: widget.session, dejaChoisis: _films.map((e) => e.id).toSet()),
    );
    if (f != null) setState(() => _films.add(f));
  }

  Future<void> _choisirDate() async {
    final now = DateTime.now();
    final d = await showDatePicker(context: context, initialDate: _date ?? now, firstDate: now, lastDate: now.add(const Duration(days: 365)));
    if (d == null || !mounted) return;
    final h = await showTimePicker(context: context, initialTime: TimeOfDay.fromDateTime(_date ?? now.add(const Duration(hours: 1))));
    if (h == null) return;
    setState(() => _date = DateTime(d.year, d.month, d.day, h.hour, h.minute));
  }

  Future<void> _creer() async {
    setState(() => _envoi = true);
    try {
      final s = await widget.session.api.creerSeance(
        filmIds: _films.map((f) => f.id).toList(),
        titre: _titre.text,
        prevueLe: _date,
        invites: _invites.toList(),
      );
      if (!mounted) return;
      Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => SeanceEcran(session: widget.session, seanceId: s.id)));
    } catch (e) {
      if (mounted) {
        setState(() => _envoi = false);
        annoncer(context, messageErreur(e), erreur: true);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('Nouvelle séance')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
        children: [
          TextField(controller: _titre, decoration: const InputDecoration(labelText: 'Titre (facultatif)', hintText: 'Soirée du samedi')),
          const EnTete('Programme'),
          if (_films.isEmpty)
            Text('Choisissez un film, ou plusieurs pour une soirée.', style: TextStyle(color: t.colorScheme.secondary)),
          for (var i = 0; i < _films.length; i++)
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: CircleAvatar(radius: 14, backgroundColor: t.colorScheme.surfaceContainerHighest, child: Text('${i + 1}', style: TextStyle(fontSize: 12, color: t.colorScheme.onSurface))),
              title: Text(_films[i].titre, maxLines: 1, overflow: TextOverflow.ellipsis),
              trailing: IconButton(icon: const Icon(Icons.close, size: 18), tooltip: 'Retirer', onPressed: () => setState(() => _films.removeAt(i))),
            ),
          OutlinedButton.icon(onPressed: _ajouterFilm, icon: const Icon(Icons.add), label: Text(_films.isEmpty ? 'Choisir un film' : 'Ajouter un film')),
          const EnTete('Quand'),
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: const Icon(Icons.event_outlined),
            title: Text(_date == null ? 'Maintenant (sans horaire)' : formaterDateHeure(_date!)),
            trailing: _date == null ? null : IconButton(icon: const Icon(Icons.close, size: 18), onPressed: () => setState(() => _date = null)),
            onTap: _choisirDate,
          ),
          const EnTete('Inviter'),
          if (_personnes.isEmpty) Text('Aucun autre compte. Vous pourrez partager un lien d’invitation après la création.', style: TextStyle(color: t.colorScheme.secondary)),
          for (final p in _personnes)
            CheckboxListTile(
              contentPadding: EdgeInsets.zero,
              value: _invites.contains(p.id),
              onChanged: (v) => setState(() => v == true ? _invites.add(p.id) : _invites.remove(p.id)),
              secondary: Avatar(prenom: p.prenom, couleur: p.couleur),
              title: Text(p.prenom),
            ),
          const SizedBox(height: 20),
          FilledButton(
            onPressed: _films.isEmpty || _envoi ? null : _creer,
            child: _envoi ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2)) : const Text('Créer la séance'),
          ),
        ],
      ),
    );
  }
}

class _ChoixFilm extends StatefulWidget {
  const _ChoixFilm({required this.session, required this.dejaChoisis});
  final Session session;
  final Set<String> dejaChoisis;

  @override
  State<_ChoixFilm> createState() => _ChoixFilmState();
}

class _ChoixFilmState extends State<_ChoixFilm> {
  String _q = '';

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: MediaQuery.sizeOf(context).height * 0.8,
      child: Column(children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
          child: TextField(
            onChanged: (v) => setState(() => _q = v.trim().toLowerCase()),
            decoration: const InputDecoration(hintText: 'Rechercher', prefixIcon: Icon(Icons.search, size: 20), isDense: true),
          ),
        ),
        Expanded(
          child: Chargeur<List<Film>>(
            charger: () async => (await widget.session.api.filmsVue()).where((f) => f.pret).toList(),
            construire: (context, films, _) {
              final l = films.where((f) => !widget.dejaChoisis.contains(f.id) && f.titre.toLowerCase().contains(_q)).toList();
              if (l.isEmpty) return ListView(children: const [EtatVide(icone: Icons.movie_outlined, titre: 'Aucun film à ajouter')]);
              return ListView.builder(
                itemCount: l.length,
                itemBuilder: (_, i) => ListTile(
                  title: Text(l[i].titre, maxLines: 1, overflow: TextOverflow.ellipsis),
                  subtitle: Text([if (l[i].estEpisode) codeEpisode(l[i].saison, l[i].episode), if (l[i].annee != null) '${l[i].annee}'].join(' · ')),
                  onTap: () => Navigator.pop(context, l[i]),
                ),
              );
            },
          ),
        ),
      ]),
    );
  }
}

/// Détail d'une séance : programme, invitations, entrée dans la salle, souvenir.
class SeanceEcran extends StatefulWidget {
  const SeanceEcran({super.key, required this.session, required this.seanceId});
  final Session session;
  final String seanceId;

  @override
  State<SeanceEcran> createState() => _SeanceEcranState();
}

class _SeanceEcranState extends State<SeanceEcran> {
  final _cle = GlobalKey<ChargeurEtat<Seance>>();
  String? _lien;

  Future<void> _lienInvitation(Seance s) async {
    String? lien = _lien;
    if (lien == null) {
      try {
        lien = await widget.session.api.creerLien(s.id);
      } catch (e) {
        if (mounted) annoncer(context, messageErreur(e), erreur: true);
        return;
      }
    }
    setState(() => _lien = lien);
    if (mounted) await copier(context, lien, 'Lien d’invitation copié.');
  }

  @override
  Widget build(BuildContext context) {
    final api = widget.session.api;
    final t = Theme.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('Séance')),
      body: Chargeur<Seance>(
        key: _cle,
        charger: () => api.seance(widget.seanceId),
        intervalle: const Duration(seconds: 15),
        construire: (context, s, actualiser) {
          final hote = s.hoteId == widget.session.compte.id;
          return ListView(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
            physics: const AlwaysScrollableScrollPhysics(),
            children: [
              Text(s.nom, style: t.textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w700)),
              const SizedBox(height: 4),
              Text(
                [
                  hote ? 'Vous organisez' : 'Organisée par ${s.hotePrenom}',
                  if (s.prevueLe != null) formaterDateHeure(s.prevueLe!),
                  if (s.terminee) 'terminée',
                ].join(' · '),
                style: TextStyle(color: t.colorScheme.secondary),
              ),
              const SizedBox(height: 16),
              if (!s.terminee)
                FilledButton.icon(
                  onPressed: () => ouvrir(context, SalleEcran(session: widget.session, seance: s)).then((_) => actualiser()),
                  icon: const Icon(Icons.meeting_room_outlined),
                  label: Text(s.presents > 0 ? 'Entrer dans la salle (${s.presents})' : 'Entrer dans la salle'),
                ),
              const EnTete('Programme'),
              if (s.programme.isEmpty && s.filmTitre != null) ListTile(contentPadding: EdgeInsets.zero, title: Text(s.filmTitre!)),
              for (final f in s.programme)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: Icon(f.rang == s.rangCourant && !s.terminee ? Icons.play_circle_outline : Icons.movie_outlined, color: t.colorScheme.secondary),
                  title: Text(f.titre),
                  subtitle: f.annee != null ? Text('${f.annee}') : null,
                ),
              if (s.invites.isNotEmpty) ...[
                const EnTete('Invités'),
                Wrap(spacing: 8, runSpacing: 8, children: [
                  for (final p in s.invites) Chip(avatar: Avatar(prenom: p.prenom, couleur: p.couleur, taille: 22), label: Text(p.prenom)),
                ]),
              ],
              if (hote && !s.terminee) ...[
                const EnTete('Inviter par lien'),
                OutlinedButton.icon(
                  onPressed: () => _lienInvitation(s),
                  icon: const Icon(Icons.link),
                  label: Text(_lien != null || s.aUnLien ? 'Copier le lien d’invitation' : 'Créer un lien d’invitation'),
                  style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(48)),
                ),
                if (s.aUnLien || _lien != null)
                  TextButton(
                    onPressed: () async {
                      if (await faire(context, () => api.retirerLien(s.id), succes: 'Lien désactivé.')) {
                        setState(() => _lien = null);
                        actualiser();
                      }
                    },
                    child: const Text('Désactiver le lien'),
                  ),
              ],
              if (s.terminee) _Souvenir(session: widget.session, seanceId: s.id),
              if (hote) ...[
                const SizedBox(height: 24),
                if (!s.terminee)
                  OutlinedButton(
                    onPressed: () async {
                      if (await confirmer(context, 'Terminer la séance ?', 'Elle ne sera plus accessible dans la salle.', bouton: 'Terminer')) {
                        if (context.mounted && await faire(context, () => api.terminerSeance(s.id), succes: 'Séance terminée.')) actualiser();
                      }
                    },
                    child: const Text('Terminer la séance'),
                  ),
                TextButton(
                  style: TextButton.styleFrom(foregroundColor: t.colorScheme.error),
                  onPressed: () async {
                    if (await confirmer(context, 'Supprimer la séance ?', 'Cette action est définitive.', bouton: 'Supprimer')) {
                      if (context.mounted && await faire(context, () => api.supprimerSeance(s.id), succes: 'Séance supprimée.') && context.mounted) {
                        Navigator.pop(context);
                      }
                    }
                  },
                  child: const Text('Supprimer la séance'),
                ),
              ],
            ],
          );
        },
      ),
    );
  }
}

class _Souvenir extends StatefulWidget {
  const _Souvenir({required this.session, required this.seanceId});
  final Session session;
  final String seanceId;

  @override
  State<_Souvenir> createState() => _SouvenirState();
}

class _SouvenirState extends State<_Souvenir> {
  Souvenir? _s;

  @override
  void initState() {
    super.initState();
    _charger();
  }

  Future<void> _charger() async {
    try {
      final s = await widget.session.api.souvenir(widget.seanceId);
      if (mounted) setState(() => _s = s);
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final s = _s;
    if (s == null) return const SizedBox.shrink();
    final t = Theme.of(context);
    final miennes = s.personnes.where((p) => p.personne.id == widget.session.compte.id).toList();
    final ma = miennes.isEmpty ? null : miennes.first.note;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      const EnTete('Souvenir'),
      Text(
        '${formaterDuree(s.secondesEnsemble)} ensemble · ${s.nbFilms} film${s.nbFilms > 1 ? 's' : ''}',
        style: TextStyle(color: t.colorScheme.secondary),
      ),
      const SizedBox(height: 10),
      Wrap(spacing: 8, children: [
        for (final e in notesSeance.entries)
          ChoiceChip(
            label: Text(e.value),
            selected: ma == e.key,
            showCheckmark: false,
            onSelected: (_) async {
              await faire(context, () => widget.session.api.noterSeance(widget.seanceId, ma == e.key ? null : e.key));
              _charger();
            },
          ),
      ]),
      const SizedBox(height: 10),
      for (final p in s.personnes)
        ListTile(
          dense: true,
          contentPadding: EdgeInsets.zero,
          leading: Avatar(prenom: p.personne.prenom, couleur: p.personne.couleur, taille: 28),
          title: Text(p.personne.prenom),
          subtitle: Text(p.present ? 'Présent·e' : 'Absent·e'),
          trailing: p.note == null ? null : Text(notesSeance[p.note] ?? ''),
        ),
    ]);
  }
}
