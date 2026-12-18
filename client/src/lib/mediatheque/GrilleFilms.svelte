<script lang="ts">
  import type { EtatEnvie, Film } from '@canape/partage';
  import CarteAffiche from './CarteAffiche.svelte';
  import { renommerSaga, renommerSerie } from './renommer.ts';
  import { nomSaga, regrouperSeries, urlSaga, urlSerie, type Saga, type Serie } from './series.ts';

  /** `surEnvie` : avec ce rappel, chaque film prêt porte le cœur « J'ai envie de le voir ». */
  interface Props {
    films: Film[];
    surEnvie?: (e: EtatEnvie) => void;
    /** Mode sélection : films cochés (une série coche tous ses épisodes) et rappel avec les films d'une carte à basculer. */
    selection?: Set<string>;
    surBascule?: (films: Film[]) => void;
    /** Regrouper les films d'une même saga en une carte (faux dans la page d'une saga). */
    sagas?: boolean;
  }
  let { films, surEnvie, selection, surBascule, sagas = true }: Props = $props();
  const elements = $derived(regrouperSeries(films, sagas));
  type Element = Film | Serie | Saga;
  const estSerie = (e: Element): e is Serie => 'episodes' in e;
  const estSaga = (e: Element): e is Saga => 'saga' in e;
  const filmsDe = (e: Element): Film[] => (estSerie(e) ? e.episodes : estSaga(e) ? e.films : [e]);
  const coche = (e: Element): boolean => !!selection && filmsDe(e).every((f) => selection.has(f.id));
</script>

<ul class="grille">
  {#each elements as e (estSerie(e) || estSaga(e) ? e.cle : e.id)}
    <li class:coche={coche(e)}>
      {#if selection}
        <button type="button" class="cache" aria-pressed={coche(e)} data-test="selection-carte"
          aria-label={`${coche(e) ? 'Décocher' : 'Cocher'} ${estSerie(e) || estSaga(e) ? e.representant.titre : e.titre}`} onclick={() => surBascule?.(filmsDe(e))}>
          <span class="case" aria-hidden="true">{coche(e) ? '✓' : ''}</span>
        </button>
      {/if}
      {#if estSerie(e)}
        <CarteAffiche film={e.representant} href={urlSerie(e)} nbEpisodes={e.episodes.length} groupe={e.episodes} renommer={{ libelle: 'la série', nom: e.titre, appliquer: (n) => renommerSerie(e.episodes, n) }} />
      {:else if estSaga(e)}
        <CarteAffiche film={e.representant} href={urlSaga(e)} nbFilms={e.films.length} groupe={e.films} nom={nomSaga(e.films)} renommer={{ libelle: 'la saga', nom: nomSaga(e.films), appliquer: (n) => renommerSaga(e.films, nomSaga(e.films), n) }} />
      {:else}
        <CarteAffiche film={e} {surEnvie} />
      {/if}
    </li>
  {/each}
</ul>

<style>
  li { position: relative; }
  .cache { position: absolute; inset: 0; z-index: 5; border: 0; background: transparent; cursor: pointer; border-radius: var(--r-affiche); padding: 0; }
  .case { position: absolute; top: 8px; left: 8px; width: 28px; height: 28px; display: grid; place-items: center; border-radius: 50%; border: 2px solid #fff; background: rgba(20, 18, 16, 0.55); color: #fff; font-weight: 700; }
  li.coche .case { background: var(--lampe); border-color: var(--lampe); }
  li.coche { outline: 3px solid var(--lampe); outline-offset: 4px; border-radius: var(--r-affiche); }
  .cache:focus-visible { outline: 3px solid var(--lampe); outline-offset: 3px; }
  .grille { list-style: none; margin: 0; padding: 0; display: grid; gap: 36px 24px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  @media (min-width: 640px) { .grille { grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); } }
</style>
