import 'modeles.dart';

class GroupeMusique {
  final String cle;
  final String nom;
  final String? artiste;
  final List<Film> titres;
  final int albums;
  final double duree;
  final Film representant;

  const GroupeMusique({
    required this.cle,
    required this.nom,
    required this.artiste,
    required this.titres,
    required this.albums,
    required this.duree,
    required this.representant,
  });
}

String _norm(String? s) {
  const de = 'àâäáãçéèêëíìîïñóòôöõúùûüýÿ';
  const vers = 'aaaaaceeeeiiiinooooouuuuyy';
  final b = StringBuffer();
  for (final c in (s ?? '').toLowerCase().trim().split('')) {
    final i = de.indexOf(c);
    b.write(i >= 0 ? vers[i] : c);
  }
  return b.toString();
}

int _cmp(String a, String b) => _norm(a).compareTo(_norm(b));

/// Ordre d'un album : numéro de piste, puis titre.
int parPiste(Film a, Film b) {
  final p = (a.piste ?? 9999) - (b.piste ?? 9999);
  return p != 0 ? p : _cmp(a.titre, b.titre);
}

List<GroupeMusique> _groupes(List<Film> titres, String Function(Film) cle, String Function(Film) nom) {
  final m = <String, List<Film>>{};
  for (final f in titres) {
    (m[cle(f)] ??= []).add(f);
  }
  return [
    for (final e in m.entries)
      GroupeMusique(
        cle: e.key,
        nom: nom(e.value.first),
        artiste: e.value.first.artiste,
        titres: e.value,
        albums: e.value.map((f) => _norm(f.album)).toSet().length,
        duree: e.value.fold(0.0, (a, f) => a + (f.duree ?? 0)),
        representant: e.value.firstWhere((f) => f.aAffiche, orElse: () => e.value.first),
      ),
  ];
}

List<GroupeMusique> artistes(List<Film> titres) {
  final l = _groupes(titres, (f) => _norm(f.artiste), (f) => (f.artiste?.trim().isNotEmpty ?? false) ? f.artiste!.trim() : 'Artiste inconnu');
  l.sort((a, b) => a.cle.isEmpty ? 1 : (b.cle.isEmpty ? -1 : _cmp(a.nom, b.nom)));
  return l;
}

List<GroupeMusique> albums(List<Film> titres) {
  final l = _groupes(titres, (f) => '${_norm(f.album)}|${_norm(f.artiste)}', (f) => (f.album?.trim().isNotEmpty ?? false) ? f.album!.trim() : 'Sans album');
  for (final g in l) {
    g.titres.sort(parPiste);
  }
  l.sort((a, b) {
    final c = _cmp(a.artiste ?? '￿', b.artiste ?? '￿');
    return c != 0 ? c : _cmp(a.nom, b.nom);
  });
  return l;
}

/// Titres triés par artiste, album, piste.
List<Film> trierTitres(List<Film> titres) {
  final t = [...titres];
  t.sort((a, b) {
    var c = _cmp(a.artiste ?? '￿', b.artiste ?? '￿');
    if (c != 0) return c;
    c = _cmp(a.album ?? '', b.album ?? '');
    return c != 0 ? c : parPiste(a, b);
  });
  return t;
}

/// Filtre simple sur titre, artiste et album.
List<Film> chercherTitres(List<Film> titres, String q) {
  final n = _norm(q);
  if (n.isEmpty) return titres;
  return titres.where((f) => _norm('${f.titre} ${f.artiste ?? ''} ${f.album ?? ''}').contains(n)).toList();
}
