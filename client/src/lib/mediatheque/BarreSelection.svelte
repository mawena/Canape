<script lang="ts">
  /**
   * <BarreSelection choisis={films} total={n} surToutBascule={…} surFini={…} />
   * Barre d'actions de la sélection multiple (galerie et saga) : playlist, partage, saga, déplacement, séance, suppression.
   * `surFini` est appelé après une action qui change les films (la page recharge et quitte la sélection).
   */
  import type { Film } from '@canape/partage';
  import { supprimerFilm } from './api.ts';
  import { urlRegarder } from './lecture-enfilee.ts';
  import AjouterPlaylist from './AjouterPlaylist.svelte';
  import AjouterSaga from './AjouterSaga.svelte';
  import ModalePartageFilms from './ModalePartageFilms.svelte';
  import { menuContextuel } from './menu-contextuel.svelte.ts';
  import { Bouton, Modale, toast } from '$lib/ui/index.ts';

  interface Props { choisis: Film[]; total: number; surToutBascule: () => void; surFini: () => void | Promise<void>; saga?: boolean }
  let { choisis, total, surToutBascule, surFini, saga = true }: Props = $props();

  const modifiables = $derived(choisis.filter((f) => f.modifiable));
  const aucun = $derived(!choisis.length);
  const lisibles = $derived(choisis.filter((f) => f.etat === 'pret'));
  const libelle = $derived(choisis.length === 1 ? choisis[0]!.titre : `${choisis.length} films`);
  let playlistOuverte = $state(false);
  let sagaOuverte = $state(false);
  let partageOuvert = $state(false);
  let suppressionOuverte = $state(false);
  let suppressionEnCours = $state(false);

  function ouvrirDeplacement(): void {
    menuContextuel.cible = { films: choisis, titre: `${choisis.length} sélectionné${choisis.length > 1 ? 's' : ''}` };
    menuContextuel.deplacement = true;
  }
  async function supprimerChoisis(): Promise<void> {
    suppressionEnCours = true;
    let echecs = 0;
    for (const f of modifiables) { try { await supprimerFilm(f.id); } catch { echecs++; } }
    suppressionEnCours = false; suppressionOuverte = false;
    const ok = modifiables.length - echecs;
    if (ok) toast.ok(`${ok} film${ok > 1 ? 's' : ''} supprimé${ok > 1 ? 's' : ''}.`);
    if (echecs) toast.erreur(`${echecs} film${echecs > 1 ? 's n’ont' : ' n’a'} pas pu être supprimé${echecs > 1 ? 's' : ''}.`);
    await surFini();
  }
</script>

<div class="barre" role="toolbar" aria-label="Sélection" data-test="barre-selection">
  <div class="tete">
    <strong aria-live="polite">{choisis.length ? `${choisis.length} sélectionné${choisis.length > 1 ? 's' : ''}` : 'Rien de sélectionné'}</strong>
    <Bouton variante="discret" taille="s" onclick={surToutBascule}>{choisis.length === total ? 'Tout décocher' : 'Tout cocher'}</Bouton>
  </div>
  <div class="actions">
    <Bouton variante="primaire" taille="s" icone="lecture" disabled={!lisibles.length} href={lisibles.length ? urlRegarder(lisibles.map((f) => f.id)) : undefined} data-test="selection-lire">Lire{lisibles.length > 1 ? ` (${lisibles.length})` : ''}</Bouton>
    <Bouton variante="secondaire" taille="s" icone="playlist" disabled={aucun} onclick={() => (playlistOuverte = true)} data-test="selection-playlist">Playlist</Bouton>
    <Bouton variante="secondaire" taille="s" icone="partager" disabled={!modifiables.length} onclick={() => (partageOuvert = true)} data-test="selection-partager">Partager</Bouton>
    {#if saga}<Bouton variante="secondaire" taille="s" icone="bibliotheque" disabled={aucun || choisis.some((f) => f.saison != null)} onclick={() => (sagaOuverte = true)} data-test="selection-saga">Saga</Bouton>{/if}
    <Bouton variante="secondaire" taille="s" disabled={!modifiables.length} onclick={ouvrirDeplacement} data-test="selection-deplacer">Déplacer</Bouton>
    <Bouton variante="secondaire" taille="s" icone="lecture" disabled={choisis.length !== 1} href={choisis.length === 1 ? `/seances/nouvelle?film=${choisis[0]!.id}` : undefined} data-test="selection-seance">Séance</Bouton>
    <Bouton variante="danger" taille="s" icone="supprimer" disabled={!modifiables.length} onclick={() => (suppressionOuverte = true)} data-test="selection-supprimer">Supprimer{modifiables.length ? ` (${modifiables.length})` : ''}</Bouton>
  </div>
</div>

<AjouterSaga bind:ouverte={sagaOuverte} filmIds={choisis.map((f) => f.id)} {libelle} surFait={() => void surFini()} />
<AjouterPlaylist bind:ouverte={playlistOuverte} filmIds={choisis.map((f) => f.id)} {libelle} />
<ModalePartageFilms bind:ouverte={partageOuvert} films={choisis} surFait={() => void surFini()} />
<Modale bind:ouverte={suppressionOuverte} titre="Supprimer la sélection ?">
  <p>{modifiables.length} film{modifiables.length > 1 ? 's seront supprimés' : ' sera supprimé'} pour de bon{choisis.length > modifiables.length ? ` (les ${choisis.length - modifiables.length} films des autres ne sont pas touchés)` : ''}.</p>
  {#snippet pied()}
    <Bouton variante="discret" onclick={() => (suppressionOuverte = false)}>Annuler</Bouton>
    <Bouton variante="danger" chargement={suppressionEnCours} onclick={supprimerChoisis} data-test="confirmer-suppression">Supprimer</Bouton>
  {/snippet}
</Modale>

<style>
  .barre { position: sticky; top: 8px; z-index: 20; display: grid; gap: 10px; padding: 12px 14px; background: var(--s1); border: 1px solid var(--bord-vif); border-radius: var(--r-m); box-shadow: var(--ombre-2); }
  .tete { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; }
  @media (min-width: 900px) { .barre { grid-template-columns: auto 1fr; align-items: center; gap: 16px; } .actions { justify-content: flex-end; } }
  @media (max-width: 599px) { .actions { display: grid; grid-template-columns: repeat(3, 1fr); } .actions :global(.bouton) { justify-content: center; padding-inline: 6px; } }
</style>
