/// Ce qu'on sait tirer d'un texte collé pour rejoindre une séance.
class CodeRejoindre {
  /// Jeton d'un lien d'invitation (`/rejoindre/<jeton>`).
  final String? jeton;

  /// Identifiant de séance (12 caractères base32).
  final String? seanceId;

  const CodeRejoindre({this.jeton, this.seanceId});
}

final _idSeance = RegExp(r'^[a-z2-7]{12}$');

/// Lit un lien complet, un jeton seul ou un identifiant de séance (aussi `/seances/<id>`).
CodeRejoindre? lireCodeRejoindre(String texte) {
  final t = texte.trim();
  if (t.isEmpty) return null;
  final r = RegExp(r'/rejoindre/([^/?#\s]+)').firstMatch(t);
  if (r != null) return CodeRejoindre(jeton: Uri.decodeComponent(r.group(1)!));
  final s = RegExp(r'/seances/([a-z2-7]{12})(?:[/?#\s]|$)').firstMatch(t);
  if (s != null) return CodeRejoindre(seanceId: s.group(1));
  if (t.contains('/') || t.contains(' ')) return null;
  if (_idSeance.hasMatch(t)) return CodeRejoindre(seanceId: t, jeton: t);
  return CodeRejoindre(jeton: t);
}
