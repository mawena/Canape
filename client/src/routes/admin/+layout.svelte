<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import type { Snippet } from 'svelte';
  import { session } from '$lib/comptes/session.svelte.ts';
  import { Carte, Chargement } from '$lib/ui/index.ts';

  let { children }: { children: Snippet } = $props();

  const sections = [
    { href: '/admin', texte: 'Tableau de bord' },
    { href: '/admin/utilisateurs', texte: 'Comptes' },
    { href: '/admin/invitations', texte: 'Invitations' },
    { href: '/admin/stockage', texte: 'Espace disque' },
    { href: '/admin/lecture', texte: 'Conversions' },
    { href: '/admin/reglages', texte: 'Réglages' },
  ];

  $effect(() => {
    session.charger().then(() => {
      if (!session.utilisateur) void goto(`/connexion?retour=${encodeURIComponent(page.url.pathname)}`, { replaceState: true });
    }, () => undefined);
  });
</script>

{#if !session.charge}
  <Chargement />
{:else if !session.utilisateur}
  <Chargement texte="Redirection…" />
{:else if !session.estAdmin}
  <main class="refus">
    <Carte titre="Cette partie est réservée aux administrateurs.">
      <p><a href="/">Retour à l'accueil</a></p>
    </Carte>
  </main>
{:else}
  <div class="admin">
    <nav aria-label="Administration">
      {#each sections as s (s.href)}
        <a href={s.href} aria-current={page.url.pathname === s.href ? 'page' : undefined}>{s.texte}</a>
      {/each}
    </nav>
    <main>{@render children()}</main>
  </div>
{/if}

<style>
  .admin { display: grid; gap: var(--e-5); }
  nav { display: flex; gap: var(--e-5); max-width: 100%; overflow-x: auto; scrollbar-width: none; border-bottom: 1px solid var(--bord); }
  nav::-webkit-scrollbar { display: none; }
  nav a {
    display: inline-flex; align-items: center; min-height: 44px; flex: none; color: var(--doux); text-decoration: none;
    border-bottom: 2px solid transparent; margin-bottom: -1px; font: 550 0.9375rem / 1 var(--texte-police);
    transition: color var(--d-1) var(--ease), border-color var(--d-1) var(--ease);
  }
  nav a:hover:not([aria-current='page']) { color: var(--texte); border-bottom-color: var(--bord-vif); }
  nav a[aria-current='page'] { color: var(--texte); border-bottom-color: var(--lampe); }
  nav a:focus-visible { outline: 2px solid var(--lampe); outline-offset: 2px; border-radius: var(--r-s); }
  /* Cartes en colonnes sur grand écran ; titres, états vides et listes sur toute la largeur */
  main { display: grid; gap: var(--e-4); align-content: start; align-items: start; grid-template-columns: repeat(auto-fill, minmax(min(100%, 22rem), 1fr)); }
  main > :global(:not(.carte)) { grid-column: 1 / -1; }
  main > :global(h1) { margin: 0; font: 650 clamp(1.625rem, 3vw, 2rem) / 1.2 var(--titre); letter-spacing: -0.02em; }
  main > :global(h2) { margin: var(--e-3) 0 0; font: 600 1.25rem / 1.4 var(--titre); letter-spacing: -0.015em; }
  .refus { margin: var(--e-8) 0; }
</style>
