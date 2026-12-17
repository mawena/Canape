<script lang="ts">
  /**
   * <Logo taille={32} mot />
   * Le logo « la séance » : un écran rouge cinéma, et devant, un canapé vu de face (encre).
   * `mot` : ajoute « Canapé » en Instrument Serif (taille du mot = 1,05 × `taille`).
   * Décoratif quand le mot est là ; sinon `libelle` donne son nom accessible.
   */
  interface Props { taille?: number; mot?: boolean; libelle?: string }
  let { taille = 32, mot = false, libelle = 'Canapé' }: Props = $props();
</script>

<span class="logo" style:--t="{taille}px">
  <svg width={taille} height={taille} viewBox="0 0 32 32" role={mot ? undefined : 'img'} aria-label={mot ? undefined : libelle} aria-hidden={mot ? 'true' : undefined}>
    <rect x="5" y="3" width="22" height="13" rx="2" fill="var(--logo-2)"/>
    <g fill="var(--logo-1)">
      <rect x="7" y="19" width="18" height="9" rx="3"/>
      <rect x="3.5" y="21.5" width="6.5" height="7" rx="2.6"/>
      <rect x="22" y="21.5" width="6.5" height="7" rx="2.6"/>
      <rect x="5.5" y="27" width="2.6" height="2.5" rx=".7"/>
      <rect x="23.9" y="27" width="2.6" height="2.5" rx=".7"/>
    </g>
  </svg>
  {#if mot}<span class="mot">Canapé</span>{/if}
</span>

<style>
  .logo { display: inline-flex; align-items: center; gap: 10px; color: var(--texte); }
  svg { flex: none; }
  .mot { font: 400 calc(var(--t) * 1.05) / 1 var(--titre); letter-spacing: -0.01em; }
</style>
