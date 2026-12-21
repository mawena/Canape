<script lang="ts">
  /**
   * <ModalePartageTorrents bind:ouverte cibles={[…]} surFait={() => …} />
   * Change qui peut voir les films d'un ou plusieurs téléchargements (déjà arrivés ou à venir).
   */
  import type { Telechargement, Visibilite } from '@canape/partage';
  import { Bouton, Modale, toast } from '$lib/ui/index.ts';
  import PartageChoix from '../PartageChoix.svelte';
  import { nomAffiche } from './logique.ts';
  import { telechargements } from './telechargements.svelte.ts';

  interface Props { ouverte: boolean; cibles: Telechargement[]; surFait?: () => void }
  let { ouverte = $bindable(), cibles, surFait }: Props = $props();

  let visibilite: Visibilite = $state('prive');
  let choisis: number[] = $state([]);
  let envoi = $state(false);
  let etaitOuverte = false;

  $effect(() => {
    if (ouverte && !etaitOuverte) {
      // Une seule cible : on repart de son partage actuel.
      const un = cibles.length === 1 ? cibles[0]! : null;
      visibilite = un?.visibilite ?? 'prive'; choisis = un ? [...un.partages] : [];
      envoi = false;
    }
    etaitOuverte = ouverte;
  });

  async function appliquer(): Promise<void> {
    envoi = true;
    let ok = 0;
    for (const t of cibles) {
      try { await telechargements.partager(t.id, visibilite, visibilite === 'partage' ? choisis : []); ok++; }
      catch (e) { toast.erreur(`${nomAffiche(t)} : ${e instanceof Error ? e.message : 'partage impossible.'}`); }
    }
    envoi = false;
    if (ok) { toast.ok(ok === 1 ? 'Partage enregistré.' : `Partage enregistré pour ${ok} téléchargements.`); ouverte = false; surFait?.(); }
  }
</script>

<Modale bind:ouverte titre={cibles.length > 1 ? `Partager ${cibles.length} téléchargements` : 'Partager'}>
  <p class="aide">
    {cibles.length > 1 ? 'Ce choix s’applique à tous les films sélectionnés.' : 'Ce choix s’applique au film de ce téléchargement.'}
    S’il n’est pas encore arrivé, le partage se fera dès qu’il sera dans ta galerie.
  </p>
  <PartageChoix bind:visibilite bind:choisis nom="partage-torrents" />
  {#snippet pied()}
    <Bouton variante="discret" onclick={() => (ouverte = false)}>Annuler</Bouton>
    <Bouton chargement={envoi} onclick={appliquer} data-test="appliquer-partage">Enregistrer le partage</Bouton>
  {/snippet}
</Modale>

<style>
  .aide { margin: 0 0 var(--e-3); color: var(--doux); font-size: 0.875rem; line-height: 1.45; }
</style>
