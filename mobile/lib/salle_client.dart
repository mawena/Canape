import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';

import 'api.dart';
import 'api_donnees.dart';
import 'modeles.dart';
import 'modeles_seance.dart';
import 'synchro.dart';

/// Ouvre la connexion WebSocket ; remplaçable dans les tests.
typedef Connecteur = Future<WebSocket> Function(Uri url, Map<String, String> entetes);

Future<WebSocket> connecteurParDefaut(Uri url, Map<String, String> entetes) => WebSocket.connect(url.toString(), headers: entetes);

class Reaction {
  final String cid;
  final String emoji;
  final int numero;
  const Reaction(this.cid, this.emoji, this.numero);
}

/// Client de la salle d'une séance : connexion, état partagé, chat, réactions et horloge.
/// Le lecteur vidéo lit [etat] et [horloge] pour se caler (voir synchro.dart).
class SalleClient extends ChangeNotifier {
  SalleClient({required this.api, required this.seanceId, Connecteur? connecteur, Horloge? horloge})
      : _connecteur = connecteur ?? connecteurParDefaut,
        horloge = horloge ?? Horloge();

  final Api api;
  final String seanceId;
  final Connecteur _connecteur;
  final Horloge horloge;

  WebSocket? _ws;
  Timer? _ping;
  Timer? _reconnexion;
  int _tentatives = 0;
  bool _ferme = false;
  int _numeroReaction = 0;

  bool connecte = false;
  bool aRecuBienvenue = false;
  String? monCid;
  Personne? moi;
  EtatSalle etat = const EtatSalle();
  List<Participant> participants = [];
  List<FilmProgramme> programme = [];
  int rangCourant = 0;
  List<MessageChat> messages = [];
  String? erreur;
  String? refus;
  Reaction? derniereReaction;

  /// Nom des personnes (par cid) pour afficher l'auteur d'une réaction.
  String prenomDe(String cid) {
    if (cid == monCid) return moi?.prenom ?? 'Moi';
    for (final p in participants) {
      if (p.cid == cid) return p.personne.prenom;
    }
    return '';
  }

  Future<void> connecter() async {
    if (_ferme) return;
    try {
      final ws = await _connecteur(api.urlSalle(seanceId), {
        if (api.cookie != null) 'Cookie': api.cookie!,
        'Origin': api.serveur.replaceAll(RegExp(r'/+$'), ''),
      });
      _ws = ws;
      connecte = true;
      _tentatives = 0;
      refus = null;
      notifyListeners();
      ws.listen(
        (d) {
          if (d is String) {
            try {
              surMessage(jsonDecode(d) as Map<String, dynamic>);
            } catch (_) {}
          }
        },
        onDone: _surFermeture,
        onError: (_) => _surFermeture(),
        cancelOnError: true,
      );
      _planifierPing();
    } on WebSocketException catch (e) {
      _surEchec(e.message);
    } catch (e) {
      _surEchec('$e');
    }
  }

  void _surEchec(String texte) {
    if (texte.contains('401') || texte.contains('403')) {
      refus = 'Accès à la salle refusé.';
    } else if (texte.contains('404')) {
      refus = 'Cette séance n’est pas accessible.';
    } else if (texte.contains('503')) {
      refus = 'La salle est pleine.';
    }
    _surFermeture();
  }

  void _surFermeture() {
    _ping?.cancel();
    _ws = null;
    final etait = connecte;
    connecte = false;
    aRecuBienvenue = false;
    notifyListeners();
    if (_ferme || refus != null) return;
    _tentatives++;
    if (etait || _tentatives > 0) {
      _reconnexion?.cancel();
      _reconnexion = Timer(delaiReconnexion(_tentatives), connecter);
    }
  }

  void _planifierPing() {
    _ping?.cancel();
    _ping = Timer(horloge.prochainDelai(), () {
      envoyer({'t': 'ping', 'c': horloge.maintenantLocal()});
      _planifierPing();
    });
  }

  /// Envoie un message au serveur (ignoré hors connexion).
  void envoyer(Map<String, dynamic> m) {
    final ws = _ws;
    if (ws == null || !connecte) return;
    ws.add(jsonEncode(m));
  }

  /// Traite un message du serveur (public pour les tests).
  void surMessage(Map<String, dynamic> m) {
    switch (m['t']) {
      case 'bienvenue':
        final m2 = m['moi'] as Map<String, dynamic>;
        monCid = m2['cid'] as String;
        moi = Personne.depuisJson(m2['utilisateur'] as Map<String, dynamic>);
        horloge.amorcer((m['serveur'] as num).toDouble());
        participants = ((m['participants'] as List?) ?? const [])
            .map((e) => Participant.depuisJson(e as Map<String, dynamic>))
            .toList();
        etat = EtatSalle.depuisJson(m['etat'] as Map<String, dynamic>);
        messages = ((m['messages'] as List?) ?? const []).map((e) => MessageChat.depuisJson(e as Map<String, dynamic>)).toList();
        aRecuBienvenue = true;
        envoyer({'t': 'ping', 'c': horloge.maintenantLocal()});
      case 'programme':
        programme = ((m['programme'] as List?) ?? const [])
            .map((e) => FilmProgramme.depuisJson(e as Map<String, dynamic>))
            .toList();
        rangCourant = (m['rangCourant'] as num?)?.toInt() ?? 0;
      case 'etat':
        etat = EtatSalle.depuisJson(m['etat'] as Map<String, dynamic>);
        participants = [
          for (final p in participants)
            Participant(cid: p.cid, personne: p.personne, tampon: etat.attente.contains(p.cid)),
        ];
      case 'arrivee':
        final p = Participant.depuisJson(m['participant'] as Map<String, dynamic>);
        participants = [...participants.where((x) => x.cid != p.cid), p];
      case 'depart':
        participants = participants.where((p) => p.cid != m['cid']).toList();
      case 'reaction':
        derniereReaction = Reaction(m['cid'] as String, m['emoji'] as String, ++_numeroReaction);
      case 'message':
        final msg = MessageChat.depuisJson(m['message'] as Map<String, dynamic>);
        messages = [...messages, msg];
        if (messages.length > 200) messages = messages.sublist(messages.length - 200);
      case 'pong':
        horloge.surPong((m['c'] as num).toDouble(), (m['s'] as num).toDouble());
      case 'erreur':
        erreur = (m['message'] as String?) ?? 'Erreur de la salle.';
      default:
        return;
    }
    notifyListeners();
  }

  // Commandes (la plupart sont réservées à l'hôte ou à tous selon le serveur).
  void lecture(double position) => envoyer({'t': 'lecture', 'position': position});
  void pause(double position, {bool fin = false}) => envoyer({'t': 'pause', 'position': position, if (fin) 'fin': true});
  void aller(double position) => envoyer({'t': 'aller', 'position': position});
  void changerFilm(String filmId) => envoyer({'t': 'film', 'filmId': filmId});
  void compteARebours() => envoyer({'t': 'compte_a_rebours'});
  void entracteLancer() => envoyer({'t': 'entracte_lancer'});
  void entracteProlonger() => envoyer({'t': 'entracte_prolonger'});
  void filmSuivant() => envoyer({'t': 'film_suivant'});
  void tampon(bool enCours) => envoyer({'t': 'tampon', 'enCours': enCours});
  void ignorerAttente(String cid) => envoyer({'t': 'ignorer_attente', 'cid': cid});
  void reagir(String emoji) => envoyer({'t': 'reaction', 'emoji': emoji});
  void progression(double position) => envoyer({'t': 'progression', 'position': position});

  /// Envoie un message de chat ; renvoie faux si le texte est vide ou trop long.
  bool ecrire(String texte) {
    final t = texte.trim();
    if (t.isEmpty || t.length > 500) return false;
    envoyer({'t': 'message', 'texte': t});
    return true;
  }

  /// Position attendue maintenant, d'après l'état partagé et l'horloge.
  double positionAttendueMaintenant() => positionAttendue(
        lecture: etat.lecture,
        position: etat.position,
        instant: etat.instant,
        serveurMs: horloge.serveurMaintenant(),
      );

  Future<void> fermer() async {
    _ferme = true;
    _ping?.cancel();
    _reconnexion?.cancel();
    final ws = _ws;
    _ws = null;
    connecte = false;
    await ws?.close();
  }

  @override
  void dispose() {
    _ferme = true;
    _ping?.cancel();
    _reconnexion?.cancel();
    _ws?.close();
    _ws = null;
    super.dispose();
  }
}
