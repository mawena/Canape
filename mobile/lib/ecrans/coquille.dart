import 'package:flutter/material.dart';

import '../session.dart';
import 'compte.dart';
import 'galerie.dart';
import 'musique.dart';
import 'seances.dart';
import 'series.dart';

/// Structure de l'appli : cinq onglets et un mini-lecteur de musique.
class Coquille extends StatefulWidget {
  const Coquille({super.key, required this.session});
  final Session session;

  @override
  State<Coquille> createState() => _CoquilleState();
}

class _CoquilleState extends State<Coquille> {
  int _i = 0;

  @override
  Widget build(BuildContext context) {
    final s = widget.session;
    return Scaffold(
      body: IndexedStack(index: _i, children: [
        GalerieEcran(session: s),
        SeriesEcran(session: s),
        SeancesEcran(session: s),
        MusiqueEcran(session: s),
        CompteEcran(session: s),
      ]),
      bottomNavigationBar: Column(mainAxisSize: MainAxisSize.min, children: [
        MiniLecteur(session: s),
        NavigationBar(
          selectedIndex: _i,
          onDestinationSelected: (i) => setState(() => _i = i),
          destinations: const [
            NavigationDestination(icon: Icon(Icons.movie_outlined), selectedIcon: Icon(Icons.movie), label: 'Films'),
            NavigationDestination(icon: Icon(Icons.video_library_outlined), selectedIcon: Icon(Icons.video_library), label: 'Séries'),
            NavigationDestination(icon: Icon(Icons.groups_outlined), selectedIcon: Icon(Icons.groups), label: 'Soirées'),
            NavigationDestination(icon: Icon(Icons.library_music_outlined), selectedIcon: Icon(Icons.library_music), label: 'Musique'),
            NavigationDestination(icon: Icon(Icons.person_outline), selectedIcon: Icon(Icons.person), label: 'Compte'),
          ],
        ),
      ]),
    );
  }
}
