<script lang="ts">
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import type { Film, Suivi } from '@canape/partage';
  import { ErreurApi } from '$lib/api/client.ts';
  import { effacerSuivi, listerFilms, listerSuivi, modifierFilm, noterSuivi, urlImage } from '$lib/mediatheque/api.ts';
  import AjouterPlaylist from '$lib/mediatheque/AjouterPlaylist.svelte';
  import { formaterDuree } from '$lib/mediatheque/formats.ts';
  import { fractionVue, indexerSuivi, ouReprendre, urlRegarder } from '$lib/mediatheque/lecture-enfilee.ts';
  import { codeEpisode, codeSaisonEpisode, episodesManquants, parSaisonEpisode } from '$lib/mediatheque/series.ts';
  import { session } from '$lib/comptes/session.svelte.ts';
  import { BarreProgression, Bouton, Champ, Chargement, EtatVide, Icone, Modale, toast } from '$lib/ui/index.ts';
  import { urlSerie } from '$lib/mediatheque/series.ts';

  const titre = $derived(page.url.searchParams.get('t') ?? '');
  const proprio = $derived(Number(page.url.searchParams.get('p')));
  let episodes = $state<Film[] | null>(null);
  let erreur: string | null = $state(null);
  let suivi = $state(new Map<string, Suivi>());
  let choixPlaylist = $state(false);
  let renommage = $state(false);
  let nouveauTitre = $state('');
  let occupe = $state(false);
  let autres = $state<string[]>([]);
  const peutModifier = $derived(session.utilisateur?.id === proprio);

  async function ouvrirRenommage(): Promise<void> {
    nouveauTitre = titre; renommage = true;
    const tous = await listerFilms('tous', '', 'recents').catch(() => []);
    autres = [...new Set(tous.filter((f) => f.saison != null && f.proprietaireId === proprio).map((f) => f.titre))]
      .filter((t) => t.trim().toLowerCase() !== titre.trim().toLowerCase()).sort((a, b) => a.localeCompare(b, 'fr'));
  }
  async function appliquerRenommage(): Promise<void> {
    const t = nouveauTitre.trim();
    if (!t || t === titre || !episodes) return;
    occupe = true;
    try {
      for (const f of episodes) await modifierFilm(f.id, { titre: t });
      const fusion = autres.some((a) => a.trim().toLowerCase() === t.toLowerCase());
      toast.ok(fusion ? `Séries regroupées sous « ${t} ».` : `Série renommée en « ${t} ».`);
      renommage = false;
      await goto(urlSerie({ titre: t, proprietaireId: proprio }), { replaceState: true });
    } catch (e) { toast.erreur(e instanceof ErreurApi ? e.message : 'Impossible de renommer la série.'); }
    finally { occupe = false; }
  }

  $effect(() => {
    const t = titre.trim().toLowerCase(); const p = proprio;
    episodes = null; erreur = null;
    listerFilms('tous', titre, 'recents')
      .then(async (l) => {
        const eps = l.filter((f) => f.saison != null && f.proprietaireId === p && f.titre.trim().toLowerCase() === t).sort(parSaisonEpisode);
        suivi = indexerSuivi(await listerSuivi(eps.map((f) => f.id)).catch(() => []));
        episodes = eps;
      })
      .catch((e) => { erreur = e instanceof ErreurApi ? e.message : 'Impossible de charger la série.'; });
  });

  const tete = $derived(episodes?.find((f) => f.aAffiche) ?? episodes?.[0] ?? null);
  const saisons = $derived.by(() => {
    const m = new Map<number, Film[]>();
    for (const f of episodes ?? []) m.set(f.saison ?? 0, [...(m.get(f.saison ?? 0) ?? []), f]);
    return [...m];
  });
  const manquants = $derived(episodesManquants(episodes ?? []));
  const ids = $derived((episodes ?? []).map((f) => f.id));
  const reprise = $derived(episodes ? ouReprendre(episodes, suivi) : null);
  const episodeReprise = $derived(reprise && episodes ? episodes[reprise.index] ?? null : null);
  const vus = $derived((episodes ?? []).filter((f) => suivi.get(f.id)?.termine).length);

  const libelleBouton = $derived.by(() => {
    const e = episodeReprise;
    if (!e || !reprise) return 'Regarder';
    const c = codeEpisode(e);
    return reprise.type === 'reprise' ? `Reprendre ${c}` : reprise.type === 'suite' ? `Continuer · ${c}` : reprise.type === 'recommencer' ? 'Revoir depuis le début' : `Regarder ${c}`;
  });

  function lire(depart: number, position = 0): void { void goto(urlRegarder(ids, depart, position)); }
  function lireSaison(n: number): void {
    const dansSaison = (episodes ?? []).filter((f) => f.saison === n);
    const premier = dansSaison.find((f) => f.etat === 'pret' && !suivi.get(f.id)?.termine) ?? dansSaison.find((f) => f.etat === 'pret');
    if (premier) lire(ids.indexOf(premier.id), suivi.get(premier.id)?.termine ? 0 : suivi.get(premier.id)?.position ?? 0);
  }
  async function basculerVu(f: Film): Promise<void> {
    try {
      if (suivi.get(f.id)?.termine) { await effacerSuivi(f.id); const m = new Map(suivi); m.delete(f.id); suivi = m; }
      else suivi = new Map(suivi).set(f.id, await noterSuivi(f.id, { position: f.duree ?? 0, duree: f.duree, termine: true }));
    } catch (e) { toast.erreur(e instanceof ErreurApi ? e.message : 'Impossible de mettre à jour.'); }
  }
  const libelleDuree = (f: Film): string => (f.etat === 'analyse' ? 'Analyse…' : f.etat === 'erreur' ? 'Illisible' : formaterDuree(f.duree));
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
        {#if tete?.resumeSerie ?? tete?.resume}<p class="resume">{tete?.resumeSerie ?? tete?.resume}</p>{/if}
        <div class="actions">
          {#if reprise}<Bouton icone="lecture" onclick={() => lire(reprise!.index, reprise!.type === 'reprise' ? reprise!.position : 0)} data-test="lire-serie">{libelleBouton}</Bouton>{/if}
          <Bouton variante="secondaire" icone="playlist" onclick={() => { choixPlaylist = true; }} data-test="serie-playlist">Ajouter à une playlist</Bouton>
          {#if peutModifier}<Bouton variante="secondaire" icone="crayon" onclick={() => void ouvrirRenommage()} data-test="serie-renommer">Renommer / regrouper</Bouton>{/if}
        </div>
        {#if vus > 0}<p class="avance">{vus} épisode{vus > 1 ? 's' : ''} vu{vus > 1 ? 's' : ''} sur {episodes.length}</p>{/if}
      </div>
    </header>
    {#each saisons as [n, liste] (n)}
      <section>
        <div class="saison-tete">
          <h2>Saison {n}</h2>
          <Bouton variante="discret" taille="s" icone="lecture" onclick={() => lireSaison(n)} data-test="lire-saison">Regarder la saison</Bouton>
        </div>
        <ul class="episodes">
          {#each liste as f (f.id)}
            {@const s = suivi.get(f.id)}
            <li class:vu={s?.termine}>
              <a href="/galerie/{f.id}">
                <span class="code">{codeEpisode(f)}</span>
                <span class="infos">
                  <span class="nom">Épisode {f.episode}</span>
                  {#if s && !s.termine && s.position > 0}<BarreProgression valeur={fractionVue(s, f.duree)} libelle="Avancement de l'épisode {f.episode}" fine />{/if}
                </span>
                <span class="duree">{s?.termine ? 'Vu' : libelleDuree(f)}</span>
              </a>
              {#if f.etat === 'pret'}
                <button type="button" class="outil" onclick={() => lire(ids.indexOf(f.id), s && !s.termine ? s.position : 0)} aria-label="Lire l'épisode {f.episode}" data-test="lire-episode"><Icone nom="lecture" taille={18} /></button>
              {/if}
              {#if f.etat === 'pret'}
                <a class="outil" href={`/api/films/${f.id}/telecharger`} download aria-label="Télécharger l'épisode {f.episode}" data-test="telecharger-episode"><Icone nom="telecharger" taille={18} /></a>
              {/if}
              <button type="button" class="outil" onclick={() => void basculerVu(f)} aria-label={s?.termine ? `Marquer l'épisode ${f.episode} comme non vu` : `Marquer l'épisode ${f.episode} comme vu`} aria-pressed={!!s?.termine} data-test="basculer-vu"><Icone nom={s?.termine ? 'verifier' : 'oeil'} taille={18} /></button>
            </li>
          {/each}
        </ul>
        {#if manquants.get(n)?.length}
          <ul class="manquants" aria-label="Épisodes manquants de la saison {n}">
            {#each manquants.get(n)! as e (e)}
              <li><span class="code">{codeSaisonEpisode(n, e)}</span><span class="nom">Manquant</span>
                <a class="chercher" href="/recherche?q={encodeURIComponent(`${titre} ${codeSaisonEpisode(n, e)}`)}" data-test="chercher-manquant">Chercher</a></li>
            {/each}
          </ul>
        {/if}
      </section>
    {/each}
  {/if}
</div>

<Modale bind:ouverte={renommage} titre="Renommer ou regrouper">
  <p class="aide-renommer">Tape un nouveau titre pour renommer la série. Choisis le titre d'une autre série de ta liste pour regrouper les deux : tous les épisodes iront ensemble.</p>
  <Champ libelle="Titre de la série" bind:value={nouveauTitre} list="series-existantes" data-test="serie-nouveau-titre" />
  <datalist id="series-existantes">{#each autres as a (a)}<option value={a}></option>{/each}</datalist>
  {#snippet pied()}
    <Bouton variante="discret" onclick={() => { renommage = false; }}>Annuler</Bouton>
    <Bouton onclick={() => void appliquerRenommage()} disabled={occupe || !nouveauTitre.trim() || nouveauTitre.trim() === titre} data-test="serie-valider-titre">{occupe ? 'Enregistrement…' : 'Enregistrer'}</Bouton>
  {/snippet}
</Modale>

<AjouterPlaylist bind:ouverte={choixPlaylist} filmIds={ids} libelle={titre} />

<style>
  .page { padding: 0 0 64px; display: grid; gap: var(--e-5, 24px); }
  .retour { color: var(--doux); text-decoration: none; font-size: 0.875rem; min-height: 44px; display: inline-flex; align-items: center; width: fit-content; }
  .retour:hover { color: var(--texte); }
  .tete { display: flex; gap: var(--e-6, 32px); align-items: flex-start; }
  .tete img { width: clamp(120px, 22vw, 240px); flex: none; border-radius: var(--r-affiche, 4px); aspect-ratio: 2/3; object-fit: cover; box-shadow: var(--ombre-3); }
  .tete > div { min-width: 0; flex: 1; }
  h1 { margin: 0; font: 650 clamp(1.75rem, 3.5vw, 2.5rem)/1.08 var(--titre); letter-spacing: -0.03em; }
  .meta { margin: 8px 0; color: var(--doux); }
  .resume { max-width: 75ch; margin: 12px 0 0; line-height: 1.55; }
  .aide-renommer { margin: 0 0 14px; color: var(--doux); }
  .actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 18px; }
  .avance { margin: 12px 0 0; color: var(--doux); font-size: 0.875rem; }
  section { display: grid; gap: 10px; }
  .saison-tete { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-bottom: 8px; border-bottom: 1px solid var(--bord); }
  h2 { margin: 0; font: 600 1.2rem/1.2 var(--titre); letter-spacing: -0.015em; }
  .episodes { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
  .episodes li { display: flex; align-items: stretch; background: var(--s1); border: 1px solid var(--bord); border-radius: var(--r-m, 6px); overflow: hidden; transition: border-color var(--d-1) var(--ease), background var(--d-1) var(--ease); }
  .episodes li:hover, .episodes li:focus-within { border-color: var(--bord-champ); background: var(--s2); }
  .episodes a:not(.outil) { flex: 1; min-width: 0; display: flex; gap: var(--e-4, 16px); align-items: center; padding: 8px var(--e-4, 16px); text-decoration: none; color: inherit; min-height: 56px; }
  .episodes a:not(.outil):focus-visible, .outil:focus-visible { outline: 2px solid var(--texte); outline-offset: -2px; }
  .manquants { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
  .manquants li { display: flex; align-items: center; gap: var(--e-4, 16px); padding: 6px var(--e-4, 16px); min-height: 44px; border: 1px dashed var(--bord); border-radius: var(--r-m, 6px); color: var(--doux); }
  .manquants .nom { flex: 1; }
  .chercher { color: var(--texte); font-size: 0.875rem; min-height: 44px; display: inline-flex; align-items: center; padding: 0 8px; }
  .vu .code, .vu .nom { color: var(--doux); }
  .code { font-variant-numeric: tabular-nums; font-weight: 650; flex: none; min-width: 5.5ch; font-family: var(--mono); font-size: 0.9em; }
  .infos { flex: 1; min-width: 0; display: grid; gap: 6px; }
  .nom { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .duree { color: var(--doux); font-size: 0.875rem; flex: none; text-align: right; min-width: 4.5ch; font-variant-numeric: tabular-nums; }
  .vu .duree { color: var(--ok); font-weight: 600; }
  .outil { width: 52px; flex: none; text-decoration: none; border: 0; border-left: 1px solid var(--bord); border-radius: 0; background: transparent; color: var(--doux); cursor: pointer; display: grid; place-items: center; }
  .outil:hover { background: var(--s2); color: var(--texte); }
  .outil[aria-pressed='true'] { color: var(--ok); }
  @media (max-width: 640px) {
    .tete { gap: 16px; }
    .tete img { width: 96px; }
    .resume { display: none; }
    .outil { width: 48px; }
  }
</style>
