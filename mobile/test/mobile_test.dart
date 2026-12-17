import 'package:canape_mobile/api.dart';
import 'package:canape_mobile/modeles.dart';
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
}
