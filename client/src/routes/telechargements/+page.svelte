<script lang="ts">
  // Tous les transferts au même endroit : torrents en cours, torrents partagés (seed) et envois de fichiers.
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { EnTetePage, EtatVide, Onglets } from '$lib/ui/index.ts';
  import PanneauTelechargements from '$lib/mediatheque/torrents/PanneauTelechargements.svelte';
  import PanneauTeleversement from '$lib/mediatheque/PanneauTeleversement.svelte';
  import { telechargements } from '$lib/mediatheque/torrents/telechargements.svelte.ts';
  import { repartir } from '$lib/mediatheque/torrents/logique.ts';
  import { televersements } from '$lib/mediatheque/televersements.svelte.ts';

  type Vue = 'encours' | 'partages' | 'envois';
  const VUES: Vue[] = ['encours', 'partages', 'envois'];

  $effect(() => {
    void telechargements.charger();
    return () => telechargements.arreter();
  });

  const groupes = $derived(repartir(telechargements.liste));
  const envoisFilms = $derived(televersements.envois.filter((e) => !televersements.estMusique(e.id)).length);
  const envoisMusique = $derived(televersements.envois.length - envoisFilms);
  const demandee = $derived(page.url.searchParams.get('vue') as Vue | null);
  let vue: Vue = $state('encours');
  $effect(() => { if (demandee && VUES.includes(demandee)) vue = demandee; });

  const elements = $derived([
    { id: 'encours', libelle: 'En cours', nombre: groupes.enCours.length, icone: 'telecharger' as const },
    { id: 'partages', libelle: 'Partagés', nombre: groupes.enPartage.length, icone: 'partager' as const },
    { id: 'envois', libelle: 'Envois', nombre: televersements.envois.length, icone: 'televerser' as const },
  ]);

  function choisir(id: string): void {
    void goto(`?vue=${id}`, { replaceState: true, noScroll: true, keepFocus: true });
  }
</script>

<svelte:head><title>Téléchargements · Canapé</title></svelte:head>

<main>
  <EnTetePage titre="Téléchargements" description="Ce qui arrive, ce que tu partages et ce que tu envoies." />

  <div class="barre"><Onglets libelle="Type de transfert" {elements} bind:valeur={vue} surChoix={choisir} /></div>

  <section class="vue" aria-live="polite">
    {#if vue === 'encours'}
      {#if groupes.enCours.length}<PanneauTelechargements vue="encours" />
      {:else}<EtatVide icone="telecharger" titre="Aucun téléchargement" texte="Les films ajoutés par torrent ou par lien apparaissent ici pendant qu’ils arrivent." />{/if}
    {:else if vue === 'partages'}
      {#if groupes.enPartage.length}
        <p class="aide">Une fois téléchargés, ces fichiers restent partagés avec les autres pour garder un bon ratio. Tu peux arrêter quand tu veux : le film reste dans ta galerie.</p>
        <PanneauTelechargements vue="partages" />
      {:else}<EtatVide icone="partager" titre="Rien en partage" texte="Les torrents terminés continuent d’être partagés ici." />{/if}
    {:else}
      {#if televersements.envois.length}
        {#if envoisFilms}<h2 class="t-surtitre">Films et séries</h2><PanneauTeleversement finis />{/if}
        {#if envoisMusique}<h2 class="t-surtitre">Musique</h2><PanneauTeleversement categorie="musique" finis />{/if}
      {:else}<EtatVide icone="televerser" titre="Aucun envoi" texte="Les fichiers que tu envoies depuis ton appareil s’affichent ici avec leur progression. Tu peux changer de page : ils continuent." />{/if}
    {/if}
  </section>
</main>

<style>
  main { display: grid; gap: var(--e-5, 20px); padding-bottom: 64px; }
  .barre { overflow-x: auto; }
  .vue { display: grid; gap: var(--e-3, 12px); align-content: start; }
  .aide { margin: 0; max-width: 75ch; color: var(--doux); font-size: 0.9rem; line-height: 1.5; }
  h2 { margin: var(--e-3, 12px) 0 0; color: var(--doux); }
</style>
