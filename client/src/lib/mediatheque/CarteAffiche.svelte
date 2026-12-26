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
    /** Saga manuelle : nombre de sous-sagas affiché et identité pour le menu (supprimer la saga sans toucher aux films). */
    sousSagas?: number;
    sagaManuelle?: CibleMenu['sagaManuelle'];
    /** Carte 16/9 (clips musicaux) : l'image horizontale du film, au lieu de l'affiche verticale. */
    paysage?: boolean;
  }
  let { film, href = `/galerie/${film.id}`, surEnvie, nbEpisodes, nbFilms, groupe, nom, renommer, sousSagas = 0, sagaManuelle, paysage = false }: Props = $props();

  const titre = $derived(nom ?? film.titre);
  const teinte = $derived(teinteTitre(titre));
  const details = $derived((nbFilms !== undefined ? [`${nbFilms} film${nbFilms > 1 ? 's' : ''}`, sousSagas ? `${sousSagas} sous-saga${sousSagas > 1 ? 's' : ''}` : ''] : nbEpisodes ? [film.annee ? String(film.annee) : '', `${nbEpisodes} épisode${nbEpisodes > 1 ? 's' : ''}`] : [film.annee ? String(film.annee) : '', formaterDuree(film.duree)]).filter(Boolean).join(' · '));
  const etat = $derived(film.etat === 'pret' ? 'prêt' : film.etat === 'erreur' ? 'illisible' : 'analyse en cours');
  const libelle = $derived(`${titre}${film.annee ? `, ${film.annee}` : ''}${film.duree ? `, ${formaterDuree(film.duree)}` : ''}, ${etat}`);
  const lueur = $derived(film.couleur ?? '#b3201b');
</script>

<div class="boite" class:paysage>
<a class="carte" {href} aria-label={libelle} oncontextmenu={(e) => menuContextuel.ouvrir(e, { films: groupe ?? [film], titre, href, renommer, sagaManuelle })} style:--lueur={lueur}>
  <div class="affiche" class:sans={!film.aAffiche} style:--teinte={teinte}>
    {#if film.aAffiche}
      <img src={urlImage(film, paysage ? 'fond' : 'affiche')} alt="" loading="lazy" />
    {:else}
      <span class="titre-genere">{titre}</span>
      {#if film.annee}<span class="annee-generee">{film.annee}</span>{/if}
    {/if}
    <span class="pied"></span>
    <span class="badges" data-theme="sombre">
      {#if nbEpisodes}<span class="puce">Série</span>{/if}
      {#if nbFilms !== undefined}<span class="puce">Saga</span>{/if}
      {#if !nbEpisodes && film.etat === 'analyse'}<span class="puce alerte">Analyse…</span>{/if}
      {#if !nbEpisodes && film.etat === 'erreur'}<span class="puce mal"><Icone nom="alerte" taille={14} />Illisible</span>{/if}
      {#if !nbEpisodes && film.etat === 'pret' && film.visibilite !== 'prive'}<span class="puce rose"><Icone nom="utilisateurs" taille={14} />Partagé</span>{/if}
    </span>
  </div>
  <p class="titre">{titre}</p>
  <p class="details">{details}{#if !film.modifiable} · {film.proprietairePrenom}{/if}</p>
</a>
<div class="cadre">
<button type="button" class="plus" aria-label={`Actions pour ${titre}`} aria-haspopup="menu" data-test="carte-plus" onclick={(e) => menuContextuel.ouvrirSous(e, { films: groupe ?? [film], titre, href, renommer, sagaManuelle })}>⋯</button>
</div>
{#if surEnvie && film.etat === 'pret'}
  <span class="coin"><BoutonEnvie rond filmId={film.id} titre={film.titre} actif={film.envie} nombre={film.nbEnvies} surChangement={surEnvie} /></span>
{/if}
</div>

<style>
  .boite { position: relative; }
  /* Cadre calé sur l'affiche : le bouton reste dans son coin, quelle que soit la longueur du titre */
  .cadre { position: absolute; top: 0; left: 0; right: 0; aspect-ratio: 2 / 3; z-index: 3; pointer-events: none; transition: transform var(--d-2) var(--ease); }
  .paysage .cadre, .paysage .affiche { aspect-ratio: 16 / 9; }
  .plus { position: absolute; left: 6px; bottom: 6px; pointer-events: auto; width: 36px; height: 36px; border: 0; border-radius: var(--r-pill); background: rgba(20, 18, 16, 0.86); color: #ececee; font: 700 20px/1 var(--titre); cursor: pointer; display: grid; place-items: center; padding-bottom: 6px; }
  .plus:focus-visible { outline: 2px solid var(--texte); outline-offset: 2px; }
  .carte { display: block; color: inherit; text-decoration: none; border-radius: var(--r-affiche); }
  .carte:focus-visible { outline: 2px solid var(--texte); outline-offset: 3px; }
  .affiche {
    position: relative; aspect-ratio: 2 / 3; border-radius: var(--r-affiche); overflow: hidden; background: var(--s2);
    box-shadow: var(--ombre-2); transition: transform var(--d-2) var(--ease), box-shadow var(--d-2) var(--ease);
  }
  .carte:hover .affiche, .carte:focus-visible .affiche { transform: translateY(-2px); box-shadow: var(--ombre-3); }
  img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .sans { background: var(--s3); box-shadow: inset 0 0 0 1px var(--bord); display: flex; flex-direction: column; justify-content: flex-end; padding: 14px; gap: 4px; }
  .titre-genere { font: 650 1.0625rem/1.2 var(--titre); letter-spacing: -0.015em; color: var(--texte); display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; position: relative; z-index: 1; }
  .annee-generee { font: 12px var(--mono); color: var(--doux); position: relative; z-index: 1; }
  .pied { position: absolute; inset: auto 0 0 0; height: 40%; background: linear-gradient(transparent, rgba(0, 0, 0, 0.55)); pointer-events: none; }
  /* À droite : la place du cœur et de son nombre, que les puces ne recouvrent jamais */
  .badges { position: absolute; top: 8px; left: 8px; right: 62px; display: flex; gap: 4px; flex-wrap: wrap; z-index: 2; }
  /* Le cœur suit l'affiche quand elle se soulève */
  .coin { position: absolute; top: 3px; right: 3px; z-index: 3; display: flex; transition: transform var(--d-2) var(--ease); }
  .boite:has(.carte:hover) .coin, .boite:has(.carte:focus-visible) .coin, .boite:has(.carte:hover) .cadre, .boite:has(.carte:focus-visible) .cadre { transform: translateY(-2px); }
  /* À la souris, l'affiche reste soulevée quand le pointeur passe sur le cœur ; au doigt, toucher le cœur ne la soulève pas */
  @media (hover: hover) {
    .boite:hover .affiche { transform: translateY(-2px); box-shadow: var(--ombre-3); }
    
    .boite:hover .coin, .boite:hover .cadre { transform: translateY(-2px); }
  }
  .puce { display: inline-flex; align-items: center; gap: 4px; background: rgba(20, 18, 16, 0.86); border-radius: var(--r-pill); padding: 4px 9px; font-size: 0.75rem; font-weight: 550; color: #ececee; backdrop-filter: blur(8px); }
  .alerte { color: var(--alerte); }
  .mal { color: var(--mal); }
  .rose { color: #ececee; }
  .titre { margin: 10px 0 0; font: 550 14.5px/1.3 var(--titre); letter-spacing: -0.005em; transition: color var(--d-1) var(--ease); display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .details { margin: 2px 0 0; font-size: 13px; color: var(--discret); }
  @media (prefers-reduced-motion: reduce) { .affiche, .coin, .cadre { transition: none; transform: none !important; } }
</style>
