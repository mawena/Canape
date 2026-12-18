<script lang="ts">
  /**
   * <EtatVide icone="film" titre="Rien à l'affiche pour l'instant." texte="…">{#snippet actions()}<Bouton>…</Bouton>{/snippet}</EtatVide>
   * Bloc centré : icône dans un carré gris, titre en Inter, une phrase, un seul bouton primaire.
   * Fond `--s1`, contour pointillé 1,5 px, rayon 22.
   */
  import type { Snippet } from 'svelte';
  import Icone, { type NomIcone } from './Icone.svelte';

  interface Props {
    titre: string;
    texte?: string;
    icone?: NomIcone;
    actions?: Snippet;
  }
  let { titre, texte, icone = 'film', actions }: Props = $props();
</script>

<div class="vide">
  <span class="icone-vide"><Icone nom={icone} taille={24} /></span>
  <h3>{titre}</h3>
  {#if texte}<p>{texte}</p>{/if}
  {#if actions}<div class="actions">{@render actions()}</div>{/if}
</div>

<style>
  .vide {
    display: grid; justify-items: center; gap: 6px; text-align: center; padding: var(--e-9) var(--e-5); border: 1px dashed var(--bord-vif); border-radius: var(--r-l);
  }
  .icone-vide {
    display: grid; place-items: center; width: 56px; height: 56px; margin-bottom: 6px; color: var(--doux); background: var(--s2); border-radius: var(--r-l);
  }
  h3 { font: 600 1rem / 1.4 var(--titre); letter-spacing: -0.01em; color: var(--texte); text-wrap: balance; }
  p { max-width: 42ch; color: var(--doux); font-size: 0.875rem; }
  .actions { display: flex; gap: var(--e-3); flex-wrap: wrap; justify-content: center; margin-top: var(--e-2); }
</style>
