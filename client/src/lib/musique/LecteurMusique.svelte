<script lang="ts">
  import { urlImage } from '$lib/mediatheque/api.ts';
  import { Icone } from '$lib/ui/index.ts';
  import { lecteurMusique as L } from './lecteur.svelte.ts';

  let { visible = true }: { visible?: boolean } = $props();
  const c = $derived(L.courant);
  // Une séance (film partagé) prend le son : la musique se met en pause, sans être perdue.
  $effect(() => { if (!visible && L.audio && !L.audio.paused) L.audio.pause(); });
  const mm = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  let el: HTMLAudioElement | undefined = $state();
  $effect(() => { L.audio = el ?? null; });
  $effect(() => {
    if (!c || !('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: c.titre, artist: c.artiste ?? '', album: c.album ?? '', artwork: c.aAffiche ? [{ src: urlImage(c, 'affiche'), sizes: '600x600' }] : [] });
    navigator.mediaSession.setActionHandler('previoustrack', () => L.precedent());
    navigator.mediaSession.setActionHandler('nexttrack', () => L.suivant());
  });
</script>

<audio bind:this={el} src={c ? `/api/films/${c.id}/audio` : undefined} preload="auto"
  onplay={() => (L.enLecture = true)} onpause={() => (L.enLecture = false)} onended={() => L.suivant(true)}
  ontimeupdate={() => (L.temps = el?.currentTime ?? 0)} onloadedmetadata={() => (L.duree = el?.duration || L.duree)}></audio>

{#if c && visible}
  <section class="barre" aria-label="Lecteur de musique">
    {#if c.aAffiche}<img src={urlImage(c, 'affiche')} alt="" width="44" height="44" />{:else}<span class="vide" aria-hidden="true"><Icone nom="musique" /></span>{/if}
    <div class="titre"><strong>{c.titre}</strong><span>{[c.artiste, c.album].filter(Boolean).join(' · ') || 'Artiste inconnu'}</span></div>
    <div class="cmd">
      <button type="button" aria-label="Précédent" onclick={() => L.precedent()}><Icone nom="fleche-gauche" /></button>
      <button type="button" class="jouer" aria-label={L.enLecture ? 'Pause' : 'Lecture'} onclick={() => L.basculer()}><Icone nom={L.enLecture ? 'pause' : 'lecture'} /></button>
      <button type="button" aria-label="Suivant" onclick={() => L.suivant()}><Icone nom="fleche-droite" /></button>
    </div>
    <div class="temps">
      <span>{mm(L.temps)}</span>
      <input type="range" min="0" max={L.duree || 1} step="1" value={L.temps} aria-label="Position" oninput={(e) => L.chercher(Number(e.currentTarget.value))} />
      <span>{mm(L.duree)}</span>
    </div>
    <button type="button" class="fermer" aria-label="Arrêter la musique" onclick={() => L.arreter()}><Icone nom="fermer" /></button>
  </section>
{/if}

<style>
  .barre { position: fixed; z-index: 45; left: var(--barre-laterale); right: 0; bottom: 0; display: flex; align-items: center; gap: var(--e-3, 12px); padding: 8px var(--e-4, 16px); background: var(--s1); border-top: 1px solid var(--bord); }
  img, .vide { width: 44px; height: 44px; border-radius: var(--r-m); object-fit: cover; flex: none; background: var(--s2); display: grid; place-items: center; color: var(--discret); }
  .titre { display: grid; min-width: 0; flex: 1 1 0; }
  .titre strong, .titre span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .titre span { color: var(--discret); font-size: 13px; }
  .cmd { display: flex; align-items: center; gap: 4px; }
  button { min-width: 44px; min-height: 44px; border: 0; border-radius: var(--r-m); background: transparent; color: var(--doux); cursor: pointer; display: inline-grid; place-items: center; }
  button:hover { background: var(--s2); color: var(--texte); }
  button:focus-visible, input:focus-visible { outline: 2px solid var(--lampe-vive); outline-offset: 1px; }
  .jouer { background: var(--texte); color: var(--fond); border-radius: 50%; }
  .jouer:hover { background: var(--texte); color: var(--fond); opacity: 0.85; }
  .temps { display: flex; align-items: center; gap: 8px; flex: 1.2 1 0; font-size: 12px; color: var(--discret); font-variant-numeric: tabular-nums; }
  .temps input { flex: 1; accent-color: var(--texte); min-width: 0; }
  @media (max-width: 999px) { .barre { left: 0; bottom: calc(var(--barre-onglets) + env(safe-area-inset-bottom)); } }
  @media (max-width: 640px) {
    .barre { flex-wrap: wrap; row-gap: 0; padding: 6px 12px; }
    .titre { flex-basis: 40%; }
    .temps { order: 5; flex-basis: 100%; }
    .fermer { position: absolute; top: 0; right: 0; min-width: 32px; min-height: 32px; }
  }
</style>
