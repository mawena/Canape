import 'package:flutter/material.dart';

import '../api_donnees.dart';
import '../formats.dart';
import '../session.dart';
import '../ui.dart';
import 'admin.dart';
import 'historique.dart';
import 'notifications.dart';
import 'playlists.dart';
import 'telechargements.dart';

const couleursAvatar = ['#8e2433', '#c0602d', '#e9b872', '#7fc98a', '#4f9d9a', '#5b7fc4', '#8a6cc4', '#c46c9d'];

class CompteEcran extends StatefulWidget {
  const CompteEcran({super.key, required this.session});
  final Session session;

  @override
  State<CompteEcran> createState() => _CompteEcranState();
}

class _CompteEcranState extends State<CompteEcran> {
  Future<void> _profil() async {
    final s = widget.session;
    final prenom = TextEditingController(text: s.compte.prenom);
    String? couleur = s.compte.couleur;
    final ok = await showDialog<bool>(
      context: context,
      builder: (d) => StatefulBuilder(
        builder: (d, maj) => AlertDialog(
          title: const Text('Profil'),
          content: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            TextField(controller: prenom, decoration: const InputDecoration(labelText: 'Prénom')),
            const SizedBox(height: 16),
            Wrap(spacing: 10, runSpacing: 10, children: [
              for (final c in couleursAvatar)
                Semantics(
                  button: true,
                  selected: couleur == c,
                  label: 'Couleur $c',
                  child: GestureDetector(
                    onTap: () => maj(() => couleur = c),
                    child: Container(
                      width: 36,
                      height: 36,
                      decoration: BoxDecoration(
                        color: Avatar.lireCouleur(c),
                        shape: BoxShape.circle,
                        border: Border.all(width: 3, color: couleur == c ? Theme.of(d).colorScheme.onSurface : Colors.transparent),
                      ),
                    ),
                  ),
                ),
            ]),
          ]),
          actions: [
            TextButton(onPressed: () => Navigator.pop(d, false), child: const Text('Annuler')),
            TextButton(onPressed: () => Navigator.pop(d, true), child: const Text('Enregistrer')),
          ],
        ),
      ),
    );
    if (ok != true || !mounted) return;
    if (await faire(context, () => s.api.modifierCompte(prenom: prenom.text.trim(), couleur: couleur), succes: 'Profil enregistré.')) {
      final c = await s.api.compte();
      if (mounted) setState(() => s.compte = c);
    }
  }

  Future<void> _mdp() async {
    final ancien = TextEditingController();
    final nouveau = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (d) => AlertDialog(
        title: const Text('Mot de passe'),
        content: Column(mainAxisSize: MainAxisSize.min, children: [
          TextField(controller: ancien, obscureText: true, decoration: const InputDecoration(labelText: 'Mot de passe actuel')),
          const SizedBox(height: 8),
          TextField(controller: nouveau, obscureText: true, decoration: const InputDecoration(labelText: 'Nouveau (8 caractères minimum)')),
        ]),
        actions: [
          TextButton(onPressed: () => Navigator.pop(d, false), child: const Text('Annuler')),
          TextButton(onPressed: () => Navigator.pop(d, true), child: const Text('Changer')),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    if (nouveau.text.length < 8) {
      annoncer(context, 'Le nouveau mot de passe doit faire 8 caractères au moins.', erreur: true);
      return;
    }
    await faire(context, () => widget.session.api.modifierCompte(ancienMdp: ancien.text, nouveauMdp: nouveau.text), succes: 'Mot de passe changé.');
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.session;
    final c = s.compte;
    final t = Theme.of(context);
    Widget entree(IconData i, String titre, Widget Function() ecran) => ListTile(
          leading: Icon(i),
          title: Text(titre),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => ouvrir(context, ecran()),
        );
    return Scaffold(
      appBar: AppBar(title: const Text('Compte')),
      body: ListView(padding: const EdgeInsets.only(bottom: 24), children: [
        Carte(
          surTap: _profil,
          child: Row(children: [
            Avatar(prenom: c.prenom, couleur: c.couleur, taille: 52),
            const SizedBox(width: 14),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(c.prenom, style: t.textTheme.titleMedium),
                Text('${c.identifiant} · ${s.admin ? 'administrateur' : 'membre'}', style: TextStyle(color: t.colorScheme.secondary, fontSize: 12)),
                if (c.quotaOctets != null) Text('${formaterOctets(c.octetsUtilises.toDouble())} sur ${formaterOctets(c.quotaOctets!.toDouble())}', style: TextStyle(color: t.colorScheme.secondary, fontSize: 12)),
              ]),
            ),
            const Icon(Icons.edit_outlined, size: 18),
          ]),
        ),
        const EnTete('Activité'),
        entree(Icons.notifications_none, 'Notifications', () => NotificationsEcran(session: s)),
        entree(Icons.history, 'Historique', () => HistoriqueEcran(session: s)),
        entree(Icons.queue_music, 'Playlists', () => PlaylistsEcran(session: s)),
        entree(Icons.download_outlined, 'Téléchargements', () => TelechargementsEcran(session: s)),
        if (s.admin) ...[
          const EnTete('Administration'),
          entree(Icons.admin_panel_settings_outlined, 'Administration', () => AdminEcran(session: s)),
        ],
        const EnTete('Sécurité'),
        ListTile(leading: const Icon(Icons.key_outlined), title: const Text('Changer le mot de passe'), onTap: _mdp),
        ListTile(
          leading: const Icon(Icons.logout),
          title: const Text('Se déconnecter'),
          onTap: () async {
            if (await confirmer(context, 'Se déconnecter ?', 'Vous devrez saisir à nouveau votre mot de passe.', bouton: 'Se déconnecter')) {
              await s.deconnecter();
            }
          },
        ),
      ]),
    );
  }
}
