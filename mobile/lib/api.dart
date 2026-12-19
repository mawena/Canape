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

  /// Appelée quand le serveur répond 401 (session expirée).
  void Function()? surExpiree;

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

  Future<dynamic> obtenir(String chemin, [Map<String, String>? requete]) async {
    final http.Response r;
    try {
      r = await _http.get(url(chemin, requete), headers: enTetes);
    } catch (_) {
      throw ErreurApi('Serveur injoignable.');
    }
    if (r.statusCode == 401) {
      cookie = null;
      await _sauver();
      surExpiree?.call();
      throw ErreurApi('Session expirée.', 401);
    }
    if (r.statusCode >= 300) throw ErreurApi(_messageErreur(r), r.statusCode);
    return _decoder(r);
  }

  dynamic _decoder(http.Response r) {
    if (r.bodyBytes.isEmpty) return null;
    try {
      return jsonDecode(utf8.decode(r.bodyBytes));
    } catch (_) {
      return null;
    }
  }

  String _messageErreur(http.Response r) {
    try {
      final j = jsonDecode(utf8.decode(r.bodyBytes));
      if (j is Map && j['message'] is String) return j['message'] as String;
      if (j is Map && j['erreur'] is String) return j['erreur'] as String;
    } catch (_) {}
    return 'Erreur du serveur (${r.statusCode}).';
  }

  /// Requête qui modifie (POST, PUT, PATCH, DELETE) ; renvoie le JSON décodé (ou null).
  Future<dynamic> envoyer(String methode, String chemin, {Object? corps}) async {
    final req = http.Request(methode, url(chemin));
    req.headers.addAll(enTetes);
    if (corps != null) {
      req.headers['Content-Type'] = 'application/json';
      req.body = jsonEncode(corps);
    }
    final http.Response r;
    try {
      r = await http.Response.fromStream(await _http.send(req));
    } catch (_) {
      throw ErreurApi('Serveur injoignable.');
    }
    if (r.statusCode == 401) {
      cookie = null;
      await _sauver();
      surExpiree?.call();
      throw ErreurApi('Session expirée.', 401);
    }
    if (r.statusCode >= 300) throw ErreurApi(_messageErreur(r), r.statusCode);
    return _decoder(r);
  }

  /// Vrai si la session enregistrée est encore valide.
  Future<bool> verifier() async {
    if (!connecte) return false;
    try {
      await obtenir('/api/etat');
      return true;
    } on ErreurApi catch (e) {
      return e.statut != 401 && connecte;
    }
  }

  Future<List<Film>> films({String q = ''}) async {
    final j = await obtenir('/api/films', {'vue': 'tous', 'q': q, 'tri': 'recents'});
    final liste = j is List ? j : (j['films'] as List? ?? const []);
    return liste.map((e) => Film.depuisJson(e as Map<String, dynamic>)).toList();
  }

  Future<Film> film(String id) async => Film.depuisJson(await obtenir('/api/films/$id') as Map<String, dynamic>);

  Future<PlanDeLecture> lecture(String id) async =>
      PlanDeLecture.depuisJson(await obtenir('/api/films/$id/lecture') as Map<String, dynamic>);

  /// Génériques repérés par les chapitres (liste vide si aucun ou en cas d'erreur).
  Future<List<Segment>> segments(String id) async {
    try {
      final j = await obtenir('/api/films/$id/segments') as Map<String, dynamic>;
      return ((j['segments'] as List?) ?? const []).map((e) => Segment.depuisJson(e as Map<String, dynamic>)).toList();
    } catch (_) {
      return const [];
    }
  }

  String afficheUrl(Film f) => url('/api/films/${f.id}/affiche', {'v': '${f.versionImages}'}).toString();

  /// URL absolue d'un média (le plan donne une URL relative).
  String urlMedia(String relative) =>
      relative.startsWith('http') ? relative : url(relative.startsWith('/') ? relative : '/$relative').toString();

  /// Planche d'aperçus de la barre de temps, ou null si elle n'est pas encore prête.
  Future<Vignettes?> vignettes(String id) async {
    try {
      final j = await obtenir('/api/films/$id/vignettes');
      if (j is Map<String, dynamic> && j['prete'] == true) return Vignettes.depuisJson(j);
    } catch (_) {}
    return null;
  }
}
