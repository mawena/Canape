<script lang="ts">
  /**
   * <Rubrique id="editeur" titre="Éditeur">…</Rubrique> : une rubrique numérotée d'une page légale (01, 02…).
   * La numérotation suit l'ordre d'apparition (compteur CSS) ; `id` sert d'ancre au sommaire.
   * Contenu stylé : paragraphes, listes, `<dl class="fiche">` (libellé / valeur), `<h3>`.
   */
  import type { Snippet } from 'svelte';

  interface Props { id: string; titre: string; children: Snippet }
  let { id, titre, children }: Props = $props();
</script>

<section {id} class="rubrique-legale" aria-labelledby="{id}-titre">
  <h2 id="{id}-titre">{titre}</h2>
  <div class="contenu">{@render children()}</div>
</section>

<style>
  section { display: grid; gap: var(--e-4); scroll-margin-top: var(--e-6); }
  h2 {
    display: grid; gap: var(--e-2); counter-increment: rubrique;
    font: 650 clamp(1.25rem, 3vw, 1.5rem) / 1.25 var(--titre); letter-spacing: -0.02em; color: var(--texte);
  }
  h2::before {
    content: counter(rubrique, decimal-leading-zero); color: var(--discret);
    font: 500 0.75rem / 1 var(--mono); font-variant-numeric: tabular-nums;
  }
  .contenu { display: grid; gap: var(--e-3); line-height: 1.6; max-width: 75ch; }
  .contenu :global(p), .contenu :global(ul), .contenu :global(ol), .contenu :global(dl) { margin: 0; }
  .contenu :global(ul), .contenu :global(ol) { padding-left: 1.25em; display: grid; gap: var(--e-2); }
  .contenu :global(li::marker) { color: var(--discret); }
  .contenu :global(h3) { margin: var(--e-3) 0 0; font: 600 1.0625rem / 1.3 var(--titre); letter-spacing: -0.01em; }
  .contenu :global(a) { overflow-wrap: anywhere; }
  .contenu :global(.doux) { color: var(--doux); }
  .contenu :global(.fiche) {
    display: grid; grid-template-columns: minmax(9rem, max-content) 1fr; border-top: 1px solid var(--bord);
  }
  .contenu :global(.fiche dt), .contenu :global(.fiche dd) { margin: 0; padding: var(--e-3) 0; border-bottom: 1px solid var(--bord); }
  .contenu :global(.fiche dt) { color: var(--doux); font-size: 0.875rem; font-weight: 600; padding-right: var(--e-4); }
  .contenu :global(.fiche dd) { overflow-wrap: anywhere; }
  @media (max-width: 520px) {
    .contenu :global(.fiche) { grid-template-columns: 1fr; }
    .contenu :global(.fiche dt) { border-bottom: 0; padding-bottom: 0; }
    .contenu :global(.fiche dd) { padding-top: var(--e-1); }
  }
</style>
