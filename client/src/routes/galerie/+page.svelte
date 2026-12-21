<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import type { EtatEnvie, Film, SagaManuelle, VueFilms } from '@canape/partage';
  import { api, ErreurApi } from '$lib/api/client.ts';
  import { listerFilms, listerSagas, supprimerFilm, type TriFilms } from '$lib/mediatheque/api.ts';
  import AjouterSaga from '$lib/mediatheque/AjouterSaga.svelte';
  import ModaleSaga from '$lib/mediatheque/ModaleSaga.svelte';
  import AjouterPlaylist from '$lib/mediatheque/AjouterPlaylist.svelte';
  import GrilleFilms from '$lib/mediatheque/GrilleFilms.svelte';
  import PanneauTeleversement from '$lib/mediatheque/PanneauTeleversement.svelte';
  import { EVENEMENT_CATALOGUE, menuContextuel } from '$lib/mediatheque/menu-contextuel.svelte.ts';
  import { televersements } from '$lib/mediatheque/televersements.svelte.ts';
  import ModaleAjoutTorrent from '$lib/mediatheque/torrents/ModaleAjoutTorrent.svelte';
  import PanneauTelechargements from '$lib/mediatheque/torrents/PanneauTelechargements.svelte';
  import { telechargements } from '$lib/mediatheque/torrents/telechargements.svelte.ts';
  import { Bouton, Champ, Chargement, EtatVide, Icone, Modale, toast } from '$lib/ui/index.ts';

  const FILTRES: Array<{ valeur: VueFilms; libelle: string }> = [
    { valeur: 'tous', libelle: 'Tous' },
    { valeur: 'miens', libelle: 'Les miens' },
    { valeur: 'partages', libelle: 'Partagés avec moi' },
  ];

  const filtre = $derived((['miens', 'partages', 'tous'].includes(page.url.searchParams.get('filtre') ?? '') ? page.url.searchParams.get('filtre') : 'tous') as VueFilms);
  const q = $derived(page.url.searchParams.get('q') ?? '');
  let tri: TriFilms = $state('recents');
  let recherche = $state(page.url.searchParams.get('q') ?? '');
  let films: Film[] | null = $state(null);
  let erreur: string | null = $state(null);
  let survol = $state(false);
  // Sélection multiple : cocher des films pour les ajouter à une playlist ou les supprimer.
  let selectionActive = $state(false);
  let selection: Set<string> = $state(new Set());
  let playlistOuverte = $state(false);
  let sagaOuverte = $state(false);
  let nouvelleSaga = $state(false);
  let sagas: SagaManuelle[] = $state([]);
  let suppressionOuverte = $state(false);
  let suppressionEnCours = $state(false);
  /** `/series` montre seulement les séries, `/galerie` seulement les films. */
  const modeSerie = $derived(page.url.pathname.startsWith('/series'));
  /** Les sagas manuelles ne s'appliquent qu'à la galerie complète (pas à une recherche, ni aux séries, ni aux films des autres). */
  const avecSagas = $derived(!modeSerie && !q && filtre !== 'partages');
  const mot = $derived(modeSerie ? 'série' : 'film');
  const affiches = $derived((films as Film[] | null)?.filter((f) => (f.saison != null) === modeSerie) ?? null);
  const tous = $derived((affiches ?? []) as Film[]);
  const choisis = $derived(tous.filter((f) => selection.has(f.id)));
  const supprimables = $derived(choisis.filter((f) => f.modifiable));
  function basculerSelection(fs: Film[]): void {
    const s = new Set(selection);
    if (fs.every((f) => s.has(f.id))) fs.forEach((f) => s.delete(f.id)); else fs.forEach((f) => s.add(f.id));
    selection = s;
  }
  function ouvrirDeplacement(): void {
    menuContextuel.cible = { films: choisis, titre: `${choisis.length} sélectionné${choisis.length > 1 ? 's' : ''}` };
    menuContextuel.deplacement = true;
  }
  function quitterSelection(): void { selectionActive = false; selection = new Set(); }
  function toutSelectionner(): void {
    selection = selection.size === tous.length ? new Set() : new Set(tous.map((f) => f.id));
  }
  async function supprimerChoisis(): Promise<void> {
    suppressionEnCours = true;
    let echecs = 0;
    for (const f of supprimables) {
      try { await supprimerFilm(f.id); } catch { echecs++; }
    }
    suppressionEnCours = false; suppressionOuverte = false;
    const ok = supprimables.length - echecs;
    if (ok) toast.ok(`${ok} film${ok > 1 ? 's' : ''} supprimé${ok > 1 ? 's' : ''}.`);
    if (echecs) toast.erreur(`${echecs} film${echecs > 1 ? 's n’ont' : ' n’a'} pas pu être supprimé${echecs > 1 ? 's' : ''}.`);
    quitterSelection();
    await charger();
  }
  let selecteur: HTMLInputElement | undefined = $state();
  // `/galerie?ajouter=1` (bouton « Ajouter un film » de la barre du haut) : ouvre le choix de fichiers. La navigation
  // monopage garde l'activation du clic d'origine ; si le navigateur refuse, le bouton de la page reste là.
  // Si les torrents sont permis, on propose d'abord le choix « Depuis mon ordinateur » / « Par torrent ».
  let ajoutDemande = false;
  let choixOuvert = $state(false);
  let torrentOuvert = $state(false);
  let fichierTorrent: File | null = $state(null);
  $effect(() => {
    if (ajoutDemande || !selecteur || page.url.searchParams.get('ajouter') !== '1' || telechargements.peutAjouter === null) return;
    ajoutDemande = true;
    ouvrirAjout();
    naviguer({ ajouter: null });
  });

  function ouvrirAjout(): void {
    if (telechargements.peutAjouter) choixOuvert = true; else selecteur?.click();
  }
  let lienOuvert = $state(false);
  let lien = $state('');
  let lienErreur: string | null = $state(null);
  let lienEnvoi = $state(false);
  function ajouterLien(): void { choixOuvert = false; lien = ''; lienErreur = null; lienOuvert = true; }
  async function envoyerLien(ev: Event): Promise<void> {
    ev.preventDefault();
    if (lienEnvoi) return;
    if (!/^https?:\/\//i.test(lien.trim())) { lienErreur = 'Colle une adresse qui commence par http:// ou https://.'; return; }
    lienEnvoi = true; lienErreur = null;
    try {
      const r = await api.post<{ nom: string }>('/api/films/depuis-lien', { lien: lien.trim() });
      lienOuvert = false;
      toast.ok(`« ${r.nom} » se télécharge : il arrivera dans ta galerie.`);
    } catch (e) { lienErreur = e instanceof Error ? e.message : 'Le lien a échoué.'; }
    finally { lienEnvoi = false; }
  }
  function ouvrirTorrent(fichier: File | null = null): void {
    fichierTorrent = fichier;
    choixOuvert = false;
    torrentOuvert = true;
  }

  // Suivi des torrents : liste au chargement de la page, arrêt en la quittant.
  $effect(() => {
    void telechargements.charger();
    return () => telechargements.arreter();
  });
  // Un torrent terminé : toast, et la carte du film apparaît dans la grille (en analyse puis prête).
  $effect(() => telechargements.surTermine((t) => {
    toast.ok(`${t.nom ?? 'Le film'} est dans ta galerie.`);
    void charger();
  }));
  let compteurSurvol = 0;

  function naviguer(maj: Record<string, string | null>): void {
    const u = new URL(page.url);
    for (const [k, v] of Object.entries(maj)) {
      if (v) u.searchParams.set(k, v); else u.searchParams.delete(k);
    }
    void goto(u, { replaceState: true, keepFocus: true, noScroll: true });
  }

  // Recherche différée pour ne pas appeler l'API à chaque touche.
  $effect(() => {
    const r = recherche;
    const t = setTimeout(() => { if (r !== q) naviguer({ q: r.trim() || null }); }, 250);
    return () => clearTimeout(t);
  });

  /** Cœur d'une affiche : l'envie et le nombre rendus par le serveur remplacent ceux de la carte. */
  function surEnvie(etat: EtatEnvie): void {
    if (films) films = films.map((f) => (f.id === etat.filmId ? { ...f, envie: etat.moi, nbEnvies: etat.nombre } : f));
  }

  async function charger(): Promise<void> {
    try {
      films = await listerFilms(filtre, q, tri);
      sagas = await listerSagas().catch(() => sagas);
      erreur = null;
    } catch (e) {
      erreur = e instanceof ErreurApi ? e.message : 'Impossible de charger les films.';
    }
  }

  $effect(() => {
    void filtre; void q; void tri;
    void charger();
  });

  // Tant qu'un film est en cours d'analyse, la grille se rafraîchit toute seule.
  $effect(() => {
    if (!films?.some((f) => f.etat === 'analyse')) return;
    const i = setInterval(() => void charger(), 3000);
    return () => clearInterval(i);
  });

  // Un envoi terminé apparaît tout de suite dans la grille.
  $effect(() => televersements.surTermine(() => { void charger(); }));
  $effect(() => {
    const maj = () => void charger();
    window.addEventListener(EVENEMENT_CATALOGUE, maj);
    return () => window.removeEventListener(EVENEMENT_CATALOGUE, maj);
  });

  function ajouter(fichiers: Iterable<File>): void {
    const { refuses } = televersements.ajouter(fichiers);
    if (refuses.length) toast.erreur(`${refuses.length === 1 ? `« ${refuses[0]} » n’est pas une vidéo` : `${refuses.length} fichiers ne sont pas des vidéos`} : ${refuses.length === 1 ? 'il est' : 'ils sont'} ignoré${refuses.length === 1 ? '' : 's'}.`);
  }

  function entree(e: DragEvent): void {
    if (!e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    compteurSurvol++;
    survol = true;
  }
  function sortie(): void { compteurSurvol = Math.max(0, compteurSurvol - 1); if (!compteurSurvol) survol = false; }
  function depose(e: DragEvent): void {
    e.preventDefault();
    compteurSurvol = 0; survol = false;
    const tous = Array.from(e.dataTransfer?.files ?? []);
    // Un `.torrent` déposé part vers l'ajout par torrent au lieu d'être refusé comme vidéo.
    const torrents = tous.filter((f) => /\.torrent$/i.test(f.name));
    const autres = tous.filter((f) => !/\.torrent$/i.test(f.name));
    if (torrents.length) {
      if (telechargements.peutAjouter) ouvrirTorrent(torrents[0]!);
      else toast.erreur('Tu ne peux pas ajouter de film par torrent ici.');
    }
    if (autres.length) ajouter(autres);
  }
</script>

<svelte:head><title>Films · Canapé</title></svelte:head>
<svelte:window ondragenter={entree} ondragleave={sortie} ondragover={(e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); }} ondrop={depose} />

<main>
  <header class="entete">
    <h1>{modeSerie ? 'Séries' : 'Films'}</h1>
    <div class="actions-entete">
      {#if affiches && affiches.length}
        <Bouton variante="discret" onclick={() => (selectionActive ? quitterSelection() : (selectionActive = true))} data-test="selectionner">{selectionActive ? 'Terminer' : 'Sélectionner'}</Bouton>
      {/if}
      {#if avecSagas}<Bouton variante="discret" icone="plus" onclick={() => (nouvelleSaga = true)} data-test="nouvelle-saga">Nouvelle saga</Bouton>{/if}
      <Bouton icone="plus" onclick={ouvrirAjout} data-test="ajouter-film">{modeSerie ? 'Ajouter une série' : 'Ajouter un film'}</Bouton>
    </div>
    <input bind:this={selecteur} type="file" multiple accept="video/*,.mkv,.mp4,.m4v,.mov,.avi,.webm,.ts,.m2ts" hidden
      onchange={() => { if (selecteur?.files) ajouter(Array.from(selecteur.files)); if (selecteur) selecteur.value = ''; }} />
  </header>

  <div class="outils">
    <div class="onglets" role="tablist" aria-label="Quels films">
      {#each FILTRES as f (f.valeur)}
        <button role="tab" type="button" aria-selected={filtre === f.valeur} class:actif={filtre === f.valeur} onclick={() => naviguer({ filtre: f.valeur === 'tous' ? null : f.valeur })}>{f.libelle}</button>
      {/each}
    </div>
    <input class="recherche" type="search" placeholder={`Chercher ${modeSerie ? 'une série' : 'un film'}`} aria-label={`Chercher ${modeSerie ? 'une série' : 'un film'}`} bind:value={recherche} />
    <label class="tri">
      <span class="vh">Trier par</span>
      <select bind:value={tri} aria-label="Trier par">
        <option value="recents">Récents</option>
        <option value="titre">Titre</option>
        <option value="annee">Année</option>
      </select>
    </label>
  </div>


  {#if erreur}
    <p class="erreur" role="alert">{erreur}</p>
  {:else if films === null}
    <Chargement />
  {:else if affiches!.length === 0 && !(avecSagas && sagas.length)}
    {#if q}
      <EtatVide titre="Rien ne correspond" texte={`Aucun titre ne s’appelle « ${q} ».`} />
    {:else if filtre === 'partages'}
      <EtatVide titre="Rien n’est partagé avec toi" texte="Quand quelqu’un partagera un film avec toi, il apparaîtra ici." />
    {:else}
      <EtatVide titre="Rien à l’affiche pour l’instant" texte={modeSerie ? 'Dépose les épisodes d’une série ici, ils seront regroupés par titre.' : 'Dépose un film ici, il sera prêt à regarder dès qu’il est arrivé.'}>
        {#snippet actions()}<Bouton icone="plus" onclick={ouvrirAjout}>Ajouter un film</Bouton>{/snippet}
      </EtatVide>
    {/if}
  {:else}
    {#if selectionActive}
      <div class="barre-selection" role="toolbar" aria-label="Sélection" data-test="barre-selection">
        <strong class="tn" aria-live="polite">{choisis.length} sélectionné{choisis.length > 1 ? 's' : ''}</strong>
        <Bouton variante="discret" onclick={toutSelectionner}>{selection.size === affiches!.length ? 'Tout décocher' : 'Tout cocher'}</Bouton>
        <Bouton disabled={!choisis.length} onclick={() => (playlistOuverte = true)} data-test="selection-playlist">Ajouter à une playlist</Bouton>
        <Bouton variante="discret" disabled={!choisis.length || choisis.some((f) => f.saison != null)} onclick={() => (sagaOuverte = true)} data-test="selection-saga">Ranger dans une saga</Bouton>
        <Bouton variante="discret" disabled={!supprimables.length} onclick={ouvrirDeplacement} data-test="selection-deplacer">Déplacer vers…</Bouton>
        <Bouton variante="discret" disabled={choisis.length !== 1} href={choisis.length === 1 ? `/seances/nouvelle?film=${choisis[0]!.id}` : undefined} data-test="selection-seance">Lancer une séance</Bouton>
        <Bouton variante="discret" disabled={!supprimables.length} onclick={() => (suppressionOuverte = true)} data-test="selection-supprimer">Supprimer{supprimables.length ? ` (${supprimables.length})` : ''}</Bouton>
      </div>
    {/if}
    <GrilleFilms films={affiches!} {surEnvie} sagasManuelles={avecSagas ? sagas : undefined} selection={selectionActive ? selection : undefined} surBascule={basculerSelection} />
  {/if}

  <PanneauTeleversement />
  <PanneauTelechargements />
</main>

<AjouterSaga bind:ouverte={sagaOuverte} filmIds={choisis.map((f) => f.id)} libelle={choisis.length === 1 ? choisis[0]!.titre : `${choisis.length} films`} surFait={() => { quitterSelection(); void charger(); }} />
<ModaleSaga bind:ouverte={nouvelleSaga} {sagas} surFait={() => void charger()} />
<AjouterPlaylist bind:ouverte={playlistOuverte} filmIds={choisis.map((f) => f.id)} libelle={choisis.length === 1 ? choisis[0]!.titre : `${choisis.length} films`} />
<Modale bind:ouverte={suppressionOuverte} titre="Supprimer la sélection ?">
  <p>{supprimables.length} film{supprimables.length > 1 ? 's seront supprimés' : ' sera supprimé'} pour de bon{choisis.length > supprimables.length ? ` (les ${choisis.length - supprimables.length} films des autres ne sont pas touchés)` : ''}.</p>
  <div class="boutons-modale">
    <Bouton variante="discret" onclick={() => (suppressionOuverte = false)}>Annuler</Bouton>
    <Bouton chargement={suppressionEnCours} onclick={supprimerChoisis} data-test="confirmer-suppression">Supprimer</Bouton>
  </div>
</Modale>

{#if telechargements.peutAjouter}
<Modale bind:ouverte={choixOuvert} titre="Ajouter un film">
  <div class="choix">
    <button type="button" class="option" data-test="ajouter-ordinateur" onclick={() => { choixOuvert = false; selecteur?.click(); }}>
      <Icone nom="televerser" /><span><strong>Depuis mon ordinateur</strong><span class="t-petit">Choisis ou dépose un fichier vidéo.</span></span>
    </button>
    <button type="button" class="option" data-test="ajouter-lien" onclick={ajouterLien}>
      <Icone nom="lien" /><span><strong>Par lien direct</strong><span class="t-petit">L’adresse d’un fichier vidéo : Canapé le télécharge.</span></span>
    </button>
    <button type="button" class="option" data-test="ajouter-torrent" onclick={() => ouvrirTorrent()}>
      <Icone nom="lien" /><span><strong>Par torrent</strong><span class="t-petit">Un lien magnet ou un fichier .torrent.</span></span>
    </button>
  </div>
</Modale>
<Modale bind:ouverte={lienOuvert} titre="Ajouter par lien direct">
  <form onsubmit={envoyerLien} novalidate>
    <Champ libelle="Adresse du fichier vidéo" bind:value={lien} placeholder="https://…/film.mp4" autocomplete="off" spellcheck="false"
      data-test="champ-lien" erreur={lienErreur} aide="Canapé télécharge le fichier puis l’ajoute à ta galerie." />
    <Bouton type="submit" data-test="envoyer-lien" disabled={lienEnvoi}>{lienEnvoi ? 'Vérification…' : 'Télécharger'}</Bouton>
  </form>
</Modale>
<ModaleAjoutTorrent bind:ouverte={torrentOuvert} fichierInitial={fichierTorrent} />
{/if}

{#if survol}
  <div class="voile" aria-hidden="true"><p>Dépose pour envoyer</p></div>
{/if}

<style>
  main { padding: 0 0 64px; display: grid; gap: var(--e-5); }
  .entete { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; }
  h1 { font: 650 clamp(1.75rem, 3vw, 2.25rem)/1.1 var(--titre); letter-spacing: -0.025em; margin: 0; }
  .actions-entete { display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
  .barre-selection { position: sticky; top: 0; z-index: 20; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 10px 14px; background: var(--s1); border: 1px solid var(--bord); border-radius: var(--r-m); }
  .barre-selection strong { margin-right: auto; }
  .boutons-modale { display: flex; gap: 8px; justify-content: flex-end; }
  .outils { display: flex; flex-wrap: wrap; gap: 12px 24px; align-items: center; padding-bottom: var(--e-2); border-bottom: 1px solid var(--bord); }
  .onglets { display: flex; gap: var(--e-5); overflow-x: auto; max-width: 100%; scrollbar-width: none; }
  .onglets button { background: none; border: 0; border-bottom: 2px solid transparent; border-radius: 0; padding: 0; height: 44px; color: var(--doux); white-space: nowrap; font: 550 14px/1 var(--texte-police); margin-bottom: -1px; }
  .onglets button:hover:not(.actif) { color: var(--texte); }
  .onglets button.actif { color: var(--texte); border-bottom-color: var(--texte); font-weight: 600; }
  .recherche, select { background: var(--s1); border: 1px solid var(--bord-vif); border-radius: var(--r-m); padding: 0 14px; color: var(--texte); height: 40px; font-size: 14.5px; box-shadow: var(--ombre-1); }
  .recherche { flex: 1; min-width: 180px; max-width: 420px; }
  .recherche::placeholder { color: var(--discret); }
  .recherche:focus, select:focus { outline: none; border-color: var(--texte); box-shadow: 0 0 0 3px color-mix(in srgb, var(--texte) 12%, transparent); }
  .vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .erreur { color: var(--mal); }
  .choix { display: grid; gap: var(--e-3); }
  .option { display: flex; align-items: center; gap: var(--e-4); width: 100%; min-height: 64px; padding: var(--e-3) var(--e-4); text-align: left; color: var(--texte); background: var(--s1); border: 1px solid var(--bord-vif); border-radius: var(--r-l); cursor: pointer; transition: background var(--d-1) var(--ease), border-color var(--d-1) var(--ease); }
  .option:hover { border-color: var(--texte); background: var(--s2); }
  .option > :global(svg) { color: var(--texte); flex: none; }
  .option span { display: grid; gap: 2px; }
  .option .t-petit { color: var(--doux); }
  .voile { position: fixed; inset: 0; z-index: 50; background: rgba(14, 14, 16, 0.6); backdrop-filter: blur(2px); display: grid; place-items: center; pointer-events: none; }
  .voile p { margin: 0; padding: 48px 72px; border: 2px dashed var(--bord-champ); background: var(--s1); color: var(--texte); border-radius: var(--r-xl); font: 600 1.375rem/1.2 var(--titre); letter-spacing: -0.015em; box-shadow: var(--ombre-4); }
</style>
