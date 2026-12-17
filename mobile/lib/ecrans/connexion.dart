import 'package:flutter/material.dart';

import '../api.dart';
import 'portier.dart';

class ConnexionEcran extends StatefulWidget {
  const ConnexionEcran({super.key, required this.api, required this.surConnecte});
  final Api api;
  final VoidCallback surConnecte;

  @override
  State<ConnexionEcran> createState() => _ConnexionEcranState();
}

class _ConnexionEcranState extends State<ConnexionEcran> {
  late final _adresse = TextEditingController(text: widget.api.serveur);
  final _id = TextEditingController();
  final _mdp = TextEditingController();
  bool _enCours = false;
  String? _erreur;

  Future<void> _valider() async {
    if (_id.text.trim().isEmpty || _mdp.text.isEmpty) {
      setState(() => _erreur = 'Saisissez votre identifiant et votre mot de passe.');
      return;
    }
    setState(() {
      _enCours = true;
      _erreur = null;
    });
    try {
      await widget.api.connexion(_adresse.text, _id.text.trim(), _mdp.text);
      widget.surConnecte();
    } on ErreurApi catch (e) {
      if (mounted) setState(() => _erreur = e.message);
    } finally {
      if (mounted) setState(() => _enCours = false);
    }
  }

  Future<void> _portier() async {
    var adresse = _adresse.text.trim().isEmpty ? serveurParDefaut : _adresse.text.trim();
    if (!adresse.startsWith('http')) adresse = 'https://$adresse';
    final erreur = await Navigator.of(context).push<String?>(
      MaterialPageRoute(builder: (_) => PortierEcran(api: widget.api, adresse: adresse)),
    );
    if (!mounted) return;
    if (erreur != null) {
      setState(() => _erreur = erreur);
    } else if (widget.api.connecte) {
      widget.surConnecte();
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context);
    return Scaffold(
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(24),
          children: [
            const SizedBox(height: 32),
            Text('Canapé', style: t.textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w700)),
            const SizedBox(height: 4),
            Text('Vos films, sur votre téléphone.', style: TextStyle(color: t.colorScheme.secondary)),
            const SizedBox(height: 32),
            TextField(
              controller: _adresse,
              keyboardType: TextInputType.url,
              autocorrect: false,
              decoration: const InputDecoration(labelText: 'Adresse du serveur'),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _id,
              autocorrect: false,
              autofillHints: const [AutofillHints.username],
              decoration: const InputDecoration(labelText: 'Identifiant'),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _mdp,
              obscureText: true,
              autofillHints: const [AutofillHints.password],
              onSubmitted: (_) => _valider(),
              decoration: const InputDecoration(labelText: 'Mot de passe'),
            ),
            if (_erreur != null) ...[
              const SizedBox(height: 12),
              Text(_erreur!, style: TextStyle(color: t.colorScheme.error)),
            ],
            const SizedBox(height: 20),
            FilledButton(
              onPressed: _enCours ? null : _valider,
              child: _enCours
                  ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2))
                  : const Text('Se connecter'),
            ),
            const SizedBox(height: 12),
            OutlinedButton(
              onPressed: _enCours ? null : _portier,
              child: const Text('Se connecter avec Portier'),
            ),
          ],
        ),
      ),
    );
  }
}
