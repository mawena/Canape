import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'api.dart';
import 'formats.dart';

/// Retour visuel bref en bas de l'écran.
void annoncer(BuildContext context, String message, {bool erreur = false}) {
  final m = ScaffoldMessenger.maybeOf(context);
  if (m == null) return;
  final t = Theme.of(context);
  m
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(
      content: Text(message, style: TextStyle(color: erreur ? Colors.white : t.colorScheme.onPrimary)),
      backgroundColor: erreur ? t.colorScheme.error : t.colorScheme.primary,
      behavior: SnackBarBehavior.floating,
      duration: const Duration(seconds: 3),
    ));
}

String messageErreur(Object e) => e is ErreurApi ? e.message : 'Une erreur est survenue.';

Future<void> copier(BuildContext context, String texte, [String message = 'Copié.']) async {
  await Clipboard.setData(ClipboardData(text: texte));
  if (context.mounted) annoncer(context, message);
}

/// Exécute [action] et affiche le résultat ; renvoie vrai si elle a réussi.
Future<bool> faire(BuildContext context, Future<void> Function() action, {String? succes}) async {
  try {
    await action();
    if (succes != null && context.mounted) annoncer(context, succes);
    return true;
  } catch (e) {
    if (context.mounted) annoncer(context, messageErreur(e), erreur: true);
    return false;
  }
}

Future<bool> confirmer(BuildContext context, String titre, String texte, {String bouton = 'Confirmer'}) async {
  final r = await showDialog<bool>(
    context: context,
    builder: (c) => AlertDialog(
      title: Text(titre),
      content: Text(texte),
      actions: [
        TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Annuler')),
        TextButton(onPressed: () => Navigator.pop(c, true), child: Text(bouton)),
      ],
    ),
  );
  return r ?? false;
}

/// État vide utile : icône, message, et une action éventuelle.
class EtatVide extends StatelessWidget {
  const EtatVide({super.key, required this.icone, required this.titre, this.texte, this.action, this.libelleAction});
  final IconData icone;
  final String titre;
  final String? texte;
  final VoidCallback? action;
  final String? libelleAction;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.fromLTRB(24, 48, 24, 24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icone, size: 36, color: t.colorScheme.secondary),
          const SizedBox(height: 12),
          Text(titre, style: t.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
          if (texte != null) ...[
            const SizedBox(height: 6),
            Text(texte!, style: TextStyle(color: t.colorScheme.secondary, height: 1.4)),
          ],
          if (action != null) ...[
            const SizedBox(height: 16),
            OutlinedButton(onPressed: action, child: Text(libelleAction ?? 'Réessayer')),
          ],
        ],
      ),
    );
  }
}

class ErreurVue extends StatelessWidget {
  const ErreurVue({super.key, required this.message, required this.reessayer});
  final String message;
  final VoidCallback reessayer;

  @override
  Widget build(BuildContext context) =>
      EtatVide(icone: Icons.cloud_off_outlined, titre: 'Chargement impossible', texte: message, action: reessayer);
}

/// Charge des données, gère l'attente, l'erreur, le tirer pour actualiser et un rafraîchissement périodique.
class Chargeur<T> extends StatefulWidget {
  const Chargeur({
    super.key,
    required this.charger,
    required this.construire,
    this.intervalle,
    this.vide,
  });

  final Future<T> Function() charger;
  final Widget Function(BuildContext context, T donnees, Future<void> Function() actualiser) construire;
  final Duration? intervalle;

  /// Renvoie vrai si [T] est vide ; le widget [construire] reçoit alors un état vide à afficher lui-même.
  final bool Function(T)? vide;

  @override
  State<Chargeur<T>> createState() => ChargeurEtat<T>();
}

class ChargeurEtat<T> extends State<Chargeur<T>> {
  T? _donnees;
  bool _charge = false;
  String? _erreur;
  Timer? _minuteur;

  @override
  void initState() {
    super.initState();
    actualiser();
    if (widget.intervalle != null) {
      _minuteur = Timer.periodic(widget.intervalle!, (_) => actualiser());
    }
  }

  @override
  void dispose() {
    _minuteur?.cancel();
    super.dispose();
  }

  Future<void> actualiser() async {
    try {
      final d = await widget.charger();
      if (mounted) setState(() { _donnees = d; _charge = true; _erreur = null; });
    } catch (e) {
      if (mounted) setState(() { _erreur = messageErreur(e); });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (!_charge) {
      if (_erreur != null) {
        return RefreshIndicator(
          onRefresh: actualiser,
          child: ListView(children: [ErreurVue(message: _erreur!, reessayer: actualiser)]),
        );
      }
      return const Center(child: CircularProgressIndicator());
    }
    return RefreshIndicator(
      onRefresh: actualiser,
      child: widget.construire(context, _donnees as T, actualiser),
    );
  }
}

class Avatar extends StatelessWidget {
  const Avatar({super.key, required this.prenom, this.couleur, this.taille = 32});
  final String prenom;
  final String? couleur;
  final double taille;

  static Color? lireCouleur(String? c) {
    if (c == null) return null;
    final m = RegExp(r'^#([0-9a-fA-F]{6})$').firstMatch(c);
    return m == null ? null : Color(0xFF000000 | int.parse(m.group(1)!, radix: 16));
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    final fond = lireCouleur(couleur) ?? t.colorScheme.surfaceContainerHighest;
    final sombre = ThemeData.estimateBrightnessForColor(fond) == Brightness.dark;
    return Container(
      width: taille,
      height: taille,
      alignment: Alignment.center,
      decoration: BoxDecoration(color: fond, shape: BoxShape.circle),
      child: Text(initiale(prenom),
          style: TextStyle(
              fontSize: taille * 0.42,
              fontWeight: FontWeight.w600,
              color: lireCouleur(couleur) == null ? t.colorScheme.onSurface : (sombre ? Colors.white : Colors.black))),
    );
  }
}

/// Titre de section dans une liste.
class EnTete extends StatelessWidget {
  const EnTete(this.texte, {super.key, this.droite});
  final String texte;
  final Widget? droite;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 20, 16, 8),
      child: Row(children: [
        Expanded(
          child: Text(texte.toUpperCase(),
              style: TextStyle(color: t.colorScheme.secondary, fontSize: 12, fontWeight: FontWeight.w600, letterSpacing: 0.6)),
        ),
        if (droite != null) droite!,
      ]),
    );
  }
}

/// Carte sobre : fond de surface et bordure fine.
class Carte extends StatelessWidget {
  const Carte({super.key, required this.child, this.surTap, this.padding = const EdgeInsets.all(14), this.marge});
  final Widget child;
  final VoidCallback? surTap;
  final EdgeInsets padding;
  final EdgeInsets? marge;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    return Padding(
      padding: marge ?? const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      child: Material(
        color: t.colorScheme.surface,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12), side: BorderSide(color: t.colorScheme.outline)),
        child: InkWell(
          borderRadius: BorderRadius.circular(12),
          onTap: surTap,
          child: Padding(padding: padding, child: child),
        ),
      ),
    );
  }
}

/// Barre de progression fine.
class Avancement extends StatelessWidget {
  const Avancement(this.valeur, {super.key});
  final double valeur;

  @override
  Widget build(BuildContext context) => ClipRRect(
        borderRadius: BorderRadius.circular(2),
        child: LinearProgressIndicator(
          value: valeur.clamp(0.0, 1.0),
          minHeight: 3,
          backgroundColor: Theme.of(context).colorScheme.surfaceContainerHighest,
        ),
      );
}

Future<T?> ouvrir<T>(BuildContext context, Widget ecran) =>
    Navigator.of(context).push<T>(MaterialPageRoute(builder: (_) => ecran));
