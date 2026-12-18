<script lang="ts">
  /** Affiche d'un titre (ratio 2/3) : image chargée à la demande, vignette sobre à initiales si absente ou en échec. */
  import { initiales } from './regroupement.ts';

  interface Props { titre: string; image: string | null; taille?: 'carte' | 'grande' }
  let { titre, image, taille = 'carte' }: Props = $props();
  let echec = $state(false);
  $effect(() => { image; echec = false; });
</script>

<div class="affiche {taille}">
  {#if image && !echec}
    <img src={image} alt="" loading="lazy" decoding="async" onerror={() => (echec = true)} />
  {:else}
    <span class="initiales" aria-hidden="true">{initiales(titre)}</span>
  {/if}
</div>

<style>
  .affiche { aspect-ratio: 2 / 3; background: var(--s2); border: 1px solid var(--bord); border-radius: var(--r-affiche); overflow: hidden; display: grid; place-items: center; width: 100%; }
  .grande { width: min(220px, 46vw); }
  img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .initiales { font: 600 clamp(22px, 4vw, 34px)/1 var(--texte-police); letter-spacing: -0.02em; color: var(--discret); }
</style>
