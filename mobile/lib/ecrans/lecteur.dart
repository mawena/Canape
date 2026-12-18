import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:video_player/video_player.dart';

import '../api.dart';
import '../api_donnees.dart';
import '../modeles.dart';
import '../suivant.dart';

class LecteurEcran extends StatefulWidget {
  const LecteurEcran({super.key, required this.api, required this.film, this.debut});
  final Api api;
  final Film film;

  /// Position de reprise (secondes), si on a déjà commencé.
  final double? debut;

  @override
  State<LecteurEcran> createState() => _LecteurEcranState();
}

class _LecteurEcranState extends State<LecteurEcran> {
  late Film _film = widget.film;
  VideoPlayerController? _c;
  String? _erreur;
  bool _commandes = true;
  List<Segment> _segments = const [];
  Film? _suivant;
  int _gen = 0;
  Timer? _minuteur;
  int? _compte; // secondes restantes avant la lecture automatique du suivant
  bool _annule = false;
  Timer? _suiviMinuteur;
  double? _debut;

  @override
  void initState() {
    super.initState();
    SystemChrome.setPreferredOrientations([DeviceOrientation.landscapeLeft, DeviceOrientation.landscapeRight]);
    SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
    _debut = widget.debut;
    _suiviMinuteur = Timer.periodic(const Duration(seconds: 10), (_) => _enregistrer());
    _demarrer();
  }

  /// Garde la position dans le suivi (reprise, historique) ; sans effet si rien n'est lu.
  Future<void> _enregistrer({bool fin = false}) async {
    final c = _c;
    if (c == null || !c.value.isInitialized) return;
    final pos = c.value.position.inMilliseconds / 1000.0;
    final dur = c.value.duration.inMilliseconds / 1000.0;
    if (pos < 1 && !fin) return;
    try {
      await widget.api.enregistrerSuivi(_film.id, pos, duree: dur, termine: fin || (dur > 0 && pos >= dur * 0.95));
    } catch (_) {}
  }

  Future<void> _demarrer() async {
    final gen = ++_gen;
    final film = _film;
    widget.api.segments(film.id).then((s) {
      if (mounted && gen == _gen) setState(() => _segments = s);
    });
    widget.api.films().then((tous) {
      if (mounted && gen == _gen) setState(() => _suivant = episodeSuivant(film, tous));
    }, onError: (_) {});
    try {
      final plan = await widget.api.lecture(film.id);
      final c = VideoPlayerController.networkUrl(
        Uri.parse(widget.api.urlMedia(plan.url)),
        formatHint: plan.mode == 'hls' ? VideoFormat.hls : null,
        httpHeaders: {'Cookie': widget.api.cookie ?? ''},
      );
      _c = c;
      await c.initialize();
      if (!mounted || gen != _gen) {
        await c.dispose();
        return;
      }
      c.addListener(() {
        if (!mounted || gen != _gen) return;
        setState(() {});
        _verifierFin(c);
      });
      final d = _debut;
      _debut = null;
      if (d != null && d > 5) await c.seekTo(Duration(milliseconds: (d * 1000).round()));
      await c.play();
      if (mounted) setState(() {});
    } catch (e) {
      if (mounted) setState(() => _erreur = e is ErreurApi ? e.message : 'Lecture impossible.');
    }
  }

  bool _termine(VideoPlayerController c) {
    final d = c.value.duration;
    return d > Duration.zero && c.value.position >= d - const Duration(milliseconds: 500) && !c.value.isPlaying;
  }

  void _verifierFin(VideoPlayerController c) {
    if (_suivant == null || _annule || _minuteur != null || !_termine(c)) return;
    _compte = 8;
    _minuteur = Timer.periodic(const Duration(seconds: 1), (t) {
      final n = (_compte ?? 1) - 1;
      if (n <= 0) {
        _lireSuivant();
      } else if (mounted) {
        setState(() => _compte = n);
      }
    });
  }

  void _annulerCompte() {
    _minuteur?.cancel();
    _minuteur = null;
    setState(() {
      _compte = null;
      _annule = true;
    });
  }

  Future<void> _lireSuivant() async {
    final n = _suivant;
    if (n == null || !mounted) return;
    _minuteur?.cancel();
    _minuteur = null;
    await _enregistrer(fin: true);
    final ancien = _c;
    setState(() {
      _film = n;
      _c = null;
      _erreur = null;
      _segments = const [];
      _suivant = null;
      _compte = null;
      _annule = false;
    });
    await ancien?.dispose();
    await _demarrer();
  }

  @override
  void dispose() {
    _gen++;
    _minuteur?.cancel();
    _suiviMinuteur?.cancel();
    _enregistrer();
    _c?.dispose();
    SystemChrome.setPreferredOrientations(DeviceOrientation.values);
    SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
    super.dispose();
  }

  String _fmt(Duration d) {
    String z(int n) => n.toString().padLeft(2, '0');
    return d.inHours > 0 ? '${d.inHours}:${z(d.inMinutes % 60)}:${z(d.inSeconds % 60)}' : '${z(d.inMinutes)}:${z(d.inSeconds % 60)}';
  }

  @override
  Widget build(BuildContext context) {
    final c = _c;
    final pret = c != null && c.value.isInitialized;
    final temps = pret ? c.value.position.inMilliseconds / 1000.0 : 0.0;
    final duree = pret ? c.value.duration.inMilliseconds / 1000.0 : 0.0;
    final segment = pret ? segmentCourant(_segments, temps) : null;
    final passable = segment != null && segment.type != 'ending' ? segment : null;
    final suivant = _suivant;
    final proposer = pret &&
        suivant != null &&
        proposerSuivant(aSuivant: true, duree: duree, temps: temps, termine: _termine(c), segment: segment);
    return Scaffold(
      backgroundColor: Colors.black,
      body: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: () => setState(() => _commandes = !_commandes),
        child: Stack(children: [
          Center(
            child: pret
                ? AspectRatio(aspectRatio: c.value.aspectRatio, child: VideoPlayer(c))
                : _erreur != null
                    ? Text(_erreur!, style: const TextStyle(color: Colors.white70))
                    : const CircularProgressIndicator(color: Colors.white),
          ),
          if (passable != null)
            SafeArea(
              child: Align(
                alignment: Alignment.bottomRight,
                child: Padding(
                  padding: EdgeInsets.only(right: 16, bottom: _commandes ? 72 : 24),
                  child: _BoutonLecteur(
                    libelle: libellePasser(passable),
                    icone: Icons.fast_forward,
                    onPressed: () => c!.seekTo(Duration(milliseconds: (passable.fin * 1000).round())),
                  ),
                ),
              ),
            ),
          if (proposer)
            SafeArea(
              child: Align(
                alignment: Alignment.bottomRight,
                child: Padding(
                  padding: EdgeInsets.only(right: 16, bottom: _commandes ? 72 : 24),
                  child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.end, children: [
                    if (_compte != null)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: Text('Lecture dans $_compte s',
                            style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
                      ),
                    Row(mainAxisSize: MainAxisSize.min, children: [
                      if (_compte != null) ...[
                        TextButton(
                          style: TextButton.styleFrom(
                              foregroundColor: Colors.white, minimumSize: const Size(44, 44)),
                          onPressed: _annulerCompte,
                          child: const Text('Annuler'),
                        ),
                        const SizedBox(width: 8),
                      ],
                      _BoutonLecteur(
                        libelle: 'Épisode suivant',
                        icone: Icons.skip_next,
                        onPressed: _lireSuivant,
                      ),
                    ]),
                  ]),
                ),
              ),
            ),
          if (_commandes)
            SafeArea(
              child: Column(children: [
                Align(
                  alignment: Alignment.topLeft,
                  child: IconButton(
                    tooltip: 'Fermer',
                    color: Colors.white,
                    icon: const Icon(Icons.close),
                    onPressed: () => Navigator.of(context).pop(),
                  ),
                ),
                const Spacer(),
                if (pret)
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    child: Row(children: [
                      IconButton(
                        color: Colors.white,
                        iconSize: 32,
                        icon: Icon(c.value.isPlaying ? Icons.pause : Icons.play_arrow),
                        onPressed: () => c.value.isPlaying ? c.pause() : c.play(),
                      ),
                      IconButton(
                        color: Colors.white,
                        tooltip: 'Reculer de 10 s',
                        icon: const Icon(Icons.replay_10),
                        onPressed: () => c.seekTo(c.value.position - const Duration(seconds: 10)),
                      ),
                      IconButton(
                        color: Colors.white,
                        tooltip: 'Avancer de 10 s',
                        icon: const Icon(Icons.forward_10),
                        onPressed: () => c.seekTo(c.value.position + const Duration(seconds: 10)),
                      ),
                      Text(_fmt(c.value.position), style: const TextStyle(color: Colors.white)),
                      Expanded(
                        child: VideoProgressIndicator(c, allowScrubbing: true,
                            padding: const EdgeInsets.symmetric(horizontal: 12),
                            colors: const VideoProgressColors(
                                playedColor: Colors.white, bufferedColor: Colors.white38, backgroundColor: Colors.white12)),
                      ),
                      Text(_fmt(c.value.duration), style: const TextStyle(color: Colors.white)),
                    ]),
                  ),
                const SizedBox(height: 8),
              ]),
            ),
        ]),
      ),
    );
  }
}

/// Bouton blanc façon Netflix (≥ 44 pt), texte noir.
class _BoutonLecteur extends StatelessWidget {
  const _BoutonLecteur({required this.libelle, required this.icone, required this.onPressed});
  final String libelle;
  final IconData icone;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => FilledButton.icon(
        style: FilledButton.styleFrom(
          backgroundColor: Colors.white,
          foregroundColor: Colors.black,
          minimumSize: const Size(44, 44),
          padding: const EdgeInsets.symmetric(horizontal: 16),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6)),
        ),
        onPressed: onPressed,
        icon: Icon(icone),
        label: Text(libelle, style: const TextStyle(fontWeight: FontWeight.w700)),
      );
}
