<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { ajouts } from '$lib/mediatheque/torrents/ajout.svelte.ts';
  import AfficheTitre from '$lib/mediatheque/torrents/AfficheTitre.svelte';
  import Pastille from '$lib/mediatheque/torrents/Pastille.svelte';
  import TableVersions from '$lib/mediatheque/torrents/TableVersions.svelte';
  import { etatRecherche as etat } from '$lib/mediatheque/torrents/recherche.svelte.ts';
  import { telechargements } from '$lib/mediatheque/torrents/telechargements.svelte.ts';
  import { cleDe, grouper, recommandee, sectionsVersions } from '$lib/mediatheque/torrents/regroupement.ts';
  import { Bouton, EtatVide, Icone, Squelette, formaterTaille } from '$lib/ui/index.ts';

  const cle = $derived(page.url.searchParams.get('cle') ?? '');
  const q = $derived(page.url.searchParams.get('q') ?? '');
  const groupe = $derived(grouper(etat.resultats.filter((r) => cleDe(r) === cle))[0] ?? null);
  const reco = $derived(groupe ? recommandee(groupe.versions) : null);
  const sections = $derived(groupe ? sectionsVersions(groupe.versions, groupe.type) : []);
  const peutAjouter = $derived(telechargements.peutAjouter !== false);
  const retour = $derived(`/recherche${etat.retour || (q ? `?${new URLSearchParams({ q })}` : '')}`);
  const LANGUES = { vf: 'VF', multi: 'MULTI', vostfr: 'VOSTFR', inconnue: 'Langue ?' } as const;

  onMount(() => {
    void telechargements.charger();
    // Arrivée directe sur l'adresse : pas de résultats en mémoire, on relance la recherche.
    if (!groupe && q.trim().length >= 2) void etat.lancer(q);
    return () => telechargements.arreter();
  });
</script>

<svelte:head><title>{groupe ? `${groupe.titre} · Recherche` : 'Recherche'}</title></svelte:head>

<main>
  <a class="retour" href={retour}><Icone nom="fleche-gauche" taille={16} /> Retour aux résultats</a>

  {#if groupe}
    <header class="tete">
      <AfficheTitre titre={groupe.titre} image={groupe.image} taille="grande" />
      <div class="infos">
        <p class="sur">{groupe.type === 'serie' ? 'Série' : 'Film'}</p>
        <h1>{groupe.titre}{#if groupe.annee} <span class="annee">({groupe.annee})</span>{/if}</h1>
        <p class="meta">{groupe.versions.length} version{groupe.versions.length > 1 ? 's' : ''} · jusqu’à {groupe.seeders} seeder{groupe.seeders > 1 ? 's' : ''}</p>
        <p class="puces">
          {#if groupe.meilleureResolution}<Pastille ton="fort">{groupe.meilleureResolution}</Pastille>{/if}
          {#each groupe.langues as l (l)}<Pastille ton={l === 'inconnue' ? 'neutre' : l === 'vostfr' ? 'alerte' : 'ok'}>{LANGUES[l]}</Pastille>{/each}
        </p>
        {#if reco}
          <div class="reco">
            <p class="reco-titre">Version recommandée</p>
            <p class="reco-nom">{reco.nom}</p>
            <p class="meta">{reco.versionLangue || LANGUES[reco.langue]}{reco.resolution ? ` · ${reco.resolution}` : ''}{reco.sourceVideo ? ` · ${reco.sourceVideo}` : ''} · {formaterTaille(reco.taille)} · {reco.seeders} seeder{reco.seeders > 1 ? 's' : ''}</p>
            {#if peutAjouter}
              <Bouton icone={ajouts.faits.has(reco.id) ? 'verifier' : 'plus'} disabled={ajouts.faits.has(reco.id)} onclick={() => void ajouts.ajouter(reco)}>{ajouts.faits.has(reco.id) ? 'Ajoutée' : 'Ajouter cette version'}</Bouton>
            {:else}
              <Bouton href={reco.magnet}>Ouvrir le magnet</Bouton>
            {/if}
          </div>
        {/if}
      </div>
    </header>

    {#each sections as s (s.cle)}
      <section class="section" aria-labelledby={`s-${s.cle}`}>
        <h2 id={`s-${s.cle}`}>{s.titre} <span class="nb">{s.versions.length}</span></h2>
        <TableVersions versions={s.versions} recommandeeId={reco?.id ?? null} {peutAjouter} titre={groupe.titre} />
      </section>
    {/each}
  {:else if etat.enCours}
    <div class="attente" aria-busy="true"><Squelette /> <Squelette /> <Squelette /></div>
  {:else}
    <EtatVide icone="recherche" titre="Titre introuvable" texte={etat.erreur || 'Ce titre n’apparaît plus dans les résultats. Relance la recherche pour le retrouver.'}>
      {#snippet actions()}<Bouton href={retour}>Retour à la recherche</Bouton>{/snippet}
    </EtatVide>
  {/if}
</main>

<style>
  main { padding: 0 0 64px; display: grid; gap: var(--e-5); }
  .retour { display: inline-flex; align-items: center; gap: 6px; color: var(--doux); text-decoration: none; min-height: 44px; justify-self: start; }
  .retour:hover { color: var(--texte); }
  .retour:focus-visible { outline: 2px solid var(--lampe-vive); outline-offset: 2px; border-radius: var(--r-s); }
  .tete { display: grid; grid-template-columns: auto 1fr; gap: var(--e-5); align-items: start; }
  .infos { display: grid; gap: var(--e-3); min-width: 0; justify-items: start; }
  .sur { margin: 0; font-size: 12px; font-weight: 650; letter-spacing: 0.08em; text-transform: uppercase; color: var(--discret); }
  h1 { margin: 0; font: 400 clamp(30px, 5vw, 48px)/1.1 var(--titre); overflow-wrap: anywhere; }
  .annee { color: var(--doux); margin-left: 0.25em; }
  .meta { margin: 0; color: var(--doux); font-size: 14px; }
  .puces { display: flex; flex-wrap: wrap; gap: 4px; margin: 0; }
  .reco { display: grid; gap: 6px; justify-items: start; padding: var(--e-4); border: 1px solid var(--bord-vif); border-radius: var(--r-l); background: var(--s1); max-width: 640px; width: 100%; box-sizing: border-box; }
  .reco-titre { margin: 0; font-size: 12px; font-weight: 650; letter-spacing: 0.06em; text-transform: uppercase; color: var(--discret); }
  .reco-nom { margin: 0; font-weight: 600; overflow-wrap: anywhere; }
  .reco :global(.bouton) { margin-top: var(--e-2); }
  .section { display: grid; gap: var(--e-3); }
  h2 { margin: 0; font: 650 18px/1.2 var(--texte-police); display: flex; align-items: center; gap: var(--e-2); }
  .nb { font-size: 13px; color: var(--discret); font-weight: 500; }
  .attente { display: grid; gap: var(--e-3); }
  @media (max-width: 640px) { .tete { grid-template-columns: 1fr; } }
</style>
