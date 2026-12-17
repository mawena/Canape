<script lang="ts">
  /**
   * <AjouterPlaylist bind:ouverte filmIds={[…]} libelle="Saison 1" />
   * Choisir une playlist (ou en créer une) pour y ajouter un ou plusieurs films, sans doublon, à la suite.
   */
  import type { PlaylistResume } from '@canape/partage';
  import { ErreurApi } from '$lib/api/client.ts';
  import { Bouton, Champ, Chargement, Modale, toast } from '$lib/ui/index.ts';
  import { creerPlaylist, listerPlaylists, modifierPlaylist, obtenirPlaylist } from './api.ts';

  interface Props { ouverte: boolean; filmIds: string[]; libelle?: string }
  let { ouverte = $bindable(), filmIds, libelle = '' }: Props = $props();

  let playlists: PlaylistResume[] | null = $state(null);
  let nouveau = $state('');
  let occupe = $state(false);

  $effect(() => {
    if (!ouverte) return;
    playlists = null; nouveau = '';
    listerPlaylists().then((l) => { playlists = l; }, () => { playlists = []; });
  });

  async function ajouter(p: PlaylistResume): Promise<void> {
    occupe = true;
    try {
      const actuelle = await obtenirPlaylist(p.id);
      const ids = [...actuelle.films.map((f) => f.id)];
      for (const id of filmIds) if (!ids.includes(id)) ids.push(id);
      await modifierPlaylist(p.id, { filmIds: ids });
      toast.ok(`Ajouté à « ${p.nom} ».`);
      ouverte = false;
    } catch (e) { toast.erreur(e instanceof ErreurApi ? e.message : 'Ajout impossible.'); }
    finally { occupe = false; }
  }

  async function creer(e: Event): Promise<void> {
    e.preventDefault();
    if (!nouveau.trim()) return;
    occupe = true;
    try {
      const p = await creerPlaylist({ nom: nouveau.trim(), filmIds });
      toast.ok(`Playlist « ${p.nom} » créée.`);
      ouverte = false;
    } catch (err) { toast.erreur(err instanceof ErreurApi ? err.message : 'Création impossible.'); }
    finally { occupe = false; }
  }
</script>

<Modale bind:ouverte titre={libelle ? `Ajouter « ${libelle} » à une playlist` : 'Ajouter à une playlist'}>
  {#if playlists === null}
    <Chargement />
  {:else}
    {#if playlists.length}
      <ul class="liste" data-test="choix-playlists">
        {#each playlists as p (p.id)}
          <li><button type="button" disabled={occupe} onclick={() => void ajouter(p)}>{p.nom}<small>{p.nbFilms} film{p.nbFilms > 1 ? 's' : ''}</small></button></li>
        {/each}
      </ul>
    {/if}
    <form onsubmit={creer} class="nouvelle">
      <Champ libelle="Nouvelle playlist" bind:value={nouveau} maxlength={80} placeholder="Soirée du vendredi" />
      <Bouton type="submit" disabled={!nouveau.trim() || occupe}>Créer et ajouter</Bouton>
    </form>
  {/if}
</Modale>

<style>
  .liste { list-style: none; margin: 0 0 var(--espace-4, 16px); padding: 0; display: grid; gap: 4px; max-height: 40vh; overflow: auto; }
  .liste button { display: flex; width: 100%; justify-content: space-between; align-items: center; gap: 12px; min-height: 48px; padding: 0 14px; border: 1px solid var(--bordure, #3a3745); border-radius: var(--rayon-s, 4px); background: transparent; color: inherit; font: inherit; cursor: pointer; text-align: left; }
  .liste button:hover:not(:disabled) { border-color: var(--lampe, #b3201b); }
  small { color: var(--discret, #9f99ad); }
  .nouvelle { display: grid; gap: var(--espace-3, 12px); }
</style>
