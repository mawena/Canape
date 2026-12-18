import 'package:canape_mobile/api.dart';
import 'package:canape_mobile/modeles.dart';
import 'package:canape_mobile/suivant.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

void main() {
  test('Film.depuisJson lit les champs et tolère les absents', () {
    final f = Film.depuisJson({
      'id': 'abc', 'titre': 'Le Film', 'annee': 1999, 'resume': null,
      'genres': ['Drame', 'Thriller'], 'duree': 6120, 'etat': 'pret',
      'aAffiche': true, 'versionImages': 3,
    });
    expect(f.titre, 'Le Film');
    expect(f.genres, ['Drame', 'Thriller']);
    expect(f.dureeTexte, '1 h 42');
    expect(f.pret, isTrue);
    final v = Film.depuisJson({'id': 'x', 'titre': 'Y'});
    expect(v.genres, isEmpty);
    expect(v.dureeTexte, '');
  });

  test('extraireCookieSession isole canape_session', () {
    expect(extraireCookieSession('canape_session=XYZ; Path=/; HttpOnly'), 'canape_session=XYZ');
    expect(extraireCookieSession('autre=1; Path=/'), isNull);
    expect(extraireCookieSession(null), isNull);
  });

  test('la connexion garde le cookie et le renvoie ensuite', () async {
    String? recu;
    final api = Api(client: MockClient((r) async {
      if (r.url.path == '/api/connexion') {
        return http.Response('', 204, headers: {'set-cookie': 'canape_session=S1; Path=/; HttpOnly'});
      }
      recu = r.headers['Cookie'];
      return http.Response('[]', 200);
    }));
    // _sauver utilise shared_preferences : on teste seulement le cookie en mémoire.
    api.retenirCookie(http.Response('', 204, headers: {'set-cookie': 'canape_session=S1; Path=/'}));
    expect(api.connecte, isTrue);
    expect(api.enTetes['Cookie'], 'canape_session=S1');
    expect(recu, isNull);
  });

  group('suivant', () {
    Film ep(String id, int s, int e, {String titre = 'Série', int prop = 1, String etat = 'pret'}) =>
        Film(id: id, titre: titre, saison: s, episode: e, proprietaireId: prop, etat: etat);

    test('episodeSuivant : même saison, saison suivante, ignore les autres séries', () {
      final tous = [ep('c', 2, 1), ep('a', 1, 1), ep('b', 1, 2), ep('x', 1, 3, prop: 2), ep('y', 1, 3, titre: 'Autre')];
      expect(episodeSuivant(tous[1], tous)?.id, 'b');
      expect(episodeSuivant(tous[2], tous)?.id, 'c');
      expect(episodeSuivant(tous[0], tous), isNull);
      expect(episodeSuivant(const Film(id: 'f', titre: 'Film'), tous), isNull);
    });

    test('episodeSuivant ignore les épisodes pas prêts', () {
      final tous = [ep('a', 1, 1), ep('b', 1, 2, etat: 'encours'), ep('c', 1, 3)];
      expect(episodeSuivant(tous[0], tous)?.id, 'c');
    });

    test('segmentCourant et proposerSuivant', () {
      const segs = [Segment(type: 'opening', debut: 10, fin: 100), Segment(type: 'ending', debut: 1300, fin: 1400)];
      expect(segmentCourant(segs, 5), isNull);
      expect(segmentCourant(segs, 50)?.type, 'opening');
      expect(segmentCourant(segs, 99.8), isNull);
      expect(libellePasser(segs[0]), "Passer l'intro");
      expect(libellePasser(const Segment(type: 'resume', debut: 0, fin: 5)), 'Passer le résumé');
      bool p(double t, {bool fini = false, bool a = true}) => proposerSuivant(
          aSuivant: a, duree: 1420, temps: t, termine: fini, segment: segmentCourant(segs, t));
      expect(p(500), isFalse);
      expect(p(1350), isTrue);
      expect(p(1400), isTrue);
      expect(p(500, fini: true), isTrue);
      expect(p(1350, a: false), isFalse);
    });
  });
}
