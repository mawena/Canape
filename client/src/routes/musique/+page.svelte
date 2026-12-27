<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { lancerAuDepart } from '$lib/lecture/enchainement.ts';
  import { urlRegarder } from '$lib/mediatheque/lecture-enfilee.ts';
  import type { Film } from '@canape/partage';
  import { api, ErreurApi } from '$lib/api/client.ts';
  import ModaleAjoutTorrent from '$lib/mediatheque/torrents/ModaleAjoutTorrent.svelte';
  import PanneauTelechargements from '$lib/mediatheque/torrents/PanneauTelechargements.svelte';
  import { telechargements } from '$lib/mediatheque/torrents/telechargements.svelte.ts';
  import { listerFilms, modifierFilm, urlImage } from '$lib/mediatheque/api.ts';
  import GrilleFilms from '$lib/mediatheque/GrilleFilms.svelte';
  import PanneauTeleversement from '$lib/mediatheque/PanneauTeleversement.svelte';
  import { televersements } from '$lib/mediatheque/televersements.svelte.ts';
  import { EVENEMENT_CATALOGUE, menuContextuel } from '$lib/mediatheque/menu-contextuel.svelte.ts';
  import { lecteurMusique as L } from '$lib/musique/lecteur.svelte.ts';
  import { albums as groupesAlbums, artistes as groupesArtistes, genresDe, melanger, trier, type GroupeMusique, type TriTitres } from '$lib/musique/groupes.ts';
  import { Bouton, Champ, ChampRecherche, Chargement, EnTetePage, EtatVide, Icone, Modale, toast } from '$lib/ui/index.ts';

  const AUDIO = /\.(mp3|flac|ogg|oga|opus|m4a|aac|wav|wma|aiff?)$/i;
  let onglet: 'titres' | 'artistes' | 'albums' | 'clips' = $state('titres');
  let tri: TriTitres = $state('artiste');
  /** Artiste ou album ouvert. */
  let ouvert = $state<{ genre: 'artiste' | 'album'; cle: string } | null>(null);
  let renommage = $state(false);
  let nouveauNom = $state('');
  let occupe = $state(false);
  let recherche = $state('');
  let films = $state<Film[] | null>(null);
  let erreur: string | null = $state(null);
  let selecteur: HTMLInputElement | undefined = $state();
  let minuteur: ReturnType<typeof setTimeout> | undefined;

  let genre = $state('');
  const genres = $derived(genresDe(films ?? []));
  const duGenre = $derived((films ?? []).filter((f) => !genre || f.genres.includes(genre)));
  const tous = $derived(duGenre.filter((f) => AUDIO.test(f.nomOrigine)));
  const titres = $derived(trier(tous, tri));
  const listeArtistes = $derived(groupesArtistes(tous));
  const listeAlbums = $derived(groupesAlbums(tous));
  const groupe = $derived(ouvert ? (ouvert.genre === 'artiste' ? listeArtistes : listeAlbums).find((g) => g.cle === ouvert!.cle) ?? null : null);
  const albumsDeLArtiste = $derived(groupe && ouvert?.genre === 'artiste' ? listeAlbums.filter((a) => a.titres.some((f) => groupe.titres.includes(f))) : []);
  const peutRenommer = $derived(!!groupe && groupe.titres.every((f) => f.modifiable) && !(ouvert?.genre === 'artiste' && groupe.cle === '') && !(ouvert?.genre === 'album' && groupe.nom === 'Sans album'));

  function aller(o: typeof onglet): void { onglet = o; ouvert = null; }
  async function appliquerRenommage(): Promise<void> {
    const n = nouveauNom.trim();
    if (!n || !groupe || !ouvert || n === groupe.nom) return;
    occupe = true;
    try {
      const champ = ouvert.genre === 'artiste' ? 'artiste' : 'album';
      for (const f of groupe.titres) await modifierFilm(f.id, { [champ]: n });
      toast.ok(`${champ === 'artiste' ? 'Artiste' : 'Album'} renommé en « ${n} ».`);
      renommage = false; ouvert = null;
      await charger();
    } catch (e) { toast.erreur(e instanceof ErreurApi ? e.message : 'Impossible de renommer.'); }
    finally { occupe = false; }
  }
  const clips = $derived(duGenre.filter((f) => !AUDIO.test(f.nomOrigine)));
  const clipsPrets = $derived(clips.filter((f) => f.etat === 'pret'));
  function lireClips(liste: Film[]): void {
    lancerAuDepart();
    void goto(urlRegarder(liste.slice(0, 200).map((f) => f.id)));
  }
  function lireAleatoire(): void {
    if (onglet === 'clips') return lireClips(melanger(clipsPrets));
    L.aleatoire = true;
    L.jouer(titres, Math.floor(Math.random() * titres.length));
  }
  // Une bibliothèque faite seulement de clips s'ouvre sur les clips (une fois, au premier chargement).
  let premierChargement = true;
  const mm = (s: number | null) => (s ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '');

  async function charger(): Promise<void> {
    try { films = await listerFilms('tous', recherche, 'artiste', undefined, 'musique'); erreur = null;
      if (premierChargement) { premierChargement = false; if (films.length && !films.some((f) => AUDIO.test(f.nomOrigine))) onglet = 'clips'; }
    }
    catch (e) { erreur = e instanceof ErreurApi ? e.message : 'Impossible de charger la musique.'; }
  }
  onMount(() => {
    void charger();
    const maj = () => void charger();
    window.addEventListener(EVENEMENT_CATALOGUE, maj);
    return () => { clearTimeout(minuteur); window.removeEventListener(EVENEMENT_CATALOGUE, maj); };
  });
  $effect(() => { recherche; clearTimeout(minuteur); minuteur = setTimeout(() => void charger(), 250); });
  // Recharger quand un envoi se termine.
  let dernier = $state(0);
  $effect(() => { const n = televersements.envois.filter((t) => t.etat === 'termine').length; if (n !== dernier) { dernier = n; void charger(); } });
  // Ajout : ordinateur, lien direct vers un fichier audio, ou torrent (si le compte peut en ajouter).
  let choixOuvert = $state(false);
  let lienOuvert = $state(false);
  let torrentOuvert = $state(false);
  let lien = $state('');
  let lienErreur: string | null = $state(null);
  let lienEnvoi = $state(false);
  function ouvrirAjout(): void {
    if (telechargements.peutAjouter) choixOuvert = true; else selecteur?.click();
  }
  async function envoyerLien(ev: Event): Promise<void> {
    ev.preventDefault();
    if (lienEnvoi) return;
    if (!/^https?:\/\//i.test(lien.trim())) { lienErreur = 'Colle une adresse qui commence par http:// ou https://.'; return; }
    lienEnvoi = true; lienErreur = null;
    try {
      const r = await api.post<{ nom: string }>('/api/films/depuis-lien', { lien: lien.trim() });
      lienOuvert = false;
      toast.ok(`« ${r.nom} » se télécharge : il arrivera dans ta musique.`);
      setTimeout(() => void charger(), 4000);
    } catch (e) { lienErreur = e instanceof Error ? e.message : 'Le lien a échoué.'; }
    finally { lienEnvoi = false; }
  }
  $effect(() => {
    void telechargements.charger();
    return () => telechargements.arreter();
  });
  $effect(() => telechargements.surTermine((t) => {
    toast.ok(`${t.nom ?? 'Le téléchargement'} est ajouté à ta bibliothèque.`);
    void charger();
  }));
  function choisir(e: Event): void {
    const input = e.currentTarget as HTMLInputElement;
    if (input.files?.length) televersements.ajouter([...input.files], 'musique');
    input.value = '';
  }
</script>

<svelte:head><title>Musique · Canapé</title></svelte:head>

<EnTetePage titre="Musique" taille="titre2">
  {#snippet actions()}
    <div class="actions">
      <ChampRecherche libelle="Rechercher" placeholder="Titre, artiste, album…" bind:value={recherche} />
      <Bouton onclick={ouvrirAjout} data-test="ajouter-musique"><Icone nom="televerser" /> Ajouter</Bouton>
    </div>
  {/snippet}
</EnTetePage>
<input bind:this={selecteur} type="file" accept="audio/*,video/*,.mp3,.flac,.ogg,.opus,.m4a,.aac,.wav" multiple hidden onchange={choisir} />

<div class="onglets" role="tablist">
  <button role="tab" aria-selected={onglet === 'titres'} class:actif={onglet === 'titres'} onclick={() => aller('titres')}>Titres{films ? ` (${tous.length})` : ''}</button>
  <button role="tab" aria-selected={onglet === 'artistes'} class:actif={onglet === 'artistes'} onclick={() => aller('artistes')} data-test="onglet-artistes">Artistes{films ? ` (${listeArtistes.length})` : ''}</button>
  <button role="tab" aria-selected={onglet === 'albums'} class:actif={onglet === 'albums'} onclick={() => aller('albums')} data-test="onglet-albums">Albums{films ? ` (${listeAlbums.length})` : ''}</button>
  <button role="tab" aria-selected={onglet === 'clips'} class:actif={onglet === 'clips'} onclick={() => aller('clips')}>Clips{films ? ` (${clips.length})` : ''}</button>
</div>

{#if genres.length && !groupe}
  <div class="filtres">
    <div class="genres" role="group" aria-label="Genres">
      <button type="button" class:actif={!genre} aria-pressed={!genre} onclick={() => (genre = '')}>Tout</button>
      {#each genres as g (g)}<button type="button" class:actif={genre === g} aria-pressed={genre === g} onclick={() => (genre = genre === g ? '' : g)} data-test="genre-musique">{g}</button>{/each}
    </div>
  </div>
{/if}
{#if films && ((onglet === 'clips' && clipsPrets.length) || (onglet === 'titres' && titres.length))}
  <div class="lire">
    <Bouton onclick={() => (onglet === 'clips' ? lireClips(clipsPrets) : L.jouer(titres, 0))} data-test="tout-lire"><Icone nom="lecture" /> Tout lire</Bouton>
    <Bouton variante="secondaire" onclick={lireAleatoire} data-test="lire-aleatoire">Aléatoire</Bouton>
  </div>
{/if}

{#snippet piste(liste: Film[], f: Film, i: number)}
  <li class:courant={L.courant?.id === f.id}>
    <button type="button" onclick={() => L.jouer(liste, i)} aria-label={`Lire ${f.titre}`} oncontextmenu={(e) => menuContextuel.ouvrir(e, { films: [f], titre: f.titre, href: `/galerie/${f.id}`, lire: () => L.jouer(liste, i) })}>
      {#if f.aAffiche}<img src={urlImage(f, 'affiche')} alt="" width="44" height="44" loading="lazy" />{:else}<span class="vide"><Icone nom="musique" /></span>{/if}
      <span class="t"><strong>{f.titre}</strong><small>{[f.artiste, f.album].filter(Boolean).join(' · ') || 'Artiste inconnu'}</small></span>
      <span class="d">{mm(f.duree)}</span>
    </button>
    <button type="button" class="plus" aria-label={`Actions pour ${f.titre}`} aria-haspopup="menu" data-test="piste-plus" onclick={(e) => menuContextuel.ouvrirSous(e, { films: [f], titre: f.titre, href: `/galerie/${f.id}`, lire: () => L.jouer(liste, i) })}>⋯</button>
  </li>
{/snippet}

{#snippet cartes(liste: GroupeMusique[], genre: 'artiste' | 'album')}
  <ul class="cartes">
    {#each liste as g (g.cle)}
      <li>
        <button type="button" onclick={() => (ouvert = { genre, cle: g.cle })} data-test="groupe-musique">
          {#if g.representant.aAffiche}<img class:rond={genre === 'artiste'} src={urlImage(g.representant, 'affiche')} alt="" loading="lazy" />{:else}<span class="vide" class:rond={genre === 'artiste'}><Icone nom="musique" /></span>{/if}
          <strong>{g.nom}</strong>
          <small>{genre === 'album' ? `${g.artiste ?? 'Artiste inconnu'} · ` : ''}{g.titres.length} titre{g.titres.length > 1 ? 's' : ''}{genre === 'artiste' && g.albums > 1 ? ` · ${g.albums} albums` : ''}</small>
        </button>
      </li>
    {/each}
  </ul>
{/snippet}

{#if erreur}
  <EtatVide titre="Erreur" texte={erreur} />
{:else if !films}
  <Chargement />
{:else if onglet === 'clips'}
  {#if !clips.length}
    <EtatVide icone="film" titre="Pas encore de clip" texte="Les vidéos ajoutées depuis la section Musique apparaissent ici." />
  {:else}
    <GrilleFilms films={clips} paysage />
  {/if}
{:else if !tous.length}
  <EtatVide icone="musique" titre={recherche ? 'Aucun résultat' : 'Pas encore de musique'} texte="Ajoutez des fichiers audio (mp3, flac, m4a…) : titre, artiste, album et pochette sont lus automatiquement." />
{:else if groupe}
  <div class="entete-groupe">
    <Bouton variante="secondaire" icone="fleche-gauche" onclick={() => (ouvert = null)}>{onglet === 'albums' ? 'Albums' : 'Artistes'}</Bouton>
    <div class="titre-groupe">
      <h2>{groupe.nom}</h2>
      <small>{ouvert?.genre === 'album' ? `${groupe.artiste ?? 'Artiste inconnu'} · ` : ''}{groupe.titres.length} titre{groupe.titres.length > 1 ? 's' : ''}{groupe.duree ? ` · ${Math.round(groupe.duree / 60)} min` : ''}</small>
    </div>
    <Bouton onclick={() => L.jouer(groupe.titres, 0)} data-test="groupe-lire"><Icone nom="lecture" /> Tout lire</Bouton>
    <Bouton variante="secondaire" onclick={() => { L.aleatoire = true; L.jouer(groupe.titres, Math.floor(Math.random() * groupe.titres.length)); }}>Aléatoire</Bouton>
    {#if peutRenommer}<Bouton variante="secondaire" icone="crayon" onclick={() => { nouveauNom = groupe.nom; renommage = true; }} data-test="groupe-renommer">Renommer</Bouton>{/if}
  </div>
  {#if ouvert?.genre === 'artiste' && albumsDeLArtiste.length > 1}
    <h3>Albums</h3>
    {@render cartes(albumsDeLArtiste, 'album')}
    <h3>Tous les titres</h3>
  {/if}
  <ul class="liste">{#each groupe.titres as f, i (f.id)}{@render piste(groupe.titres, f, i)}{/each}</ul>
{:else if onglet === 'artistes'}
  {@render cartes(listeArtistes, 'artiste')}
{:else if onglet === 'albums'}
  {@render cartes(listeAlbums, 'album')}
{:else}
  <label class="tri">Classer par
    <select bind:value={tri} data-test="tri-titres">
      <option value="artiste">Artiste</option><option value="album">Album</option><option value="titre">Titre</option>
      <option value="recents">Ajoutés récemment</option><option value="duree">Durée</option>
    </select>
  </label>
  <ul class="liste">{#each titres as f, i (f.id)}{@render piste(titres, f, i)}{/each}</ul>
{/if}

<Modale bind:ouverte={renommage} titre={ouvert?.genre === 'album' ? "Renommer l'album" : "Renommer l'artiste"}>
  <p class="aide">Le nouveau nom est appliqué à tous les titres ({groupe?.titres.length ?? 0}). Choisir le nom d'un autre {ouvert?.genre === 'album' ? 'album' : 'artiste'} les regroupe.</p>
  <Champ libelle="Nouveau nom" bind:value={nouveauNom} data-test="groupe-nouveau-nom" />
  {#snippet pied()}
    <Bouton variante="discret" onclick={() => { renommage = false; }}>Annuler</Bouton>
    <Bouton onclick={() => void appliquerRenommage()} disabled={occupe || !nouveauNom.trim() || nouveauNom.trim() === groupe?.nom} data-test="groupe-valider">{occupe ? 'Enregistrement…' : 'Enregistrer'}</Bouton>
  {/snippet}
</Modale>

<PanneauTeleversement categorie="musique" />
<PanneauTelechargements />

{#if telechargements.peutAjouter}
<Modale bind:ouverte={choixOuvert} titre="Ajouter de la musique">
  <div class="choix">
    <button type="button" class="option" data-test="ajouter-ordinateur" onclick={() => { choixOuvert = false; selecteur?.click(); }}>
      <Icone nom="televerser" /><span><strong>Depuis mon ordinateur</strong><span class="t-petit">Choisis des fichiers audio (mp3, flac, m4a…).</span></span>
    </button>
    <button type="button" class="option" data-test="ajouter-lien" onclick={() => { choixOuvert = false; lien = ''; lienErreur = null; lienOuvert = true; }}>
      <Icone nom="lien" /><span><strong>Par lien direct</strong><span class="t-petit">L’adresse d’un fichier audio : Canapé le télécharge.</span></span>
    </button>
    <button type="button" class="option" data-test="ajouter-torrent" onclick={() => { choixOuvert = false; torrentOuvert = true; }}>
      <Icone nom="lien" /><span><strong>Par torrent</strong><span class="t-petit">Un album : lien magnet ou fichier .torrent.</span></span>
    </button>
  </div>
</Modale>
<Modale bind:ouverte={lienOuvert} titre="Ajouter par lien direct">
  <form onsubmit={envoyerLien} novalidate>
    <Champ libelle="Adresse du fichier audio" bind:value={lien} placeholder="https://…/morceau.mp3" autocomplete="off" spellcheck="false"
      data-test="champ-lien" erreur={lienErreur} aide="Canapé télécharge le fichier puis l’ajoute à ta musique." />
    <Bouton type="submit" data-test="envoyer-lien" disabled={lienEnvoi}>{lienEnvoi ? 'Vérification…' : 'Télécharger'}</Bouton>
  </form>
</Modale>
<ModaleAjoutTorrent bind:ouverte={torrentOuvert} />
{/if}

<style>
  .genres { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
  .genres button { min-height: 40px; padding: 0 14px; border: 1px solid var(--bord); border-radius: 999px; background: none; color: var(--discret); font-size: 14px; cursor: pointer; }
  .genres button.actif { background: var(--texte); border-color: var(--texte); color: var(--fond); }
  .genres button:focus-visible { outline: 2px solid var(--lampe); outline-offset: 2px; }
  .lire { display: flex; gap: 8px; margin-bottom: 16px; }
  .choix { display: grid; gap: var(--e-3); }
  .option { display: flex; align-items: center; gap: var(--e-4); width: 100%; min-height: 64px; padding: var(--e-3) var(--e-4); text-align: left; color: var(--texte); background: var(--s1); border: 1px solid var(--bord-vif); border-radius: var(--r-l); cursor: pointer; transition: background var(--d-1) var(--ease), border-color var(--d-1) var(--ease); }
  .option:hover { border-color: var(--texte); background: var(--s2); }
  .option > :global(svg) { color: var(--texte); flex: none; }
  .option span { display: grid; gap: 2px; }
  .option .t-petit { color: var(--doux); }
  .actions { display: flex; gap: 8px; align-items: center; }
  .actions > :global(:first-child) { flex: 1; min-width: min(20rem, 50vw); }
  .actions > :global(button) { min-height: 48px; flex: none; }
  .onglets { display: flex; gap: 4px; border-bottom: 1px solid var(--bord); margin: 20px 0 16px; overflow-x: auto; }
  .onglets button { min-height: 44px; white-space: nowrap; flex: none; padding: 0 clamp(5px, 1.5vw, 16px); font-size: clamp(13.5px, 3.7vw, 15px); border: 0; background: none; color: var(--discret); cursor: pointer; border-bottom: 2px solid transparent; }
  .onglets button.actif { color: var(--texte); border-bottom-color: var(--texte); }
  .tri { display: flex; align-items: center; gap: 8px; margin-bottom: 12px; color: var(--discret); font-size: 14px; }
  .tri select { min-height: 40px; padding: 0 10px; border: 1px solid var(--bord); border-radius: var(--r-m); background: var(--s1, transparent); color: var(--texte); }
  .cartes { list-style: none; margin: 0 0 16px; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 16px; }
  .cartes button { display: grid; gap: 4px; width: 100%; min-height: 0; padding: 8px; align-content: start; }
  .cartes img, .cartes .vide { width: 100%; height: auto; aspect-ratio: 1; }
  .cartes .rond { border-radius: 50%; }
  .cartes strong, .cartes small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .entete-groupe { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 16px; }
  .titre-groupe { flex: 1; min-width: 160px; display: grid; }
  .titre-groupe h2 { margin: 0; font-size: 20px; }
  h3 { margin: 16px 0 8px; font-size: 15px; color: var(--discret); }
  .aide { margin: 0 0 14px; color: var(--doux); }
  .liste { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 4px 16px; }
  li button.plus { width: 44px; min-height: 44px; flex: none; justify-content: center; padding: 0 0 6px; font: 700 20px/1 var(--titre); color: var(--discret); }
  li:has(.plus) { display: flex; align-items: center; }
  li button { width: 100%; display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 6px 8px; border: 0; border-radius: var(--r-m); background: none; color: inherit; text-align: left; cursor: pointer; }
  li button:hover, li.courant button { background: var(--s2); }
  img, .vide { width: 44px; height: 44px; border-radius: var(--r-m); object-fit: cover; flex: none; background: var(--s2); display: grid; place-items: center; color: var(--discret); }
  .t { display: grid; min-width: 0; flex: 1; }
  .t strong, .t small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  small, .d { color: var(--discret); font-size: 13px; font-variant-numeric: tabular-nums; }
  .d { font-family: var(--mono); font-size: 12px; }
  li button:focus-visible, .cartes button:focus-visible, .onglets button:focus-visible { outline: 2px solid var(--lampe); outline-offset: 2px; }
  li.courant strong { text-decoration: none; font-weight: 650; }
</style>
