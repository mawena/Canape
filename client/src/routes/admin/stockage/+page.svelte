<script lang="ts">
  import type { Stockage } from '@canape/partage';
  import { api, ErreurApi } from '$lib/api/client.ts';
  import { formaterOctets, pourcentage } from '$lib/comptes/format.ts';
  import { BarreProgression, Bouton, Carte, Chargement, toast } from '$lib/ui/index.ts';

  let stockage = $state<Stockage | null>(null);
  let echec = $state<string | null>(null);

  $effect(() => {
    api.get<Stockage>('/api/admin/stockage').then((s) => { stockage = s; }, (x: unknown) => {
      echec = x instanceof ErreurApi ? x.message : 'Impossible de lire l’espace disque.';
    });
  });

  interface Doublon { proprietaireId: number; prenom: string; motif: string; films: Array<{ id: string; titre: string; taille: number; etat: string; vus: number }> }
  let doublons = $state<Doublon[]>([]);
  let occupe = $state(false);
  const charger = (): void => { api.get<Doublon[]>('/api/admin/doublons').then((d) => { doublons = d; }, () => undefined); };
  $effect(charger);
  async function retirer(): Promise<void> {
    occupe = true;
    try { const r = await api.post<{ retires: number }>('/api/admin/doublons/retirer', {}); toast.ok(`${r.retires} doublon${r.retires > 1 ? 's' : ''} retiré${r.retires > 1 ? 's' : ''}.`); charger(); }
    catch (e) { toast.erreur(e instanceof ErreurApi ? e.message : 'Échec.'); } finally { occupe = false; }
  }
  async function purgerCache(): Promise<void> {
    occupe = true;
    try {
      const r = await api.post<{ liberes: number }>('/api/admin/lecture/purger', {});
      toast.ok(`${formaterOctets(r.liberes)} libérés.`);
      stockage = await api.get<Stockage>('/api/admin/stockage');
    } catch (e) { toast.erreur(e instanceof ErreurApi ? e.message : 'Échec.'); } finally { occupe = false; }
  }
  const utilise = $derived(stockage ? stockage.disque.total - stockage.disque.libre : 0);
  const critique = $derived(stockage ? pourcentage(utilise, stockage.disque.total) >= 95 : false);
</script>

<svelte:head><title>Espace disque · Canapé</title></svelte:head>

<h1>Espace disque</h1>
{#if echec}
  <p>{echec}</p>
{:else if !stockage}
  <Chargement />
{:else}
  <Carte titre="Disque">
    <BarreProgression valeur={stockage.disque.total ? utilise / stockage.disque.total : 0} libelle="Disque utilisé" />
    <p>{formaterOctets(stockage.disque.libre)} libres sur {formaterOctets(stockage.disque.total)}.</p>
    {#if critique}<p class="alerte">Il reste {formaterOctets(stockage.disque.libre)} : pense à faire de la place.</p>{/if}
    <p class="doux">Films : {formaterOctets(stockage.films)} · Cache de lecture : {formaterOctets(stockage.cache)} (plafond {formaterOctets(stockage.cacheMax)}).</p>
    <p class="doux">Les fichiers les moins regardés partent d’abord.</p>
    <div class="actions"><Bouton variante="secondaire" taille="s" disabled={occupe} onclick={() => void purgerCache()} data-test="purger-cache">Vider la moitié du cache</Bouton></div>
  </Carte>
  <Carte titre="Doublons">
    {#if doublons.length === 0}
      <p class="doux">Aucun doublon : chaque fichier et chaque épisode n'apparaît qu'une fois.</p>
    {:else}
      <ul class="liste">
        {#each doublons as d, i (i)}
          <li><div class="ligne"><strong>{d.films[0]?.titre}</strong><span class="doux">{d.prenom} · {d.motif} · {d.films.length} fiches</span></div></li>
        {/each}
      </ul>
      <p class="doux">Le fichier le plus regardé est conservé.</p>
      <div class="actions"><Bouton variante="secondaire" taille="s" disabled={occupe} onclick={() => void retirer()} data-test="retirer-doublons">Retirer les doublons</Bouton></div>
    {/if}
  </Carte>
  <Carte titre="Par personne">
    <ul class="liste">
      {#each stockage.parUtilisateur as u (u.utilisateurId)}
        <li>
          <div class="ligne"><strong>{u.prenom}</strong><span class="doux">{formaterOctets(u.octets)} / {u.quotaOctets === null ? 'illimité' : formaterOctets(u.quotaOctets)}</span></div>
          {#if u.quotaOctets !== null}<BarreProgression valeur={u.quotaOctets > 0 ? u.octets / u.quotaOctets : 1} libelle={`Espace de ${u.prenom}`} />{/if}
        </li>
      {/each}
    </ul>
  </Carte>
{/if}

<style>
  .liste { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--e-4); }
  li { display: grid; gap: var(--e-2); }
  .ligne { display: flex; justify-content: space-between; gap: var(--e-3); flex-wrap: wrap; }
  .doux { color: var(--doux); font-variant-numeric: tabular-nums; }
  .alerte { color: var(--mal); margin: 0; }
  p { margin: 0; }
  .actions { margin-top: var(--e-3); }
</style>
