<script lang="ts">
  import type { EtatEnvie, Film } from '@canape/partage';
  import { Icone } from '$lib/ui/index.ts';
  import { urlImage } from './api.ts';
  import BoutonEnvie from './BoutonEnvie.svelte';
  import { formaterDuree, teinteTitre } from './formats.ts';
  import { menuContextuel, type CibleMenu } from './menu-contextuel.svelte.ts';

  interface Props {
    film: Film;
    /** Adresse de la fiche (défaut : /galerie/<id>). */
    href?: string;
    /** Avec ce rappel, un film prêt porte le cœur « J'ai envie de le voir » dans le coin de l'affiche (appelé avec l'état rendu par le serveur). */
    surEnvie?: (e: EtatEnvie) => void;
    /** Carte d'une série : nombre d'épisodes (le film donné sert d'affiche). */
    nbEpisodes?: number;
    /** Carte d'une saga : nombre de films regroupés. */
    nbFilms?: number;
    /** Série ou saga : tous les films du groupe (pour le menu au clic droit). */
    groupe?: Film[];
    /** Titre affiché (défaut : celui du film : une saga porte son propre nom). */
    nom?: string;
    renommer?: CibleMenu['renommer'];
  }
  let { film, href = `/galerie/${film.id}`, surEnvie, nbEpisodes, nbFilms, groupe, nom, renommer }: Props = $props();

  const titre = $derived(nom ?? film.titre);
  const teinte = $derived(teinteTitre(titre));
  const details = $derived((nbFilms ? [`${nbFilms} films`] : nbEpisodes ? [film.annee ? String(film.annee) : '', `${nbEpisodes} épisode${nbEpisodes > 1 ? 's' : ''}`] : [film.annee ? String(film.annee) : '', formaterDuree(film.duree)]).filter(Boolean).join(' · '));
  const etat = $derived(film.etat === 'pret' ? 'prêt' : film.etat === 'erreur' ? 'illisible' : 'analyse en cours');
  const libelle = $derived(`${titre}${film.annee ? `, ${film.annee}` : ''}${film.duree ? `, ${formaterDuree(film.duree)}` : ''}, ${etat}`);
  const lueur = $derived(film.couleur ?? '#b3201b');
</script>

<div class="boite">
<a class="carte" {href} aria-label={libelle} oncontextmenu={(e) => menuContextuel.ouvrir(e, { films: groupe ?? [film], titre, href, renommer })} style:--lueur={lueur}>
  <div class="affiche" class:sans={!film.aAffiche} style:--teinte={teinte}>
    {#if film.aAffiche}
      <img src={urlImage(film, 'affiche')} alt="" loading="lazy" />
    {:else}
      <span class="titre-genere">{titre}</span>
      {#if film.annee}<span class="annee-generee">{film.annee}</span>{/if}
    {/if}
    <span class="pied"></span>
    <span class="badges" data-theme="sombre">
      {#if nbEpisodes}<span class="puce">Série</span>{/if}
      {#if nbFilms}<span class="puce">Saga</span>{/if}
      {#if !nbEpisodes && film.etat === 'analyse'}<span class="puce alerte">Analyse…</span>{/if}
      {#if !nbEpisodes && film.etat === 'erreur'}<span class="puce mal"><Icone nom="alerte" taille={14} />Illisible</span>{/if}
      {#if !nbEpisodes && film.etat === 'pret' && film.visibilite !== 'prive'}<span class="puce rose"><Icone nom="utilisateurs" taille={14} />Partagé</span>{/if}
    </span>
  </div>
  <p class="titre">{titre}</p>
  <p class="details">{details}{#if !film.modifiable} · {film.proprietairePrenom}{/if}</p>
</a>
{#if surEnvie && film.etat === 'pret'}
  <span class="coin"><BoutonEnvie rond filmId={film.id} titre={film.titre} actif={film.envie} nombre={film.nbEnvies} surChangement={surEnvie} /></span>
{/if}
</div>

<style>
  .boite { position: relative; }
  .carte { display: block; color: inherit; text-decoration: none; border-radius: var(--r-affiche); }
  .carte:focus-visible { outline: 3px solid var(--lampe); outline-offset: 3px; }
  .affiche {
    position: relative; aspect-ratio: 2 / 3; border-radius: var(--r-affiche); overflow: hidden; background: var(--s2);
    box-shadow: 0 1px 2px rgba(20, 18, 16, 0.12); transition: transform var(--d-2) var(--ease), box-shadow var(--d-2) var(--ease);
  }
  .carte:hover .affiche, .carte:focus-visible .affiche { transform: translateY(-2px); box-shadow: var(--ombre-3); }
  img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .sans { background: linear-gradient(160deg, hsl(var(--teinte) 38% 30%), hsl(var(--teinte) 38% 12%)); display: flex; flex-direction: column; justify-content: flex-end; padding: 14px; gap: 4px; }
  .titre-genere { font-family: var(--titre, 'Instrument Serif', Georgia, serif); font-size: 1.5rem; line-height: 1.1; color: #fff; display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; position: relative; z-index: 1; }
  .annee-generee { font-size: 0.75rem; color: #fff; opacity: 0.85; position: relative; z-index: 1; }
  .pied { position: absolute; inset: auto 0 0 0; height: 40%; background: linear-gradient(transparent, rgba(0, 0, 0, 0.55)); pointer-events: none; }
  /* À droite : la place du cœur et de son nombre, que les puces ne recouvrent jamais */
  .badges { position: absolute; top: 8px; left: 8px; right: 62px; display: flex; gap: 4px; flex-wrap: wrap; z-index: 2; }
  /* Le cœur suit l'affiche quand elle se soulève */
  .coin { position: absolute; top: 3px; right: 3px; z-index: 3; display: flex; transition: transform var(--d-2) var(--ease); }
  .boite:has(.carte:hover) .coin, .boite:has(.carte:focus-visible) .coin { transform: translateY(-2px); }
  /* À la souris, l'affiche reste soulevée quand le pointeur passe sur le cœur ; au doigt, toucher le cœur ne la soulève pas */
  @media (hover: hover) {
    .boite:hover .affiche { transform: translateY(-2px); box-shadow: var(--ombre-3); }
    .boite:hover .titre { color: var(--lampe); }
    .boite:hover .coin { transform: translateY(-2px); }
  }
  .puce { display: inline-flex; align-items: center; gap: 4px; background: rgba(20, 18, 16, 0.86); border-radius: 2px; padding: 4px 8px; font-size: 0.6875rem; font-weight: 650; letter-spacing: 0.08em; text-transform: uppercase; }
  .alerte { color: var(--alerte, #ffd166); }
  .mal { color: var(--mal, #ff7b6e); }
  .rose { color: var(--rose, #ff8fb4); }
  .titre { margin: 12px 0 2px; font: 400 1.2rem/1.15 var(--titre); transition: color var(--d-1) var(--ease); display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .details { margin: 0; font-size: 0.875rem; color: var(--discret, #9f99ad); }
  @media (prefers-reduced-motion: reduce) { .affiche, .coin { transition: none; transform: none !important; } }
</style>
