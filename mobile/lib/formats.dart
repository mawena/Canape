/// « 1:12:48 » ou « 12:48 ».
String formaterTemps(num secondes) {
  var s = secondes.isFinite && secondes > 0 ? secondes.floor() : 0;
  final h = s ~/ 3600;
  final m = (s % 3600) ~/ 60;
  final sec = s % 60;
  String d(int n) => n.toString().padLeft(2, '0');
  return h > 0 ? '$h:${d(m)}:${d(sec)}' : '$m:${d(sec)}';
}

/// « 1 h 14 min », « 42 min », « 30 s ».
String formaterDuree(num secondes) {
  final s = secondes.isFinite && secondes > 0 ? secondes.round() : 0;
  final h = s ~/ 3600;
  final m = (s % 3600) ~/ 60;
  if (h > 0) return m > 0 ? '$h h $m min' : '$h h';
  if (m > 0) return '$m min';
  return '$s s';
}

/// « 1,4 Go », « 320 Mo », « 12 Ko ».
String formaterOctets(num octets) {
  if (octets < 1024) return '${octets.round()} o';
  const unites = ['Ko', 'Mo', 'Go', 'To'];
  var v = octets / 1024;
  var i = 0;
  while (v >= 1024 && i < unites.length - 1) {
    v /= 1024;
    i++;
  }
  final texte = v >= 100 || i == 0 ? v.toStringAsFixed(0) : v.toStringAsFixed(1).replaceAll('.', ',');
  return '$texte ${unites[i]}';
}

/// « 2,3 Mo/s ».
String formaterDebit(num octetsParSeconde) => '${formaterOctets(octetsParSeconde)}/s';

const _mois = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const _jours = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

/// « samedi 19 déc. à 20:30 ».
String formaterDateHeure(DateTime d) {
  String z(int n) => n.toString().padLeft(2, '0');
  return '${_jours[d.weekday - 1]} ${d.day} ${_mois[d.month - 1]} à ${z(d.hour)}:${z(d.minute)}';
}

/// « il y a 5 min », « hier », « 12 déc. » à partir d'une date ISO.
String formaterRelatif(String? iso, {DateTime? maintenant}) {
  final d = iso == null ? null : DateTime.tryParse(iso)?.toLocal();
  if (d == null) return '';
  final n = maintenant ?? DateTime.now();
  final ecart = n.difference(d);
  if (ecart.inMinutes < 1) return 'à l’instant';
  if (ecart.inMinutes < 60) return 'il y a ${ecart.inMinutes} min';
  if (ecart.inHours < 24) return 'il y a ${ecart.inHours} h';
  if (ecart.inDays == 1) return 'hier';
  if (ecart.inDays < 7) return 'il y a ${ecart.inDays} j';
  return '${d.day} ${_mois[d.month - 1]}';
}

/// « 1:23 » pour un entracte (secondes restantes).
String formaterMinuteur(num secondes) {
  final s = secondes > 0 ? secondes.floor() : 0;
  return '${s ~/ 60}:${(s % 60).toString().padLeft(2, '0')}';
}

/// Initiale en majuscule pour un avatar.
String initiale(String prenom) => prenom.trim().isEmpty ? '?' : prenom.trim().substring(0, 1).toUpperCase();

/// Code de l'épisode : « S01E04 » (vide pour un film).
String codeEpisode(int? saison, int? episode) => saison == null || episode == null
    ? ''
    : 'S${saison.toString().padLeft(2, '0')}E${episode.toString().padLeft(2, '0')}';
