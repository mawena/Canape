<script lang="ts">
  /** Déplacer des fichiers vers les Films, une Série (titre, saison, premier épisode) ou la Musique. */
  import type { Film } from '@canape/partage';
  import { ErreurApi } from '$lib/api/client.ts';
  import { Bouton, Champ, Modale, toast } from '$lib/ui/index.ts';
  import { listerFilms, modifierFilm } from './api.ts';
  import { parSaisonEpisode } from './series.ts';

  interface Props { ouverte: boolean; films: Film[]; surFait: () => void }
  let { ouverte = $bindable(), films, surFait }: Props = $props();

  type Cible = 'film' | 'serie' | 'musique';
  let cible: Cible = $state('serie');
  let titre = $state('');
  let saison = $state('1');
  let premier = $state('1');
  let occupe = $state(false);
  let series: string[] = $state([]);

  const modifiables = $derived([...films.filter((f) => f.modifiable)].sort(parSaisonEpisode));

  $effect(() => {
    if (!ouverte) return;
    cible = films.every((f) => f.categorie === 'film' && f.saison == null) ? 'serie' : 'film';
    titre = films.find((f) => f.saison != null)?.titre ?? (films.length === 1 ? films[0]!.titre : '');
    saison = String(films.find((f) => f.saison != null)?.saison ?? 1);
    premier = '1';
    listerFilms('tous', '', 'titre').then((l) => { series = [...new Set((l as Film[]).filter((f) => f.saison != null).map((f) => f.titre))].sort(); }, () => {});
  });

  async function appliquer(): Promise<void> {
    occupe = true;
    let echecs = 0;
    let n = Math.max(0, Number(premier) || 1);
    for (const f of modifiables) {
      try {
        if (cible === 'serie') await modifierFilm(f.id, { categorie: 'film', titre: titre.trim(), saison: Math.max(0, Number(saison) || 1), episode: n++ });
        else if (cible === 'film') await modifierFilm(f.id, { categorie: 'film', saison: null, episode: null });
        else await modifierFilm(f.id, { categorie: 'musique', saison: null, episode: null });
      } catch (e) { echecs++; if (e instanceof ErreurApi) toast.erreur(e.message); }
    }
    occupe = false; ouverte = false;
    const ok = modifiables.length - echecs;
    if (ok) toast.ok(cible === 'serie' ? `Rangé dans la série « ${titre.trim()} ».` : cible === 'film' ? 'Déplacé dans les Films.' : 'Déplacé dans la Musique.');
    surFait();
  }
</script>

<Modale bind:ouverte titre={films.length === 1 ? `Déplacer « ${films[0]!.titre} »` : `Déplacer ${films.length} fichiers`}>
  <form onsubmit={(e) => { e.preventDefault(); void appliquer(); }} class="f">
    <fieldset>
      <legend>Vers</legend>
      <label><input type="radio" bind:group={cible} value="film" />Films</label>
      <label><input type="radio" bind:group={cible} value="serie" />Séries</label>
      <label><input type="radio" bind:group={cible} value="musique" />Musique</label>
    </fieldset>
    {#if cible === 'serie'}
      <Champ libelle="Titre de la série" bind:value={titre} required list="series-existantes" />
      <datalist id="series-existantes">{#each series as s (s)}<option value={s}></option>{/each}</datalist>
      <div class="deux">
        <Champ libelle="Saison" type="number" bind:value={saison} />
        <Champ libelle={modifiables.length > 1 ? 'Premier épisode' : 'Épisode'} type="number" bind:value={premier} />
      </div>
      {#if modifiables.length > 1}<p class="aide">Les épisodes sont numérotés à la suite, dans l’ordre des fichiers.</p>{/if}
    {/if}
    {#if modifiables.length < films.length}<p class="aide">{films.length - modifiables.length} fichier(s) d’autres personnes ne seront pas touchés.</p>{/if}
  </form>
  {#snippet pied()}
    <Bouton variante="discret" onclick={() => { ouverte = false; }}>Annuler</Bouton>
    <Bouton onclick={appliquer} disabled={occupe || !modifiables.length || (cible === 'serie' && !titre.trim())}>Déplacer</Bouton>
  {/snippet}
</Modale>

<style>
  .f { display: grid; gap: 14px; }
  fieldset { border: 0; padding: 0; margin: 0; display: flex; gap: 18px; flex-wrap: wrap; }
  legend { font: 600 13px/18px var(--texte-police); color: var(--doux); margin-bottom: 6px; padding: 0; }
  label { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; font: 500 15px/20px var(--texte-police); }
  .deux { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .aide { margin: 0; color: var(--doux); font-size: 13px; }
</style>
