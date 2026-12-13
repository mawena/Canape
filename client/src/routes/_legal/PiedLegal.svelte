<script lang="ts">
  /**
   * <PiedLegal /> : liens discrets « Mentions légales · Confidentialité · CGU » en pied de page.
   * La page courante est marquée (`aria-current`). `regles` ajoute le lien vers les règles d'usage.
   */
  import { page } from '$app/state';

  interface Props { regles?: boolean }
  let { regles = false }: Props = $props();

  const LIENS = $derived([
    { href: '/mentions-legales', libelle: 'Mentions légales' },
    { href: '/confidentialite', libelle: 'Confidentialité' },
    { href: '/cgu', libelle: 'CGU', titre: "Conditions générales d'utilisation" },
    ...(regles ? [{ href: '/regles', libelle: "Règles d'usage" }] : []),
  ]);
</script>

<nav class="pied-legal" aria-label="Informations légales">
  <ul>
    {#each LIENS as l (l.href)}
      <li>
        <a href={l.href} aria-current={page.url.pathname === l.href ? 'page' : undefined}>
          {#if l.titre}<abbr title={l.titre}>{l.libelle}</abbr>{:else}{l.libelle}{/if}
        </a>
      </li>
    {/each}
  </ul>
</nav>

<style>
  .pied-legal { display: flex; justify-content: center; }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; justify-content: center; align-items: center; }
  li { display: flex; align-items: center; }
  li + li::before { content: '·'; color: var(--discret); padding: 0 2px; }
  a {
    display: inline-flex; align-items: center; min-height: 44px; padding: 0 var(--e-2);
    color: var(--doux); font-size: 0.8125rem; font-weight: 500; text-decoration: underline; text-decoration-color: transparent;
    transition: color var(--d-1) var(--ease), text-decoration-color var(--d-1) var(--ease);
  }
  a:hover { color: var(--texte); text-decoration-color: currentColor; }
  a[aria-current='page'] { color: var(--texte); font-weight: 650; text-decoration-color: var(--lampe); }
  abbr { text-decoration: none; }
</style>
