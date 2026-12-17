import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:video_player/video_player.dart';

import '../api.dart';
import '../modeles.dart';

class LecteurEcran extends StatefulWidget {
  const LecteurEcran({super.key, required this.api, required this.film});
  final Api api;
  final Film film;

  @override
  State<LecteurEcran> createState() => _LecteurEcranState();
}

class _LecteurEcranState extends State<LecteurEcran> {
  VideoPlayerController? _c;
  String? _erreur;
  bool _commandes = true;

  @override
  void initState() {
    super.initState();
    SystemChrome.setPreferredOrientations([DeviceOrientation.landscapeLeft, DeviceOrientation.landscapeRight]);
    SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
    _demarrer();
  }

  Future<void> _demarrer() async {
    try {
      final plan = await widget.api.lecture(widget.film.id);
      final c = VideoPlayerController.networkUrl(
        Uri.parse(widget.api.urlMedia(plan.url)),
        formatHint: plan.mode == 'hls' ? VideoFormat.hls : null,
        httpHeaders: {'Cookie': widget.api.cookie ?? ''},
      );
      _c = c;
      await c.initialize();
      c.addListener(() => mounted ? setState(() {}) : null);
      await c.play();
      if (mounted) setState(() {});
    } catch (e) {
      if (mounted) setState(() => _erreur = e is ErreurApi ? e.message : 'Lecture impossible.');
    }
  }

  @override
  void dispose() {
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
