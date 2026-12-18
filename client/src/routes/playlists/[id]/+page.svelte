<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import type { Film, Playlist } from '@canape/partage';
  import { ErreurApi } from '$lib/api/client.ts';
  import { listerSuivi, modifierPlaylist, obtenirPlaylist, supprimerPlaylist } from '$lib/mediatheque/api.ts';
  import { formaterDuree } from '$lib/mediatheque/formats.ts';
  import { fractionVue, indexerSuivi, ouReprendre, resteAVoir, urlRegarder } from '$lib/mediatheque/lecture-enfilee.ts';
  import { codeEpisode } from '$lib/mediatheque/series.ts';
  import { Bouton, BarreProgression, Champ, Chargement, EnTetePage, EtatVide, Icone, MiniAffiche, Modale, toast } from '$lib/ui/index.ts';
  import type { Suivi } from '@canape/partage';

  const id = $derived(page.params['id'] ?? '');
  let playlist = $state<Playlist | null>(null);
  let suivi = $state(new Map<string, Suivi>());
  let introuvable = $state(false);
  let erreur: string | null = $state(null);
  let renommer = $state(false);
  let nom = $state('');
  let suppression = $state(false);
  let annonce = $state('');

  $effect(() => {
    const cible = id;
    playlist = null; introuvable = false; erreur = null;
    obtenirPlaylist(cible).then(async (p) => {
      playlist = p;
      suivi = indexerSuivi(await listerSuivi(p.films.map((f) => f.id)).catch(() => []));
    }, (e) => {
      if (e instanceof ErreurApi && e.statut === 404) introuvable = true;
      else erreur = e instanceof ErreurApi ? e.message : 'Impossible de charger la playlist.';
    });
  });

  const lisibles = $derived((playlist?.films ?? []).filter((f) => f.etat === 'pret'));
  const reprise = $derived(playlist ? ouReprendre(playlist.films, suivi) : null);
  const reste = $derived(playlist ? resteAVoir(lisibles, suivi) : 0);
  const idsLisibles = $derived(playlist?.films.map((f) => f.id) ?? []);

  function lire(): void {
    if (!playlist || !reprise) return;
    void goto(urlRegarder(idsLisibles, reprise.index, reprise.type === 'reprise' ? reprise.position : 0));
  }
  const libelleLire = $derived(reprise?.type === 'reprise' ? 'Reprendre' : reprise?.type === 'suite' ? 'Continuer' : reprise?.type === 'recommencer' ? 'Revoir' : 'Tout lire');

  async function appliquer(ids: string[], message?: string): Promise<void> {
    if (!playlist) return;
    try {
      playlist = await modifierPlaylist(playlist.id, { filmIds: ids });
      if (message) annonce = message;
    } catch (e) { toast.erreur(e instanceof ErreurApi ? e.message : 'Modification impossible.'); }
  }
  function deplacer(i: number, sens: -1 | 1): void {
    if (!playlist) return;
    const ids = playlist.films.map((f) => f.id);
    const j = i + sens;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    void appliquer(ids, `${playlist.films[i]!.titre} : ${j + 1}e position.`);
  }
  function retirer(f: Film): void {
    if (!playlist) return;
    void appliquer(playlist.films.filter((x) => x.id !== f.id).map((x) => x.id), `${f.titre} retiré.`);
  }
  async function enregistrerNom(e: Event): Promise<void> {
    e.preventDefault();
    if (!playlist || !nom.trim()) return;
    try { playlist = await modifierPlaylist(playlist.id, { nom: nom.trim() }); renommer = false; }
    catch (err) { toast.erreur(err instanceof ErreurApi ? err.message : 'Renommage impossible.'); }
  }
  async function supprimer(): Promise<void> {
    if (!playlist) return;
    try { await supprimerPlaylist(playlist.id); toast.ok(`« ${playlist.nom} » est supprimée.`); await goto('/playlists'); }
    catch (e) { toast.erreur(e instanceof ErreurApi ? e.message : 'Suppression impossible.'); suppression = false; }
  }
  const nommer = (f: Film): string => (f.saison != null ? `${codeEpisode(f)} · ${f.titre}` : f.titre);
</script>

<svelte:head><title>{playlist?.nom ?? 'Playlist'} · Canapé</title></svelte:head>

<div class="page">
  <a class="retour" href="/playlists">← Playlists</a>
  {#if erreur}
    <p role="alert">{erreur}</p>
  {:else if introuvable}
    <EtatVide titre="Playlist introuvable" texte="Elle a été supprimée ou ne t'appartient pas." icone="playlist" />
  {:else if !playlist}
    <Chargement />
  {:else}
    <EnTetePage titre={playlist.nom} taille="titre2" description={`${playlist.films.length} film${playlist.films.length > 1 ? 's' : ''}${reste > 0 ? ` · ${formaterDuree(reste)} à voir` : ''}`}>
      {#snippet actions()}
        {#if lisibles.length}
          <Bouton icone="lecture" onclick={lire} data-test="lire-playlist">{libelleLire}</Bouton>
          <Bouton variante="secondaire" icone="calendrier" href="/seances/nouvelle?films={idsLisibles.join(',')}" data-test="seance-playlist">Lancer une séance</Bouton>
        {/if}
        <Bouton variante="discret" icone="crayon" onclick={() => { nom = playlist?.nom ?? ''; renommer = true; }}>Renommer</Bouton>
        <Bouton variante="discret" icone="supprimer" onclick={() => { suppression = true; }}>Supprimer</Bouton>
      {/snippet}
    </EnTetePage>

    <p class="sr" role="status" aria-live="polite">{annonce}</p>

    {#if playlist.films.length === 0}
      <EtatVide titre="Playlist vide" texte="Ajoute des films depuis leur fiche (« Ajouter à une playlist ») ou depuis une série." icone="film">
        {#snippet actions()}<Bouton href="/galerie">Parcourir les films</Bouton>{/snippet}
      </EtatVide>
    {:else}
      <ol class="films" data-test="films-playlist">
        {#each playlist.films as f, i (f.id)}
          {@const s = suivi.get(f.id)}
          <li data-film={f.id}>
            <span class="rang">{i + 1}</span>
            <a class="fiche" href="/galerie/{f.id}">
              <MiniAffiche film={f} largeur={48} />
              <span class="texte">
                <span class="nom">{nommer(f)}</span>
                <span class="meta">{s?.termine ? 'Vu' : f.etat === 'pret' ? formaterDuree(f.duree) : 'Pas encore prêt'}{f.annee ? ` · ${f.annee}` : ''}</span>
                {#if s && !s.termine && s.position > 0}<BarreProgression valeur={fractionVue(s, f.duree)} libelle="Avancement" fine />{/if}
              </span>
            </a>
            <span class="outils">
              <button type="button" onclick={() => deplacer(i, -1)} disabled={i === 0} aria-label="Monter {f.titre}" data-test="monter"><Icone nom="chevron-bas" taille={18} class="haut" /></button>
              <button type="button" onclick={() => deplacer(i, 1)} disabled={i === playlist.films.length - 1} aria-label="Descendre {f.titre}" data-test="descendre"><Icone nom="chevron-bas" taille={18} /></button>
              <button type="button" onclick={() => retirer(f)} aria-label="Retirer {f.titre}" data-test="retirer"><Icone nom="fermer" taille={18} /></button>
            </span>
          </li>
        {/each}
      </ol>
    {/if}
  {/if}
</div>

<Modale bind:ouverte={renommer} titre="Renommer la playlist">
  <form onsubmit={enregistrerNom} class="formulaire">
    <Champ libelle="Nom" bind:value={nom} maxlength={80} required />
    <Bouton type="submit" disabled={!nom.trim()}>Enregistrer</Bouton>
  </form>
</Modale>

<Modale bind:ouverte={suppression} titre="Supprimer cette playlist ?" dangereuse>
  Les films ne sont pas supprimés, seulement la liste.
  {#snippet pied()}<Bouton variante="discret" onclick={() => { suppression = false; }}>Garder</Bouton><Bouton variante="danger" confirme onclick={() => void supprimer()}>Supprimer</Bouton>{/snippet}
</Modale>

<style>
  .page { display: grid; gap: var(--e-4); align-content: start; }
  .retour { color: var(--doux); text-decoration: none; font-size: 0.875rem; min-height: 44px; display: inline-flex; align-items: center; }
  .retour:hover { color: var(--texte); }
  .retour:focus-visible { outline: 2px solid var(--lampe); outline-offset: 2px; border-radius: var(--r-s); }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); margin: 0; }
  .films { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--e-2); grid-template-columns: repeat(auto-fill, minmax(min(420px, 100%), 1fr)); }
  .films li { display: flex; align-items: center; gap: 12px; padding: 8px 10px; background: var(--s1); border: 1px solid var(--bord); border-radius: var(--r-m); }
  .rang { width: 1.6em; text-align: right; color: var(--discret); font: 500 0.8125rem var(--mono); }
  .fiche { flex: 1; min-width: 0; display: flex; gap: 12px; align-items: center; color: inherit; text-decoration: none; }
  .texte { flex: 1; min-width: 0; display: grid; gap: 4px; }
  .nom { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
  .meta { color: var(--discret); font-size: 0.8rem; }
  .outils { display: flex; }
  .outils button { width: 40px; height: 40px; display: grid; place-items: center; border: 0; background: transparent; color: inherit; cursor: pointer; border-radius: var(--r-s); }
  .outils button:hover:not(:disabled) { background: var(--s3); }
  .outils button:focus-visible { outline: 2px solid var(--lampe); }
  .outils button:disabled { opacity: 0.3; cursor: default; }
  .outils :global(.haut) { transform: rotate(180deg); }
  .formulaire { display: grid; gap: var(--e-3); }
  @media (max-width: 700px) { .films { grid-template-columns: minmax(0, 1fr); } }
</style>
