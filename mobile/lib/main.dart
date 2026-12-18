import 'package:flutter/material.dart';
import 'package:just_audio_background/just_audio_background.dart';

import 'api.dart';
import 'api_donnees.dart';
import 'ecrans/coquille.dart';
import 'ecrans/connexion.dart';
import 'session.dart';
import 'theme.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  try {
    await JustAudioBackground.init(
      androidNotificationChannelId: 'cloud.mawena.canape.audio',
      androidNotificationChannelName: 'Musique',
      androidNotificationOngoing: true,
    );
  } catch (_) {}
  final api = Api();
  await api.charger();
  runApp(CanapeApp(api: api));
}

class CanapeApp extends StatefulWidget {
  const CanapeApp({super.key, required this.api});
  final Api api;

  @override
  State<CanapeApp> createState() => _CanapeAppState();
}

class _CanapeAppState extends State<CanapeApp> {
  Session? _session;
  bool _pret = false;

  @override
  void initState() {
    super.initState();
    widget.api.surExpiree = () {
      if (mounted) setState(() => _session = null);
    };
    _demarrer();
  }

  Future<void> _demarrer() async {
    if (widget.api.connecte) {
      try {
        await _ouvrir();
      } catch (_) {}
    }
    if (mounted) setState(() => _pret = true);
  }

  Future<void> _ouvrir() async {
    final c = await widget.api.etat();
    if (mounted) {
      setState(() => _session = Session(api: widget.api, compte: c, surDeconnexion: () => setState(() => _session = null)));
    }
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Canapé',
      debugShowCheckedModeBanner: false,
      theme: Graphite.clair(),
      darkTheme: Graphite.sombre(),
      themeMode: ThemeMode.system,
      home: !_pret
          ? const Scaffold(body: Center(child: CircularProgressIndicator()))
          : _session != null
              ? Coquille(key: ValueKey(_session), session: _session!)
              : ConnexionEcran(api: widget.api, surConnecte: () async {
                  try {
                    await _ouvrir();
                  } catch (_) {}
                }),
    );
  }
}
