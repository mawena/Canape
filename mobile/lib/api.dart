import 'dart:convert';

import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

import 'modeles.dart';

const serveurParDefaut = 'https://canape.mawena.cloud';
const nomCookie = 'canape_session';

class ErreurApi implements Exception {
  final int? statut;
  final String message;
  ErreurApi(this.message, [this.statut]);
  @override
  String toString() => message;
}

/// Extrait `canape_session=valeur` d'un en-tête Set-Cookie (null si absent).
String? extraireCookieSession(String? setCookie) {
  if (setCookie == null) return null;
  final m = RegExp('$nomCookie=([^;,\\s]*)').firstMatch(setCookie);
  if (m == null) return null;
  return m.group(1)!.isEmpty ? '' : '$nomCookie=${m.group(1)}';
}

/// Client du serveur : garde le cookie de session (mémoire + shared_preferences).
class Api {
  Api({http.Client? client}) : _http = client ?? http.Client();

  final http.Client _http;
  String serveur = serveurParDefaut;
  String? cookie;

  bool get connecte => cookie != null && cookie!.isNotEmpty;

  Map<String, String> get enTetes => {
        'Accept': 'application/json',
        if (connecte) 'Cookie': cookie!,
      };

  Uri url(String chemin, [Map<String, String>? requete]) {
    final base = serveur.replaceAll(RegExp(r'/+$'), '');
    return Uri.parse('$base$chemin').replace(queryParameters: requete);
  }

  Future<void> charger() async {
    final p = await SharedPreferences.getInstance();
    serveur = p.getString('serveur') ?? serveurParDefaut;
    cookie = p.getString('cookie');
  }

  Future<void> _sauver() async {
    final p = await SharedPreferences.getInstance();
    await p.setString('serveur', serveur);
    if (cookie == null) {
      await p.remove('cookie');
    } else {
      await p.setString('cookie', cookie!);
    }
  }

  /// Met à jour le cookie depuis une réponse ; vrai si elle en portait un.
  bool retenirCookie(http.BaseResponse r) {
    final c = extraireCookieSession(r.headers['set-cookie']);
    if (c == null) return false;
    cookie = c.isEmpty ? null : c;
    return true;
  }

  Future<void> connexion(String adresse, String identifiant, String motDePasse) async {
    serveur = adresse.trim().isEmpty ? serveurParDefaut : adresse.trim();
    if (!serveur.startsWith('http')) serveur = 'https://$serveur';
    final http.Response r;
    try {
      r = await _http.post(
        url('/api/connexion'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({'identifiant': identifiant, 'motDePasse': motDePasse}),
      );
    } catch (_) {
      throw ErreurApi('Serveur injoignable. Vérifiez l’adresse et la connexion.');
    }
    if (r.statusCode == 401 || r.statusCode == 403) {
      throw ErreurApi('Identifiant ou mot de passe incorrect.', r.statusCode);
    }
    if (r.statusCode >= 300 || !retenirCookie(r) || !connecte) {
      throw ErreurApi('Connexion refusée (code ${r.statusCode}).', r.statusCode);
    }
    await _sauver();
  }

  /// Adopte une session obtenue hors de l'appli (connexion Portier).
  Future<void> adopterSession(String adresse, String cookieSession) async {
    serveur = adresse;
    cookie = cookieSession;
    await _sauver();
  }

  Future<void> deconnexion() async {
    try {
      await _http.post(url('/api/deconnexion'), headers: enTetes);
    } catch (_) {}
    cookie = null;
    await _sauver();
  }

  Future<dynamic> _json(String chemin, [Map<String, String>? requete]) async {
    final http.Response r;
    try {
      r = await _http.get(url(chemin, requete), headers: enTetes);
    } catch (_) {
      throw ErreurApi('Serveur injoignable.');
    }
    if (r.statusCode == 401) {
      cookie = null;
      await _sauver();
      throw ErreurApi('Session expirée.', 401);
    }
    if (r.statusCode >= 300) throw ErreurApi('Erreur du serveur (${r.statusCode}).', r.statusCode);
    return jsonDecode(utf8.decode(r.bodyBytes));
  }

  /// Vrai si la session enregistrée est encore valide.
  Future<bool> verifier() async {
    if (!connecte) return false;
    try {
      await _json('/api/etat');
      return true;
    } on ErreurApi catch (e) {
      return e.statut != 401 && connecte;
    }
  }

  Future<List<Film>> films({String q = ''}) async {
    final j = await _json('/api/films', {'vue': 'tous', 'q': q, 'tri': 'recents'});
    final liste = j is List ? j : (j['films'] as List? ?? const []);
    return liste.map((e) => Film.depuisJson(e as Map<String, dynamic>)).toList();
  }

  Future<Film> film(String id) async => Film.depuisJson(await _json('/api/films/$id') as Map<String, dynamic>);

  Future<PlanDeLecture> lecture(String id) async =>
      PlanDeLecture.depuisJson(await _json('/api/films/$id/lecture') as Map<String, dynamic>);

  /// Génériques repérés par les chapitres (liste vide si aucun ou en cas d'erreur).
  Future<List<Segment>> segments(String id) async {
    try {
      final j = await _json('/api/films/$id/segments') as Map<String, dynamic>;
      return ((j['segments'] as List?) ?? const []).map((e) => Segment.depuisJson(e as Map<String, dynamic>)).toList();
    } catch (_) {
      return const [];
    }
  }

  String afficheUrl(Film f) => url('/api/films/${f.id}/affiche', {'v': '${f.versionImages}'}).toString();

  /// URL absolue d'un média (le plan donne une URL relative).
  String urlMedia(String relative) =>
      relative.startsWith('http') ? relative : url(relative.startsWith('/') ? relative : '/$relative').toString();
}
