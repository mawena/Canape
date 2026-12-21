<script lang="ts">
  /**
   * <ModaleSaga bind:ouverte sagas={…} saga={…} parentId="…" surFait={(s) => …} />
   * Crée une saga (ou une sous-saga si `parentId` est donné) ou, avec `saga`, la renomme et la change de place.
   */
  import type { SagaManuelle } from '@canape/partage';
  import { ErreurApi } from '$lib/api/client.ts';
  import { Bouton, Champ, Modale, Selecteur, toast } from '$lib/ui/index.ts';
  import { creerSaga, modifierSaga } from './api.ts';
  import { arbre } from './sagas-manuelles.ts';

  interface Props { ouverte: boolean; sagas: SagaManuelle[]; saga?: SagaManuelle | null; parentId?: string | null; filmIds?: string[]; surFait: (s: SagaManuelle) => void }
  let { ouverte = $bindable(), sagas, saga = null, parentId = null, filmIds = [], surFait }: Props = $props();

  let nom = $state('');
  let parent = $state('');
  let occupe = $state(false);
  const options = $derived([
    { valeur: '', libelle: 'Aucune (premier niveau)' },
    ...arbre(sagas, saga?.id ?? null).map(({ saga: s, niveau }) => ({ valeur: s.id, libelle: `${'— '.repeat(niveau)}${s.nom}` })),
  ]);

  $effect(() => {
    if (!ouverte) return;
    nom = saga?.nom ?? ''; parent = saga ? (saga.parentId ?? '') : (parentId ?? '');
  });

  async function valider(e: Event): Promise<void> {
    e.preventDefault();
    const n = nom.trim();
    if (!n || occupe) return;
    occupe = true;
    try {
      const r = saga
        ? await modifierSaga(saga.id, { nom: n, parentId: parent || null })
        : await creerSaga({ nom: n, parentId: parent || null, ...(filmIds.length ? { filmIds } : {}) });
      toast.ok(saga ? 'Saga modifiée.' : `Saga « ${r.nom} » créée.`);
      ouverte = false;
      surFait(r);
    } catch (err) { toast.erreur(err instanceof ErreurApi ? err.message : 'Enregistrement impossible.'); }
    finally { occupe = false; }
  }
</script>

<Modale bind:ouverte titre={saga ? 'Modifier la saga' : parentId ? 'Nouvelle sous-saga' : 'Nouvelle saga'}>
  <form onsubmit={valider} class="formulaire">
    <Champ libelle="Nom" bind:value={nom} maxlength={80} placeholder="Univers Marvel" data-test="saga-nom" />
    <Selecteur libelle="Rangée dans" bind:value={parent} {options} />
    <div class="pied"><Bouton variante="discret" onclick={() => { ouverte = false; }}>Annuler</Bouton>
      <Bouton type="submit" disabled={!nom.trim() || occupe} data-test="saga-enregistrer">{occupe ? 'Enregistrement…' : saga ? 'Enregistrer' : 'Créer'}</Bouton></div>
  </form>
</Modale>

<style>
  .formulaire { display: grid; gap: var(--espace-3, 12px); }
  .pied { display: flex; justify-content: flex-end; gap: var(--espace-2, 8px); }
</style>
