<script lang="ts">
  import PageLegale from '../_legal/PageLegale.svelte';
  import Rubrique from '../_legal/Rubrique.svelte';

  const SOMMAIRE = [
    { id: 'editeur', titre: 'Éditeur' },
    { id: 'hebergement', titre: 'Hébergement' },
    { id: 'service', titre: 'Un service privé' },
    { id: 'propriete', titre: 'Propriété intellectuelle' },
    { id: 'logiciel', titre: 'Logiciel libre' },
    { id: 'contact', titre: 'Contact et signalement' },
  ];
</script>

<svelte:head>
  <title>Mentions légales · Canapé</title>
  <meta name="description" content="Qui édite Canapé, où le service est hébergé et où sont rangés les films, propriété intellectuelle et licence du logiciel." />
</svelte:head>

<PageLegale titre="Mentions légales" chapeau="Qui édite Canapé, où il est hébergé et ce que tu peux faire de son contenu." sommaire={SOMMAIRE}>
  <Rubrique id="editeur" titre="Éditeur">
    <p>Canapé est édité par :</p>
    <dl class="fiche">
      <dt>Éditeur</dt><dd>Charles Gamligo, développeur indépendant</dd>
      <dt>Nom commercial</dt><dd>Mawena</dd>
      <dt>Adresse</dt><dd>Lomé, Togo</dd>
      <dt>Directeur de la publication</dt><dd>Charles Gamligo</dd>
      <dt>Courriel</dt><dd><a href="mailto:charles.gamligo@mawena.cloud">charles.gamligo@mawena.cloud</a></dd>
    </dl>
  </Rubrique>

  <Rubrique id="hebergement" titre="Hébergement">
    <p>Canapé tourne sur un serveur privé virtuel (VPS) loué auprès de :</p>
    <dl class="fiche">
      <dt>Société</dt><dd>Contabo GmbH</dd>
      <dt>Adresse</dt><dd>Aschauer Straße 32a, 81549 Munich, Allemagne</dd>
      <dt>Site web</dt><dd><a href="https://contabo.com" rel="noopener noreferrer" target="_blank">contabo.com<span class="vh"> (nouvel onglet)</span></a></dd>
    </dl>
    <p>Les fichiers des films et les sauvegardes sont rangés sur un espace de stockage loué auprès de <strong>Hetzner Online GmbH</strong>, en Allemagne.</p>
    <p class="doux">L'administration du serveur et la mise en ligne du service sont assurées par l'éditeur.</p>
  </Rubrique>

  <Rubrique id="service" titre="Un service privé">
    <p>Canapé sert à regarder des films à plusieurs, chacun chez soi, au même instant. On y entre sur inscription ou sur invitation ; ce n'est ni une plateforme de diffusion publique, ni un catalogue de films.</p>
    <p>Les films sont ajoutés par les personnes inscrites, qui en sont responsables. Les conditions sont détaillées dans les <a href="/cgu">conditions générales d'utilisation</a> et les <a href="/regles">règles d'usage</a>.</p>
  </Rubrique>

  <Rubrique id="propriete" titre="Propriété intellectuelle">
    <p>Le nom et le logo « Canapé », les textes et l'interface du service appartiennent à Charles Gamligo. Toute reproduction substantielle sans autorisation écrite préalable est interdite.</p>
    <p>Les films, sous-titres et images ajoutés par les personnes inscrites restent la propriété de leurs titulaires de droits. Les affiches et fiches descriptives des films proviennent de The Movie Database (TMDB) ; Canapé utilise l'API de TMDB sans être approuvé ni certifié par TMDB.</p>
    <p>Les polices Instrument Serif et Figtree sont distribuées sous licence SIL Open Font License ; les icônes Lucide, sous licence ISC.</p>
  </Rubrique>

  <Rubrique id="logiciel" titre="Logiciel libre">
    <p>Le logiciel Canapé est publié sous <strong>licence MIT</strong> : tu peux l'utiliser, le copier, le modifier et le redistribuer, à condition de conserver la mention de copyright et le texte de la licence. Il est fourni « tel quel », sans garantie.</p>
    <p class="doux">Le code source n'est pas public pour le moment ; tu peux le demander par courriel.</p>
  </Rubrique>

  <Rubrique id="contact" titre="Contact et signalement">
    <p>Pour toute question sur le service, ou pour signaler un contenu qui te paraît illicite ou contraire aux règles : <a href="mailto:charles.gamligo@mawena.cloud">charles.gamligo@mawena.cloud</a>. Les signalements sont traités au plus vite, et un contenu manifestement illicite est retiré.</p>
    <p>Voir aussi la <a href="/confidentialite">politique de confidentialité</a> et les <a href="/cgu">conditions générales d'utilisation</a>.</p>
  </Rubrique>
</PageLegale>
