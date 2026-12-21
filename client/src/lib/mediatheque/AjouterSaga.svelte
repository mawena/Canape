<script lang="ts">
  /**
   * <AjouterSaga bind:ouverte filmIds={[…]} libelle="Dune" surFait={() => …} />
   * Range des films dans une saga existante (ils quittent leur saga actuelle), ou dans une nouvelle ; ou les retire de leur saga.
   */
  import type { SagaManuelle } from '@canape/partage';
  import { ErreurApi } from '$lib/api/client.ts';
  import { Bouton, Champ, Chargement, Modale, toast } from '$lib/ui/index.ts';
  import { ajouterFilmsASaga, creerSaga, listerSagas, retirerFilmDeSaga } from './api.ts';
  import { arbre } from './sagas-manuelles.ts';

  interface Props { ouverte: boolean; filmIds: string[]; libelle?: string; surFait?: () => void }
  let { ouverte = $bindable(), filmIds, libelle = '', surFait }: Props = $props();

  let sagas = $state<SagaManuelle[] | null>(null);
  let nouveau = $state('');
  let occupe = $state(false);
  const norme = (t: string): string => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const saisie = $derived(norme(nouveau));
  /** Sagas proposées : toutes tant que rien n'est tapé, puis celles dont le nom contient la saisie. */
  const lignes = $derived((sagas ? arbre(sagas) : []).filter(({ saga }) => !saisie || norme(saga.nom).includes(saisie)));
  const exacte = $derived((sagas ?? []).find((s) => norme(s.nom) === saisie && saisie !== '') ?? null);
  const actuelles = $derived((sagas ?? []).filter((s) => s.filmIds.some((f) => filmIds.includes(f))));

  $effect(() => {
    if (!ouverte) return;
    sagas = null; nouveau = '';
    listerSagas().then((l) => { sagas = l; }, () => { sagas = []; });
  });

  function fini(message: string): void { toast.ok(message); ouverte = false; surFait?.(); }

  async function ranger(s: SagaManuelle): Promise<void> {
    occupe = true;
    try { await ajouterFilmsASaga(s.id, filmIds); fini(`Rangé dans « ${s.nom} ».`); }
    catch (e) { toast.erreur(e instanceof ErreurApi ? e.message : 'Ajout impossible.'); }
    finally { occupe = false; }
  }

  async function retirer(): Promise<void> {
    occupe = true;
    try {
      for (const s of actuelles) for (const f of s.filmIds.filter((x) => filmIds.includes(x))) await retirerFilmDeSaga(s.id, f);
      fini('Retiré de sa saga.');
    } catch (e) { toast.erreur(e instanceof ErreurApi ? e.message : 'Retrait impossible.'); }
    finally { occupe = false; }
  }

  async function creer(e: Event): Promise<void> {
    e.preventDefault();
    if (!nouveau.trim()) return;
    if (exacte) { await ranger(exacte); return; }
    occupe = true;
    try { const s = await creerSaga({ nom: nouveau.trim(), filmIds }); fini(`Saga « ${s.nom} » créée.`); }
    catch (err) { toast.erreur(err instanceof ErreurApi ? err.message : 'Création impossible.'); }
    finally { occupe = false; }
  }
</script>

<Modale bind:ouverte titre={libelle ? `Ranger « ${libelle} » dans une saga` : 'Ranger dans une saga'}>
  {#if sagas === null}
    <Chargement />
  {:else}
    <form onsubmit={creer} class="nouvelle">
      <Champ libelle="Saga" bind:value={nouveau} maxlength={80} placeholder={sagas.length ? 'Chercher une saga ou en créer une' : 'Univers Marvel'} autocomplete="off" data-test="saga-saisie" />
      {#if lignes.length}
        <ul class="liste" data-test="choix-sagas" aria-label="Sagas existantes">
          {#each lignes as { saga: s, niveau } (s.id)}
            <li><button type="button" disabled={occupe} style:padding-left="{14 + niveau * 18}px" onclick={() => void ranger(s)}>{s.nom}<small>{s.filmIds.length} film{s.filmIds.length > 1 ? 's' : ''}</small></button></li>
          {/each}
        </ul>
      {:else if saisie}
        <p class="discret">Aucune saga ne s’appelle ainsi : elle sera créée.</p>
      {/if}
      <Bouton type="submit" disabled={!nouveau.trim() || occupe}>{exacte ? `Ranger dans « ${exacte.nom} »` : nouveau.trim() ? `Créer « ${nouveau.trim()} » et ranger` : 'Créer et ranger'}</Bouton>
    </form>
    {#if actuelles.length}
      <Bouton variante="discret" disabled={occupe} onclick={() => void retirer()}>Retirer de sa saga ({actuelles.map((s) => s.nom).join(', ')})</Bouton>
    {/if}
  {/if}
</Modale>

<style>
  .liste { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; max-height: 40vh; overflow: auto; }
  .liste button { display: flex; width: 100%; justify-content: space-between; align-items: center; gap: 12px; min-height: 48px; padding: 0 14px; border: 1px solid var(--bordure); border-radius: var(--rayon-s, 4px); background: transparent; color: inherit; font: inherit; cursor: pointer; text-align: left; }
  .liste button:hover:not(:disabled) { border-color: var(--lampe); }
  .discret { margin: 0; color: var(--discret); font-size: 0.9rem; }
  small { color: var(--discret); }
  .nouvelle { display: grid; gap: var(--espace-3, 12px); margin-top: var(--espace-3, 12px); }
</style>
