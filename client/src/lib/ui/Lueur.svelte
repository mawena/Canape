<script lang="ts">
  /**
   * <Lueur /> : ancien halo coloré derrière un élément. La charte Graphite n'a ni halo ni dégradé :
   * le composant est gardé pour ne rien casser mais ne dessine plus rien.
   */
  interface Props { couleur?: string | null; intensite?: number; position?: 'gauche' | 'centre' | 'haut-droite' }
  // Les propriétés restent acceptées (anciens appels) ; rien n'est lu.
  let _props: Props = $props();
</script>
