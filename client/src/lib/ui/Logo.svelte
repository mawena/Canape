<script lang="ts">
  /**
   * <Logo taille={28} mot />
   * Le logo : un canapé vu de face, à l'encre (même dessin que l'icône, scripts/icones.py).
   * `mot` : ajoute « Canapé » (Inter 650). Sous 24 px, dessin simplifié (une seule assise).
   * Décoratif quand le mot est là ; sinon `libelle` donne son nom accessible.
   */
  interface Props { taille?: number; mot?: boolean; libelle?: string }
  let { taille = 28, mot = false, libelle = 'Canapé' }: Props = $props();
</script>

<span class="logo" style:--t="{taille}px">
  <svg width={taille} height={taille} viewBox="1 4 30 26" role={mot ? undefined : 'img'} aria-label={mot ? undefined : libelle} aria-hidden={mot ? 'true' : undefined} fill="var(--logo-1)">
    {#if taille >= 24}
      <rect x="6" y="7" width="20" height="10" rx="3.2"/>
      <rect x="2" y="13" width="6" height="12" rx="3"/><rect x="24" y="13" width="6" height="12" rx="3"/>
      <rect x="9" y="18" width="6.5" height="7" rx="1.6"/><rect x="16.5" y="18" width="6.5" height="7" rx="1.6"/>
      <rect x="3.6" y="23" width="2.6" height="4.5" rx="1"/><rect x="25.8" y="23" width="2.6" height="4.5" rx="1"/>
    {:else}
      <rect x="6" y="7" width="20" height="9" rx="3"/>
      <rect x="2" y="12" width="7" height="13" rx="3.2"/><rect x="23" y="12" width="7" height="13" rx="3.2"/>
      <rect x="11" y="18" width="10" height="7" rx="1.4"/>
      <rect x="3.5" y="23" width="3" height="4.5" rx="1"/><rect x="25.5" y="23" width="3" height="4.5" rx="1"/>
    {/if}
  </svg>
  {#if mot}<span class="mot">Canapé</span>{/if}
</span>

<style>
  .logo { display: inline-flex; align-items: center; gap: 10px; color: var(--texte); }
  svg { flex: none; }
  .mot { font: 650 calc(var(--t) * 0.64) / 1 var(--titre); letter-spacing: -0.03em; }
</style>
