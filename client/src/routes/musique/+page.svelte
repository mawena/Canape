<script lang="ts">
  import { onMount } from 'svelte';
  import type { Film } from '@canape/partage';
  import { ErreurApi } from '$lib/api/client.ts';
  import { listerFilms, urlImage } from '$lib/mediatheque/api.ts';
  import GrilleFilms from '$lib/mediatheque/GrilleFilms.svelte';
  import PanneauTeleversement from '$lib/mediatheque/PanneauTeleversement.svelte';
  import { televersements } from '$lib/mediatheque/televersements.svelte.ts';
  import { lecteurMusique as L } from '$lib/musique/lecteur.svelte.ts';
  import { Bouton, Champ, Chargement, EtatVide, Icone } from '$lib/ui/index.ts';

  const AUDIO = /\.(mp3|flac|ogg|oga|opus|m4a|aac|wav|wma|aiff?)$/i;
  let onglet: 'titres' | 'clips' = $state('titres');
  let recherche = $state('');
  let films = $state<Film[] | null>(null);
  let erreur: string | null = $state(null);
  let selecteur: HTMLInputElement | undefined = $state();
  let minuteur: ReturnType<typeof setTimeout> | undefined;

  const titres = $derived((films ?? []).filter((f) => AUDIO.test(f.nomOrigine)));
  const clips = $derived((films ?? []).filter((f) => !AUDIO.test(f.nomOrigine)));
  const mm = (s: number | null) => (s ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '');

  async function charger(): Promise<void> {
    try { films = await listerFilms('tous', recherche, 'artiste', undefined, 'musique'); erreur = null; }
    catch (e) { erreur = e instanceof ErreurApi ? e.message : 'Impossible de charger la musique.'; }
  }
  onMount(() => { void charger(); return () => clearTimeout(minuteur); });
  $effect(() => { recherche; clearTimeout(minuteur); minuteur = setTimeout(() => void charger(), 250); });
  // Recharger quand un envoi se termine.
  let dernier = $state(0);
  $effect(() => { const n = televersements.envois.filter((t) => t.etat === 'termine').length; if (n !== dernier) { dernier = n; void charger(); } });
  function choisir(e: Event): void {
    const input = e.currentTarget as HTMLInputElement;
    if (input.files?.length) televersements.ajouter([...input.files], 'musique');
    input.value = '';
  }
</script>

<svelte:head><title>Musique · Canapé</title></svelte:head>

<header class="entete">
  <h1>Musique</h1>
  <div class="actions">
    <Champ type="search" libelle="Rechercher" placeholder="Titre, artiste, album…" bind:value={recherche} />
    <Bouton onclick={() => selecteur?.click()}><Icone nom="televerser" /> Ajouter</Bouton>
  </div>
</header>
<input bind:this={selecteur} type="file" accept="audio/*,video/*,.mp3,.flac,.ogg,.opus,.m4a,.aac,.wav" multiple hidden onchange={choisir} />

<div class="onglets" role="tablist">
  <button role="tab" aria-selected={onglet === 'titres'} class:actif={onglet === 'titres'} onclick={() => (onglet = 'titres')}>Titres{films ? ` (${titres.length})` : ''}</button>
  <button role="tab" aria-selected={onglet === 'clips'} class:actif={onglet === 'clips'} onclick={() => (onglet = 'clips')}>Clips{films ? ` (${clips.length})` : ''}</button>
</div>

{#if erreur}
  <EtatVide titre="Erreur" texte={erreur} />
{:else if !films}
  <Chargement />
{:else if onglet === 'titres'}
  {#if !titres.length}
    <EtatVide titre={recherche ? 'Aucun résultat' : 'Pas encore de musique'} texte="Ajoutez des fichiers audio (mp3, flac, m4a…) : titre, artiste et pochette sont lus automatiquement." />
  {:else}
    <ul class="liste">
      {#each titres as f, i (f.id)}
        <li class:courant={L.courant?.id === f.id}>
          <button type="button" onclick={() => L.jouer(titres, i)} aria-label={`Lire ${f.titre}`}>
            {#if f.aAffiche}<img src={urlImage(f, 'affiche')} alt="" width="44" height="44" loading="lazy" />{:else}<span class="vide"><Icone nom="musique" /></span>{/if}
            <span class="t"><strong>{f.titre}</strong><small>{[f.artiste, f.album].filter(Boolean).join(' · ') || 'Artiste inconnu'}</small></span>
            <span class="d">{mm(f.duree)}</span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
{:else if !clips.length}
  <EtatVide titre="Pas encore de clip" texte="Les vidéos ajoutées depuis la section Musique apparaissent ici." />
{:else}
  <GrilleFilms films={clips} />
{/if}

<PanneauTeleversement />

<style>
  .entete { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
  h1 { margin: 0; font-size: 22px; }
  .actions { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .onglets { display: flex; gap: 4px; border-bottom: 1px solid var(--bord); margin-bottom: 12px; }
  .onglets button { min-height: 44px; padding: 0 16px; border: 0; background: none; color: var(--discret); cursor: pointer; border-bottom: 2px solid transparent; }
  .onglets button.actif { color: var(--texte); border-bottom-color: var(--texte); }
  .liste { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 4px 16px; }
  li button { width: 100%; display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 6px 8px; border: 0; border-radius: var(--r-m); background: none; color: inherit; text-align: left; cursor: pointer; }
  li button:hover, li.courant button { background: var(--s2); }
  li.courant strong { text-decoration: underline; }
  img, .vide { width: 44px; height: 44px; border-radius: var(--r-m); object-fit: cover; flex: none; background: var(--s2); display: grid; place-items: center; color: var(--discret); }
  .t { display: grid; min-width: 0; flex: 1; }
  .t strong, .t small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  small, .d { color: var(--discret); font-size: 13px; font-variant-numeric: tabular-nums; }
</style>
