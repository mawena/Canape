import 'package:flutter/material.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';

import '../api.dart';

/// Connexion par Portier : le fournisseur n'affiche qu'une page d'identité (hors de l'appli, côté
/// Portier) ; on récupère ensuite le cookie de session posé par le serveur Canapé.
class PortierEcran extends StatefulWidget {
  const PortierEcran({super.key, required this.api, required this.adresse});
  final Api api;
  final String adresse;

  @override
  State<PortierEcran> createState() => _PortierEcranState();
}

class _PortierEcranState extends State<PortierEcran> {
  bool _fini = false;

  static const _messages = {
    'non_lie': 'Aucun compte Canapé n’est lié à cette identité Portier.',
    'refuse': 'Connexion refusée par Portier.',
    'expire': 'La tentative a expiré, recommencez.',
  };

  Future<void> _apres(WebUri? url) async {
    if (_fini || url == null) return;
    final base = Uri.parse(widget.adresse);
    if (url.host != base.host) return;
    final code = url.queryParameters['portier'];
    if (code != null) {
      _fini = true;
      if (mounted) Navigator.of(context).pop(_messages[code] ?? 'Connexion Portier impossible.');
      return;
    }
    if (url.path.startsWith('/api/portier')) return;
    final c = await CookieManager.instance().getCookie(url: url, name: nomCookie);
    if (c == null || '${c.value}'.isEmpty) return;
    _fini = true;
    await widget.api.adopterSession(widget.adresse, '$nomCookie=${c.value}');
    if (mounted) Navigator.of(context).pop(null);
  }

  @override
  Widget build(BuildContext context) {
    final base = widget.adresse.replaceAll(RegExp(r'/+$'), '');
    return Scaffold(
      appBar: AppBar(title: const Text('Connexion Portier')),
      body: SafeArea(
        child: InAppWebView(
          initialUrlRequest: URLRequest(url: WebUri('$base/api/portier/depart')),
          initialSettings: InAppWebViewSettings(incognito: true, transparentBackground: true),
          onLoadStop: (c, url) => _apres(url),
          onUpdateVisitedHistory: (c, url, _) => _apres(url),
        ),
      ),
    );
  }
}
