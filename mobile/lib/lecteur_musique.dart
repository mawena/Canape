import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:just_audio/just_audio.dart';
import 'package:just_audio_background/just_audio_background.dart';

import 'api.dart';
import 'api_donnees.dart';
import 'modeles.dart';

/// File de lecture de la musique, avec lecture en arrière-plan (écran verrouillé).
class LecteurMusique extends ChangeNotifier {
  LecteurMusique(this.api);

  final Api api;
  AudioPlayer? _p;
  StreamSubscription<PlayerState>? _abo;
  List<Film> file = [];
  int index = -1;
  bool lecture = false;
  bool aleatoire = false;
  String? erreur;

  Film? get courant => index >= 0 && index < file.length ? file[index] : null;
  bool get actif => courant != null;
  bool get aSuivant => index + 1 < file.length;
  bool get aPrecedent => index > 0;

  Stream<Duration> get position => (_p ??= _creer()).positionStream;
  Duration? get duree => _p?.duration;

  AudioPlayer _creer() {
    final p = AudioPlayer();
    _abo = p.playerStateStream.listen((e) {
      lecture = e.playing;
      if (e.processingState == ProcessingState.completed) {
        suivant();
      }
      notifyListeners();
    });
    return p;
  }

  /// Lance [titres] à partir de la position [depart].
  Future<void> jouer(List<Film> titres, int depart) async {
    if (titres.isEmpty) return;
    file = [...titres];
    index = depart.clamp(0, titres.length - 1);
    await _charger();
  }

  Future<void> _charger() async {
    final f = courant;
    if (f == null) return;
    final p = _p ??= _creer();
    erreur = null;
    notifyListeners();
    try {
      await p.setAudioSource(AudioSource.uri(
        Uri.parse(api.urlAudio(f.id)),
        headers: {'Cookie': api.cookie ?? ''},
        tag: MediaItem(
          id: f.id,
          title: f.titre,
          artist: f.artiste,
          album: f.album,
          artUri: f.aAffiche ? Uri.parse(api.afficheUrl(f)) : null,
          artHeaders: {'Cookie': api.cookie ?? ''},
        ),
      ));
      await p.play();
    } catch (_) {
      erreur = 'Lecture impossible.';
    }
    notifyListeners();
  }

  Future<void> basculer() async {
    final p = _p;
    if (p == null) return;
    if (p.playing) {
      await p.pause();
    } else {
      await p.play();
    }
  }

  Future<void> suivant() async {
    if (!aSuivant) {
      await _p?.pause();
      await _p?.seek(Duration.zero);
      return;
    }
    index++;
    await _charger();
  }

  Future<void> precedent() async {
    final p = _p;
    if (p != null && p.position > const Duration(seconds: 3)) {
      await p.seek(Duration.zero);
      return;
    }
    if (!aPrecedent) return;
    index--;
    await _charger();
  }

  Future<void> aller(Duration d) async => _p?.seek(d);

  Future<void> arreter() async {
    await _p?.stop();
    file = [];
    index = -1;
    lecture = false;
    notifyListeners();
  }

  @override
  void dispose() {
    _abo?.cancel();
    _p?.dispose();
    super.dispose();
  }
}
