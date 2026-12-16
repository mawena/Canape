<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import type { LangueRecherche, ReponseRecherche, ResultatRecherche } from '@canape/partage';
  import { ErreurApi } from '$lib/api/client.ts';
  import { rechercher } from '$lib/mediatheque/torrents/api.ts';
  import { telechargements } from '$lib/mediatheque/torrents/telechargements.svelte.ts';
  import {
    Badge, Bouton, ChampRecherche, EnTetePage, EtatVide, Icone, Liste, LigneListe, Onglets, Selecteur, Squelette, formaterTaille, toast,
  } from '$lib/ui/index.ts';

  const LANGUES: Record<LangueRecherche, string> = { vf: 'VF', multi: 'MULTI', vostfr: 'VOSTFR', inconnue: 'Langue ?' };

  let phrase = $state(page.url.searchParams.get('q') ?? '');
  let type = $state<'tout' | 'film' | 'serie'>('tout');
  let version = $state<'peu-importe' | 'vf' | 'vostfr'>('peu-importe');
  let avecIa = $state(false);
  let reponse = $state.raw<ReponseRecherche | null>(null);
  let enCours = $state(false);
  let message = $state('');
  let dernierMots = $state('');
  /** `null` tant qu'on ne sait pas si le serveur a une IA configurée. */
  let iaDisponible: boolean | null = $state(null);
  let annonce = $state('');
  let controleur: AbortController | null = null;
  const dejaAjoutes = new Set<string>();

  onMount(() => {
    void telechargements.charger();
    return () => { controleur?.abort(); telechargements.arreter(); };
  });

  // Depuis la barre ou un lien : ?q=… relance la recherche normale.
  let premiere = $state(true);
  $effect(() => {
    const q = page.url.searchParams.get('q');
    if (premiere && q && q.trim().length >= 2) { premiere = false; phrase = q; void chercher(false); }
    else premiere = false;
  });

  async function chercher(ia: boolean): Promise<void> {
    const mots = phrase.trim();
    if (mots.length < 2 || enCours) return;
    controleur?.abort();
    controleur = new AbortController();
    enCours = true;
    message = '';
    annonce = ia ? 'Recherche avec l’IA en cours…' : 'Recherche en cours…';
    try {
      const r = await rechercher(
        { q: mots, type: type === 'tout' ? undefined : type, version, ia },
        controleur.signal,
      );
      iaDisponible = r.iaActive;
      reponse = r;
      dernierMots = mots;
      if (ia && !r.iaActive) message = "Aucune IA n'est configurée sur ce serveur : voici la recherche normale.";
      annonce = `${r.resultats.length} résultat${r.resultats.length > 1 ? 's' : ''}.`;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      message = e instanceof ErreurApi ? e.message : 'La recherche a échoué.';
      annonce = message;
    } finally {
      enCours = false;
    }
  }

  async function ajouter(r: ResultatRecherche): Promise<void> {
    if (dejaAjoutes.has(r.id)) return;
    dejaAjoutes.add(r.id);
    try {
      const t = await telechargements.ajouter({ magnet: r.magnet });
      toast.ok(t.nom ? `« ${t.nom} » est en route.` : 'C’est parti : le film arrive dans ta galerie.');
    } catch (e) {
      dejaAjoutes.delete(r.id);
      toast.erreur(e instanceof Error ? e.message : 'L’ajout a échoué.');
    }
  }

  const peutAjouter = $derived(telechargements.peutAjouter !== false);
  const resultats: ResultatRecherche[] = $derived(reponse ? reponse.resultats : []);
</script>

<main>
<EnTetePage titre="Recherche" surtitre="Torrents publics"
  description="Trouve un film ou une série sur The Pirate Bay et EZTV, puis envoie-le dans ta galerie d'un geste." />

<div class="outils">
  <form class="barre" onsubmit={(e) => { e.preventDefault(); void chercher(avecIa); }} role="search">
    <ChampRecherche bind:value={phrase} libelle="Titre du film ou de la série" placeholder="Titre, année… ou une phrase avec l’IA" />
    <Bouton type="submit" icone="recherche" chargement={enCours && !avecIa} disabled={enCours || phrase.trim().length < 2}>Chercher</Bouton>
    {#if iaDisponible !== false}
      <Bouton variante={avecIa ? 'primaire' : 'secondaire'} icone="etincelle" chargement={enCours && avecIa}
        aria-pressed={avecIa} onclick={() => { avecIa = !avecIa; if (avecIa && phrase.trim().length >= 2) void chercher(true); }}>
        Avec l’IA
      </Bouton>
    {/if}
  </form>

  <div class="filtres">
    <Onglets libelle="Type" bind:valeur={type}
      elements={[{ id: 'tout', libelle: 'Tout' }, { id: 'film', libelle: 'Films' }, { id: 'serie', libelle: 'Séries' }]} />
    <Selecteur libelle="Version voulue" bind:value={version} libelleMasque
      options={[{ valeur: 'peu-importe', libelle: 'Peu importe' }, { valeur: 'vf', libelle: 'VF' }, { valeur: 'vostfr', libelle: 'VOSTFR' }]} />
  </div>
</div>

<p class="aide">
  {#if avecIa}
    Décris ce que tu cherches comme à un ami (« le film avec Sigourney Weaver où l'alien sort du ventre ») : l’IA
    devine le titre, lance d’autres requêtes, dont des françaises, et classe ce qui correspond.
  {:else}
    Cherche le titre exact, ajoute « french » pour une VF. Le bouton « Avec l’IA » comprend une phrase vague et pèse les résultats.
  {/if}
</p>

{#if message}<p class="message" role="status">{message}</p>{/if}
<p class="annonce vh" aria-live="polite">{annonce}</p>

{#if enCours && !reponse}
  <div class="attente" aria-hidden="true"><Squelette /> <Squelette /> <Squelette /></div>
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

  {#if resultats.length === 0}
    <EtatVide icone="recherche" titre="Rien trouvé" texte={`Aucun torrent pour « ${dernierMots || phrase} ». Essaie le titre anglais, sans année, ou avec l’IA si le titre est vague.`} />
  {:else}
    <p class="compte">{resultats.length} résultat{resultats.length > 1 ? 's' : ''}{#if avecIa && reponse.bilan}, du plus pertinent au moins bon{/if}</p>
    <Liste libelle="Torrents trouvés">
      {#each resultats as r (r.id)}
        <LigneListe titre={r.nom} detail={`${formaterTaille(r.taille)} · ${r.seeders} source${r.seeders > 1 ? 's' : ''} · ${r.catégorie} · ${r.source === 'eztv' ? 'EZTV' : r.source === 'torznab' ? 'Torznab' : 'The Pirate Bay'}${r.date ? ` · ${new Date(r.date).toLocaleDateString('fr')}` : ''}`}>
          {#snippet debut()}
            <Badge ton={r.langue === 'vf' ? 'ok' : r.langue === 'inconnue' ? 'neutre' : 'alerte'}>{LANGUES[r.langue as LangueRecherche]}</Badge>
          {/snippet}
          {#if r.raison}<p class="raison"><Icone nom="etincelle" taille={14} /> {r.raison}</p>{/if}
          {#if peutAjouter}
            <p class="graines">{r.seeders === 0 ? 'Sans source active : le téléchargement peut dormir.' : ''}</p>
          {/if}
          {#snippet fin()}
            {#if peutAjouter}
              <Bouton variante="secondaire" taille="s" icone="plus" onclick={() => void ajouter(r)}>Ajouter</Bouton>
            {:else}
              <a href={r.magnet} class="lien">Magnet</a>
            {/if}
          {/snippet}
        </LigneListe>
      {/each}
    </Liste>
  {/if}
{/if}
</main>

<style>
  main { padding: 0 0 64px; display: grid; gap: var(--e-5); }
  .outils { display: grid; gap: var(--e-4); }
  .barre { display: flex; flex-wrap: wrap; gap: var(--e-3); }
  .barre > :global(:first-child) { flex: 1 1 260px; }
  .filtres { display: flex; flex-wrap: wrap; align-items: center; gap: var(--e-4); }
  .aide { color: var(--doux); max-width: 75ch; }
  .message { color: var(--doux); border-left: 3px solid var(--alerte); padding-left: var(--e-3); }
  .notes { display: grid; gap: var(--e-2); padding: var(--e-4); background: var(--lampe-fond); border: 1px solid var(--lampe); border-radius: var(--r-m); }
  .notes p { display: flex; gap: var(--e-2); align-items: flex-start; }
  .notes :global(svg) { flex: none; margin-top: 3px; color: var(--lampe); }
  .requetes { color: var(--doux); font-size: 14px; }
  .doute { color: var(--alerte); }
  .compte { color: var(--discret); font-size: 14px; }
  .raison { display: flex; gap: 6px; align-items: flex-start; color: var(--doux); font-size: 14px; }
  .raison :global(svg) { flex: none; margin-top: 2px; color: var(--lampe); }
  .graines:not(:empty) { color: var(--discret); font-size: 13px; }
  .lien { color: var(--doux); }
  .attente { display: grid; gap: var(--e-3); }
  .vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
