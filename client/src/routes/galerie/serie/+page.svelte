<script lang="ts">
  import { page } from '$app/state';
  import type { Film } from '@canape/partage';
  import { ErreurApi } from '$lib/api/client.ts';
  import { listerFilms, urlImage } from '$lib/mediatheque/api.ts';
  import { formaterDuree } from '$lib/mediatheque/formats.ts';
  import { codeEpisode, parSaisonEpisode } from '$lib/mediatheque/series.ts';
  import { Chargement, EtatVide } from '$lib/ui/index.ts';

  const titre = $derived(page.url.searchParams.get('t') ?? '');
  const proprio = $derived(Number(page.url.searchParams.get('p')));
  let episodes = $state<Film[] | null>(null);
  let erreur: string | null = $state(null);

  $effect(() => {
    const t = titre.trim().toLowerCase(); const p = proprio;
    episodes = null; erreur = null;
    listerFilms('tous', titre, 'recents')
      .then((l) => { episodes = l.filter((f) => f.saison != null && f.proprietaireId === p && f.titre.trim().toLowerCase() === t).sort(parSaisonEpisode); })
      .catch((e) => { erreur = e instanceof ErreurApi ? e.message : 'Impossible de charger la série.'; });
  });

  const tete = $derived(episodes?.find((f) => f.aAffiche) ?? episodes?.[0] ?? null);
  const saisons = $derived.by(() => {
    const m = new Map<number, Film[]>();
    for (const f of episodes ?? []) m.set(f.saison ?? 0, [...(m.get(f.saison ?? 0) ?? []), f]);
    return [...m];
  });
</script>

<svelte:head><title>{titre} · Canapé</title></svelte:head>

<div class="page">
  <a class="retour" href="/galerie">← Galerie</a>
  {#if erreur}
    <p role="alert">{erreur}</p>
  {:else if episodes === null}
    <Chargement />
  {:else if episodes.length === 0}
    <EtatVide titre="Série introuvable" texte="Aucun épisode de cette série n'est visible pour toi." />
  {:else}
    <header class="tete">
      {#if tete?.aAffiche}<img src={urlImage(tete, 'affiche')} alt="" />{/if}
      <div>
        <h1>{titre}</h1>
        <p class="meta">{[tete?.annee, `${episodes.length} épisode${episodes.length > 1 ? 's' : ''}`, tete?.genres.join(', ')].filter(Boolean).join(' · ')}</p>
        {#if tete?.resume}<p class="resume">{tete.resume}</p>{/if}
      </div>
    </header>
    {#each saisons as [n, liste] (n)}
      <section>
        <h2>Saison {n}</h2>
        <ul class="episodes">
          {#each liste as f (f.id)}
            <li>
              <a href="/galerie/{f.id}">
                <span class="code">{codeEpisode(f)}</span>
                <span class="nom">Épisode {f.episode}</span>
                <span class="duree">{f.etat === 'analyse' ? 'Analyse…' : f.etat === 'erreur' ? 'Illisible' : formaterDuree(f.duree)}</span>
              </a>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
  {/if}
</div>

<style>
  .page { padding: 24px; display: grid; gap: 20px; }
  .retour { color: var(--discret, #9f99ad); text-decoration: none; font-size: 0.875rem; }
  .tete { display: flex; gap: 24px; align-items: flex-start; flex-wrap: wrap; }
  .tete img { width: 160px; border-radius: 4px; aspect-ratio: 2/3; object-fit: cover; }
  h1 { margin: 0; font: 400 2rem/1.1 var(--titre); }
  h2 { margin: 0 0 8px; font-size: 1.1rem; }
  .meta { margin: 6px 0; color: var(--discret, #9f99ad); }
  .resume { max-width: 75ch; margin: 8px 0 0; }
  .episodes { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); }
  .episodes a { display: flex; gap: 12px; align-items: center; padding: 12px 14px; border: 1px solid var(--bordure, #3a3745); border-radius: 4px; text-decoration: none; color: inherit; min-height: 44px; }
  .episodes a:hover { border-color: var(--lampe, #b3201b); }
  .code { font-variant-numeric: tabular-nums; font-weight: 650; }
  .nom { flex: 1; }
  .duree { color: var(--discret, #9f99ad); font-size: 0.875rem; }
</style>
