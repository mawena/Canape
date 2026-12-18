import 'package:canape_mobile/ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('EtatVide affiche titre et texte', (t) async {
    await t.pumpWidget(const MaterialApp(home: Scaffold(body: EtatVide(icone: Icons.history, titre: 'Rien', texte: 'Aucun élément'))));
    expect(find.text('Rien'), findsOneWidget);
    expect(find.text('Aucun élément'), findsOneWidget);
  });

  testWidgets('Avatar affiche l’initiale et Avancement se borne', (t) async {
    await t.pumpWidget(const MaterialApp(home: Scaffold(body: Column(children: [Avatar(prenom: 'zoé', couleur: '#8e2433'), Avancement(3)]))));
    expect(find.text('Z'), findsOneWidget);
    expect(t.widget<LinearProgressIndicator>(find.byType(LinearProgressIndicator)).value, 1.0);
  });
}
