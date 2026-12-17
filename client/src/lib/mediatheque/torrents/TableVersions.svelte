<script lang="ts">
  import type { LangueRecherche } from '@canape/partage';
  import { Bouton, Icone, formaterTaille } from '$lib/ui/index.ts';
  import { ajouts, copier } from './ajout.svelte.ts';
  import Pastille from './Pastille.svelte';
  import type { Resultat } from './regroupement.ts';

  interface Props { versions: Resultat[]; recommandeeId: string | null; peutAjouter: boolean; titre: string }
  let { versions, recommandeeId, peutAjouter, titre }: Props = $props();

  const LANGUES: Record<LangueRecherche, string> = { vf: 'VF', multi: 'MULTI', vostfr: 'VOSTFR', inconnue: 'Langue ?' };
  const ORIGINES = { apibay: 'TPB', eztv: 'EZTV', torznab: 'Torznab' } as const;
  let choisis = $state(new Set<string>());
  const libres = $derived(versions.filter((v) => !ajouts.faits.has(v.id)));
  const aEnvoyer = $derived(libres.filter((v) => choisis.has(v.id)));
  const toutCoche = $derived(libres.length > 0 && aEnvoyer.length === libres.length);
  function basculer(id: string, on: boolean) { const s = new Set(choisis); if (on) s.add(id); else s.delete(id); choisis = s; }
  function toutBasculer(on: boolean) { choisis = on ? new Set(libres.map((v) => v.id)) : new Set(); }
  async function ajouterChoix() {
    const lot = aEnvoyer; choisis = new Set();
    await Promise.all(lot.map((v) => ajouts.ajouter(v)));
  }
  const jour = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('fr') : '—');
</script>

{#if peutAjouter}
  <div class="lot">
    <label class="coche"><input type="checkbox" checked={toutCoche} disabled={libres.length === 0} onchange={(e) => toutBasculer(e.currentTarget.checked)} /> Tout sélectionner</label>
    <Bouton variante="primaire" taille="s" icone="plus" disabled={aEnvoyer.length === 0} onclick={() => void ajouterChoix()}>{aEnvoyer.length > 1 ? `Ajouter les ${aEnvoyer.length} sélectionnées` : 'Ajouter la sélection'}</Bouton>
  </div>
{/if}
<div class="defile">
  <table>
    <caption class="vh">Versions de {titre}</caption>
    <thead>
      <tr><th scope="col">Version</th><th scope="col">Caractéristiques</th><th scope="col" class="d">Taille</th><th scope="col" class="d">Seeders</th><th scope="col" class="d">Date</th><th scope="col"><span class="vh">Actions</span></th></tr>
    </thead>
    <tbody>
      {#each versions as v (v.id)}
        {@const fait = ajouts.faits.has(v.id)}
        <tr class:reco={v.id === recommandeeId}>
          <td class="nom"><div class="nom-bloc">
            {#if peutAjouter}<label class="coche"><input type="checkbox" checked={choisis.has(v.id)} disabled={fait} onchange={(e) => basculer(v.id, e.currentTarget.checked)} aria-label={`Sélectionner ${v.nom}`} /></label>{/if}
            <span class="nom-texte">{v.nom}</span>
            {#if v.id === recommandeeId}<Pastille ton="fort">Recommandée</Pastille>{/if}
            <span class="m">{formaterTaille(v.taille)} · {v.date ? jour(v.date) : '—'}</span>
          </div></td>
          <td>
            <span class="puces">
              <Pastille ton={v.langue === 'vostfr' ? 'alerte' : v.langue === 'inconnue' ? 'neutre' : 'ok'}>{v.versionLangue || LANGUES[v.langue]}</Pastille>
              {#if v.resolution}<Pastille ton="fort">{v.resolution}</Pastille>{/if}
              {#if v.sourceVideo}<Pastille>{v.sourceVideo}</Pastille>{/if}
              {#if v.hdr}<Pastille>{v.hdr}</Pastille>{/if}
              {#if v.codec}<Pastille>{v.codec}</Pastille>{/if}
              {#if v.audio}<Pastille>{v.audio}</Pastille>{/if}
              {#if v.equipe}<Pastille titre="Équipe de release">{v.equipe}</Pastille>{/if}
              <Pastille titre="Site">{v.indexeur ?? ORIGINES[v.source]}</Pastille>
            </span>
          </td>
          <td class="d num">{formaterTaille(v.taille)}</td>
          <td class="d num"><span class:zero={v.seeders === 0} class="s">{v.seeders}</span> <span class="l">/ {v.leechers}</span></td>
          <td class="d num">{jour(v.date)}</td>
          <td class="act">
            <button type="button" class="icone" aria-label={`Copier le nom de ${v.nom}`} title="Copier le nom" onclick={() => void copier(v.nom)}><Icone nom="copier" taille={16} /></button>
            {#if peutAjouter}
              <Bouton variante={v.id === recommandeeId ? 'primaire' : 'secondaire'} taille="s" icone={fait ? 'verifier' : 'plus'} disabled={fait} onclick={() => void ajouts.ajouter(v)}>{fait ? 'Ajouté' : 'Ajouter'}</Bouton>
            {:else}
              <Bouton variante="secondaire" taille="s" href={v.magnet}>Magnet</Bouton>
            {/if}
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .defile { overflow-x: auto; border: 1px solid var(--bord); border-radius: var(--r-l); background: var(--s1); }
  table { width: 100%; min-width: 760px; border-collapse: collapse; font-size: 14px; table-layout: fixed; }
  th:nth-child(1) { width: 32%; } th:nth-child(2) { width: auto; } th.d:nth-child(3) { width: 78px; } th.d:nth-child(4) { width: 92px; } th.d:nth-child(5) { width: 96px; } th:last-child { width: 176px; }
  th { text-align: left; font: 650 12px/1 var(--texte-police); letter-spacing: 0.06em; text-transform: uppercase; color: var(--discret); padding: 10px var(--e-3); border-bottom: 1px solid var(--bord); background: var(--s2); }
  td { padding: 10px var(--e-3); border-bottom: 1px solid var(--bord); vertical-align: middle; }
  tbody tr:last-child td { border-bottom: 0; }
  tr.reco td { background: var(--lampe-fond); }
  tr.reco td:first-child { box-shadow: inset 3px 0 0 var(--texte); }
  .nom-bloc { display: grid; gap: 4px; justify-items: start; }
  .lot { display: flex; align-items: center; justify-content: space-between; gap: var(--e-3); margin-bottom: var(--e-2); flex-wrap: wrap; }
  .coche { display: inline-flex; align-items: center; gap: var(--e-2); cursor: pointer; font-size: 14px; color: var(--doux); min-height: 32px; }
  .coche input { width: 18px; height: 18px; accent-color: var(--texte); cursor: pointer; }
  .nom-texte { overflow-wrap: anywhere; font-weight: 550; }
  .m { display: none; color: var(--discret); font-size: 13px; }
  .puces { display: flex; flex-wrap: wrap; gap: 4px; }
  .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
  .s { color: var(--ok); font-weight: 650; } .s.zero { color: var(--alerte); }
  .l { color: var(--discret); }
  .act { white-space: nowrap; text-align: right; }
  .act > :global(*) { vertical-align: middle; }
  .icone { background: transparent; border: 1px solid transparent; border-radius: var(--r-m); min-width: 44px; min-height: 44px; color: var(--doux); cursor: pointer; display: inline-grid; place-items: center; }
  .icone:hover { background: var(--s2); color: var(--texte); }
  .icone:focus-visible { outline: 2px solid var(--lampe-vive); outline-offset: 1px; }
  .vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  @media (max-width: 900px) {
    table { min-width: 0; }
    th:last-child { width: 176px; }
    th.d, td.d { display: none; }
    .m { display: block; }
  }
  @media (max-width: 640px) {
    thead { display: none; }
    tr { display: grid; grid-template-columns: 1fr auto; gap: 6px var(--e-2); padding: var(--e-3); border-bottom: 1px solid var(--bord); }
    tbody tr:last-child { border-bottom: 0; }
    td { display: block; padding: 0; border: 0; background: none !important; box-shadow: none !important; }
    td.nom { grid-column: 1 / -1; }
    td:nth-child(2) { grid-column: 1 / -1; }
    td.act { grid-column: 1 / -1; display: flex; justify-content: flex-end; align-items: center; gap: var(--e-2); }
    tr.reco { box-shadow: inset 3px 0 0 var(--texte); background: var(--lampe-fond); }
  }
</style>
