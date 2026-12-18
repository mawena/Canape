import 'package:flutter/material.dart';

import '../api_donnees.dart';
import '../formats.dart';
import '../session.dart';
import '../ui.dart';

class AdminEcran extends StatelessWidget {
  const AdminEcran({super.key, required this.session});
  final Session session;

  @override
  Widget build(BuildContext context) {
    return DefaultTabController(
      length: 3,
      child: Scaffold(
        appBar: AppBar(
          title: const Text('Administration'),
          bottom: const TabBar(tabs: [Tab(text: 'Membres'), Tab(text: 'Invitations'), Tab(text: 'Stockage')]),
        ),
        body: TabBarView(children: [_Membres(session: session), _Invitations(session: session), _Stockage(session: session)]),
      ),
    );
  }
}

class _Membres extends StatelessWidget {
  const _Membres({required this.session});
  final Session session;

  @override
  Widget build(BuildContext context) {
    return Chargeur<List<Map<String, dynamic>>>(
      charger: session.api.adminUtilisateurs,
      construire: (context, l, actualiser) {
        if (l.isEmpty) return ListView(children: const [EtatVide(icone: Icons.group_outlined, titre: 'Aucun membre', texte: '')]);
        final t = Theme.of(context);
        return ListView(children: [
          for (final u in l)
            ListTile(
              leading: Avatar(prenom: '${u['prenom'] ?? ''}', couleur: u['couleur'] as String?),
              title: Text('${u['prenom'] ?? ''}'),
              subtitle: Text(
                '${u['role'] == 'admin' ? 'Administrateur' : 'Membre'} · ${formaterOctets((u['octetsUtilises'] as num?) ?? 0)}${u['actif'] == false ? ' · désactivé' : ''}',
                style: TextStyle(color: t.colorScheme.secondary, fontSize: 12),
              ),
              trailing: u['id'] == session.compte.id
                  ? null
                  : PopupMenuButton<String>(
                      onSelected: (a) async {
                        final id = (u['id'] as num).toInt();
                        if (a == 'actif') {
                          if (await faire(context, () => session.api.adminModifier(id, {'actif': u['actif'] == false}))) actualiser();
                        } else if (a == 'role') {
                          if (await faire(context, () => session.api.adminModifier(id, {'role': u['role'] == 'admin' ? 'viewer' : 'admin'}))) actualiser();
                        } else if (a == 'torrent') {
                          if (await faire(context, () => session.api.adminModifier(id, {'peutTorrent': u['peutTorrent'] != true}))) actualiser();
                        } else {
                          try {
                            final lien = await session.api.adminReinitialiser(id);
                            if (context.mounted) await copier(context, lien, 'Lien de réinitialisation copié.');
                          } catch (e) {
                            if (context.mounted) annoncer(context, messageErreur(e), erreur: true);
                          }
                        }
                      },
                      itemBuilder: (_) => [
                        PopupMenuItem(value: 'actif', child: Text(u['actif'] == false ? 'Réactiver' : 'Désactiver')),
                        PopupMenuItem(value: 'role', child: Text(u['role'] == 'admin' ? 'Retirer admin' : 'Passer administrateur')),
                        PopupMenuItem(value: 'torrent', child: Text(u['peutTorrent'] == true ? 'Retirer les téléchargements' : 'Autoriser les téléchargements')),
                        const PopupMenuItem(value: 'reinit', child: Text('Lien de réinitialisation')),
                      ],
                    ),
            ),
        ]);
      },
    );
  }
}

class _Invitations extends StatelessWidget {
  const _Invitations({required this.session});
  final Session session;

  @override
  Widget build(BuildContext context) {
    return Chargeur<List<Map<String, dynamic>>>(
      charger: session.api.adminInvitations,
      construire: (context, l, actualiser) => Stack(children: [
        l.isEmpty
            ? ListView(children: const [EtatVide(icone: Icons.mail_outline, titre: 'Aucune invitation', texte: 'Créez un lien pour inviter quelqu’un.')])
            : ListView(padding: const EdgeInsets.only(bottom: 88), children: [
                for (final i in l)
                  ListTile(
                    title: Text('${i['prenomSuggere'] ?? 'Invitation'} · ${i['role'] == 'admin' ? 'administrateur' : 'membre'}'),
                    subtitle: Text(i['utiliseeLe'] != null ? 'Utilisée' : 'Expire ${i['expireLe'] ?? ''}'),
                    trailing: IconButton(
                      tooltip: 'Supprimer',
                      icon: const Icon(Icons.delete_outline),
                      onPressed: () async {
                        if (await faire(context, () => session.api.adminSupprimerInvitation(i['id']), succes: 'Invitation supprimée.')) actualiser();
                      },
                    ),
                  ),
              ]),
        Positioned(
          right: 16,
          bottom: 16,
          child: FloatingActionButton.extended(
            onPressed: () async {
              try {
                final lien = await session.api.adminCreerInvitation();
                if (context.mounted) await copier(context, lien, 'Lien d’invitation copié.');
                actualiser();
              } catch (e) {
                if (context.mounted) annoncer(context, messageErreur(e), erreur: true);
              }
            },
            icon: const Icon(Icons.add_link),
            label: const Text('Inviter'),
          ),
        ),
      ]),
    );
  }
}

class _Stockage extends StatelessWidget {
  const _Stockage({required this.session});
  final Session session;

  @override
  Widget build(BuildContext context) {
    return Chargeur<Map<String, dynamic>>(
      charger: session.api.adminStockage,
      construire: (context, s, actualiser) {
        final t = Theme.of(context);
        final d = (s['disque'] as Map?) ?? const {};
        final total = (d['total'] as num?)?.toDouble() ?? 0;
        final libre = (d['libre'] as num?)?.toDouble() ?? 0;
        final par = ((s['parUtilisateur'] as List?) ?? const []).cast<Map<String, dynamic>>();
        return ListView(physics: const AlwaysScrollableScrollPhysics(), children: [
          Carte(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('Disque', style: t.textTheme.titleSmall),
              const SizedBox(height: 8),
              Avancement(total > 0 ? (total - libre) / total : 0),
              const SizedBox(height: 6),
              Text('${formaterOctets(libre)} libres sur ${formaterOctets(total)}', style: TextStyle(color: t.colorScheme.secondary, fontSize: 12)),
              const SizedBox(height: 6),
              Text('Films : ${formaterOctets((s['films'] as num?) ?? 0)} · Cache : ${formaterOctets((s['cache'] as num?) ?? 0)}', style: TextStyle(color: t.colorScheme.secondary, fontSize: 12)),
            ]),
          ),
          const EnTete('Par membre'),
          for (final u in par)
            ListTile(
              title: Text('${u['prenom']}'),
              subtitle: (u['quotaOctets'] as num?) == null ? null : Padding(padding: const EdgeInsets.only(top: 4), child: Avancement(((u['octets'] as num?) ?? 0) / (u['quotaOctets'] as num))),
              trailing: Text(formaterOctets((u['octets'] as num?) ?? 0)),
            ),
        ]);
      },
    );
  }
}
