import 'package:canape_mobile/modeles.dart';
import 'package:canape_mobile/pour_toi.dart';
import 'package:canape_mobile/suivant.dart';
import 'package:flutter_test/flutter_test.dart';

Film f(String id, List<String> g, {int? annee, int? saison, int? episode, String titre = 'T'}) =>
    Film(id: id, titre: titre == 'T' ? id : titre, genres: g, annee: annee, saison: saison, episode: episode, proprietaireId: 1);

void main() {
  test('pourToi classe selon les genres vus et écarte les vus', () {
    final a = f('a', ['Drame']), b = f('b', ['Drame']), c = f('c', ['Comédie']), d = f('d', ['Horreur']);
    final r = pourToi([a, b, c, d], [Progression(film: a, position: 100, termine: true)], anneeCourante: 2026);
    expect(r.map((x) => x.id), ['b']);
  });
  test('pourToi vide sans historique', () {
    expect(pourToi([f('a', ['Drame'])], const []), isEmpty);
  });
  test('episodePrecedent', () {
    final e1 = f('e1', [], saison: 1, episode: 1, titre: 'S'), e2 = f('e2', [], saison: 1, episode: 2, titre: 'S');
    expect(episodePrecedent(e2, [e1, e2])?.id, 'e1');
    expect(episodePrecedent(e1, [e1, e2]), isNull);
  });
}
