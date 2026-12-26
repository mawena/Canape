<script lang="ts">
  import { sectionImposee } from '$lib/interface/section.svelte.ts';
  import { goto } from '$app/navigation';
  import { enchainer } from '$lib/lecture/enchainement.ts';
  import { page } from '$app/state';
  import type { CandidatTmdb, Film, Visibilite, UtilisateurPublic } from '@canape/partage';
  import { ErreurApi } from '$lib/api/client.ts';
  import {
    ajouterSousTitre, appliquerTmdb, listerComptes, listerFilms, listerSuivi, noterSuivi, modifierFilm, obtenirFilm, rechercherTmdb, retirerSousTitre, supprimerFilm, urlImage,
  } from '$lib/mediatheque/api.ts';
  import { formaterDuree, formaterTaille, libelleCanaux, nomLangue } from '$lib/mediatheque/formats.ts';
  import { Bouton, Champ, Chargement, EtatVide, Icone, Modale, toast } from '$lib/ui/index.ts';
  import ChercherCompte from '$lib/comptes/ChercherCompte.svelte';
  import { session } from '$lib/comptes/session.svelte.ts';
  import BoutonEnvie from '$lib/mediatheque/BoutonEnvie.svelte';
  import AjouterPlaylist from '$lib/mediatheque/AjouterPlaylist.svelte';
  import { cleSerie, parSaisonEpisode, urlSerie } from '$lib/mediatheque/series.ts';
  import { urlRegarder } from '$lib/mediatheque/lecture-enfilee.ts';
  import Lecteur from '$lib/lecture/Lecteur.svelte';
  import { lecteurMusique } from '$lib/musique/lecteur.svelte.ts';
  import Preparation from '$lib/lecture/Preparation.svelte';

  const id = $derived(page.params['id'] ?? '');
  let film: Film | null = $state(null);
  /** Un clip ou un titre de musique vit dans l'onglet Musique, pas dans les films. */
  const clip = $derived((film as Film | null)?.categorie === 'musique');
  /** Comment nommer l'élément affiché : un film, un épisode de série ou un morceau. */
  const ce = $derived(clip ? 'ce morceau' : (film as Film | null)?.saison != null ? 'cet épisode' : 'ce film');
  let sectionChoisie: 'film' | 'musique' = $state('film');
  $effect(() => { sectionImposee.valeur = clip ? 'musique' : (film as Film | null)?.saison != null ? 'series' : null; return () => { sectionImposee.valeur = null; }; });
  let choixPlaylist = $state(false);
  /** Où j'en suis sur ce film (suivi côté serveur) : le lecteur y reprend, sur n'importe quel appareil. */
  let positionServeur = $state(0);
  let dernierEnvoi = 0;
  $effect(() => {
    const cible = id;
    positionServeur = 0;
    listerSuivi([cible]).then((l) => { const s = l[0]; if (cible === id && s && !s.termine) positionServeur = s.position; }, () => undefined);
  });
  function progres(filmId: string, position: number, duree: number, fini: boolean, immediat = false): void {
    if (!fini && !immediat && Date.now() - dernierEnvoi < 4000) return;
    dernierEnvoi = Date.now();
    void noterSuivi(filmId, fini ? { position: duree, duree, termine: true } : { position, duree }).catch(() => undefined);
  }
  /** Précédent, Suivant ou la liste : une vidéo en cours de lecture reste en lecture sur la suivante. */
  function changer(url: string): void { enchainer(); void goto(url); }
  /** Épisode suivant de la série (même saison ou suivante), proposé à la fin comme sur Netflix. */
  let suivant = $state<{ libelle: string; action: () => void; filmId?: string } | null>(null);
  let file = $state<Array<{ id: string; libelle: string; action: () => void }>>([]);
  let precedent = $state<{ libelle: string; action: () => void } | null>(null);
  $effect(() => {
    const f = film as Film | null;
    suivant = null;
    precedent = null;
    file = [];
    if (!f || f.saison == null) return;
    const cle = cleSerie(f);
    let annule = false;
    listerFilms('tous', '', 'recents').then((tous) => {
      if (annule) return;
      const eps = tous.filter((x) => x.saison != null && x.etat === 'pret' && cleSerie(x) === cle).sort(parSaisonEpisode);
      const i = eps.findIndex((x) => x.id === f.id);
      const n = i >= 0 ? eps[i + 1] : undefined;
      file = eps.map((x, k) => ({ id: x.id, libelle: `Saison ${x.saison}, épisode ${x.episode}`, action: () => changer(urlRegarder(eps.map((y) => y.id), k)) }));
      const p = i > 0 ? eps[i - 1] : undefined;
      if (p) precedent = { libelle: `Saison ${p.saison}, épisode ${p.episode}`, action: () => changer(urlRegarder(eps.map((x) => x.id), i - 1)) };
      if (n) suivant = { libelle: `Saison ${n.saison}, épisode ${n.episode}`, filmId: n.id, action: () => changer(urlRegarder(eps.map((x) => x.id), i + 1)) };
    }, () => undefined);
    return () => { annule = true; };
  });
  let introuvable = $state(false);
  let erreur: string | null = $state(null);

  // Modification
  let edition = $state(false);
  let titre = $state('');
  let annee = $state('');
  let resume = $state('');
  let genresTexte = $state('');
  let realisateursTexte = $state('');
  let acteursTexte = $state('');
  let paysTexte = $state('');
  const versListe = (t: string): string[] => [...new Set(t.split(/[,;\n]/).map((n) => n.trim()).filter(Boolean))];
  let enregistrement = $state(false);

  // Partage
  let comptes: UtilisateurPublic[] = $state([]);
  let visibilite: Visibilite = $state('prive');
  let choisis: number[] = $state([]);

  // TMDB
  let requeteTmdb = $state('');
  let candidats: CandidatTmdb[] | null = $state(null);
  let rechercheTmdb = $state(false);

  // Sous-titres
  let selecteurSt: HTMLInputElement | undefined = $state();

  // Suppression
  let confirmation = $state(false);

  function adopter(f: Film): void {
    film = f;
    visibilite = f.visibilite;
    choisis = [...f.partages];
  }

  async function charger(): Promise<void> {
    try {
      adopter(await obtenirFilm(id));
      introuvable = false;
    } catch (e) {
      if (e instanceof ErreurApi && e.statut === 404) introuvable = true;
      else erreur = e instanceof ErreurApi ? e.message : 'Impossible de charger ce film.';
    }
  }

  $effect(() => { void id; film = null; introuvable = false; void charger(); });
  $effect(() => {
    if (film?.modifiable) listerComptes().then((l) => { comptes = l; }, () => undefined);
  });
  // Analyse en cours : on revient voir régulièrement.
  $effect(() => {
    if (film?.etat !== 'analyse') return;
    const i = setInterval(() => void charger(), 2500);
    return () => clearInterval(i);
  });

  const autres = $derived(comptes.filter((c) => c.id !== film?.proprietaireId));

  function commencerEdition(): void {
    if (!film) return;
    sectionChoisie = film.categorie; titre = film.titre; annee = film.annee ? String(film.annee) : ''; resume = film.resume ?? '';
    genresTexte = film.genres.join(', '); realisateursTexte = film.realisateurs.join(', '); acteursTexte = film.acteurs.join(', '); paysTexte = film.pays.join(', ');
    requeteTmdb = film.titre;
    candidats = null;
    edition = true;
  }

  async function enregistrer(): Promise<void> {
    if (!film) return;
    enregistrement = true;
    try {
      const anciennecategorie = film.categorie;
      const n = annee.trim() === '' ? null : Number(annee);
      adopter(await modifierFilm(film.id, { titre, annee: n, resume: resume.trim() || null, genres: versListe(genresTexte), realisateurs: versListe(realisateursTexte), acteurs: versListe(acteursTexte), pays: versListe(paysTexte), ...(sectionChoisie !== film.categorie ? { categorie: sectionChoisie } : {}) }));
      edition = false;
      toast.ok(sectionChoisie !== anciennecategorie ? (sectionChoisie === 'musique' ? 'Déplacé dans la Musique.' : 'Déplacé dans les Films.') : 'Fiche enregistrée.');
    } catch (e) {
      toast.erreur(e instanceof ErreurApi ? e.message : 'Impossible d’enregistrer.');
    } finally { enregistrement = false; }
  }

  async function enregistrerPartage(): Promise<void> {
    if (!film) return;
    try {
      adopter(await modifierFilm(film.id, { visibilite, partages: visibilite === 'partage' ? choisis : [] }));
      toast.ok('Partage mis à jour.');
    } catch (e) {
      toast.erreur(e instanceof ErreurApi ? e.message : 'Impossible de changer le partage.');
    }
  }

  function ajouterTrouve(u: UtilisateurPublic): void {
    if (!comptes.some((c) => c.id === u.id)) comptes = [...comptes, u];
    if (!choisis.includes(u.id)) choisis = [...choisis, u.id];
  }

  function basculer(idCompte: number): void {
    choisis = choisis.includes(idCompte) ? choisis.filter((x) => x !== idCompte) : [...choisis, idCompte];
  }

  async function chercherTmdb(): Promise<void> {
    if (!film) return;
    rechercheTmdb = true;
    try { candidats = await rechercherTmdb(film.id, requeteTmdb); }
    catch (e) { toast.erreur(e instanceof ErreurApi ? e.message : 'Recherche impossible.'); candidats = null; }
    finally { rechercheTmdb = false; }
  }

  async function choisirTmdb(c: CandidatTmdb): Promise<void> {
    if (!film) return;
    try { adopter(await appliquerTmdb(film.id, c.tmdbId)); candidats = null; edition = false; toast.ok(`« ${c.titre} » appliqué à la fiche.`); }
    catch (e) { toast.erreur(e instanceof ErreurApi ? e.message : 'Impossible d’appliquer cette fiche.'); }
  }

  async function envoyerSousTitres(): Promise<void> {
    if (!film || !selecteurSt?.files?.length) return;
    const f = selecteurSt.files[0]!;
    try { await ajouterSousTitre(film.id, f); adopter(await obtenirFilm(film.id)); toast.ok('Sous-titres ajoutés.'); }
    catch (e) { toast.erreur(e instanceof ErreurApi ? e.message : 'Envoi impossible.'); }
    finally { if (selecteurSt) selecteurSt.value = ''; }
  }

  async function retirerSt(sid: number): Promise<void> {
    if (!film) return;
    try { await retirerSousTitre(film.id, sid); adopter(await obtenirFilm(film.id)); }
    catch (e) { toast.erreur(e instanceof ErreurApi ? e.message : 'Suppression impossible.'); }
  }

  async function supprimer(): Promise<void> {
    if (!film) return;
    try { await supprimerFilm(film.id); toast.ok(`« ${film.titre} » est supprimé.`); await goto(clip ? '/musique' : '/galerie'); }
    catch (e) { toast.erreur(e instanceof ErreurApi ? e.message : 'Suppression impossible.'); confirmation = false; }
  }

  const resumeTechnique = $derived.by(() => {
    const v = film?.analyse?.video;
    if (!v) return [];
    const l: string[] = [];
    if (v.largeur) l.push(`${v.largeur} × ${v.hauteur}`);
    l.push(v.codec.toUpperCase());
    if (v.profondeurBits > 8) l.push(`${v.profondeurBits} bits`);
    if (v.hdrType === 'dolby-vision') l.push(v.dvProfil ? `Dolby Vision (profil ${v.dvProfil})` : 'Dolby Vision');
    else if (v.hdrType === 'hdr10') l.push('HDR10');
    else if (v.hdrType === 'hlg') l.push('HLG');
    return l;
  });
</script>

<svelte:head><title>{film ? `${film.titre} · Canapé` : (clip ? 'Musique' : 'Film') + ' · Canapé'}</title></svelte:head>

<main>
  <p class="retour"><a href={clip ? '/musique' : '/galerie'}>{clip ? '← Toute la musique' : '← Tous les films'}</a></p>

  {#if introuvable}
    <EtatVide titre="Ce film n’existe pas" texte="Il a été supprimé, ou tu n’y as pas accès." />
  {:else if erreur}
    <p class="erreur" role="alert">{erreur}</p>
  {:else if !film}
    <Chargement />
  {:else}
    {@const f = film}
    <!-- Un titre sans image (musique) s'écoute dans la barre de musique ; tout le reste se regarde ici, lecteur en tête. -->
    {@const sonSeul = f.analyse != null && f.analyse.video == null}
    {@const ecran = f.etat === 'pret' && !sonSeul}
    {#if ecran}
      <section class="ecran" data-test="lecteur-seul" aria-label={`Regarder ${f.titre}`}>
        <Lecteur
          filmId={f.id} titre={f.titre} position={positionServeur} surProgres={progres} {suivant} {precedent} {file} serie={f.saison != null ? cleSerie(f) : undefined} aLaDemande
          couverture={f.aFond ? urlImage(f, 'fond') : f.aAffiche ? urlImage(f, 'affiche') : undefined}
          dureePrevue={f.duree ?? 0} surLecture={() => lecteurMusique.audio?.pause()}
        />
      </section>
    {/if}
    <article class="fiche" class:avec-ecran={ecran} style:--lueur={f.couleur ?? '#b3201b'}>
      <div class="affiche-bloc">
        <div class="affiche">
          {#if f.aAffiche}<img src={urlImage(f, 'affiche')} alt={`Affiche de ${f.titre}`} />{:else}<span>{f.titre}</span>{/if}
        </div>
      </div>

      <div class="contenu">
        <h1>{f.titre}</h1>
        {#if f.saison != null}<p class="sous-titre"><a href="/galerie/serie?t={encodeURIComponent(f.titre)}&p={f.proprietaireId}">Série</a> · Saison {f.saison}, épisode {f.episode}</p>{/if}
        <p class="sous-titre">{[f.annee, formaterDuree(f.duree), f.pays.join(', ')].filter(Boolean).join(' · ')}</p>
        {#if f.genres.length}<ul class="puces genres" aria-label="Genres">{#each f.genres as g (g)}<li>{#if clip}<span class="puce">{g}</span>{:else}<a class="puce lien" href="/galerie?genre={encodeURIComponent(g)}">{g}</a>{/if}</li>{/each}</ul>{/if}

        {#if f.etat === 'analyse'}
          <p class="puce alerte" role="status">Analyse de {ce} en cours…</p>
        {:else if f.etat === 'erreur'}
          <p class="puce mal" role="alert"><Icone nom="alerte" taille={16} /> {f.erreur ?? 'Ce fichier est illisible.'}</p>
        {/if}

        {#if f.resume}<p class="resume">{f.resume}</p>{/if}
        {#if f.realisateurs.length || f.acteurs.length}
          <dl class="distribution">
            {#if f.realisateurs.length}<dt>{f.realisateurs.length > 1 ? 'Réalisation' : 'Réalisateur'}</dt><dd>{#each f.realisateurs as n, i (n)}{#if i}, {/if}<a href="/galerie?personne={encodeURIComponent(n)}">{n}</a>{/each}</dd>{/if}
            {#if f.acteurs.length}<dt>Avec</dt><dd>{#each f.acteurs as n, i (n)}{#if i}, {/if}<a href="/galerie?personne={encodeURIComponent(n)}">{n}</a>{/each}</dd>{/if}
          </dl>
        {/if}

        {#if f.etat === 'pret' && f.analyse}
          <ul class="puces">
            {#each resumeTechnique as p}<li class="puce">{p}</li>{/each}
            <li class="puce">{f.analyse.audio.length} piste{f.analyse.audio.length > 1 ? 's' : ''} audio</li>
            {#if f.analyse.sousTitres.length || f.sousTitresExternes?.length}
              <li class="puce">Sous-titres : {[...new Set([...f.analyse.sousTitres.map((s) => nomLangue(s.langue)), ...(f.sousTitresExternes ?? []).map((s) => nomLangue(s.langue))])].join(', ')}</li>
            {/if}
          </ul>
        {/if}

        <div class="actions">
          {#if f.etat === 'pret'}
            <div class="principales">
              <Bouton href={`/seances/nouvelle?film=${f.id}`} icone="lecture" taille="l">Lancer une séance</Bouton>
              {#if sonSeul}
                {@const joue = lecteurMusique.courant?.id === f.id && lecteurMusique.enLecture}
                <Bouton variante="secondaire" taille="l" icone={joue ? 'pause' : 'lecture'} data-test="ecouter"
                  onclick={() => { if (lecteurMusique.courant?.id === f.id) lecteurMusique.basculer(); else lecteurMusique.jouer([f], 0); }}
                >{joue ? 'Pause' : 'Écouter'}</Bouton>
              {/if}
              <BoutonEnvie filmId={f.id} actif={f.envie} nombre={f.nbEnvies} surChangement={(e) => { if (film) film = { ...film, envie: e.moi, nbEnvies: e.nombre }; }} />
            </div>
          {/if}
          <div class="secondaires">
            {#if f.etat === 'pret'}
              <Bouton variante="discret" taille="s" icone="playlist" onclick={() => { choixPlaylist = true; }} data-test="ajouter-playlist">Ajouter à une playlist</Bouton>
              <Bouton variante="discret" taille="s" icone="telecharger" href={`/api/films/${f.id}/telecharger`} download data-test="telecharger">Télécharger</Bouton>
              {#if f.saison != null}<Bouton variante="discret" taille="s" icone="film" href={urlSerie(f)}>Voir la série</Bouton>{/if}
            {/if}
            {#if f.modifiable}
              <Bouton variante="discret" taille="s" icone="reglages" onclick={commencerEdition}>Modifier la fiche</Bouton>
              <Bouton variante="discret" taille="s" icone="supprimer" onclick={() => { confirmation = true; }}>Supprimer</Bouton>
            {/if}
          </div>
        </div>

        <div class="panneaux">
        {#if f.etat === 'pret' && f.modifiable}
          <section class="carte"><Preparation filmId={f.id} {ce} /></section>
        {/if}

        {#if f.etat === 'pret' && f.analyse}
          <section class="carte">
            <h2>Pistes et sous-titres</h2>
            <h3>Audio</h3>
            <ul class="liste lignes">
              {#each f.analyse.audio as a (a.index)}
                <li><span>{nomLangue(a.langue)}{a.titre ? ` — ${a.titre}` : ''}</span> <span class="discret">· {a.codec.toUpperCase()} {libelleCanaux(a.canaux)}{a.parDefaut ? ' · par défaut' : ''}</span></li>
              {:else}
                <li class="discret">Aucune piste audio.</li>
              {/each}
            </ul>
            <h3>Sous-titres</h3>
            <ul class="liste lignes">
              {#each f.analyse.sousTitres as s (s.index)}
                <li>{nomLangue(s.langue)}{s.titre ? ` — ${s.titre}` : ''}
                  <span class="discret">· {s.force ? 'forcés · ' : ''}{s.sdh ? 'sourds et malentendants · ' : ''}{s.texte ? 'texte' : 'image (non affichable)'}</span></li>
              {/each}
              {#each f.sousTitresExternes ?? [] as s (s.id)}
                <li><span>{s.libelle}</span> <span class="discret">Ajouté</span>
                  {#if f.modifiable}<button class="lien" type="button" onclick={() => retirerSt(s.id)} aria-label={`Retirer les sous-titres ${s.libelle}`}>retirer</button>{/if}</li>
              {/each}
              {#if !f.analyse.sousTitres.length && !f.sousTitresExternes?.length}<li class="discret">Aucun sous-titre.</li>{/if}
            </ul>
            {#if f.modifiable}
              <p class="pied-carte"><Bouton variante="secondaire" taille="s" icone="sous-titres" onclick={() => selecteurSt?.click()}>Ajouter des sous-titres (.srt, .vtt)</Bouton></p>
              <input bind:this={selecteurSt} type="file" accept=".srt,.vtt" hidden onchange={envoyerSousTitres} />
            {/if}
          </section>

          <section class="carte">
            <h2>Détails techniques</h2>
            <dl>
              <dt>Fichier</dt><dd>{f.nomOrigine} · {formaterTaille(f.taille)}</dd>
              <dt>Conteneur</dt><dd>{f.analyse.conteneur}</dd>
              {#if f.analyse.video}<dt>Image</dt><dd>{resumeTechnique.join(' · ')}{f.analyse.video.fps ? ` · ${f.analyse.video.fps} images/s` : ''}</dd>{/if}
              <dt>Ajouté par</dt><dd>{f.proprietairePrenom}</dd>
            </dl>
          </section>
        {/if}

        {#if f.modifiable}
          <section class="carte">
            <h2>Partage</h2>
            <fieldset>
              <legend class="vh">Qui peut voir {ce}</legend>
              {#each [['prive', 'Personne d’autre'], ['partage', 'Certaines personnes'], ['tous', 'Tous les inscrits']] as [v, l]}
                <label class="radio"><input type="radio" name="visibilite" value={v} bind:group={visibilite} /> {l}</label>
              {/each}
            </fieldset>
            {#if visibilite === 'tous'}
              <p class="discret" data-test="avertissement-tous">
                {session.inscriptionOuverte
                  ? 'Les inscriptions sont ouvertes : « Tous les inscrits » inclut aussi des personnes que tu ne connais pas.'
                  : `Tous les comptes de ce Canapé pourront voir ${ce}.`}
              </p>
            {/if}
            {#if visibilite === 'partage'}
              <ul class="liste comptes">
                {#each autres as c (c.id)}
                  <li><label class="radio"><input type="checkbox" checked={choisis.includes(c.id)} onchange={() => basculer(c.id)} /> {c.prenom}</label></li>
                {:else}
                  <li class="discret">Personne pour l’instant. Ajoute quelqu’un par son identifiant.</li>
                {/each}
              </ul>
              <ChercherCompte surTrouve={ajouterTrouve} exclus={autres.map((c) => c.id)} />
            {/if}
            <p class="pied-carte"><Bouton variante="secondaire" onclick={enregistrerPartage}>Enregistrer le partage</Bouton></p>
          </section>
        {/if}
        </div>
      </div>
    </article>

    <Modale bind:ouverte={edition} titre="Modifier la fiche">
      <form class="formulaire" onsubmit={(e) => { e.preventDefault(); void enregistrer(); }}>
        <fieldset class="section-choix">
          <legend>Section</legend>
          <label class="radio"><input type="radio" name="section" value="film" bind:group={sectionChoisie} /> Films et séries</label>
          <label class="radio"><input type="radio" name="section" value="musique" bind:group={sectionChoisie} /> Musique</label>
          <p class="discret">Si Canapé s’est trompé, place ce fichier dans la bonne section.</p>
        </fieldset>
        <Champ libelle="Titre" bind:value={titre} required maxlength={300} />
        <Champ libelle="Année" bind:value={annee} inputmode="numeric" pattern="[0-9]{'{4}'}" placeholder="2024" />
        <label class="zone"><span>Résumé</span><textarea bind:value={resume} rows="5" maxlength="5000"></textarea></label>
        <Champ libelle="Genres (séparés par des virgules)" bind:value={genresTexte} placeholder="Action, Science-fiction" />
        <Champ libelle="Réalisateurs" bind:value={realisateursTexte} placeholder="Christopher Nolan" />
        <label class="zone"><span>Acteurs (séparés par des virgules)</span><textarea bind:value={acteursTexte} rows="3"></textarea></label>
        <Champ libelle="Pays" bind:value={paysTexte} placeholder="France, États-Unis" />
        {#if !clip}<div class="tmdb">
          <p class="discret">Retrouver la fiche sur TMDB (affiche, résumé, genres, réalisateurs, acteurs)</p>
          <div class="rangee">
            <input class="recherche" bind:value={requeteTmdb} aria-label="Titre à chercher sur TMDB" />
            <Bouton variante="secondaire" chargement={rechercheTmdb} onclick={chercherTmdb}>Chercher</Bouton>
          </div>
          {#if candidats}
            <ul class="candidats">
              {#each candidats as c (c.tmdbId)}
                <li><button type="button" onclick={() => choisirTmdb(c)}>
                  <strong>{c.titre}</strong> <span class="discret">{c.annee ?? ''}</span>
                  {#if c.resume}<small>{c.resume.slice(0, 110)}{c.resume.length > 110 ? '…' : ''}</small>{/if}
                </button></li>
              {:else}<li class="discret">Aucun résultat.</li>{/each}
            </ul>
          {/if}
        </div>{/if}
        <div class="boutons">
          <Bouton variante="discret" onclick={() => { edition = false; }}>Annuler</Bouton>
          <Bouton type="submit" chargement={enregistrement}>Enregistrer</Bouton>
        </div>
      </form>
    </Modale>

    <Modale bind:ouverte={confirmation} titre={`Supprimer « ${f.titre} » ?`}>
      <p>Le fichier et la fiche seront effacés pour de bon. Les séances prévues avec {ce} seront annulées.</p>
      {#snippet pied()}
        <Bouton variante="discret" onclick={() => { confirmation = false; }}>Garder</Bouton>
        <Bouton variante="danger" icone="supprimer" onclick={supprimer}>Supprimer</Bouton>
      {/snippet}
    </Modale>
  {/if}
</main>

{#if film}<AjouterPlaylist bind:ouverte={choixPlaylist} filmIds={[film.id]} libelle={film.titre} />{/if}

<style>
  main { position: relative; padding: 0 0 64px; }
  .retour a { color: var(--doux); text-decoration: none; display: inline-flex; align-items: center; min-height: 44px; font: 550 14px/1 var(--texte-police); gap: 6px; }
  .retour a:hover { color: var(--texte); }
  .fiche { display: grid; gap: 32px; margin-top: 12px; padding-top: var(--e-5); }
  @media (min-width: 760px) { .fiche { grid-template-columns: 320px minmax(0, 1fr); gap: 56px; } .affiche-bloc { position: sticky; top: 16px; align-self: start; } }
  .affiche-bloc { display: grid; justify-items: start; align-content: start; }
  .affiche { width: min(320px, 70vw); aspect-ratio: 2 / 3; border-radius: var(--r-affiche); overflow: hidden; background: var(--s2); box-shadow: var(--ombre-3); border: 1px solid var(--bord); display: grid; place-items: end start; }
  .affiche img { width: 100%; height: 100%; object-fit: cover; }
  .affiche span { padding: 16px; font: 650 1.4rem/1.15 var(--titre); letter-spacing: -0.02em; }
  /* Lecteur en tête, sur toute la largeur ; sa hauteur laisse voir le titre du film sous lui. */
  .ecran { margin: 4px 0 32px; --lecteur-hauteur-max: max(calc(100svh - 190px), 240px); }
  .fiche.avec-ecran { margin-top: 0; padding-top: 0; border-top: 0; }
  .fiche.avec-ecran .affiche { width: 240px; }
  @media (min-width: 760px) { .fiche.avec-ecran { grid-template-columns: 240px minmax(0, 1fr); gap: 48px; } }
  /* Sur téléphone, l'image du film est déjà dans le lecteur. */
  @media (max-width: 759px) { .fiche.avec-ecran .affiche-bloc { display: none; } }
  h1 { font: 650 clamp(2rem, 4vw, 3rem)/1.05 var(--titre); letter-spacing: -0.03em; margin: 0; text-wrap: balance; }
  .distribution { display: grid; grid-template-columns: max-content 1fr; gap: 6px 16px; margin: 14px 0; max-width: 75ch; font-size: 0.95rem; }
  .distribution dt { color: var(--discret); }
  .distribution dd { margin: 0; line-height: 1.5; }
  .distribution a { color: var(--texte); text-decoration: underline; text-decoration-color: var(--bord-vif); text-underline-offset: 3px; }
  .distribution a:hover { text-decoration-color: var(--texte); }
  .puce.lien { text-decoration: none; }
  .puce.lien:hover { color: var(--texte); border-color: var(--texte); }
  .sous-titre { color: var(--doux); margin: 6px 0 14px; }
  .resume { white-space: pre-line; max-width: 62ch; color: var(--texte); font-size: 16.5px; line-height: 1.6; }
  .puces { list-style: none; padding: 0; margin: 14px 0; display: flex; flex-wrap: wrap; gap: 8px; }
  .puce { display: inline-flex; align-items: center; gap: 6px; min-height: 26px; padding: 0 8px; border-radius: 999px; padding: 0 10px; border: 1px solid var(--bord-vif); background: var(--s1); font-size: 0.78rem; font-weight: 550; color: var(--doux); margin: 0; }
  .puce.alerte { color: var(--alerte); }
  .puce.mal { color: var(--mal); }
  .actions { display: grid; gap: 10px; margin: 24px 0 8px; }
  .principales :global(.envie) { min-height: 52px; padding: 0 22px; font-size: 16px; }
  .principales, .secondaires { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
  .secondaires { gap: 4px 6px; margin-left: -8px; }
  @media (max-width: 520px) { .principales > :global(a), .principales > :global(button:not(.rond)) { flex: 1 1 100%; justify-content: center; } }
  .panneaux { display: grid; gap: 16px; margin-top: 32px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); align-items: stretch; }
  .carte { border: 1px solid var(--bord); border-radius: var(--r-l); padding: 20px 22px 22px; background: var(--s1); box-shadow: var(--ombre-1); display: grid; gap: 4px; }
  .carte h2 { margin: 0 0 10px; padding-bottom: 12px; border-bottom: 1px solid var(--bord); font: 600 15px/1.2 var(--titre); letter-spacing: -0.01em; color: var(--texte); }
  .carte h3 { font-family: inherit; font-size: 0.8rem; font-weight: 650; color: var(--doux); margin: 12px 0 4px; }
  .pied-carte { margin: 14px 0 0; }
  .lignes li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 10px; padding: 8px 0; border-bottom: 1px solid var(--bord); }
  .lignes li:last-child { border-bottom: 0; }
  .lignes li .lien { margin-left: auto; }
  .liste { list-style: none; padding: 0; margin: 0; display: grid; gap: 6px; }
  .discret { color: var(--discret); }
  dl { display: grid; grid-template-columns: max-content 1fr; gap: 10px 20px; margin: 0; }
  dt { color: var(--discret); } dd { margin: 0; overflow-wrap: anywhere; }
  .lien { background: none; border: 1px solid var(--bord-vif); border-radius: 4px; color: var(--mal); padding: 4px 10px; min-height: 28px; font: 600 12px/1 var(--texte-police); cursor: pointer; }
  .lien:hover { background: var(--s3); }
  fieldset { border: 0; padding: 0; margin: 12px 0; display: grid; gap: 8px; }
  .radio { display: inline-flex; gap: 8px; align-items: center; }
  .comptes { margin: 8px 0 12px 4px; }
  .vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .erreur { color: var(--mal); }
  .formulaire { display: grid; gap: 14px; }
  .zone { display: grid; gap: 6px; font-size: 0.85rem; color: var(--doux); }
  textarea, .recherche { background: var(--s2); border: 1px solid var(--bord-champ); border-radius: var(--r-m); padding: 12px 14px; color: var(--texte); font: inherit; width: 100%; }
  .rangee { display: flex; gap: 8px; }
  .candidats { list-style: none; padding: 0; margin: 8px 0 0; display: grid; gap: 6px; max-height: 220px; overflow: auto; }
  .candidats button { width: 100%; text-align: left; background: var(--s1); border: 1px solid var(--bord); border-radius: 10px; padding: 8px 10px; display: grid; gap: 2px; }
  .candidats button:hover { border-color: var(--texte); background: var(--s2); }
  .candidats small { color: var(--discret); }
  .boutons { display: flex; justify-content: flex-end; gap: 8px; }
  .section-choix { border: 0; padding: 0; margin: 0; display: flex; flex-wrap: wrap; gap: var(--e-4); align-items: center; }
  .section-choix legend { font: 600 14px/1.2 var(--texte-police); color: var(--texte); margin-bottom: var(--e-2); }
  .section-choix p { flex-basis: 100%; margin: 0; }
</style>
