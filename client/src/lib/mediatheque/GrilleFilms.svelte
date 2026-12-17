<script lang="ts">
  import type { EtatEnvie, Film } from '@canape/partage';
  import CarteAffiche from './CarteAffiche.svelte';
  import { regrouperSeries, urlSerie, type Serie } from './series.ts';

  /** `surEnvie` : avec ce rappel, chaque film prêt porte le cœur « J'ai envie de le voir ». */
  let { films, surEnvie }: { films: Film[]; surEnvie?: (e: EtatEnvie) => void } = $props();
  const elements = $derived(regrouperSeries(films));
  const estSerie = (e: Film | Serie): e is Serie => 'episodes' in e;
</script>

<ul class="grille">
  {#each elements as e (estSerie(e) ? e.cle : e.id)}
    <li>
      {#if estSerie(e)}
        <CarteAffiche film={e.representant} href={urlSerie(e)} nbEpisodes={e.episodes.length} />
      {:else}
        <CarteAffiche film={e} {surEnvie} />
      {/if}
    </li>
  {/each}
</ul>

<style>
  .grille { list-style: none; margin: 0; padding: 0; display: grid; gap: 36px 24px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  @media (min-width: 640px) { .grille { grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); } }
</style>
