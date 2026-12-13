<script lang="ts">
  /**
   * Page d'erreur (404, 500…). Connecté : rendue dans le cadre habituel, avec la navigation, et propose l'accueil.
   * Sans session : page publique nue (logo, liens légaux) qui propose la connexion. Le layout ne la redirige jamais.
   */
  import { page } from '$app/state';
  import { session } from '$lib/comptes/session.svelte.ts';
  import { Bouton, Logo } from '$lib/ui/index.ts';
  import PiedLegal from './_legal/PiedLegal.svelte';

  const connecte = $derived(session.utilisateur !== null);
  const introuvable = $derived(page.status === 404);
  const code = $derived(String(page.status || 500));
  const titre = $derived(introuvable ? 'Cette scène a été coupée au montage.' : 'La projection s’est interrompue.');
  const texte = $derived(introuvable
    ? 'La page que tu cherches n’existe pas, ou plus. Le lien est peut-être incomplet ou ancien.'
    : 'Un incident technique empêche d’afficher cette page. Réessaie dans un instant ; si ça continue, préviens l’administrateur.');
  /** Message technique, montré seulement s'il apporte quelque chose (SvelteKit renvoie « Internal Error » par défaut). */
  const detail = $derived.by(() => {
    const m = page.error?.message?.trim();
    return !introuvable && m && !/^(internal error|not found)$/i.test(m) ? m : null;
  });
</script>

<svelte:head>
  <title>{introuvable ? 'Page introuvable' : 'Erreur'} · Canapé</title>
  <meta name="description" content={introuvable ? 'Cette page de Canapé n’existe pas ou plus.' : 'Canapé n’a pas pu afficher cette page.'} />
</svelte:head>

<svelte:element this={connecte ? 'div' : 'main'} id={connecte ? undefined : 'contenu'} tabindex={connecte ? undefined : -1}
  class="erreur" class:nue={!connecte} data-test="page-erreur">
  {#if !connecte}
    <a class="marque" href="/connexion" aria-label="Canapé, aller à la connexion"><Logo taille={40} mot /></a>
  {/if}

  <section class="ecran" aria-labelledby="titre-erreur">
    <p class="code" aria-hidden="true">{code}</p>
    <p class="t-surtitre">{introuvable ? 'Erreur 404 · Page introuvable' : `Erreur ${code}`}</p>
    <h1 id="titre-erreur" class="t-titre1">{titre}</h1>
    <p class="texte">{texte}</p>
    {#if detail}<p class="detail"><span class="vh">Détail technique : </span>{detail}</p>{/if}
    <div class="actions">
      {#if connecte}
        <Bouton href="/" icone="maison">Retour à l’accueil</Bouton>
      {:else}
        <Bouton href="/connexion">Se connecter</Bouton>
      {/if}
      {#if !introuvable}
        <Bouton variante="secondaire" icone="actualiser" onclick={() => location.reload()}>Réessayer</Bouton>
      {/if}
    </div>
  </section>

  {#if !connecte}<PiedLegal regles />{/if}
</svelte:element>

<style>
  .erreur { display: grid; justify-items: center; align-content: center; gap: var(--e-6); padding: var(--e-8) var(--e-4); outline: none; }
  .nue { min-height: 100dvh; align-content: start; padding-top: var(--e-7); background: var(--fond); border-top: 6px solid var(--lampe); }
  .marque { text-decoration: none; }
  .ecran {
    width: min(640px, 100%); display: grid; gap: var(--e-3); text-align: center; justify-items: center;
    border-top: 2px solid var(--filet); padding-top: var(--e-5);
  }
  .nue .ecran { margin-top: var(--e-6); }
  /* Grand numéro d'intertitre : décoratif, le statut est dit en toutes lettres dans le surtitre. */
  .code {
    margin: 0; color: var(--lampe); font: 400 clamp(5rem, 22vw, 9rem) / 0.9 var(--titre); letter-spacing: -0.02em;
    font-variant-numeric: lining-nums tabular-nums;
  }
  h1 { margin: 0; color: var(--texte); max-width: 22ch; text-wrap: balance; }
  .texte { margin: 0; color: var(--doux); font-size: 1.0625rem; line-height: 1.55; max-width: 48ch; text-wrap: pretty; }
  .detail {
    margin: 0; padding: var(--e-2) var(--e-3); max-width: 100%; overflow-wrap: anywhere;
    border: 1px solid var(--bord); border-radius: var(--r-s); color: var(--doux); font-size: 0.875rem;
  }
  .actions { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--e-3); margin-top: var(--e-3); }
  @media (max-width: 640px) {
    .erreur { padding: var(--e-6) var(--e-4); }
    .nue { padding-top: var(--e-5); }
    .nue .ecran { margin-top: var(--e-3); }
    .actions { width: 100%; flex-direction: column; align-items: stretch; }
  }
</style>
