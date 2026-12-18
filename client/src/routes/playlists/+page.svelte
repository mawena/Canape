<script lang="ts">
  import { goto } from '$app/navigation';
  import type { PlaylistResume } from '@canape/partage';
  import { ErreurApi } from '$lib/api/client.ts';
  import { creerPlaylist, listerPlaylists } from '$lib/mediatheque/api.ts';
  import { formaterDuree } from '$lib/mediatheque/formats.ts';
  import { Bouton, Champ, Chargement, EnTetePage, EtatVide, MiniAffiche, Modale, toast } from '$lib/ui/index.ts';

  let playlists: PlaylistResume[] | null = $state(null);
  let erreur: string | null = $state(null);
  let creation = $state(false);
  let nom = $state('');
  let occupe = $state(false);

  $effect(() => {
    listerPlaylists().then((l) => { playlists = l; }, (e) => { erreur = e instanceof ErreurApi ? e.message : 'Impossible de charger les playlists.'; });
  });

  async function creer(e: Event): Promise<void> {
    e.preventDefault();
    if (!nom.trim()) return;
    occupe = true;
    try {
      const p = await creerPlaylist({ nom: nom.trim() });
      creation = false; nom = '';
      await goto(`/playlists/${p.id}`);
    } catch (err) { toast.erreur(err instanceof ErreurApi ? err.message : 'Création impossible.'); }
    finally { occupe = false; }
  }
</script>

<svelte:head><title>Playlists · Canapé</title></svelte:head>

<div class="page">
  <EnTetePage titre="Playlists" description="Tes listes de films dans l'ordre que tu veux : à lire d'une traite ou à programmer en soirée.">
    {#snippet actions()}<Bouton icone="plus" onclick={() => { creation = true; }} data-test="nouvelle-playlist">Nouvelle playlist</Bouton>{/snippet}
  </EnTetePage>

  {#if erreur}
    <p role="alert">{erreur}</p>
  {:else if playlists === null}
    <Chargement />
  {:else if playlists.length === 0}
    <EtatVide titre="Aucune playlist" texte="Crée une playlist, puis ajoute-y des films depuis leur fiche ou une série." icone="playlist">
      {#snippet actions()}<Bouton onclick={() => { creation = true; }}>Créer une playlist</Bouton>{/snippet}
    </EtatVide>
  {:else}
    <ul class="grille" data-test="playlists">
      {#each playlists as p (p.id)}
        <li>
          <a href="/playlists/{p.id}" data-test="playlist">
            <span class="couvertures" aria-hidden="true">
              {#each p.couvertures as c (c.filmId)}<MiniAffiche film={{ id: c.filmId, titre: p.nom, aAffiche: true }} largeur={56} />{:else}<MiniAffiche titre={p.nom} largeur={56} />{/each}
            </span>
            <span class="texte">
              <strong>{p.nom}</strong>
              <small>{p.nbFilms} film{p.nbFilms > 1 ? 's' : ''}{p.duree > 0 ? ` · ${formaterDuree(p.duree)}` : ''}</small>
            </span>
          </a>
        </li>
      {/each}
    </ul>
  {/if}
</div>

<Modale bind:ouverte={creation} titre="Nouvelle playlist">
  <form onsubmit={creer} class="formulaire">
    <Champ libelle="Nom" bind:value={nom} maxlength={80} required placeholder="Soirée du vendredi" />
    <Bouton type="submit" chargement={occupe} disabled={!nom.trim()}>Créer</Bouton>
  </form>
</Modale>

<style>
  .page { display: grid; gap: var(--e-5); align-content: start; }
  .grille { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--e-3); grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); }
  .grille a { display: flex; flex-direction: column; gap: 12px; padding: var(--e-4); background: var(--s1); border: 1px solid var(--bord); border-radius: var(--r-l); text-decoration: none; color: inherit; transition: border-color var(--d-1) var(--ease); }
  .grille a:focus-visible { outline: 2px solid var(--lampe); outline-offset: 2px; }
  .grille a:hover { border-color: var(--bord-vif); background: var(--s2); }
  .couvertures { display: flex; gap: 6px; min-height: 84px; }
  .texte { display: grid; gap: 2px; }
  small { color: var(--discret); }
  .formulaire { display: grid; gap: var(--e-3); }
  
</style>
