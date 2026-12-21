<script lang="ts">
  /**
   * <ModalePartageFilms bind:ouverte films={[…]} surFait={() => …} />
   * Change qui peut voir les films choisis (seuls les films dont on est propriétaire sont modifiés).
   */
  import type { Film, Visibilite } from '@canape/partage';
  import { Bouton, Modale, toast } from '$lib/ui/index.ts';
  import { modifierFilm } from './api.ts';
  import PartageChoix from './PartageChoix.svelte';

  interface Props { ouverte: boolean; films: Film[]; surFait?: () => void }
  let { ouverte = $bindable(), films, surFait }: Props = $props();

  const miens = $derived(films.filter((f) => f.modifiable));
  const autres = $derived(films.length - miens.length);
  let visibilite: Visibilite = $state('prive');
  let choisis: number[] = $state([]);
  let envoi = $state(false);
  let etaitOuverte = false;

  $effect(() => {
    if (ouverte && !etaitOuverte) {
      const un = miens.length === 1 ? miens[0]! : null;
      visibilite = un?.visibilite ?? 'prive'; choisis = un ? [...(un.partages ?? [])] : [];
      envoi = false;
    }
    etaitOuverte = ouverte;
  });

  async function appliquer(): Promise<void> {
    envoi = true;
    let ok = 0; let echecs = 0;
    for (const f of miens) {
      try { await modifierFilm(f.id, { visibilite, partages: visibilite === 'partage' ? choisis : [] }); ok++; }
      catch { echecs++; }
    }
    envoi = false;
    if (echecs) toast.erreur(`${echecs} film${echecs > 1 ? 's n’ont' : ' n’a'} pas pu être partagé${echecs > 1 ? 's' : ''}.`);
    if (ok) { toast.ok(ok === 1 ? 'Partage enregistré.' : `Partage enregistré pour ${ok} films.`); ouverte = false; surFait?.(); }
  }
</script>

<Modale bind:ouverte titre={miens.length > 1 ? `Partager ${miens.length} films` : 'Partager'}>
  <p class="aide">
    {miens.length > 1 ? 'Ce choix s’applique à tous les films sélectionnés.' : 'Ce choix s’applique au film sélectionné.'}
    {#if autres}<br />{autres} film{autres > 1 ? 's' : ''} appartenant à d’autres personnes ne {autres > 1 ? 'seront' : 'sera'} pas modifié{autres > 1 ? 's' : ''}.{/if}
  </p>
  <PartageChoix bind:visibilite bind:choisis nom="partage-films" />
  {#snippet pied()}
    <Bouton variante="discret" onclick={() => (ouverte = false)}>Annuler</Bouton>
    <Bouton chargement={envoi} disabled={!miens.length} onclick={appliquer} data-test="appliquer-partage-films">Enregistrer le partage</Bouton>
  {/snippet}
</Modale>

<style>
  .aide { margin: 0 0 var(--e-3); color: var(--doux); font-size: 0.875rem; line-height: 1.45; }
</style>
