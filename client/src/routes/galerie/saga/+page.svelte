<script lang="ts">
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import type { Film } from '@canape/partage';
  import { ErreurApi } from '$lib/api/client.ts';
  import { listerFilms } from '$lib/mediatheque/api.ts';
  import BarreSelection from '$lib/mediatheque/BarreSelection.svelte';
  import GrilleFilms from '$lib/mediatheque/GrilleFilms.svelte';
  import { renommerSaga } from '$lib/mediatheque/renommer.ts';
  import { baseSaga, estDeSaga, nomSaga, urlSaga } from '$lib/mediatheque/series.ts';
  import { session } from '$lib/comptes/session.svelte.ts';
  import { Bouton, Champ, Chargement, EtatVide, Modale, toast } from '$lib/ui/index.ts';

  const base = $derived(page.url.searchParams.get('c') ?? '');
  const proprio = $derived(Number(page.url.searchParams.get('p')));
  let films = $state<Film[] | null>(null);
  let erreur: string | null = $state(null);

  const nom = $derived(films ? nomSaga(films) : '');
  const peutModifier = $derived(session.utilisateur?.id === proprio);
  let renommage = $state(false);
  let nouveauNom = $state('');
  let occupe = $state(false);
  let selectionActive = $state(false);
  let selection: Set<string> = $state(new Set());
  const choisis = $derived((films ?? []).filter((f) => selection.has(f.id)));
  function basculerSelection(fs: Film[]): void {
    const s = new Set(selection);
    if (fs.every((f) => s.has(f.id))) fs.forEach((f) => s.delete(f.id)); else fs.forEach((f) => s.add(f.id));
    selection = s;
  }
  const quitterSelection = (): void => { selectionActive = false; selection = new Set(); };
  const toutSelectionner = (): void => { selection = selection.size === (films?.length ?? 0) ? new Set() : new Set((films ?? []).map((f) => f.id)); };

  async function appliquerRenommage(): Promise<void> {
    const n = nouveauNom.trim();
    if (!n || n === nom || !films) return;
    occupe = true;
    try {
      await renommerSaga(films, nom, n);
      toast.ok(`Saga renommée en « ${n} ».`);
      renommage = false;
      await goto(urlSaga({ base: n, proprietaireId: proprio } as Parameters<typeof urlSaga>[0]), { replaceState: true });
    } catch (e) { toast.erreur(e instanceof ErreurApi ? e.message : 'Impossible de renommer la saga.'); }
    finally { occupe = false; }
  }

  function recharger(): Promise<void> {
    const b = base; const p = proprio;
    return listerFilms('tous', b.split(' ')[0] ?? '', 'recents')
      .then((l) => { films = l.filter((f) => f.proprietaireId === p && f.saison == null && estDeSaga(f.titre, b))
        .sort((x, y) => (x.annee ?? 9999) - (y.annee ?? 9999) || x.titre.localeCompare(y.titre, 'fr', { numeric: true })); })
      .catch((e) => { erreur = e instanceof ErreurApi ? e.message : 'Impossible de charger la saga.'; });
  }
  $effect(() => { void base; void proprio; films = null; erreur = null; void recharger(); });
</script>

<svelte:head><title>Saga · Canapé</title></svelte:head>
<Bouton variante="secondaire" icone="fleche-gauche" href="/galerie">Galerie</Bouton>
{#if erreur}
  <EtatVide titre="Erreur" texte={erreur} />
{:else if !films}
  <Chargement />
{:else if !films.length}
  <EtatVide titre="Saga introuvable" texte="Aucun film ne correspond à cette saga." />
{:else}
  <div class="entete">
    <h1>{nom}</h1>
    <div class="outils-saga">
      <Bouton variante="secondaire" onclick={() => (selectionActive ? quitterSelection() : (selectionActive = true))} data-test="selectionner">{selectionActive ? 'Terminer' : 'Sélectionner'}</Bouton>
      {#if peutModifier}<Bouton variante="secondaire" icone="crayon" onclick={() => { nouveauNom = nom; renommage = true; }} data-test="saga-renommer">Renommer</Bouton>{/if}
    </div>
  </div>
  {#if selectionActive}
    <BarreSelection {choisis} total={films.length} saga={false} surToutBascule={toutSelectionner} surFini={async () => { quitterSelection(); await recharger(); }} />
  {/if}
  <GrilleFilms {films} sagas={false} selection={selectionActive ? selection : undefined} surBascule={basculerSelection} />
{/if}

<Modale bind:ouverte={renommage} titre="Renommer la saga">
  <p class="aide">Le nouveau nom remplace le début du titre de chaque film de la saga (« {nom} : … »).</p>
  <Champ libelle="Nom de la saga" bind:value={nouveauNom} data-test="saga-nouveau-nom" />
  {#snippet pied()}
    <Bouton variante="discret" onclick={() => { renommage = false; }}>Annuler</Bouton>
    <Bouton onclick={() => void appliquerRenommage()} disabled={occupe || !nouveauNom.trim() || nouveauNom.trim() === nom} data-test="saga-valider-nom">{occupe ? 'Enregistrement…' : 'Enregistrer'}</Bouton>
  {/snippet}
</Modale>

<style>
  h1 { margin: 0; font-size: 22px; }
  .outils-saga { display: flex; gap: 8px; flex-wrap: wrap; margin-left: auto; }
  .entete { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin: 16px 0; }
  .aide { margin: 0 0 14px; color: var(--doux); }
</style>
