import 'package:flutter/material.dart';

import 'api.dart';
import 'ecrans/connexion.dart';
import 'ecrans/galerie.dart';
import 'theme.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final api = Api();
  await api.charger();
  final ok = await api.verifier();
  runApp(CanapeApp(api: api, connecte: ok));
}

class CanapeApp extends StatefulWidget {
  const CanapeApp({super.key, required this.api, required this.connecte});
  final Api api;
  final bool connecte;

  @override
  State<CanapeApp> createState() => _CanapeAppState();
}

class _CanapeAppState extends State<CanapeApp> {
  late bool _connecte = widget.connecte;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Canapé',
      debugShowCheckedModeBanner: false,
      theme: Graphite.clair(),
      darkTheme: Graphite.sombre(),
      themeMode: ThemeMode.system,
      home: _connecte
          ? GalerieEcran(api: widget.api, surDeconnexion: () => setState(() => _connecte = false))
          : ConnexionEcran(api: widget.api, surConnecte: () => setState(() => _connecte = true)),
    );
  }
}
