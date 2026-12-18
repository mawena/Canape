// Calculs de synchronisation de la salle (portés de client/src/lib/seance/synchro.ts).

const seuilSaut = 1.0;
const seuilVitesse = 0.3;
const vitesseRattrapage = 1.05;
const vitesseAttente = 0.95;

/// Écart sous lequel on revient à la vitesse normale (s).
const retourVitesse = 0.1;

class Echantillon {
  final double rtt;
  final double decalage;
  const Echantillon(this.rtt, this.decalage);
}

/// [t0] heure locale d'envoi, [tServeur] heure serveur de la réponse, [t1] heure locale de réception.
Echantillon echantillon(double t0, double tServeur, double t1) {
  final rtt = t1 - t0;
  return Echantillon(rtt, tServeur + rtt / 2 - t1);
}

/// On garde l'échantillon au plus petit aller-retour.
double meilleurDecalage(List<Echantillon> l) {
  if (l.isEmpty) return 0;
  return l.reduce((m, e) => e.rtt < m.rtt ? e : m).decalage;
}

/// Position attendue (s) d'après l'état et l'heure serveur courante (ms).
double positionAttendue({required bool lecture, required double position, required double instant, required double serveurMs}) {
  if (!lecture) return position;
  final ecoule = (serveurMs - instant) / 1000;
  return position + (ecoule > 0 ? ecoule : 0);
}

class Decision {
  final bool saut;
  final double vitesse;
  const Decision.saut() : saut = true, vitesse = 1;
  const Decision.vitesse(this.vitesse) : saut = false;
}

/// [ecart] = attendu - actuel (s) ; positif : on est en retard.
Decision decision(double ecart, bool lecture, [double vitesseActuelle = 1]) {
  final abs = ecart.abs();
  if (!lecture) return abs > 0.05 ? const Decision.saut() : const Decision.vitesse(1);
  if (abs > seuilSaut) return const Decision.saut();
  if (abs > seuilVitesse) return Decision.vitesse(ecart > 0 ? vitesseRattrapage : vitesseAttente);
  if (abs < retourVitesse) return const Decision.vitesse(1);
  if (vitesseActuelle == 1) return const Decision.vitesse(1);
  return Decision.vitesse(ecart > 0 ? vitesseRattrapage : vitesseAttente);
}

/// Horloge partagée : décalage serveur/local mesuré par ping/pong (10 derniers échantillons).
class Horloge {
  Horloge([double Function()? local]) : _local = local ?? (() => DateTime.now().millisecondsSinceEpoch.toDouble());

  final double Function() _local;
  double decalage = 0;
  double? rtt;
  final List<Echantillon> _echantillons = [];
  int _nombre = 0;

  double serveurMaintenant() => _local() + decalage;

  double maintenantLocal() => _local();

  /// Première estimation, fournie par `bienvenue.serveur`.
  void amorcer(double serveur) {
    _echantillons.clear();
    _nombre = 0;
    decalage = serveur - _local();
    rtt = null;
  }

  /// `pong { c, s }` : [c] est l'heure locale d'envoi du ping.
  void surPong(double c, double s) {
    _echantillons.add(echantillon(c, s, _local()));
    if (_echantillons.length > 10) _echantillons.removeAt(0);
    decalage = meilleurDecalage(_echantillons);
    rtt = _echantillons.map((e) => e.rtt).reduce((a, b) => a < b ? a : b);
  }

  /// Délai avant le prochain ping : 6 pings rapprochés au début, puis un toutes les 5 s.
  Duration prochainDelai() {
    _nombre++;
    return Duration(milliseconds: _nombre < 6 ? 300 : 5000);
  }
}

/// Attente avant la prochaine tentative de reconnexion : 2 s, 4 s, 8 s, puis 10 s.
Duration delaiReconnexion(int tentative) {
  final n = tentative < 1 ? 1 : (tentative > 4 ? 4 : tentative);
  final ms = 1000 * (1 << n);
  return Duration(milliseconds: ms > 10000 ? 10000 : ms);
}

/// Secondes restantes d'un entracte (arrondies au-dessus), `null` s'il n'y en a pas.
int? tempsRestantEntracte(double? fin, double maintenant) {
  if (fin == null) return null;
  final r = ((fin - maintenant) / 1000).ceil();
  return r < 0 ? 0 : r;
}
