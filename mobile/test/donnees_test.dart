import 'dart:convert';

import 'package:canape_mobile/api.dart';
import 'package:canape_mobile/api_donnees.dart';
import 'package:canape_mobile/avis.dart';
import 'package:canape_mobile/formats.dart';
import 'package:canape_mobile/invitation.dart';
import 'package:canape_mobile/modeles.dart';
import 'package:canape_mobile/modeles_seance.dart';
import 'package:canape_mobile/modeles_torrent.dart';
import 'package:canape_mobile/musique.dart';
import 'package:canape_mobile/series.dart';
import 'package:canape_mobile/synchro.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:http/testing.dart';

Film ep(String id, int s, int e, {String titre = 'Série'}) =>
    Film(id: id, titre: titre, saison: s, episode: e, proprietaireId: 1, etat: 'pret');

Film mus(String id, String t, {String? artiste, String? album, int? piste}) =>
    Film(id: id, titre: t, categorie: 'musique', artiste: artiste, album: album, piste: piste, etat: 'pret');

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  SharedPreferences.setMockInitialValues({});
  group('formats', () {
    test('temps, durée et octets', () {
      expect(formaterTemps(65), '1:05');
      expect(formaterTemps(3725), '1:02:05');
      expect(formaterOctets(1536), contains('Ko'));
      expect(initiale('  élodie'), 'É');
      expect(initiale(''), '?');
      expect(codeEpisode(2, 5), 'S02E05');
      expect(codeEpisode(null, 5), '');
    });
  });

  group('séries', () {
    test('regroupe, ordonne et résume', () {
      final l = regrouperSeries([ep('b', 1, 2), ep('a', 1, 1), ep('c', 2, 1), const Film(id: 'f', titre: 'Film')]);
      expect(l, hasLength(1));
      expect(l.first.saisons, [1, 2]);
      expect(l.first.episodesDe(1).length, 2);
      expect(l.first.resumeTexte, '2 saisons · 3 épisodes');
    });

    test('épisode à reprendre', () {
      final s = regrouperSeries([ep('a', 1, 1), ep('b', 1, 2)]).first;
      expect(episodeAReprendre(s, {}), isNotNull);
    });
  });

  group('musique', () {
    final l = [
      mus('1', 'B', artiste: 'Zed', album: 'Un', piste: 2),
      mus('2', 'A', artiste: 'Zed', album: 'Un', piste: 1),
      mus('3', 'C', artiste: 'Abel', album: 'Deux', piste: 1),
    ];
    test('artistes et albums', () {
      expect(artistes(l).map((g) => g.nom), ['Abel', 'Zed']);
      final a = albums(l);
      expect(a.length, 2);
      expect(a.last.titres.map((f) => f.id), ['2', '1']);
    });
    test('tri et recherche', () {
      expect(trierTitres(l).map((f) => f.id), ['3', '2', '1']);
      expect(chercherTitres(l, 'ABEL').length, 1);
      expect(chercherTitres(l, '').length, 3);
    });
  });

  group('synchro', () {
    test('décisions', () {
      expect(decision(2, true).saut, isTrue);
      expect(decision(0.5, true).vitesse, 1.05);
      expect(decision(-0.5, true).vitesse, 0.95);
      expect(decision(0.05, true).vitesse, 1);
      expect(decision(0.4, false).saut, isTrue);
      expect(decision(0.02, false).saut, isFalse);
    });
    test('position attendue en lecture', () {
      expect(positionAttendue(lecture: false, position: 10, instant: 0, serveurMs: 5000), 10);
      expect(positionAttendue(lecture: true, position: 10, instant: 1000, serveurMs: 3000), closeTo(12, 0.01));
    });
    test('reconnexion croissante et plafonnée', () {
      expect(delaiReconnexion(5) >= delaiReconnexion(1), isTrue);
      expect(delaiReconnexion(50).inSeconds <= 60, isTrue);
    });
  });

  group('invitation', () {
    test('lien, jeton et identifiant', () {
      expect(lireCodeRejoindre('https://x/rejoindre/abc123')?.jeton, 'abc123');
      expect(lireCodeRejoindre('https://x/seances/abcdefghijkl')?.seanceId, 'abcdefghijkl');
      expect(lireCodeRejoindre(''), isNull);
    });
  });

  group('modèles', () {
    test('séances et programme', () {
      final l = ListeSeances.depuisJson({
        'aVenir': [
          {'id': 'a', 'hoteId': 1, 'hotePrenom': 'Ana', 'prevueLe': '2030-01-01T10:00:00Z'}
        ],
        'enCours': [],
        'recentes': [],
      });
      expect(l.aVenir.single.hotePrenom, 'Ana');
      expect(l.enCours, isEmpty);
    });

    test('téléchargement', () {
      final t = Telechargement.depuisJson({'id': 'x', 'nom': 'N', 'etat': 'telechargement', 'progression': 0.5});
      expect(t.actif, isTrue);
      expect(t.libelleEtat, isNotEmpty);
      final p = Telechargement.depuisJson({'id': 'y', 'nom': 'N', 'etat': 'pause'});
      expect(p.enPause, isTrue);
    });

    test('compte admin', () {
      expect(Compte.depuisJson({'id': 1, 'prenom': 'C', 'role': 'admin'}).estAdmin, isTrue);
      expect(Compte.depuisJson({'id': 2, 'prenom': 'D'}).estAdmin, isFalse);
    });
  });

  group('avis', () {
    test('séance proche et téléchargement terminé', () {
      final now = DateTime(2030, 1, 1, 12);
      final l = construireAvis(
        seances: ListeSeances(aVenir: [
          Seance(id: 's', hoteId: 2, hotePrenom: 'Ana', titre: 'Soirée', prevueLe: now.add(const Duration(minutes: 30))),
        ]),
        moiId: 1,
        telechargements: [
          {'etat': 'termine', 'nom': 'Film', 'termineLe': now.toIso8601String(), 'filmIds': ['f1']},
          {'etat': 'erreur', 'nom': 'X', 'erreur': 'boum', 'creeLe': now.toIso8601String()},
        ],
        maintenant: now,
      );
      expect(l.length, 3);
      expect(l.where((a) => a.type == TypeAvis.telechargement).length, 2);
      expect(l.any((a) => a.seanceId == 's'), isTrue);
    });
  });

  group('API de données', () {
    Api api(http.Response Function(http.Request) rep, [List<http.Request>? vus]) =>
        Api(client: MockClient((r) async {
          vus?.add(r);
          return rep(r);
        }));

    test('compte, suivis et films', () async {
      final a = api((r) {
        if (r.url.path == '/api/etat') return http.Response(jsonEncode({'utilisateur': {'id': 1, 'prenom': 'C', 'role': 'admin'}}), 200);
        if (r.url.path == '/api/films') return http.Response(jsonEncode([{'id': 'f', 'titre': 'T'}]), 200);
        return http.Response('[]', 200);
      });
      expect((await a.etat()).estAdmin, isTrue);
      expect((await a.filmsVue()).single.titre, 'T');
    });

    test('envoyer transmet méthode et corps JSON', () async {
      final vus = <http.Request>[];
      final a = api((r) => http.Response('{}', 200), vus);
      await a.modifierCompte(prenom: 'Zoé');
      expect(vus.single.method, isNot('GET'));
      expect(jsonDecode(vus.single.body)['prenom'], 'Zoé');
    });

    test('erreur serveur : message lisible', () async {
      final a = api((r) => http.Response(jsonEncode({'message': 'Interdit'}), 403));
      expect(() => a.seances(), throwsA(isA<ErreurApi>().having((e) => e.message, 'message', 'Interdit')));
    });

    test('401 appelle surExpiree', () async {
      var appele = false;
      final a = api((r) => http.Response('{}', 401))..surExpiree = () => appele = true;
      await expectLater(a.seances(), throwsA(isA<ErreurApi>()));
      expect(appele, isTrue);
    });
  });
}
