import 'modeles.dart';

/// Un film du programme d'une soirée.
class FilmProgramme {
  final int rang;
  final String filmId;
  final String titre;
  final int? annee;
  final bool aAffiche;
  final int versionImages;

  const FilmProgramme({
    required this.rang,
    required this.filmId,
    required this.titre,
    this.annee,
    this.aAffiche = false,
    this.versionImages = 0,
  });

  factory FilmProgramme.depuisJson(Map<String, dynamic> j) => FilmProgramme(
        rang: (j['rang'] as num).toInt(),
        filmId: j['filmId'] as String,
        titre: (j['titre'] as String?) ?? '',
        annee: (j['annee'] as num?)?.toInt(),
        aAffiche: (j['aAffiche'] as bool?) ?? false,
        versionImages: (j['versionImages'] as num?)?.toInt() ?? 0,
      );
}

/// Séance ou soirée (`GET /api/seances`).
class Seance {
  final String id;
  final int hoteId;
  final String hotePrenom;
  final String? filmId;
  final String? filmTitre;
  final String? titre;
  final DateTime? prevueLe;
  final bool aUnLien;
  final DateTime? termineeLe;
  final List<Personne> invites;
  final List<FilmProgramme> programme;
  final int rangCourant;
  final int presents;

  const Seance({
    required this.id,
    required this.hoteId,
    this.hotePrenom = '',
    this.filmId,
    this.filmTitre,
    this.titre,
    this.prevueLe,
    this.aUnLien = false,
    this.termineeLe,
    this.invites = const [],
    this.programme = const [],
    this.rangCourant = 0,
    this.presents = 0,
  });

  factory Seance.depuisJson(Map<String, dynamic> j) => Seance(
        id: j['id'] as String,
        hoteId: (j['hoteId'] as num).toInt(),
        hotePrenom: (j['hotePrenom'] as String?) ?? '',
        filmId: j['filmId'] as String?,
        filmTitre: j['filmTitre'] as String?,
        titre: j['titre'] as String?,
        prevueLe: j['prevueLe'] is String ? DateTime.tryParse(j['prevueLe'] as String)?.toLocal() : null,
        aUnLien: (j['aUnLien'] as bool?) ?? false,
        termineeLe: j['termineeLe'] is String ? DateTime.tryParse(j['termineeLe'] as String)?.toLocal() : null,
        invites: ((j['invites'] as List?) ?? const []).map((e) => Personne.depuisJson(e as Map<String, dynamic>)).toList(),
        programme: ((j['programme'] as List?) ?? const [])
            .map((e) => FilmProgramme.depuisJson(e as Map<String, dynamic>))
            .toList(),
        rangCourant: (j['rangCourant'] as num?)?.toInt() ?? 0,
        presents: (j['presents'] as num?)?.toInt() ?? 0,
      );

  bool get terminee => termineeLe != null;
  bool get estSoiree => programme.length > 1;

  /// Titre affiché : celui de la séance, sinon celui du film en cours.
  String get nom {
    if (titre != null && titre!.trim().isNotEmpty) return titre!.trim();
    return filmTitre ?? 'Séance';
  }
}

class ListeSeances {
  final List<Seance> aVenir;
  final List<Seance> enCours;
  final List<Seance> recentes;

  const ListeSeances({this.aVenir = const [], this.enCours = const [], this.recentes = const []});

  factory ListeSeances.depuisJson(Map<String, dynamic> j) {
    List<Seance> l(String k) =>
        ((j[k] as List?) ?? const []).map((e) => Seance.depuisJson(e as Map<String, dynamic>)).toList();
    return ListeSeances(aVenir: l('aVenir'), enCours: l('enCours'), recentes: l('recentes'));
  }

  bool get vide => aVenir.isEmpty && enCours.isEmpty && recentes.isEmpty;
}

/// Participant connecté à la salle.
class Participant {
  final String cid;
  final Personne personne;
  final bool tampon;

  const Participant({required this.cid, required this.personne, this.tampon = false});

  factory Participant.depuisJson(Map<String, dynamic> j) => Participant(
        cid: j['cid'] as String,
        personne: Personne.depuisJson(j['utilisateur'] as Map<String, dynamic>),
        tampon: (j['tampon'] as bool?) ?? false,
      );
}

/// État partagé de la salle (`position` vaut à l'instant serveur `instant`, en ms).
class EtatSalle {
  final String? filmId;
  final bool lecture;
  final double position;
  final double instant;
  final int version;
  final List<String> attente;
  final int? pisteAudio;
  final int? compteARebours;
  final double? entracteFin;
  final double serveur;

  const EtatSalle({
    this.filmId,
    this.lecture = false,
    this.position = 0,
    this.instant = 0,
    this.version = 0,
    this.attente = const [],
    this.pisteAudio,
    this.compteARebours,
    this.entracteFin,
    this.serveur = 0,
  });

  factory EtatSalle.depuisJson(Map<String, dynamic> j) => EtatSalle(
        filmId: j['filmId'] as String?,
        lecture: (j['lecture'] as bool?) ?? false,
        position: (j['position'] as num?)?.toDouble() ?? 0,
        instant: (j['instant'] as num?)?.toDouble() ?? 0,
        version: (j['version'] as num?)?.toInt() ?? 0,
        attente: ((j['attente'] as List?) ?? const []).map((e) => '$e').toList(),
        pisteAudio: (j['pisteAudio'] as num?)?.toInt(),
        compteARebours: (j['compteARebours'] as num?)?.toInt(),
        entracteFin: (j['entracteFin'] as num?)?.toDouble(),
        serveur: (j['serveur'] as num?)?.toDouble() ?? 0,
      );
}

/// Message du chat de la salle.
class MessageChat {
  final int id;
  final int? utilisateurId;
  final String prenom;
  final String texte;

  const MessageChat({required this.id, this.utilisateurId, this.prenom = '', required this.texte});

  factory MessageChat.depuisJson(Map<String, dynamic> j) => MessageChat(
        id: (j['id'] as num?)?.toInt() ?? 0,
        utilisateurId: (j['utilisateurId'] as num?)?.toInt(),
        prenom: (j['prenom'] as String?) ?? '',
        texte: (j['texte'] as String?) ?? '',
      );
}

/// Réactions proposées dans la salle (liste fermée côté serveur).
const emojisSalle = ['😂', '❤️', '😱', '😭', '🔥', '👏', '😮', '🍿'];
