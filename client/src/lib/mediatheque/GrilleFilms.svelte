<script lang="ts">
  import type { EtatEnvie, Film, SagaManuelle } from '@canape/partage';
  import { modifierSaga } from './api.ts';
  import { filmVide, idsFilmsSaga, representantSaga, sagaDeChaqueFilm, sousSagas, urlSagaManuelle, descendantes } from './sagas-manuelles.ts';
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
    /** Sagas manuelles : leurs cartes (celles de `niveau`) passent avant les films, et les films rangés dans une autre saga sont masqués. `tousLesFilms` sert aux affiches et au menu. */
    sagasManuelles?: SagaManuelle[];
    niveau?: string | null;
    tousLesFilms?: Film[];
    /** Cartes 16/9 (clips). */
    paysage?: boolean;
  }
  let { films, surEnvie, selection, surBascule, sagas = true, sagasManuelles, niveau = null, tousLesFilms, paysage = false }: Props = $props();
  const rangement = $derived(sagasManuelles ? sagaDeChaqueFilm(sagasManuelles) : null);
  const visibles = $derived(rangement ? films.filter((f) => (rangement.get(f.id) ?? null) === niveau) : films);
  const elements = $derived(regrouperSeries(visibles, sagas));
  const cartesSagas = $derived(sagasManuelles ? sousSagas(sagasManuelles, niveau) : []);
  const catalogue = $derived(tousLesFilms ?? films);
  const filmsDeSaga = (s: SagaManuelle): Film[] => { const ids = new Set(idsFilmsSaga(sagasManuelles ?? [], s.id)); return catalogue.filter((f) => ids.has(f.id)); };
  type Element = Film | Serie | Saga;
  const estSerie = (e: Element): e is Serie => 'episodes' in e;
  const estSaga = (e: Element): e is Saga => 'saga' in e;
  const filmsDe = (e: Element): Film[] => (estSerie(e) ? e.episodes : estSaga(e) ? e.films : [e]);
  const coche = (e: Element): boolean => !!selection && filmsDe(e).every((f) => selection.has(f.id));
</script>

<ul class="grille" class:paysage>
  {#each cartesSagas as s (s.id)}
    {@const groupe = filmsDeSaga(s)}
    <li>
      <CarteAffiche {paysage} film={representantSaga(sagasManuelles ?? [], s.id, catalogue) ?? filmVide(s.nom)} href={urlSagaManuelle(s.id)} nbFilms={groupe.length} sousSagas={descendantes(sagasManuelles ?? [], s.id).length} {groupe} nom={s.nom}
        sagaManuelle={{ id: s.id, nom: s.nom }} renommer={{ libelle: 'la saga', nom: s.nom, appliquer: async (n) => { await modifierSaga(s.id, { nom: n }); } }} />
    </li>
  {/each}
  {#each elements as e (estSerie(e) || estSaga(e) ? e.cle : e.id)}
    <li class:coche={coche(e)}>
      {#if selection}
        <button type="button" class="cache" aria-pressed={coche(e)} data-test="selection-carte"
          aria-label={`${coche(e) ? 'Décocher' : 'Cocher'} ${estSerie(e) || estSaga(e) ? e.representant.titre : e.titre}`} onclick={() => surBascule?.(filmsDe(e))}>
          <span class="case" aria-hidden="true">{coche(e) ? '✓' : ''}</span>
        </button>
      {/if}
      {#if estSerie(e)}
        <CarteAffiche {paysage} film={e.representant} href={urlSerie(e)} nbEpisodes={e.episodes.length} groupe={e.episodes} renommer={{ libelle: 'la série', nom: e.titre, appliquer: (n) => renommerSerie(e.episodes, n) }} />
      {:else if estSaga(e)}
        <CarteAffiche {paysage} film={e.representant} href={urlSaga(e)} nbFilms={e.films.length} groupe={e.films} nom={nomSaga(e.films)} renommer={{ libelle: 'la saga', nom: nomSaga(e.films), appliquer: (n) => renommerSaga(e.films, nomSaga(e.films), n) }} />
      {:else}
        <CarteAffiche {paysage} film={e} {surEnvie} />
      {/if}
    </li>
  {/each}
</ul>

<style>
  li { position: relative; }
  .cache { position: absolute; inset: 0; z-index: 5; border: 0; background: transparent; cursor: pointer; border-radius: var(--r-affiche); padding: 0; }
  .case { position: absolute; top: 8px; left: 8px; width: 28px; height: 28px; display: grid; place-items: center; border-radius: 50%; border: 2px solid #fff; background: rgba(20, 18, 16, 0.55); color: #fff; font-weight: 700; }
  li.coche .case { background: #fff; border-color: #fff; color: #18181b; }
  li.coche { outline: 2px solid var(--texte); outline-offset: 4px; border-radius: var(--r-affiche); }
  .cache:focus-visible { outline: 2px solid var(--texte); outline-offset: 3px; }
  .grille { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--e-6) var(--gap-affiches); grid-template-columns: repeat(auto-fill, minmax(var(--w-affiche), 1fr)); }
  .grille.paysage { grid-template-columns: repeat(auto-fill, minmax(min(100%, calc(var(--w-affiche) * 1.5)), 1fr)); }
</style>
