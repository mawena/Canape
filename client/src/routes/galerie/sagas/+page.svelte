<script lang="ts">
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import type { Film, SagaManuelle } from '@canape/partage';
  import { ErreurApi } from '$lib/api/client.ts';
  import { listerFilms, listerSagas, supprimerSaga } from '$lib/mediatheque/api.ts';
  import ChoixFilmsSaga from '$lib/mediatheque/ChoixFilmsSaga.svelte';
  import GrilleFilms from '$lib/mediatheque/GrilleFilms.svelte';
  import ModaleSaga from '$lib/mediatheque/ModaleSaga.svelte';
  import { EVENEMENT_CATALOGUE } from '$lib/mediatheque/menu-contextuel.svelte.ts';
  import { chemin, descendantes, idsFilmsSaga, urlSagaManuelle } from '$lib/mediatheque/sagas-manuelles.ts';
  import { Bouton, Chargement, EtatVide, Modale, toast } from '$lib/ui/index.ts';

  const id = $derived(page.url.searchParams.get('id') ?? '');
  let sagas = $state<SagaManuelle[] | null>(null);
  let films = $state<Film[]>([]);
  let erreur: string | null = $state(null);
  let modifier = $state(false);
  let sousSaga = $state(false);
  let choixFilms = $state(false);
  let suppression = $state(false);

  const saga = $derived(sagas?.find((s) => s.id === id));
  const piste = $derived(sagas && saga ? chemin(sagas, saga.id) : []);
  const directs = $derived(saga ? saga.filmIds.flatMap((f) => films.find((x) => x.id === f) ?? []) : []);
  const nbSous = $derived(sagas && saga ? descendantes(sagas, saga.id).length : 0);
  const nbTotal = $derived(sagas && saga ? idsFilmsSaga(sagas, saga.id).length : 0);

  async function charger(): Promise<void> {
    try {
      [sagas, films] = await Promise.all([listerSagas(), listerFilms('tous', '', 'titre')]);
      erreur = null;
    } catch (e) { erreur = e instanceof ErreurApi ? e.message : 'Impossible de charger la saga.'; }
  }
  $effect(() => { void id; void charger(); });
  $effect(() => {
    const maj = () => void charger();
    window.addEventListener(EVENEMENT_CATALOGUE, maj);
    return () => window.removeEventListener(EVENEMENT_CATALOGUE, maj);
  });

  async function supprimer(): Promise<void> {
    if (!saga) return;
    const retour = saga.parentId ? urlSagaManuelle(saga.parentId) : '/galerie';
    try { await supprimerSaga(saga.id); suppression = false; toast.ok('Saga supprimée, les films sont gardés.'); await goto(retour, { replaceState: true }); }
    catch (e) { toast.erreur(e instanceof ErreurApi ? e.message : 'Suppression impossible.'); }
  }
</script>

<svelte:head><title>{saga ? `${saga.nom} · ` : ''}Saga · Canapé</title></svelte:head>
{#if erreur}
  <EtatVide titre="Erreur" texte={erreur} />
{:else if !sagas}
  <Chargement />
{:else if !saga}
  <Bouton variante="secondaire" icone="fleche-gauche" href="/galerie">Galerie</Bouton>
  <EtatVide titre="Saga introuvable" texte="Cette saga n’existe plus ou n’est pas à toi." />
{:else}
  <nav class="fil" aria-label="Chemin">
    <a href="/galerie">Films</a>
    {#each piste.slice(0, -1) as p (p.id)}<span aria-hidden="true">›</span><a href={urlSagaManuelle(p.id)}>{p.nom}</a>{/each}
  </nav>
  <div class="entete">
    <div>
      <h1>{saga.nom}</h1>
      <p class="doux">{nbTotal} film{nbTotal > 1 ? 's' : ''}{nbSous ? ` · ${nbSous} sous-saga${nbSous > 1 ? 's' : ''}` : ''}</p>
    </div>
    <div class="actions">
      <Bouton icone="plus" onclick={() => (choixFilms = true)} data-test="saga-films">Ajouter / retirer des films</Bouton>
      <Bouton variante="secondaire" icone="plus" onclick={() => (sousSaga = true)} data-test="saga-sous">Nouvelle sous-saga</Bouton>
      <Bouton variante="secondaire" icone="crayon" onclick={() => (modifier = true)} data-test="saga-modifier">Modifier</Bouton>
      <Bouton variante="discret" icone="supprimer" onclick={() => (suppression = true)} data-test="saga-supprimer">Supprimer la saga</Bouton>
    </div>
  </div>
  {#if !directs.length && !nbSous}
    <EtatVide titre="Saga vide" texte="Ajoute des films, quel que soit leur titre, ou crée une sous-saga.">
      {#snippet actions()}<Bouton icone="plus" onclick={() => (choixFilms = true)}>Ajouter des films</Bouton>{/snippet}
    </EtatVide>
  {:else}
    <GrilleFilms films={directs} sagas={false} sagasManuelles={sagas} niveau={saga.id} tousLesFilms={films} />
  {/if}

  <ModaleSaga bind:ouverte={modifier} {sagas} {saga} surFait={() => void charger()} />
  <ModaleSaga bind:ouverte={sousSaga} {sagas} parentId={saga.id} surFait={() => void charger()} />
  <ChoixFilmsSaga bind:ouverte={choixFilms} {saga} {sagas} {films} surFait={() => void charger()} />
  <Modale bind:ouverte={suppression} titre={`Supprimer la saga « ${saga.nom} » ?`}>
    <p>Seule la saga disparaît : ses films sont gardés{nbSous ? ' et ses sous-sagas remontent d’un niveau' : ''}.</p>
    {#snippet pied()}
      <Bouton variante="discret" onclick={() => { suppression = false; }}>Garder</Bouton>
      <Bouton variante="danger" icone="supprimer" onclick={supprimer} data-test="saga-confirmer-suppression">Supprimer la saga</Bouton>
    {/snippet}
  </Modale>
{/if}

<style>
  h1 { margin: 0; font-size: 22px; }
  .fil { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin: 4px 0 8px; color: var(--doux); }
  .fil a { color: inherit; text-decoration: none; }
  .fil a:hover { color: var(--texte); text-decoration: underline; }
  .entete { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px 24px; flex-wrap: wrap; margin: 8px 0 20px; }
  .doux { margin: 4px 0 0; color: var(--doux); }
  .actions { display: flex; gap: 8px; flex-wrap: wrap; }
</style>
