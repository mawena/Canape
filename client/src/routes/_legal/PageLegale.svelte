<script lang="ts">
  /**
   * <PageLegale titre="Mentions légales" chapeau="…" sommaire={[{ id: 'editeur', titre: 'Éditeur' }]}>…<Rubrique …/></PageLegale>
   * Mise en page commune des pages légales, publiques : fond gris, carte blanche alignée à gauche, surtitre, titre en Inter,
   * chapeau, date, sommaire numéroté, rubriques, puis actions et liens légaux en pied.
   */
  import type { Snippet } from 'svelte';
  import { session } from '$lib/comptes/session.svelte.ts';
  import { Bouton, Logo } from '$lib/ui/index.ts';
  import PiedLegal from './PiedLegal.svelte';

  interface Props {
    titre: string;
    chapeau: string;
    sommaire: Array<{ id: string; titre: string }>;
    children: Snippet;
  }
  let { titre, chapeau, sommaire, children }: Props = $props();

  /** Date de la dernière révision des textes légaux. */
  const MISE_A_JOUR = { iso: '2026-12-13', texte: '13 décembre 2026' };

  $effect(() => { void session.charger().catch(() => undefined); });
</script>

<main id="contenu" tabindex="-1" class="legal" data-test="page-legale">
  <a class="marque" href={session.utilisateur ? '/' : '/connexion'} aria-label={session.utilisateur ? 'Canapé, retour à l’accueil' : 'Canapé, aller à la connexion'}><Logo taille={40} mot /></a>

  <article aria-labelledby="titre-legal">
    <header class="tete">
      <p class="t-surtitre">Informations légales</p>
      <h1 id="titre-legal" class="t-titre1">{titre}</h1>
      <p class="chapeau">{chapeau}</p>
      <p class="date">Mise à jour : <time datetime={MISE_A_JOUR.iso}>{MISE_A_JOUR.texte}</time></p>
    </header>

    <nav class="sommaire" aria-labelledby="titre-sommaire">
      <h2 id="titre-sommaire" class="t-surtitre">Sommaire</h2>
      <ol>
        {#each sommaire as s, i (s.id)}
          <li><a href="#{s.id}"><span class="num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>{s.titre}</a></li>
        {/each}
      </ol>
    </nav>

    <div class="corps">{@render children()}</div>

    <footer class="fin">
      <p class="question">Une question sur cette page ? Écris à <a href="mailto:charles.gamligo@mawena.cloud">charles.gamligo@mawena.cloud</a>.</p>
      <div class="actions">
        {#if session.utilisateur}
          <Bouton href="/" icone="fleche-gauche">Retour à Canapé</Bouton>
        {:else}
          <Bouton href="/connexion">Se connecter</Bouton>
          {#if session.inscriptionOuverte}<Bouton href="/inscription" variante="secondaire">Créer un compte</Bouton>{/if}
        {/if}
      </div>
    </footer>
  </article>

  <PiedLegal regles />
</main>

<style>
  .legal {
    min-height: 100dvh; display: grid; align-content: start; justify-items: start; gap: var(--e-6);
    padding: var(--e-7) var(--e-4) var(--e-6); background: var(--fond); outline: none;
  }
  .marque { text-decoration: none; }
  article {
    width: min(860px, 100%); display: grid; gap: var(--e-7);
    background: var(--s1); border: 1px solid var(--bord); border-radius: var(--r-l); padding: clamp(var(--e-5), 5vw, var(--e-9));
  }
  .tete { display: grid; gap: var(--e-3); }
  .tete h1 { color: var(--texte); }
  .chapeau { color: var(--doux); font-size: 1.125rem; line-height: 1.5; max-width: 65ch; margin: 0; }
  .date { margin: 0; color: var(--discret); font-size: 0.875rem; }

  .sommaire { border-top: 1px solid var(--bord); padding-top: var(--e-4); }
  .sommaire h2 { margin: 0 0 var(--e-2); }
  .sommaire ol { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr)); gap: 0 var(--e-5); }
  .sommaire a {
    display: flex; align-items: baseline; gap: var(--e-3); min-height: 44px; padding: var(--e-2) 0;
    color: var(--texte); text-decoration: none; border-bottom: 1px solid var(--bord); line-height: 1.35;
  }
  .sommaire a:hover { background: var(--s2); }
  .sommaire a:focus-visible { outline: 2px solid var(--lampe); outline-offset: 2px; border-radius: var(--r-s); }
  .num { flex: none; color: var(--discret); font: 500 0.75rem / 1 var(--mono); font-variant-numeric: tabular-nums; }

  .corps { display: grid; gap: var(--e-8); counter-reset: rubrique; }

  .fin { display: grid; gap: var(--e-4); border-top: 1px solid var(--bord); padding-top: var(--e-5); }
  .question { margin: 0; color: var(--doux); }
  .question a { font-weight: 600; overflow-wrap: anywhere; }
  .actions { display: flex; flex-wrap: wrap; gap: var(--e-3); }

  @media (max-width: 640px) {
    .legal { padding-top: var(--e-5); gap: var(--e-5); }
    article { border-radius: var(--r-m); gap: var(--e-6); }
    .corps { gap: var(--e-7); }
  }
</style>
