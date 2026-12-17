<script lang="ts">
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import type { Film } from '@canape/partage';
  import { ErreurApi } from '$lib/api/client.ts';
  import { listerFilms, modifierFilm } from '$lib/mediatheque/api.ts';
  import GrilleFilms from '$lib/mediatheque/GrilleFilms.svelte';
  import { baseSaga, urlSaga } from '$lib/mediatheque/series.ts';
  import { session } from '$lib/comptes/session.svelte.ts';
  import { Bouton, Champ, Chargement, EtatVide, Modale, toast } from '$lib/ui/index.ts';

  const base = $derived(page.url.searchParams.get('c') ?? '');
  const proprio = $derived(Number(page.url.searchParams.get('p')));
  let films = $state<Film[] | null>(null);
  let erreur: string | null = $state(null);

  const prefixe = (t: string): string => t.split(/\s*[:–—-]\s/)[0] ?? t;
  const nom = $derived(films?.map((f) => prefixe(f.titre)).sort((a, b) => a.length - b.length)[0] ?? '');
  const peutModifier = $derived(session.utilisateur?.id === proprio);
  let renommage = $state(false);
  let nouveauNom = $state('');
  let occupe = $state(false);

  async function appliquerRenommage(): Promise<void> {
    const n = nouveauNom.trim();
    if (!n || n === nom || !films) return;
    occupe = true;
    try {
      const ancien = nom.toLowerCase();
      for (const f of films) {
        if (f.titre.toLowerCase().startsWith(ancien)) await modifierFilm(f.id, { titre: n + f.titre.slice(nom.length) });
      }
      toast.ok(`Saga renommée en « ${n} ».`);
      renommage = false;
      await goto(urlSaga({ base: n, proprietaireId: proprio } as Parameters<typeof urlSaga>[0]), { replaceState: true });
    } catch (e) { toast.erreur(e instanceof ErreurApi ? e.message : 'Impossible de renommer la saga.'); }
    finally { occupe = false; }
  }

  $effect(() => {
    const b = base; const p = proprio;
    films = null; erreur = null;
    listerFilms('tous', b.split(' ')[0] ?? '', 'recents')
      .then((l) => { films = l.filter((f) => f.proprietaireId === p && f.saison == null && baseSaga(f.titre) === b)
        .sort((x, y) => (x.annee ?? 9999) - (y.annee ?? 9999) || x.titre.localeCompare(y.titre, 'fr', { numeric: true })); })
      .catch((e) => { erreur = e instanceof ErreurApi ? e.message : 'Impossible de charger la saga.'; });
  });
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
    {#if peutModifier}<Bouton variante="secondaire" icone="crayon" onclick={() => { nouveauNom = nom; renommage = true; }} data-test="saga-renommer">Renommer</Bouton>{/if}
  </div>
  <GrilleFilms {films} sagas={false} />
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
  .entete { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin: 16px 0; }
  .aide { margin: 0 0 14px; color: var(--doux); }
</style>
