<script lang="ts">
  /**
   * <ChoixFilmsSaga bind:ouverte saga={…} sagas={…} films={…} surFait={() => …} />
   * Coche les films de la saga, quel que soit leur titre : cocher ajoute, décocher retire. Un film déjà rangé dans une autre saga la quitte.
   */
  import type { Film, SagaManuelle } from '@canape/partage';
  import { ErreurApi } from '$lib/api/client.ts';
  import { Bouton, Champ, Modale, toast } from '$lib/ui/index.ts';
  import { modifierSaga } from './api.ts';
  import { sagaDeChaqueFilm } from './sagas-manuelles.ts';

  interface Props { ouverte: boolean; saga: SagaManuelle; sagas: SagaManuelle[]; films: Film[]; surFait: () => void }
  let { ouverte = $bindable(), saga, sagas, films, surFait }: Props = $props();

  let choisis: string[] = $state([]);
  let filtre = $state('');
  let occupe = $state(false);
  const proposes = $derived(films.filter((f) => f.categorie === 'film' && f.saison == null));
  const dans = $derived(sagaDeChaqueFilm(sagas));
  const visibles = $derived(proposes.filter((f) => !filtre.trim() || f.titre.toLowerCase().includes(filtre.trim().toLowerCase())));

  $effect(() => { if (ouverte) { choisis = [...saga.filmIds]; filtre = ''; } });

  const bascule = (id: string): void => { choisis = choisis.includes(id) ? choisis.filter((x) => x !== id) : [...choisis, id]; };

  async function enregistrer(): Promise<void> {
    occupe = true;
    try { await modifierSaga(saga.id, { filmIds: choisis }); toast.ok('Saga mise à jour.'); ouverte = false; surFait(); }
    catch (e) { toast.erreur(e instanceof ErreurApi ? e.message : 'Enregistrement impossible.'); }
    finally { occupe = false; }
  }
</script>

<Modale bind:ouverte titre={`Films de « ${saga.nom} »`}>
  <Champ libelle="Chercher un film" bind:value={filtre} type="search" data-test="saga-chercher" />
  <ul class="liste" data-test="saga-choix-films">
    {#each visibles as f (f.id)}
      {@const autre = dans.get(f.id)}
      <li>
        <label>
          <input type="checkbox" checked={choisis.includes(f.id)} onchange={() => bascule(f.id)} />
          <span class="nom">{f.titre}{f.annee ? ` (${f.annee})` : ''}</span>
          {#if autre && autre !== saga.id && !choisis.includes(f.id)}<small>déjà dans « {sagas.find((s) => s.id === autre)?.nom} »</small>{/if}
        </label>
      </li>
    {:else}
      <li class="vide">Aucun film ne correspond.</li>
    {/each}
  </ul>
  {#snippet pied()}
    <span class="compte">{choisis.length} film{choisis.length > 1 ? 's' : ''}</span>
    <Bouton variante="discret" onclick={() => { ouverte = false; }}>Annuler</Bouton>
    <Bouton onclick={() => void enregistrer()} disabled={occupe} data-test="saga-films-enregistrer">{occupe ? 'Enregistrement…' : 'Enregistrer'}</Bouton>
  {/snippet}
</Modale>

<style>
  .liste { list-style: none; margin: var(--espace-3, 12px) 0 0; padding: 0; display: grid; gap: 2px; max-height: 50vh; overflow: auto; }
  label { display: flex; align-items: center; gap: 12px; min-height: 44px; padding: 0 8px; border-radius: var(--rayon-s, 4px); cursor: pointer; }
  label:hover { background: var(--s2); }
  input { width: 20px; height: 20px; flex: none; }
  .nom { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  small, .vide { color: var(--discret); }
  .compte { margin-right: auto; color: var(--doux); }
</style>
