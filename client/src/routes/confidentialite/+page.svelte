<script lang="ts">
  import PageLegale from '../_legal/PageLegale.svelte';
  import Rubrique from '../_legal/Rubrique.svelte';

  const SOMMAIRE = [
    { id: 'responsable', titre: 'Qui est responsable' },
    { id: 'donnees', titre: 'Ce que Canapé enregistre' },
    { id: 'jamais', titre: 'Ce que Canapé n’enregistre jamais' },
    { id: 'tiers', titre: 'Services extérieurs' },
    { id: 'mesure', titre: 'Mesure d’audience' },
    { id: 'cookies', titre: 'Cookies et stockage local' },
    { id: 'durees', titre: 'Durées de conservation' },
    { id: 'securite', titre: 'Sécurité et sauvegardes' },
    { id: 'droits', titre: 'Tes droits' },
  ];
</script>

<svelte:head>
  <title>Confidentialité · Canapé</title>
  <meta name="description" content="Ce que Canapé enregistre, pourquoi, combien de temps, qui d'autre le voit, et comment exercer tes droits sur tes données." />
</svelte:head>

<PageLegale titre="Politique de confidentialité" chapeau="Canapé garde le strict nécessaire pour que tu puisses regarder des films avec tes proches. Voici exactement quoi, pourquoi et pour combien de temps." sommaire={SOMMAIRE}>
  <Rubrique id="responsable" titre="Qui est responsable">
    <p>Le responsable du traitement est <strong>Charles Gamligo</strong> (Mawena), Lomé, Togo, joignable à <a href="mailto:charles.gamligo@mawena.cloud">charles.gamligo@mawena.cloud</a>. Canapé ne vend, ne loue et n'échange aucune donnée, et n'affiche aucune publicité.</p>
  </Rubrique>

  <Rubrique id="donnees" titre="Ce que Canapé enregistre">
    <h3>Ton compte</h3>
    <ul>
      <li>Ton <strong>identifiant</strong> (un pseudo ou une adresse e-mail, à ton choix) et ton <strong>prénom</strong>.</li>
      <li>Ton <strong>mot de passe, haché</strong> avec Argon2id : il n'est jamais stocké en clair et personne ne peut le relire.</li>
      <li>Des réglages du compte : rôle, droits d'envoi, quota, couleur d'avatar (une simple couleur, aucune photo), date de création et de dernière connexion.</li>
    </ul>
    <p class="doux">Base légale : l'exécution du service que tu demandes en créant ton compte.</p>

    <h3>Tes sessions de connexion</h3>
    <p>Pour chaque appareil connecté : une empreinte du jeton de session, les dates de connexion et de dernière activité, le type de navigateur et l'<strong>adresse IP</strong>. Elles servent à te garder connecté et à repérer un accès suspect. Base légale : la sécurité du service (intérêt légitime).</p>

    <h3>Tes films</h3>
    <p>Les fichiers que tu envoies, leur nom d'origine, leur taille, la fiche du film (titre, résumé, genres, affiche), les sous-titres ajoutés, avec qui tu les partages, et, si tu utilises les torrents, le lien ou le fichier <span lang="en">.torrent</span>.</p>

    <h3>Tes séances</h3>
    <ul>
      <li>Les séances que tu organises ou rejoins : titre, date prévue, participants, présence et position de lecture.</li>
      <li>Les <strong>messages du chat</strong> d'une séance : ils sont enregistrés, pour que chacun retrouve la conversation.</li>
      <li>Tes <strong>notes</strong> après un film, tes <strong>envies</strong> et ton <strong>historique</strong> (où tu t'es arrêté dans chaque film).</li>
    </ul>

    <h3>Les notifications</h3>
    <p>Si tu les actives, l'abonnement Web Push de ton navigateur (une adresse technique fournie par le navigateur et ses clés de chiffrement) et un nom d'appareil comme « Firefox sur Linux ». Tu peux les couper à tout moment depuis ton compte ou ton navigateur. Base légale : ton consentement.</p>

    <h3>La connexion par Portier (facultative)</h3>
    <p>Si tu te connectes avec Portier, le service d'identité de Mawena, Canapé reçoit ton identifiant, ton nom d'utilisateur et ton adresse e-mail pour retrouver ton compte. Ces informations ne sont pas enregistrées : seule la date de dernière connexion est mise à jour.</p>

    <h3>Les journaux du serveur</h3>
    <p>Comme tout site, le serveur note chaque requête (date, adresse demandée, <strong>adresse IP</strong>) pour diagnostiquer les pannes et se défendre contre les abus. Les cookies et mots de passe n'y figurent jamais. Base légale : intérêt légitime.</p>
  </Rubrique>

  <Rubrique id="jamais" titre="Ce que Canapé n’enregistre jamais">
    <ul>
      <li><strong>Ta caméra et ton micro.</strong> Pendant une séance, l'image et le son passent directement d'un navigateur à l'autre (WebRTC), chiffrés, sans transiter par Canapé quand c'est possible. Rien n'est enregistré, ni sur le serveur ni ailleurs.</li>
      <li>Ta position, tes contacts, ton carnet d'adresses.</li>
      <li>Un profil publicitaire ou un suivi d'un site à l'autre.</li>
    </ul>
  </Rubrique>

  <Rubrique id="tiers" titre="Services extérieurs">
    <ul>
      <li><strong>Serveur STUN</strong> : pour établir l'appel vidéo, ton navigateur demande à un serveur STUN public (par défaut celui de Google) quelle est son adresse publique. Ce serveur voit donc ton <strong>adresse IP</strong>, et rien d'autre : ni l'image, ni le son, ni ton identité.</li>
      <li><strong>The Movie Database (TMDB)</strong> : pour remplir la fiche d'un film, c'est le serveur de Canapé qui interroge TMDB avec le titre et l'année. Ton navigateur ne contacte jamais TMDB ; les affiches sont copiées puis servies par Canapé.</li>
      <li><strong>Service de notifications de ton navigateur</strong> (Google, Mozilla, Apple…) : il transmet les notifications, dont le contenu est chiffré de bout en bout (par exemple « Awa est dans la salle » et le titre de la séance). Elles expirent au bout d'une heure.</li>
      <li><strong>Hébergeurs</strong> : Contabo (serveur) et Hetzner (stockage des films et des sauvegardes), en Allemagne, donc soumis au RGPD. Ils hébergent les données sans y accéder pour leur propre compte.</li>
    </ul>
    <p class="doux">Les polices et les icônes sont servies par Canapé lui-même : aucun CDN ne voit passer tes visites.</p>
  </Rubrique>

  <Rubrique id="mesure" titre="Mesure d’audience">
    <p>Canapé mesure sa fréquentation avec <strong>Umami</strong>, hébergé par Mawena sur <span class="nowrap">stats.mawena.cloud</span>. Cette mesure :</p>
    <ul>
      <li>ne dépose <strong>aucun cookie</strong> et ne t'identifie pas ;</li>
      <li>ne conserve <strong>pas ton adresse IP</strong> ;</li>
      <li>ne relève que des chemins de pages sans identifiant (jamais le nom d'un film, d'une séance ou d'une personne) ;</li>
      <li>s'arrête si ton navigateur envoie le signal <span lang="en">Do Not Track</span>.</li>
    </ul>
    <p>Base légale : intérêt légitime (savoir quelles pages servent et lesquelles améliorer). Les statistiques sont conservées <strong>25 mois au plus</strong>.</p>
  </Rubrique>

  <Rubrique id="cookies" titre="Cookies et stockage local">
    <p>Canapé n'utilise <strong>qu'un seul cookie</strong>, <code>canape_session</code>, indispensable pour rester connecté (30 jours glissants, inaccessible aux scripts). Pendant une connexion par Portier, un second cookie technique de 10 minutes sert à la sécurité de l'échange, puis il est effacé. Comme ils sont strictement nécessaires, <strong>aucun bandeau de consentement n'est affiché</strong> : il n'y a rien à refuser.</p>
    <p>Ton navigateur garde aussi, dans son stockage local, quelques réglages qui ne quittent jamais ton appareil : le thème clair ou sombre, tes préférences de salle et le décalage des sous-titres, les envois à reprendre, et le fait d'avoir déjà vu le guide de démarrage ou la proposition d'installer l'appli. Tu peux les effacer depuis les réglages de ton navigateur.</p>
  </Rubrique>

  <Rubrique id="durees" titre="Durées de conservation">
    <dl class="fiche">
      <dt>Compte, films, séances, chat, notes, envies, historique</dt><dd>Tant que ton compte existe. Une séance supprimée emporte ses messages et ses notes.</dd>
      <dt>Session de connexion</dt><dd>30 jours après ta dernière activité, ou jusqu'à ta déconnexion.</dd>
      <dt>Invitations</dt><dd>7 jours de validité par défaut, puis effacées 30 jours après expiration.</dd>
      <dt>Abonnement aux notifications</dt><dd>Jusqu'à ce que tu les coupes, ou que ton navigateur le révoque.</dd>
      <dt>Limitation des essais de connexion</dt><dd>Quelques minutes, en mémoire seulement.</dd>
      <dt>Journaux du serveur</dt><dd>Quelques semaines, effacés par rotation automatique.</dd>
      <dt>Sauvegardes</dt><dd>30 jours.</dd>
      <dt>Statistiques d'audience</dt><dd>25 mois au plus, anonymes.</dd>
    </dl>
    <p>Quand un compte est supprimé, ses films et leurs fichiers, ses sessions, ses séances, son historique, ses envies, ses notes et ses abonnements sont effacés. Ses messages dans les séances d'autres personnes restent, mais <strong>sans nom</strong> : ils ne sont plus rattachés à personne.</p>
  </Rubrique>

  <Rubrique id="securite" titre="Sécurité et sauvegardes">
    <ul>
      <li>Connexion chiffrée (HTTPS) ; mots de passe hachés avec Argon2id ; cookie de session inaccessible aux scripts.</li>
      <li>Nombre d'essais de connexion et d'inscription limité, pour bloquer les attaques par force brute.</li>
      <li>Une <strong>sauvegarde quotidienne</strong> est faite sur l'espace de stockage Hetzner (Allemagne) et gardée <strong>30 jours</strong>. Une donnée effacée disparaît donc aussi des sauvegardes au plus tard 30 jours après.</li>
    </ul>
  </Rubrique>

  <Rubrique id="droits" titre="Tes droits">
    <p>Tu peux à tout moment demander :</p>
    <ul>
      <li><strong>l'accès</strong> à tes données et une copie ;</li>
      <li>leur <strong>rectification</strong> (ton prénom et ton mot de passe se changent aussi directement dans <a href="/compte">Mon compte</a>) ;</li>
      <li>leur <strong>effacement</strong>, c'est-à-dire la suppression de ton compte ;</li>
      <li>leur <strong>portabilité</strong>, dans un format lisible par une machine ;</li>
      <li>et t'<strong>opposer</strong> à un traitement fondé sur l'intérêt légitime, ou retirer ton consentement aux notifications.</li>
    </ul>
    <p>Écris à <a href="mailto:charles.gamligo@mawena.cloud">charles.gamligo@mawena.cloud</a> depuis une adresse ou avec un détail qui permet de reconnaître ton compte. La réponse arrive sous un mois au plus.</p>
    <p>Si la réponse ne te satisfait pas, tu peux saisir l'<strong>Instance de protection des données à caractère personnel (IDPP)</strong> du Togo, ou l'autorité de protection des données de ton pays (la CNIL en France, par exemple).</p>
  </Rubrique>
</PageLegale>

<style>
  .nowrap { white-space: nowrap; }
</style>
