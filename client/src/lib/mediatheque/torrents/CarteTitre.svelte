<script lang="ts">
  import type { LangueRecherche } from '@canape/partage';
  import { Icone } from '$lib/ui/index.ts';
  import AfficheTitre from './AfficheTitre.svelte';
  import Pastille from './Pastille.svelte';
  import type { Groupe } from './regroupement.ts';

  interface Props { groupe: Groupe; href: string }
  let { groupe, href }: Props = $props();
  const LANGUES: Record<LangueRecherche, string> = { vf: 'VF', multi: 'MULTI', vostfr: 'VOSTFR', inconnue: 'Langue ?' };
  const n = $derived(groupe.versions.length);
</script>

<a class="carte" {href} aria-label={`${groupe.titre}${groupe.annee ? ` (${groupe.annee})` : ''}, ${n} version${n > 1 ? 's' : ''}`}>
  <AfficheTitre titre={groupe.titre} image={groupe.image} />
  <div class="corps">
    <h3>{groupe.titre}</h3>
    <p class="meta">{groupe.annee ?? '—'} · {groupe.type === 'serie' ? 'Série' : 'Film'} · {n} version{n > 1 ? 's' : ''}</p>
    <p class="puces">
      {#if groupe.meilleureResolution}<Pastille ton="fort">{groupe.meilleureResolution}</Pastille>{/if}
      {#each groupe.langues as l (l)}<Pastille ton={l === 'inconnue' ? 'neutre' : l === 'vostfr' ? 'alerte' : 'ok'}>{LANGUES[l]}</Pastille>{/each}
    </p>
    <p class="graines" class:vide={groupe.seeders === 0}><Icone nom="telecharger" taille={14} /> {groupe.seeders} seeder{groupe.seeders > 1 ? 's' : ''}</p>
  </div>
</a>

<style>
  .carte { display: grid; grid-template-rows: auto 1fr; gap: var(--e-2); color: inherit; text-decoration: none; padding: var(--e-2); border: 1px solid var(--bord); border-radius: var(--r-l); background: var(--s1);
    transition: border-color var(--d-1) var(--ease), background var(--d-1) var(--ease); min-width: 0; }
  .carte:hover { border-color: var(--bord-vif); background: var(--s2); }
  .carte:focus-visible { outline: 2px solid var(--lampe-vive); outline-offset: 2px; }
  .corps { display: grid; gap: 6px; align-content: start; min-width: 0; padding: 0 2px 2px; }
  h3 { font: 650 15px/1.25 var(--texte-police); margin: 0; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .meta { color: var(--doux); font-size: 13px; margin: 0; }
  .puces { display: flex; flex-wrap: wrap; gap: 4px; margin: 0; }
  .graines { display: flex; align-items: center; gap: 5px; color: var(--discret); font-size: 13px; margin: 0; font-variant-numeric: tabular-nums; }
  .graines.vide { color: var(--alerte); }
</style>
