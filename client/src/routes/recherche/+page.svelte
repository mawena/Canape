<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { etatRecherche as etat } from '$lib/mediatheque/torrents/recherche.svelte.ts';
  import { telechargements } from '$lib/mediatheque/torrents/telechargements.svelte.ts';
  import CarteTitre from '$lib/mediatheque/torrents/CarteTitre.svelte';
  import PanneauFiltres from '$lib/mediatheque/torrents/PanneauFiltres.svelte';
  import {
    FILTRES_VIDES, TRIS, ecrireUrl, filtrer, grouper, lireUrl, nbFiltresActifs, trier, type Filtres, type Tri,
  } from '$lib/mediatheque/torrents/regroupement.ts';
  import {
    Bouton, ChampRecherche, EnTetePage, EtatVide, Icone, Selecteur, Squelette,
  } from '$lib/ui/index.ts';

  const depart = lireUrl(page.url.searchParams);
  let phrase = $state(page.url.searchParams.get('q') ?? '');
  let avecIa = $state(false);
  let filtres = $state<Filtres>(depart.filtres);
  let tri = $state<Tri>(depart.tri);
  let panneauOuvert = $state(false);
  let annonce = $state('');
  let message = $state('');

  onMount(() => {
    void telechargements.charger();
    panneauOuvert = window.matchMedia('(min-width: 1000px)').matches;
    const q = page.url.searchParams.get('q')?.trim() ?? '';
    // Retour depuis une page de détails : on garde les résultats déjà reçus.
    if (q.length >= 2 && etat.mots !== q) void chercher(false);
    return () => { etat.annuler(); telechargements.arreter(); };
  });

  async function chercher(ia: boolean): Promise<void> {
    const mots = phrase.trim();
    if (mots.length < 2 || etat.enCours) return;
    message = '';
    annonce = ia ? 'Recherche avec l’IA en cours…' : 'Recherche en cours…';
    await etat.lancer(mots, ia);
    if (etat.erreur) { message = etat.erreur; annonce = message; return; }
    if (ia && !etat.reponse?.iaActive) message = "Aucune IA n'est configurée sur ce serveur : voici la recherche normale.";
    annonce = `${etat.resultats.length} résultat${etat.resultats.length > 1 ? 's' : ''}.`;
  }

  // Requête, filtres et tri vivent dans l'URL : on peut partager, revenir en arrière.
  $effect(() => {
    const f = filtres; const t = tri; const mots = etat.mots || phrase.trim();
    untrack(() => {
      const p = new URLSearchParams(page.url.searchParams);
      if (mots) p.set('q', mots);
      ecrireUrl(p, f, t);
      const suite = p.toString();
      if (suite !== page.url.searchParams.toString()) void goto(`?${suite}`, { replaceState: true, keepFocus: true, noScroll: true });
      etat.retour = suite ? `?${suite}` : '';
    });
  });

  const peutAjouter = $derived(telechargements.peutAjouter !== false);
  const reponse = $derived(etat.reponse);
  const filtres_actifs = $derived(nbFiltresActifs(filtres));
  const retenus = $derived(filtrer(etat.resultats, filtres));
  const groupes = $derived(trier(grouper(retenus), tri));
  const lienTitre = (cle: string, titre: string) => `/recherche/titre?${new URLSearchParams({ cle, q: etat.mots || titre })}`;
</script>

<main>
<EnTetePage titre="Recherche" surtitre="Torrents publics"
  description="Trouve un film ou une série, compare les versions (langue, qualité, taille) puis envoie la bonne dans ta galerie." />

<div class="outils">
  <form class="barre" onsubmit={(e) => { e.preventDefault(); void chercher(avecIa); }} role="search">
    <ChampRecherche bind:value={phrase} libelle="Titre du film ou de la série" placeholder="Titre, année… ou une phrase avec l’IA" />
    <Bouton type="submit" icone="recherche" chargement={etat.enCours && !avecIa} disabled={etat.enCours || phrase.trim().length < 2}>Chercher</Bouton>
    {#if etat.iaDisponible !== false}
      <Bouton variante={avecIa ? 'primaire' : 'secondaire'} icone="etincelle" chargement={etat.enCours && avecIa}
        aria-pressed={avecIa} onclick={() => { avecIa = !avecIa; if (avecIa && phrase.trim().length >= 2) void chercher(true); }}>
        Avec l’IA
      </Bouton>
    {/if}
  </form>
  <div class="version">
    <Selecteur libelle="Version voulue" bind:value={etat.version} libelleMasque
      options={[{ valeur: 'peu-importe', libelle: 'Version : peu importe' }, { valeur: 'vf', libelle: 'Version : VF' }, { valeur: 'vostfr', libelle: 'Version : VOSTFR' }]} />
  </div>
</div>

{#if !reponse}
  <p class="aide">
    {#if avecIa}
      Décris ce que tu cherches comme à un ami (« le film avec Sigourney Weaver où l'alien sort du ventre ») : l’IA
      devine le titre, lance d’autres requêtes, dont des françaises, et classe ce qui correspond.
    {:else}
      Cherche le titre exact, ajoute « french » pour une VF. Le bouton « Avec l’IA » comprend une phrase vague et pèse les résultats.
    {/if}
  </p>
{/if}

{#if message}<p class="message" role="status">{message}</p>{/if}
<p class="annonce vh" aria-live="polite">{annonce}</p>

{#if etat.enCours && !reponse}
  <div class="attente" aria-hidden="true">{#each Array(8) as _, i (i)}<Squelette />{/each}</div>
{:else if reponse}
  {#if reponse.comprehension || reponse.doute || reponse.erreurIa || reponse.bilan}
    <section class="notes" aria-label="Ce que l’IA a compris">
      {#if reponse.comprehension}<p><Icone nom="etincelle" taille={16} /> {reponse.comprehension}</p>{/if}
      {#if reponse.requetes?.length}<p class="requetes">Requêtes lancées : {reponse.requetes.join(' · ')}</p>{/if}
      {#if reponse.bilan}<p><Icone nom="info" taille={16} /> {reponse.bilan}</p>{/if}
      {#if reponse.doute}<p class="doute"><Icone nom="alerte" taille={16} /> {reponse.doute}</p>{/if}
      {#if reponse.erreurIa}<p class="doute"><Icone nom="alerte" taille={16} /> IA indisponible : {reponse.erreurIa}</p>{/if}
    </section>
  {/if}

  {#if reponse.enPanne.length}
    <p class="message">Source muette pour l’instant : {reponse.enPanne.join(', ')}. Les autres ont répondu.</p>
  {/if}

  {#if etat.resultats.length === 0}
    <EtatVide icone="recherche" titre="Rien trouvé" texte={`Aucun torrent pour « ${etat.mots || phrase} ». Essaie le titre anglais, sans année, ou avec l’IA si le titre est vague.`} />
  {:else}
    <div class="mise-en-page">
      <aside class="filtres" aria-label="Filtres">
        <PanneauFiltres resultats={etat.resultats} bind:filtres bind:ouvert={panneauOuvert} />
      </aside>

      <section class="resultats" aria-label="Résultats">
        <div class="entete">
          <p class="compte" aria-live="polite">
            {groupes.length} titre{groupes.length > 1 ? 's' : ''} · {retenus.length} version{retenus.length > 1 ? 's' : ''}
            {#if filtres_actifs}<span class="sur">(sur {etat.resultats.length})</span>{/if}
          </p>
          <Selecteur libelle="Trier par" bind:value={tri} libelleMasque
            options={TRIS.map((t) => ({ valeur: t.id, libelle: `Trier : ${t.libelle}` }))} />
        </div>

        {#if groupes.length === 0}
          <EtatVide icone="recherche" titre="Aucun résultat avec ces filtres"
            texte={`${etat.resultats.length} version${etat.resultats.length > 1 ? 's' : ''} trouvée${etat.resultats.length > 1 ? 's' : ''}, mais aucune ne correspond. Assouplis un filtre ou repars de zéro.`}>
            {#snippet actions()}<Bouton variante="secondaire" onclick={() => (filtres = { ...FILTRES_VIDES })}>Réinitialiser les filtres</Bouton>{/snippet}
          </EtatVide>
        {:else}
          <ul class="grille">
            {#each groupes as g (g.cle)}
              <li><CarteTitre groupe={g} href={lienTitre(g.cle, g.titre)} />
                {#if etat.ia}{@const raison = g.versions.find((v) => v.raison)?.raison}{#if raison}<p class="raison"><Icone nom="etincelle" taille={14} /> {raison}</p>{/if}{/if}
              </li>
            {/each}
          </ul>
        {/if}
      </section>
    </div>
  {/if}
{/if}
</main>

<style>
  main { padding: 0 0 64px; display: grid; gap: var(--e-5); }
  .outils { display: grid; gap: var(--e-3); }
  .barre { display: flex; flex-wrap: wrap; gap: var(--e-3); }
  .barre > :global(:first-child) { flex: 1 1 260px; }
  .version { max-width: 260px; }
  .aide { color: var(--doux); max-width: 75ch; }
  .message { color: var(--doux); border-left: 3px solid var(--alerte); padding-left: var(--e-3); }
  .notes { display: grid; gap: var(--e-2); padding: var(--e-4); background: var(--lampe-fond); border: 1px solid var(--lampe); border-radius: var(--r-m); }
  .notes p { display: flex; gap: var(--e-2); align-items: flex-start; }
  .notes :global(svg) { flex: none; margin-top: 3px; color: var(--lampe); }
  .requetes { color: var(--doux); font-size: 14px; }
  .doute { color: var(--alerte); }
  .mise-en-page { display: grid; gap: var(--e-4); align-items: start; }
  .resultats { display: grid; gap: var(--e-4); min-width: 0; }
  .entete { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--e-3); }
  .compte { color: var(--doux); font-size: 14px; margin: 0; }
  .sur { color: var(--discret); }
  .grille { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--e-3); grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); }
  .grille li { display: grid; gap: 4px; align-content: start; min-width: 0; }
  .raison { display: flex; gap: 6px; align-items: flex-start; color: var(--doux); font-size: 13px; margin: 0; }
  .raison :global(svg) { flex: none; margin-top: 2px; color: var(--lampe); }
  .attente { display: grid; gap: var(--e-3); grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); }
  .vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  @media (min-width: 1000px) {
    .mise-en-page { grid-template-columns: 290px minmax(0, 1fr); }
    .filtres { position: sticky; top: var(--e-4); max-height: calc(100dvh - 2 * var(--e-4)); overflow-y: auto; }
    .grille { grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); }
  }
  @media (max-width: 420px) { .grille { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--e-2); } }
</style>
