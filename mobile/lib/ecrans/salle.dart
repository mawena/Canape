import 'dart:async';

import 'package:flutter/material.dart';
import 'package:video_player/video_player.dart';

import '../formats.dart';
import '../modeles_seance.dart';
import '../salle_client.dart';
import '../session.dart';
import '../synchro.dart';
import '../ui.dart';

/// Salle synchronisée : la vidéo suit l'état partagé, avec chat, réactions et présents.
class SalleEcran extends StatefulWidget {
  const SalleEcran({super.key, required this.session, required this.seance});
  final Session session;
  final Seance seance;

  @override
  State<SalleEcran> createState() => _SalleEcranState();
}

class _SalleEcranState extends State<SalleEcran> with SingleTickerProviderStateMixin {
  late final SalleClient _salle = SalleClient(api: widget.session.api, seanceId: widget.seance.id);
  late final TabController _onglets = TabController(length: 3, vsync: this);
  VideoPlayerController? _video;
  String? _filmCharge;
  String? _erreurVideo;
  Timer? _boucle;
  Timer? _suivi;
  int _generation = 0;
  DateTime? _tamponDepuis;
  bool _tamponEnvoye = false;
  bool _finEnvoyee = false;
  double _vitesse = 1;
  String? _emojiVisible;
  Timer? _emojiMinuteur;
  int _derniereReaction = 0;
  final _texte = TextEditingController();
  final _defil = ScrollController();

  bool get _hote => widget.seance.hoteId == widget.session.compte.id;

  @override
  void initState() {
    super.initState();
    _salle.addListener(_surChangement);
    _salle.connecter();
    _boucle = Timer.periodic(const Duration(milliseconds: 500), (_) => _caler());
    _suivi = Timer.periodic(const Duration(seconds: 10), (_) {
      final v = _video;
      if (v != null && v.value.isInitialized && _salle.etat.lecture) _salle.progression(v.value.position.inMilliseconds / 1000);
    });
  }

  @override
  void dispose() {
    _boucle?.cancel();
    _suivi?.cancel();
    _emojiMinuteur?.cancel();
    _salle.removeListener(_surChangement);
    _salle.dispose();
    _video?.dispose();
    _onglets.dispose();
    _texte.dispose();
    _defil.dispose();
    super.dispose();
  }

  void _surChangement() {
    if (!mounted) return;
    final r = _salle.derniereReaction;
    if (r != null && r.numero != _derniereReaction) {
      _derniereReaction = r.numero;
      _emojiVisible = r.emoji;
      _emojiMinuteur?.cancel();
      _emojiMinuteur = Timer(const Duration(seconds: 2), () {
        if (mounted) setState(() => _emojiVisible = null);
      });
    }
    final film = _salle.etat.filmId;
    if (film != null && film != _filmCharge && _salle.aRecuBienvenue) _chargerFilm(film);
    setState(() {});
    if (_defil.hasClients) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (_defil.hasClients) _defil.jumpTo(_defil.position.maxScrollExtent);
      });
    }
  }

  Future<void> _chargerFilm(String filmId) async {
    final gen = ++_generation;
    _filmCharge = filmId;
    _finEnvoyee = false;
    final ancien = _video;
    setState(() { _video = null; _erreurVideo = null; });
    await ancien?.dispose();
    try {
      final api = widget.session.api;
      final plan = await api.lecture(filmId);
      final c = VideoPlayerController.networkUrl(
        Uri.parse(api.urlMedia(plan.url)),
        formatHint: plan.mode == 'hls' ? VideoFormat.hls : null,
        httpHeaders: {'Cookie': api.cookie ?? ''},
      );
      await c.initialize();
      if (!mounted || gen != _generation) {
        await c.dispose();
        return;
      }
      await c.seekTo(Duration(milliseconds: (_salle.positionAttendueMaintenant() * 1000).round()));
      setState(() => _video = c);
    } catch (e) {
      if (mounted && gen == _generation) setState(() => _erreurVideo = e is Exception ? messageErreur(e) : 'Lecture impossible.');
    }
  }

  /// Aligne le lecteur sur l'état partagé (toutes les 500 ms).
  void _caler() {
    final v = _video;
    if (v == null || !v.value.isInitialized || !_salle.aRecuBienvenue) return;
    final e = _salle.etat;
    final pos = v.value.position.inMilliseconds / 1000;
    final attendue = _salle.positionAttendueMaintenant();
    final doitLire = e.lecture && e.compteARebours == null;

    // Mise en mémoire : prévenir après environ 1 s.
    if (v.value.isBuffering && doitLire) {
      _tamponDepuis ??= DateTime.now();
      if (!_tamponEnvoye && DateTime.now().difference(_tamponDepuis!) > const Duration(seconds: 1)) {
        _tamponEnvoye = true;
        _salle.tampon(true);
      }
    } else {
      _tamponDepuis = null;
      if (_tamponEnvoye) {
        _tamponEnvoye = false;
        _salle.tampon(false);
      }
    }

    if (doitLire && !v.value.isPlaying) {
      v.play();
    } else if (!doitLire && v.value.isPlaying) {
      v.pause();
    }
    final d = decision(attendue - pos, doitLire, _vitesse);
    if (d.saut) {
      v.seekTo(Duration(milliseconds: (attendue * 1000).round()));
    } else if (d.vitesse != _vitesse) {
      _vitesse = d.vitesse;
      v.setPlaybackSpeed(_vitesse);
    }

    // Fin du film : le premier qui l'atteint le signale, le serveur décide de la suite.
    final dur = v.value.duration.inMilliseconds / 1000;
    if (doitLire && dur > 0 && pos >= dur - 0.5 && !_finEnvoyee) {
      _finEnvoyee = true;
      _salle.pause(dur, fin: true);
    }
    if (mounted) setState(() {});
  }

  void _basculerLecture() {
    final v = _video;
    if (v == null) return;
    final pos = v.value.position.inMilliseconds / 1000;
    _salle.etat.lecture ? _salle.pause(pos) : _salle.lecture(pos);
  }

  Future<void> _envoyer() async {
    final t = _texte.text;
    if (_salle.ecrire(t)) {
      _texte.clear();
    } else if (t.trim().length > 500) {
      annoncer(context, 'Message trop long (500 caractères au plus).', erreur: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final e = _salle.etat;
    final v = _video;
    final pret = v != null && v.value.isInitialized;
    final restant = tempsRestantEntracte(e.entracteFin, _salle.horloge.serveurMaintenant());
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.seance.nom, maxLines: 1, overflow: TextOverflow.ellipsis),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 12),
            child: Center(child: _Connexion(connecte: _salle.connecte && _salle.aRecuBienvenue, refus: _salle.refus)),
          ),
        ],
      ),
      body: Column(children: [
        AspectRatio(
          aspectRatio: pret ? v.value.aspectRatio : 16 / 9,
          child: Stack(fit: StackFit.expand, children: [
            const ColoredBox(color: Colors.black),
            if (pret) VideoPlayer(v),
            if (!pret)
              Center(
                child: _erreurVideo != null
                    ? Text(_erreurVideo!, style: const TextStyle(color: Colors.white70))
                    : (e.filmId == null && _salle.aRecuBienvenue
                        ? const Text('Aucun film choisi', style: TextStyle(color: Colors.white70))
                        : const CircularProgressIndicator(color: Colors.white)),
              ),
            if (e.compteARebours != null)
              Center(child: Text('${e.compteARebours}', style: const TextStyle(color: Colors.white, fontSize: 72, fontWeight: FontWeight.w700))),
            if (restant != null && restant > 0)
              Container(
                color: Colors.black87,
                alignment: Alignment.center,
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                  const Text('Entracte', style: TextStyle(color: Colors.white70)),
                  Text(formaterMinuteur(restant), style: const TextStyle(color: Colors.white, fontSize: 44, fontWeight: FontWeight.w700)),
                  if (_hote)
                    Wrap(spacing: 8, children: [
                      TextButton(onPressed: _salle.entracteLancer, child: const Text('Lancer')),
                      TextButton(onPressed: _salle.entracteProlonger, child: const Text('+ 5 min')),
                    ]),
                ]),
              ),
            if (e.attente.isNotEmpty)
              Positioned(
                top: 8,
                left: 8,
                child: _Pastille('${e.attente.map(_salle.prenomDe).where((n) => n.isNotEmpty).join(', ')} charge…'),
              ),
            if (_emojiVisible != null) Center(child: Text(_emojiVisible!, style: const TextStyle(fontSize: 64))),
          ]),
        ),
        _Commandes(
          video: pret ? v : null,
          lecture: e.lecture,
          surBascule: _basculerLecture,
          surAller: (s) => _salle.aller(s),
          hote: _hote,
          surSuivant: _salle.filmSuivant,
          surDecompte: _salle.compteARebours,
        ),
        SizedBox(
          height: 48,
          child: ListView(scrollDirection: Axis.horizontal, padding: const EdgeInsets.symmetric(horizontal: 12), children: [
            for (final em in emojisSalle)
              IconButton(onPressed: () => _salle.reagir(em), tooltip: 'Réagir $em', icon: Text(em, style: const TextStyle(fontSize: 24))),
          ]),
        ),
        TabBar(
          controller: _onglets,
          labelColor: t.colorScheme.onSurface,
          unselectedLabelColor: t.colorScheme.secondary,
          indicatorColor: t.colorScheme.primary,
          tabs: [
            const Tab(text: 'Chat'),
            Tab(text: 'Présents (${_salle.participants.length + (_salle.moi != null ? 1 : 0)})'),
            const Tab(text: 'Programme'),
          ],
        ),
        Expanded(
          child: TabBarView(controller: _onglets, children: [_chat(t), _presents(t), _programme(t)]),
        ),
      ]),
    );
  }

  Widget _chat(ThemeData t) {
    final moi = widget.session.compte.id;
    return Column(children: [
      Expanded(
        child: _salle.messages.isEmpty
            ? const Center(child: Text('Aucun message. Dites bonjour.'))
            : ListView.builder(
                controller: _defil,
                padding: const EdgeInsets.all(12),
                itemCount: _salle.messages.length,
                itemBuilder: (_, i) {
                  final m = _salle.messages[i];
                  final mien = m.utilisateurId == moi;
                  return Align(
                    alignment: mien ? Alignment.centerRight : Alignment.centerLeft,
                    child: Container(
                      margin: const EdgeInsets.symmetric(vertical: 3),
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                      constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * 0.8),
                      decoration: BoxDecoration(
                        color: mien ? t.colorScheme.primary : t.colorScheme.surfaceContainerHighest,
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        if (!mien) Text(m.prenom, style: TextStyle(fontSize: 11, color: t.colorScheme.secondary, fontWeight: FontWeight.w600)),
                        Text(m.texte, style: TextStyle(color: mien ? t.colorScheme.onPrimary : t.colorScheme.onSurface)),
                      ]),
                    ),
                  );
                },
              ),
      ),
      SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(12, 4, 12, 8),
          child: Row(children: [
            Expanded(
              child: TextField(
                controller: _texte,
                maxLength: 500,
                maxLines: 1,
                textInputAction: TextInputAction.send,
                onSubmitted: (_) => _envoyer(),
                decoration: const InputDecoration(hintText: 'Message', isDense: true, counterText: ''),
              ),
            ),
            IconButton(onPressed: _envoyer, icon: const Icon(Icons.send), tooltip: 'Envoyer'),
          ]),
        ),
      ),
    ]);
  }

  Widget _presents(ThemeData t) {
    final moi = _salle.moi;
    return ListView(children: [
      if (moi != null)
        ListTile(leading: Avatar(prenom: moi.prenom, couleur: moi.couleur), title: Text('${moi.prenom} (vous)')),
      for (final p in _salle.participants)
        ListTile(
          leading: Avatar(prenom: p.personne.prenom, couleur: p.personne.couleur),
          title: Text(p.personne.prenom),
          subtitle: p.tampon ? const Text('Charge la vidéo…') : null,
          trailing: p.tampon && _hote ? TextButton(onPressed: () => _salle.ignorerAttente(p.cid), child: const Text('Ne plus attendre')) : null,
        ),
      if (_salle.participants.isEmpty)
        const EtatVide(icone: Icons.person_add_alt_outlined, titre: 'Vous êtes seul·e', texte: 'Invitez quelqu’un depuis la fiche de la séance.'),
    ]);
  }

  Widget _programme(ThemeData t) {
    final p = _salle.programme.isNotEmpty ? _salle.programme : widget.seance.programme;
    final rang = _salle.programme.isNotEmpty ? _salle.rangCourant : widget.seance.rangCourant;
    if (p.isEmpty) return const EtatVide(icone: Icons.movie_outlined, titre: 'Programme vide');
    return ListView(children: [
      for (final f in p)
        ListTile(
          leading: Icon(f.rang == rang ? Icons.play_circle : Icons.circle_outlined, color: f.rang == rang ? t.colorScheme.onSurface : t.colorScheme.secondary),
          title: Text(f.titre),
          subtitle: f.annee != null ? Text('${f.annee}') : null,
          onTap: _hote && f.rang != rang ? () => _salle.changerFilm(f.filmId) : null,
        ),
    ]);
  }
}

class _Connexion extends StatelessWidget {
  const _Connexion({required this.connecte, this.refus});
  final bool connecte;
  final String? refus;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    return Row(mainAxisSize: MainAxisSize.min, children: [
      Container(width: 8, height: 8, decoration: BoxDecoration(shape: BoxShape.circle, color: connecte ? const Color(0xFF3A9D5D) : t.colorScheme.error)),
      const SizedBox(width: 6),
      Text(refus ?? (connecte ? 'Connecté' : 'Reconnexion…'), style: TextStyle(fontSize: 12, color: t.colorScheme.secondary)),
    ]);
  }
}

class _Pastille extends StatelessWidget {
  const _Pastille(this.texte);
  final String texte;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(color: Colors.black87, borderRadius: BorderRadius.circular(12)),
        child: Text(texte, style: const TextStyle(color: Colors.white, fontSize: 12)),
      );
}

class _Commandes extends StatelessWidget {
  const _Commandes({
    required this.video,
    required this.lecture,
    required this.surBascule,
    required this.surAller,
    required this.hote,
    required this.surSuivant,
    required this.surDecompte,
  });
  final VideoPlayerController? video;
  final bool lecture;
  final VoidCallback surBascule;
  final void Function(double) surAller;
  final bool hote;
  final VoidCallback surSuivant;
  final VoidCallback surDecompte;

  @override
  Widget build(BuildContext context) {
    final v = video;
    final pos = v == null ? 0.0 : v.value.position.inMilliseconds / 1000;
    final dur = v == null ? 0.0 : v.value.duration.inMilliseconds / 1000;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 8),
      child: Row(children: [
        IconButton(
          tooltip: lecture ? 'Pause pour tous' : 'Lecture pour tous',
          onPressed: v == null ? null : surBascule,
          icon: Icon(lecture ? Icons.pause : Icons.play_arrow),
        ),
        Text(formaterTemps(pos), style: const TextStyle(fontSize: 12)),
        Expanded(
          child: Slider(
            value: dur > 0 ? pos.clamp(0, dur).toDouble() : 0,
            max: dur > 0 ? dur : 1,
            onChanged: v == null ? null : (x) => v.seekTo(Duration(milliseconds: (x * 1000).round())),
            onChangeEnd: v == null ? null : surAller,
          ),
        ),
        Text(formaterTemps(dur), style: const TextStyle(fontSize: 12)),
        if (hote)
          PopupMenuButton<String>(
            tooltip: 'Plus',
            onSelected: (a) => a == 'suivant' ? surSuivant() : surDecompte(),
            itemBuilder: (_) => const [
              PopupMenuItem(value: 'decompte', child: Text('Compte à rebours de 3 s')),
              PopupMenuItem(value: 'suivant', child: Text('Film suivant')),
            ],
          ),
      ]),
    );
  }
}
