<script lang="ts">
  /**
   * <PartageChoix bind:visibilite bind:choisis />
   * Qui pourra voir un film : personne d'autre, certaines personnes (cases à cocher + recherche par identifiant), tous les inscrits.
   */
  import type { UtilisateurPublic, Visibilite } from '@canape/partage';
  import ChercherCompte from '$lib/comptes/ChercherCompte.svelte';
  import { session } from '$lib/comptes/session.svelte.ts';
  import { listerComptes } from './api.ts';

  interface Props { visibilite: Visibilite; choisis: number[]; nom?: string }
  let { visibilite = $bindable(), choisis = $bindable(), nom = 'partage' }: Props = $props();

  let comptes: UtilisateurPublic[] = $state([]);
  const options: Array<{ v: Visibilite; titre: string; detail: string }> = [
    { v: 'prive', titre: 'Moi seul', detail: 'Personne d’autre ne le voit' },
    { v: 'partage', titre: 'Certaines personnes', detail: 'Tu choisis qui' },
    { v: 'tous', titre: 'Tous les inscrits', detail: 'Visible par tout le monde' },
  ];

  $effect(() => { listerComptes().then((l) => { comptes = l; }, () => undefined); });

  const basculer = (id: number): void => { choisis = choisis.includes(id) ? choisis.filter((x) => x !== id) : [...choisis, id]; };
  function ajouterTrouve(u: UtilisateurPublic): void {
    if (!comptes.some((c) => c.id === u.id)) comptes = [...comptes, u];
    if (!choisis.includes(u.id)) choisis = [...choisis, u.id];
  }
</script>

<div class="choix">
  <div class="options" role="radiogroup" aria-label="Qui peut voir">
    {#each options as o (o.v)}
      <label class="option" class:actif={visibilite === o.v}>
        <input type="radio" name={nom} value={o.v} bind:group={visibilite} />
        <span class="t"><strong>{o.titre}</strong><small>{o.detail}</small></span>
      </label>
    {/each}
  </div>
  {#if visibilite === 'tous' && session.inscriptionOuverte}
    <p class="note">Les inscriptions sont ouvertes : « Tous les inscrits » inclut aussi des personnes que tu ne connais pas.</p>
  {/if}
  {#if visibilite === 'partage'}
    <ul class="comptes">
      {#each comptes as c (c.id)}
        <li><label><input type="checkbox" checked={choisis.includes(c.id)} onchange={() => basculer(c.id)} /> {c.prenom}</label></li>
      {:else}
        <li class="note">Personne pour l’instant : ajoute quelqu’un par son identifiant.</li>
      {/each}
    </ul>
    <ChercherCompte surTrouve={ajouterTrouve} exclus={comptes.map((c) => c.id)} />
  {/if}
</div>

<style>
  .choix { display: grid; gap: var(--e-3); }
  .options { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: var(--e-2); }
  .option { display: flex; gap: var(--e-2); align-items: flex-start; padding: var(--e-3); border: 1px solid var(--bord-champ); border-radius: var(--r-m); cursor: pointer; min-height: 44px; }
  .option:hover { background: var(--s2); }
  .option.actif { border-color: var(--lampe); background: var(--lampe-fond); }
  .option:has(input:focus-visible) { outline: 2px solid var(--lampe); outline-offset: 2px; }
  .option input { margin-top: 3px; accent-color: var(--lampe); }
  .t { display: grid; gap: 2px; }
  .t small, .note { color: var(--doux); font-size: 0.8125rem; }
  .note { margin: 0; }
  .comptes { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 2px var(--e-3); }
  .comptes label { display: flex; align-items: center; gap: var(--e-2); min-height: 36px; cursor: pointer; }
  .comptes input { accent-color: var(--lampe); }
</style>
