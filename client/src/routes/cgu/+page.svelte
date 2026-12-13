<script lang="ts">
  import PageLegale from '../_legal/PageLegale.svelte';
  import Rubrique from '../_legal/Rubrique.svelte';

  const SOMMAIRE = [
    { id: 'objet', titre: 'Objet' },
    { id: 'acces', titre: 'Accès au service' },
    { id: 'compte', titre: 'Ton compte et sa sécurité' },
    { id: 'contenus', titre: 'Les contenus que tu envoies' },
    { id: 'regles', titre: 'Règles d’usage' },
    { id: 'suspension', titre: 'Suspension et suppression' },
    { id: 'disponibilite', titre: 'Disponibilité' },
    { id: 'responsabilite', titre: 'Responsabilité' },
    { id: 'modification', titre: 'Modification des conditions' },
    { id: 'droit', titre: 'Droit applicable et contact' },
  ];
</script>

<svelte:head>
  <title>Conditions générales d'utilisation · Canapé</title>
  <meta name="description" content="Les conditions d'utilisation de Canapé : accès sur inscription ou invitation, ton compte, les films que tu envoies, les règles, la disponibilité et le droit applicable." />
</svelte:head>

<PageLegale titre="Conditions générales d'utilisation" chapeau="Le contrat entre toi et Canapé, en clair. En créant un compte, tu les acceptes." sommaire={SOMMAIRE}>
  <Rubrique id="objet" titre="Objet">
    <p>Canapé est un service privé qui permet de regarder un film à plusieurs, chacun chez soi, au même instant, avec le chat et la vidéo pour se voir et réagir. Ces conditions encadrent son utilisation. Le service est édité par Charles Gamligo (voir les <a href="/mentions-legales">mentions légales</a>) et il est gratuit.</p>
  </Rubrique>

  <Rubrique id="acces" titre="Accès au service">
    <ul>
      <li>On entre dans Canapé <strong>sur inscription</strong>, quand elle est ouverte, ou <strong>sur invitation</strong> d'une personne déjà inscrite ou de l'administrateur.</li>
      <li>Un compte est personnel : une personne, un compte.</li>
      <li>L'administrateur peut fermer les inscriptions ou refuser un accès, notamment pour garder le service à taille humaine.</li>
    </ul>
  </Rubrique>

  <Rubrique id="compte" titre="Ton compte et sa sécurité">
    <ul>
      <li>Tu choisis un identifiant et un mot de passe solide, que tu ne partages avec personne.</li>
      <li>Tu es responsable de ce qui se fait depuis ton compte. Si tu penses qu'il a été utilisé par quelqu'un d'autre, change ton mot de passe dans <a href="/compte">Mon compte</a> et préviens l'administrateur.</li>
      <li>Les liens d'invitation et de séance sont confidentiels : ne les transmets qu'aux personnes que tu veux vraiment faire entrer.</li>
    </ul>
  </Rubrique>

  <Rubrique id="contenus" titre="Les contenus que tu envoies">
    <p>Tu peux ajouter des films, des sous-titres, des messages et des notes. Pour chacun :</p>
    <ul>
      <li><strong>Tu es seul responsable des droits</strong> : tu n'envoies que des fichiers que tu as le droit de détenir et de partager avec les personnes choisies (copie personnelle d'un film acheté, œuvre libre de droits, création personnelle…).</li>
      <li>Tes films sont privés par défaut : seuls toi, les personnes ou les inscrits avec qui tu les partages, et les participants de tes séances les voient. Canapé ne les diffuse jamais au public.</li>
      <li>Tu gardes tous tes droits sur tes contenus ; tu autorises seulement Canapé à les stocker, les convertir et les diffuser aux personnes que tu as choisies, le temps nécessaire au service.</li>
      <li>Un contenu illicite ou signalé à juste titre peut être retiré sans préavis.</li>
    </ul>
  </Rubrique>

  <Rubrique id="regles" titre="Règles d’usage">
    <p>En résumé :</p>
    <ul>
      <li>un petit salon entre proches, pas une vidéothèque publique ;</li>
      <li>seulement des films que tu as le droit de montrer, et rien d'illégal ;</li>
      <li>du respect pour les autres, dans le chat comme pendant les appels ;</li>
      <li>tes films restent privés tant que tu ne les partages pas ;</li>
      <li>chaque compte a un quota de stockage.</li>
    </ul>
    <p>Les règles complètes sont sur la page <a href="/regles">Règles d'usage</a> ; elles font partie de ces conditions.</p>
  </Rubrique>

  <Rubrique id="suspension" titre="Suspension et suppression">
    <ul>
      <li>En cas de manquement à ces conditions ou aux règles, l'administrateur peut retirer un contenu, limiter les droits d'envoi, suspendre ou supprimer le compte, si possible après un avertissement.</li>
      <li>Tu peux demander la suppression de ton compte à tout moment, par courriel. Ce que cela efface est décrit dans la <a href="/confidentialite">politique de confidentialité</a>.</li>
    </ul>
  </Rubrique>

  <Rubrique id="disponibilite" titre="Disponibilité">
    <p>Canapé est un service gratuit, tenu par une seule personne. Il est fourni <strong>sans garantie</strong> de disponibilité ni de conservation : il peut être interrompu pour maintenance, connaître des pannes, évoluer ou s'arrêter. Garde toujours ta propre copie des fichiers auxquels tu tiens.</p>
  </Rubrique>

  <Rubrique id="responsabilite" titre="Responsabilité">
    <ul>
      <li>L'éditeur fait de son mieux pour que le service fonctionne bien et en sécurité, mais ne peut être tenu responsable d'une interruption, d'une perte de données ou d'un dommage indirect.</li>
      <li>L'éditeur n'est pas responsable des contenus envoyés ni des propos tenus par les personnes inscrites ; il agit promptement pour retirer un contenu manifestement illicite dès qu'il en est informé.</li>
      <li>La qualité des séances dépend aussi de ta connexion et de ton appareil.</li>
    </ul>
  </Rubrique>

  <Rubrique id="modification" titre="Modification des conditions">
    <p>Ces conditions peuvent évoluer avec le service. La date de mise à jour figure en haut de la page ; en cas de changement important, tu en seras prévenu dans Canapé. Continuer à utiliser le service après ce changement vaut acceptation.</p>
  </Rubrique>

  <Rubrique id="droit" titre="Droit applicable et contact">
    <p>Ces conditions sont régies par le <strong>droit togolais</strong>. En cas de désaccord, on cherche d'abord une solution amiable ; à défaut, les tribunaux de Lomé sont compétents, sans préjudice des règles protectrices de ton pays de résidence.</p>
    <p>Une question, un signalement : <a href="mailto:charles.gamligo@mawena.cloud">charles.gamligo@mawena.cloud</a>.</p>
  </Rubrique>
</PageLegale>
