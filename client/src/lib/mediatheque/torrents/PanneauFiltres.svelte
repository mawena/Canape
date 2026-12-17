<script lang="ts">
  import type { LangueRecherche, SourceRecherche } from '@canape/partage';
  import { Bouton, Icone } from '$lib/ui/index.ts';
  import { FILTRES_VIDES, compteurs, nbFiltresActifs, type Filtres, type Resultat } from './regroupement.ts';

  interface Props { resultats: Resultat[]; filtres: Filtres; ouvert?: boolean }
  let { resultats, filtres = $bindable(), ouvert = $bindable(false) }: Props = $props();

  const LANGUES: Record<LangueRecherche, string> = { vf: 'VF', multi: 'MULTI', vostfr: 'VOSTFR', inconnue: 'Langue ?' };
  const ORIGINES: Record<SourceRecherche, string> = { apibay: 'The Pirate Bay', eztv: 'EZTV', torznab: 'Torznab' };

  const nb = $derived(nbFiltresActifs(filtres));
  const groupes = $derived([
    { cle: 'resolutions' as const, titre: 'Résolution', lib: (v: string) => v },
    { cle: 'langues' as const, titre: 'Langue', lib: (v: string) => LANGUES[v as LangueRecherche] ?? v },
    { cle: 'sourcesVideo' as const, titre: 'Source vidéo', lib: (v: string) => v },
    { cle: 'codecs' as const, titre: 'Codec', lib: (v: string) => v },
    { cle: 'origines' as const, titre: 'Site', lib: (v: string) => ORIGINES[v as SourceRecherche] ?? v },
  ].map((g) => ({ ...g, valeurs: compteurs(resultats, filtres, g.cle) })).filter((g) => g.valeurs.length > 0));

  function basculer(cle: 'resolutions' | 'langues' | 'sourcesVideo' | 'codecs' | 'origines', v: string): void {
    const l = filtres[cle] as string[];
    filtres = { ...filtres, [cle]: l.includes(v) ? l.filter((x) => x !== v) : [...l, v] };
  }
  const nombreChamp = (e: Event): number | null => { const v = (e.currentTarget as HTMLInputElement).value; return v === '' ? null : Math.max(0, Number(v)); };
</script>

<details class="panneau" bind:open={ouvert}>
  <summary>
    <Icone nom="reglages" taille={16} /> Filtres
    {#if nb}<span class="nb" aria-label={`${nb} filtre${nb > 1 ? 's' : ''} actif${nb > 1 ? 's' : ''}`}>{nb}</span>{/if}
    <Icone nom="chevron-bas" taille={16} />
  </summary>

  <div class="contenu">
    <div class="type" role="group" aria-label="Type">
      {#each [['tout', 'Tout'], ['film', 'Films'], ['serie', 'Séries']] as [id, lib] (id)}
        <button type="button" class="puce" aria-pressed={filtres.type === id} onclick={() => (filtres = { ...filtres, type: id as Filtres['type'] })}>{lib}</button>
      {/each}
    </div>

    {#each groupes as g (g.cle)}
      <fieldset>
        <legend>{g.titre}</legend>
        <div class="puces">
          {#each g.valeurs as v (v.valeur)}
            <button type="button" class="puce" aria-pressed={(filtres[g.cle] as string[]).includes(v.valeur)} onclick={() => basculer(g.cle, v.valeur)}>
              {g.lib(v.valeur)} <span class="n">{v.nombre}</span>
            </button>
          {/each}
        </div>
      </fieldset>
    {/each}

    <fieldset>
      <legend>Plus</legend>
      <div class="puces">
        <button type="button" class="puce" aria-pressed={filtres.hdr} onclick={() => (filtres = { ...filtres, hdr: !filtres.hdr })}>HDR / Dolby Vision</button>
      </div>
    </fieldset>

    <fieldset class="nombres">
      <legend>Taille et seeders</legend>
      <label>Taille min (Go)<input type="number" inputmode="decimal" min="0" step="0.5" value={filtres.tailleMin ?? ''} onchange={(e) => (filtres = { ...filtres, tailleMin: nombreChamp(e) })} /></label>
      <label>Taille max (Go)<input type="number" inputmode="decimal" min="0" step="0.5" value={filtres.tailleMax ?? ''} onchange={(e) => (filtres = { ...filtres, tailleMax: nombreChamp(e) })} /></label>
      <label>Seeders min<input type="number" inputmode="numeric" min="0" step="1" value={filtres.seedersMin || ''} onchange={(e) => (filtres = { ...filtres, seedersMin: nombreChamp(e) ?? 0 })} /></label>
    </fieldset>

    <div class="pied">
      <Bouton variante="discret" taille="s" icone="fermer" disabled={nb === 0} onclick={() => (filtres = { ...FILTRES_VIDES })}>Réinitialiser</Bouton>
    </div>
  </div>
</details>

<style>
  .panneau { border: 1px solid var(--bord); border-radius: var(--r-l); background: var(--s1); }
  summary { display: flex; align-items: center; gap: var(--e-2); padding: 0 var(--e-3); min-height: 44px; cursor: pointer; font-weight: 650; list-style: none; }
  summary::-webkit-details-marker { display: none; }
  summary :global(svg:last-child) { margin-left: auto; transition: transform var(--d-1) var(--ease); }
  .panneau[open] summary :global(svg:last-child) { transform: rotate(180deg); }
  summary:focus-visible { outline: 2px solid var(--lampe-vive); outline-offset: -2px; border-radius: var(--r-l); }
  .nb { background: var(--texte); color: var(--fond); border-radius: var(--r-pill); min-width: 20px; height: 20px; padding: 0 6px; display: inline-grid; place-items: center; font-size: 12px; }
  .contenu { display: grid; gap: var(--e-4); padding: var(--e-3); border-top: 1px solid var(--bord); }
  fieldset { border: 0; margin: 0; padding: 0; min-width: 0; display: grid; gap: 6px; }
  legend { font-size: 12px; font-weight: 650; letter-spacing: 0.06em; text-transform: uppercase; color: var(--discret); padding: 0; margin-bottom: 6px; }
  .puces, .type { display: flex; flex-wrap: wrap; gap: 6px; }
  .puce { display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 0 12px; border-radius: var(--r-pill); border: 1px solid var(--bord-champ); background: transparent; color: var(--texte);
    font: 550 14px/1 var(--texte-police); cursor: pointer; transition: background var(--d-1) var(--ease); }
  .puce:hover { background: var(--s2); }
  .puce[aria-pressed='true'] { background: var(--texte); color: var(--fond); border-color: var(--texte); }
  .puce:focus-visible { outline: 2px solid var(--lampe-vive); outline-offset: 2px; }
  .n { font-size: 12px; opacity: 0.7; font-variant-numeric: tabular-nums; }
  .nombres { grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: var(--e-3); }
  .nombres legend { grid-column: 1 / -1; }
  label { display: grid; gap: 4px; font-size: 13px; color: var(--doux); }
  input { min-height: 40px; padding: 0 10px; border: 1px solid var(--bord-champ); border-radius: var(--r-m); background: var(--s1); color: var(--texte); font: 500 15px var(--texte-police); width: 100%; box-sizing: border-box; }
  input:focus-visible { outline: 2px solid var(--lampe-vive); outline-offset: 1px; }
  .pied { display: flex; justify-content: flex-end; }
</style>
