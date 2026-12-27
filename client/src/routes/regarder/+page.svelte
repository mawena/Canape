<script lang="ts">
  // Lecture enchaînée : une saison ou une playlist. Le lecteur à gauche, la file à droite (dessous sur téléphone).
  // L'épisode suivant se propose en fin de film et démarre seul ; la position est retenue côté serveur.
  import { replaceState } from '$app/navigation';
  import { page } from '$app/state';
  import { sectionImposee } from '$lib/interface/section.svelte.ts';
  import type { Film, Suivi } from '@canape/partage';
  import { enchainer } from '$lib/lecture/enchainement.ts';
  import { ErreurApi } from '$lib/api/client.ts';
  import Lecteur from '$lib/lecture/Lecteur.svelte';
  import { listerFilms, listerSuivi, noterSuivi } from '$lib/mediatheque/api.ts';
  import { formaterDuree } from '$lib/mediatheque/formats.ts';
  import { fractionVue, indexerSuivi, lireFilmsRegarder, urlRegarder } from '$lib/mediatheque/lecture-enfilee.ts';
  import { cleSerie, codeEpisode } from '$lib/mediatheque/series.ts';
  import { BarreProgression, Chargement, EtatVide, Icone, MiniAffiche } from '$lib/ui/index.ts';

  const demande = lireFilmsRegarder(page.url.searchParams);
  let films = $state<Film[] | null>(null);
  let suivi = $state(new Map<string, Suivi>());
  let erreur: string | null = $state(null);
  let courant = $state(demande.depart);
  /** Position de départ du film courant (reprise serveur) ; changée seulement quand on change de film. */
  let depart = $state(demande.position);
  let derniereEnvoi = 0;

  $effect(() => {
    if (!demande.ids.length) { films = []; return; }
    // Les clips sont une autre catégorie : la file peut mêler les deux.
    Promise.all([listerFilms('tous', '', 'recents'), listerFilms('tous', '', 'recents', undefined, 'musique'), listerSuivi(demande.ids)]).then(([longs, clips, s]) => {
      const tous = [...longs, ...clips];
      const parId = new Map(tous.map((f) => [f.id, f]));
      films = demande.ids.map((id) => parId.get(id)).filter((f): f is Film => !!f && f.etat === 'pret');
      suivi = indexerSuivi(s);
      const voulu = demande.ids[demande.depart];
      courant = Math.max(0, films.findIndex((f) => f.id === voulu));
      if (!demande.position) {
        const sv = films[courant] ? suivi.get(films[courant]!.id) : undefined;
        depart = sv && !sv.termine && sv.position > 0 ? sv.position : 0;
      }
    }).catch((e) => { erreur = e instanceof ErreurApi ? e.message : 'Impossible de charger la lecture.'; });
  });

  const film = $derived(films?.[courant] ?? null);
  // Un épisode se regarde sous « Séries », pas sous « Films ».
  $effect(() => { sectionImposee.valeur = film?.saison != null ? 'series' : null; return () => { sectionImposee.valeur = null; }; });
  let aleatoire = $state(false);
  let boucle = $state(false);
  /** Aléatoire : un film pas encore vu tiré au hasard (puis n'importe lequel) ; boucle : de la fin on revient au début. */
  let tire = $state<number | null>(null);
  $effect(() => { void courant; void aleatoire; tire = null; });
  function indexSuivant(): number {
    const n = films?.length ?? 0;
    if (n < 2) return -1;
    if (aleatoire) {
      if (tire === null) {
        const autres = (films ?? []).map((f, i) => i).filter((i) => i !== courant);
        const neufs = autres.filter((i) => !suivi.get(films![i]!.id)?.termine);
        const pool = neufs.length ? neufs : autres;
        tire = pool[Math.floor(Math.random() * pool.length)] ?? -1;
      }
      return tire;
    }
    if (courant + 1 < n) return courant + 1;
    return boucle ? 0 : -1;
  }
  const iSuivant = $derived(indexSuivant());
  const prochain = $derived(iSuivant >= 0 ? (films?.[iSuivant] ?? null) : null);
  const nommer = (f: Film): string => (f.saison != null ? `${codeEpisode(f)} · ${f.titre}` : f.titre);

  function aller(i: number): void {
    if (!films?.[i]) return;
    if (i !== courant) enchainer();
    courant = i;
    depart = 0;
    replaceState(urlRegarder(demande.ids, demande.ids.indexOf(films[i]!.id)), {});
  }

  function progres(filmId: string, position: number, duree: number, fini: boolean, immediat = false): void {
    const maintenant = Date.now();
    if (!fini && !immediat && maintenant - derniereEnvoi < 4000) return;
    derniereEnvoi = maintenant;
    const corps = fini ? { position: duree, duree, termine: true } : { position, duree };
    noterSuivi(filmId, corps).then((s) => { suivi = new Map(suivi).set(filmId, s); }, () => undefined);
  }
</script>

<svelte:head><title>{film ? `${nommer(film)} · ` : ''}Lecture · Canapé</title></svelte:head>

<div class="page">
  {#if erreur}
    <p role="alert">{erreur}</p>
  {:else if films === null}
    <Chargement />
  {:else if !film}
    <EtatVide titre="Rien à lire" texte="Ces films ne sont plus disponibles ou ne sont pas encore prêts." icone="film" />
  {:else}
    <div class="grille">
      <section class="lecture" aria-label="Lecture">
        <div class="entete">
          <h1>{nommer(film)}</h1>
          <p class="meta">Film {courant + 1} sur {films.length}</p>
        </div>
        {#key film.id}
          <Lecteur
            filmId={film.id} titre={film.titre} position={depart} surProgres={progres}
            file={films.map((f, i) => ({ id: f.id, libelle: nommer(f), detail: formaterDuree(f.duree), vu: suivi.get(f.id)?.termine, action: () => aller(i) }))}
            precedent={courant > 0 ? { libelle: nommer(films[courant - 1]), action: () => aller(courant - 1) } : null}
            suivant={prochain ? { libelle: nommer(prochain), action: () => aller(iSuivant), filmId: prochain.id } : null}
            serie={film.saison != null ? cleSerie(film) : undefined}
            modes={{ aleatoire, boucle, basculerAleatoire: () => { aleatoire = !aleatoire; }, basculerBoucle: () => { boucle = !boucle; } }}
          />
        {/key}
        <div class="navigation">
          <button type="button" onclick={() => aller(courant - 1)} disabled={courant === 0} data-test="precedent"><Icone nom="fleche-gauche" taille={18} /> Précédent</button>
          <button type="button" onclick={() => aller(iSuivant)} disabled={!prochain} data-test="suivant-bouton">Suivant <Icone nom="fleche-droite" taille={18} /></button>
        </div>
      </section>
      <aside class="file" aria-label="File de lecture">
        <h2>À suivre</h2>
        <ol data-test="file">
          {#each films as f, i (f.id)}
            {@const s = suivi.get(f.id)}
            <li class:actif={i === courant}>
              <button type="button" onclick={() => aller(i)} aria-current={i === courant ? 'true' : undefined} data-test="file-film">
                <MiniAffiche film={f} largeur={44} />
                <span class="texte">
                  <span class="nom">{nommer(f)}</span>
                  <span class="duree">{s?.termine ? 'Vu' : formaterDuree(f.duree)}</span>
                  {#if s && !s.termine && s.position > 0}<BarreProgression valeur={fractionVue(s, f.duree)} libelle="Avancement de {f.titre}" fine />{/if}
                </span>
                {#if i === courant}<Icone nom="lecture" taille={16} />{:else if s?.termine}<Icone nom="verifier" taille={16} />{/if}
              </button>
            </li>
          {/each}
        </ol>
      </aside>
    </div>
  {/if}
</div>

<style>
  .page { padding: 0; }
  .grille { display: grid; gap: var(--e-6); grid-template-columns: minmax(0, 1fr) 360px; align-items: start; }
  .entete h1 { margin: 0; font: 650 1.375rem / 1.2 var(--titre); letter-spacing: -0.025em; }
  .meta { margin: var(--e-1) 0 var(--e-3); color: var(--discret); font-size: 0.875rem; }
  .navigation { display: flex; gap: var(--e-2); margin-top: var(--e-3); flex-wrap: wrap; }
  .navigation button { display: inline-flex; gap: 6px; align-items: center; min-height: 44px; padding: 0 var(--e-4); border: 1px solid var(--bord-vif); border-radius: var(--r-m); background: var(--s1); color: var(--texte); font: 500 0.875rem var(--texte-police); cursor: pointer; transition: background var(--d-1) var(--ease); }
  .navigation button:hover:not(:disabled) { background: var(--s2); }
  .navigation button:focus-visible, .file button:focus-visible { outline: 2px solid var(--lampe); outline-offset: 2px; }
  .navigation button:disabled { opacity: 0.4; cursor: default; }
  .file { background: var(--s1); border: 1px solid var(--bord); border-radius: var(--r-l); padding: var(--e-4); }
  .file h2 { margin: 0 0 var(--e-3); font: 600 1rem / 1.3 var(--titre); letter-spacing: -0.015em; }
  .file ol { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--e-1); max-height: 70vh; overflow: auto; }
  .file button { display: flex; width: 100%; gap: 12px; align-items: center; text-align: left; padding: 8px 10px; min-height: 56px; border: 1px solid transparent; border-radius: var(--r-m); background: transparent; color: inherit; font: inherit; cursor: pointer; }
  .file button:hover { background: var(--s2); }
  .actif button { border-color: var(--lampe); background: var(--lampe-fond); }
  .texte { flex: 1; min-width: 0; display: grid; gap: 4px; }
  .nom { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
  .duree { color: var(--discret); font: 400 0.75rem var(--mono); }
  @media (max-width: 900px) {
    .grille { grid-template-columns: minmax(0, 1fr); }
    .file ol { max-height: none; }
  }
</style>
