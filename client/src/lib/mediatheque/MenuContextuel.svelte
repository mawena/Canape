<script lang="ts">
  /** Hôte unique du menu au clic droit (à placer une fois dans la mise en page). */
  import { tick } from 'svelte';
  import { ErreurApi } from '$lib/api/client.ts';
  import { Bouton, Champ, Modale, toast } from '$lib/ui/index.ts';
  import { supprimerFilm, supprimerSaga } from './api.ts';
  import AjouterSaga from './AjouterSaga.svelte';
  import DeplacerFilms from './DeplacerFilms.svelte';
  import AjouterPlaylist from './AjouterPlaylist.svelte';
  import { EVENEMENT_CATALOGUE, menuContextuel as M } from './menu-contextuel.svelte.ts';

  let pop: HTMLDivElement | undefined = $state();
  let gauche = $state(0);
  let haut = $state(0);

  const films = $derived(M.cible?.films ?? []);
  const modifiables = $derived(films.filter((f) => f.modifiable));
  const musique = $derived(films.length > 0 && films.every((f) => f.categorie === 'musique'));
  const ids = $derived(films.map((f) => f.id));
  const un = $derived(films.length === 1);
  const saga = $derived(M.cible?.sagaManuelle);
  const rangeable = $derived(!saga && films.length > 0 && films.every((f) => f.categorie === 'film' && f.saison == null));
  async function supprimerLaSaga(): Promise<void> {
    if (!saga) return;
    try { await supprimerSaga(saga.id); M.suppressionSaga = false; toast.ok('Saga supprimée, les films sont gardés.'); }
    catch (e) { toast.erreur(e instanceof ErreurApi ? e.message : 'Suppression impossible.'); }
    actualiser();
  }

  // Garde le menu dans l'écran.
  $effect(() => {
    if (!M.ouvert) return;
    gauche = M.x; haut = M.y;
    void tick().then(() => {
      if (!pop) return;
      const r = pop.getBoundingClientRect();
      gauche = Math.max(8, Math.min(M.x, window.innerWidth - r.width - 8));
      haut = Math.max(8, Math.min(M.y, window.innerHeight - r.height - 8));
      pop.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    });
  });

  let nouveauNom = $state('');
  let occupe = $state(false);
  async function renommer(): Promise<void> {
    const n = nouveauNom.trim(); const r = M.cible?.renommer;
    if (!r || !n || n === r.nom) return;
    occupe = true;
    try { await r.appliquer(n); M.renommage = false; toast.ok(`Renommé en « ${n} ».`); actualiser(); }
    catch (e) { toast.erreur(e instanceof ErreurApi ? e.message : 'Impossible de renommer.'); }
    finally { occupe = false; }
  }
  function actualiser(): void { window.dispatchEvent(new Event(EVENEMENT_CATALOGUE)); }

  async function supprimer(): Promise<void> {
    let echecs = 0;
    for (const f of modifiables) { try { await supprimerFilm(f.id); } catch (e) { echecs++; if (e instanceof ErreurApi) toast.erreur(e.message); } }
    M.suppression = false;
    if (modifiables.length - echecs) toast.ok('Supprimé.');
    actualiser();
  }

  function touche(e: KeyboardEvent): void {
    if (e.key === 'Escape') { M.fermer(); return; }
    const items = [...(pop?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
  }
  function agir(fn: () => void): void { M.fermer(); fn(); }
</script>

<svelte:window onclick={() => M.fermer()} oncontextmenu={() => { if (M.ouvert) M.fermer(); }} onscroll={() => M.fermer()} onresize={() => M.fermer()} />

{#if M.ouvert && M.cible}
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div bind:this={pop} class="pop" role="menu" aria-label={M.cible.titre} tabindex="-1" style:left="{gauche}px" style:top="{haut}px" onkeydown={touche} oncontextmenu={(e) => e.preventDefault()} data-test="menu-contextuel">
    <p class="nom">{M.cible.titre}</p>
    {#if M.cible.lire}<button type="button" role="menuitem" tabindex="-1" onclick={() => agir(M.cible!.lire!)}>Lire</button>{/if}
    {#if M.cible.href}<a role="menuitem" tabindex="-1" href={M.cible.href}>Ouvrir la fiche</a>{/if}
    {#if un && !musique}<a role="menuitem" tabindex="-1" href={`/seances/nouvelle?film=${films[0]!.id}`}>Lancer une séance</a>{/if}
    {#if films.length}<button type="button" role="menuitem" tabindex="-1" onclick={() => agir(() => (M.playlist = true))}>Ajouter à une playlist</button>{/if}
    {#if rangeable}<button type="button" role="menuitem" tabindex="-1" data-test="menu-saga" onclick={() => agir(() => (M.rangerSaga = true))}>Ranger dans une saga…</button>{/if}
    {#if saga}
      <hr />
      <button type="button" role="menuitem" tabindex="-1" data-test="menu-renommer" onclick={() => agir(() => { nouveauNom = M.cible!.renommer!.nom; M.renommage = true; })}>Renommer la saga…</button>
      <button type="button" role="menuitem" tabindex="-1" class="danger" data-test="menu-supprimer-saga" onclick={() => agir(() => (M.suppressionSaga = true))}>Supprimer la saga…</button>
    {:else if modifiables.length}
      <hr />
      {#if M.cible.renommer}<button type="button" role="menuitem" tabindex="-1" data-test="menu-renommer" onclick={() => agir(() => { nouveauNom = M.cible!.renommer!.nom; M.renommage = true; })}>Renommer {M.cible.renommer.libelle}…</button>{/if}
      <button type="button" role="menuitem" tabindex="-1" onclick={() => agir(() => (M.deplacement = true))}>Déplacer vers…</button>
      <button type="button" role="menuitem" tabindex="-1" class="danger" onclick={() => agir(() => (M.suppression = true))}>Supprimer</button>
    {/if}
  </div>
{/if}

<Modale bind:ouverte={M.renommage} titre={`Renommer ${M.cible?.renommer?.libelle ?? ''}`}>
  <Champ libelle="Nouveau nom" bind:value={nouveauNom} data-test="menu-nouveau-nom" />
  {#snippet pied()}
    <Bouton variante="discret" onclick={() => { M.renommage = false; }}>Annuler</Bouton>
    <Bouton onclick={() => void renommer()} disabled={occupe || !nouveauNom.trim() || nouveauNom.trim() === M.cible?.renommer?.nom} data-test="menu-valider-nom">{occupe ? 'Enregistrement…' : 'Enregistrer'}</Bouton>
  {/snippet}
</Modale>
<DeplacerFilms bind:ouverte={M.deplacement} {films} surFait={actualiser} />
<AjouterSaga bind:ouverte={M.rangerSaga} filmIds={ids} libelle={M.cible?.titre ?? ''} surFait={actualiser} />
<AjouterPlaylist bind:ouverte={M.playlist} filmIds={ids} libelle={M.cible?.titre ?? ''} />
<Modale bind:ouverte={M.suppressionSaga} titre={`Supprimer la saga « ${saga?.nom ?? ''} » ?`}>
  <p>Seule la saga disparaît : ses films sont gardés et ses sous-sagas remontent d'un niveau.</p>
  {#snippet pied()}
    <Bouton variante="discret" onclick={() => { M.suppressionSaga = false; }}>Garder</Bouton>
    <Bouton variante="danger" icone="supprimer" onclick={supprimerLaSaga} data-test="confirmer-suppression-saga">Supprimer la saga</Bouton>
  {/snippet}
</Modale>
<Modale bind:ouverte={M.suppression} titre={`Supprimer « ${M.cible?.titre ?? ''} » ?`}>
  <p>{modifiables.length > 1 ? `Les ${modifiables.length} fichiers et leurs fiches seront effacés` : 'Le fichier et la fiche seront effacés'} pour de bon.</p>
  {#snippet pied()}
    <Bouton variante="discret" onclick={() => { M.suppression = false; }}>Garder</Bouton>
    <Bouton variante="danger" icone="supprimer" onclick={supprimer}>Supprimer</Bouton>
  {/snippet}
</Modale>

<style>
  .pop {
    position: fixed; z-index: 80; min-width: 230px; max-width: min(320px, 92vw); padding: 6px;
    background: var(--fond-verre); backdrop-filter: var(--flou-verre); -webkit-backdrop-filter: var(--flou-verre);
    border: 1px solid var(--bord-vif); border-radius: 14px; box-shadow: var(--ombre-4);
  }
  .nom { margin: 0; padding: 6px 12px 8px; font: 600 13px/18px var(--texte-police); color: var(--doux); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pop > :where(a, button) {
    display: flex; align-items: center; width: 100%; min-height: 40px; padding: 0 12px; border: 0; border-radius: 10px;
    background: transparent; color: var(--texte); font: 500 15px/20px var(--texte-police); text-align: left; text-decoration: none; cursor: pointer;
  }
  .pop > :where(a, button):hover, .pop > :where(a, button):focus-visible { background: var(--s2); }
  .danger { color: var(--mal) !important; }
  hr { border: 0; border-top: 1px solid var(--bord); margin: 6px 4px; }
</style>
