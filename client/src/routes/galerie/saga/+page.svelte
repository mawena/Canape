<script lang="ts">
  import { page } from '$app/state';
  import type { Film } from '@canape/partage';
  import { ErreurApi } from '$lib/api/client.ts';
  import { listerFilms } from '$lib/mediatheque/api.ts';
  import GrilleFilms from '$lib/mediatheque/GrilleFilms.svelte';
  import { baseSaga } from '$lib/mediatheque/series.ts';
  import { Bouton, Chargement, EtatVide } from '$lib/ui/index.ts';

  const base = $derived(page.url.searchParams.get('c') ?? '');
  const proprio = $derived(Number(page.url.searchParams.get('p')));
  let films = $state<Film[] | null>(null);
  let erreur: string | null = $state(null);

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
  <h1>{films[0]?.titre.split(/\s*[:–—-]\s/)[0]}</h1>
  <GrilleFilms {films} sagas={false} />
{/if}

<style>h1 { margin: 16px 0; font-size: 22px; }</style>
