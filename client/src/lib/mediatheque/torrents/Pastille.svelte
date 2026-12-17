<script lang="ts">
  /** Pastille de caractéristique (langue, résolution, source…). `ton` : couleur réservée aux états. */
  import type { Snippet } from 'svelte';
  interface Props { ton?: 'neutre' | 'ok' | 'alerte' | 'fort'; titre?: string; children?: Snippet }
  let { ton = 'neutre', titre, children }: Props = $props();
</script>

<span class="p {ton}" title={titre}>{@render children?.()}</span>

<style>
  .p { display: inline-flex; align-items: center; min-height: 22px; padding: 0 7px; border-radius: var(--r-s); background: var(--s2); color: var(--doux);
    font: 600 12px/1 var(--texte-police); white-space: nowrap; border: 1px solid transparent; }
  .fort { background: transparent; color: var(--texte); border-color: var(--bord-vif); }
  .ok { background: var(--ok-fond); color: var(--ok); }
  .alerte { background: var(--alerte-fond); color: var(--alerte); }
</style>
