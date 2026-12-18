<script lang="ts">
  import type { Snippet } from 'svelte';
  import { onMount } from 'svelte';
  import { afterNavigate, goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Avatar, Bouton, EtatVide, Icone, Logo, Menu, Modale, Toasts, toast, type ElementMenu, type NomIcone } from '$lib/ui/index.ts';
  import { sectionImposee } from '$lib/interface/section.svelte.ts';
  import { estRouteLibre, estSalle, sectionActive } from '$lib/interface/routes.ts';
  import { session } from '$lib/interface/session.svelte.ts';
  import { theme, LIBELLES_THEME, type PreferenceTheme } from '$lib/interface/theme.svelte.ts';
  import SelecteurTheme from '$lib/interface/SelecteurTheme.svelte';
  import '$lib/ui/jetons.css';

  import MenuContextuel from '$lib/mediatheque/MenuContextuel.svelte';
  import LecteurMusique from '$lib/musique/LecteurMusique.svelte';
  let { children }: { children: Snippet } = $props();

  const chemin = $derived(page.url.pathname);
  const libre = $derived(estRouteLibre(chemin));
  const salle = $derived(estSalle(chemin));
  const section = $derived(sectionImposee.valeur ?? sectionActive(chemin));
  const connecte = $derived(session.utilisateur !== null);
  /** Page d'erreur (404, 500) : jamais renvoyée vers /connexion ; sans session, elle s'affiche nue, comme une page publique. */
  const enErreur = $derived(page.error !== null);
  const avecNavigation = $derived(connecte && !libre && !salle);
  let erreurChargement = $state(false);
  let moiOuvert = $state(false);

  const ONGLETS: Array<{ id: NonNullable<typeof section>; libelle: string; court: string; href: string; icone: NomIcone }> = [
    { id: 'accueil', libelle: 'Ce soir', court: 'Ce soir', href: '/', icone: 'maison' },
    { id: 'films', libelle: 'Films', court: 'Films', href: '/galerie', icone: 'film' },
    { id: 'series', libelle: 'Séries', court: 'Séries', href: '/series', icone: 'film' },
    { id: 'musique', libelle: 'Musique', court: 'Musique', href: '/musique', icone: 'musique' },
    { id: 'playlists', libelle: 'Playlists', court: 'Playlists', href: '/playlists', icone: 'playlist' },
    { id: 'recherche', libelle: 'Recherche', court: 'Chercher', href: '/recherche', icone: 'recherche' },
    { id: 'seances', libelle: 'Séances', court: 'Séances', href: '/seances', icone: 'calendrier' },
    { id: 'telechargements', libelle: 'Téléchargements', court: 'Transferts', href: '/telechargements', icone: 'telecharger' },
    { id: 'historique', libelle: 'Historique', court: 'Historique', href: '/historique', icone: 'historique' },
  ];

  const elementsCompte = $derived.by<ElementMenu[]>(() => {
    const liste: ElementMenu[] = [{ libelle: 'Mon compte', icone: 'utilisateur', href: '/compte' }];
    if (session.estAdmin) liste.push({ libelle: 'Administration', icone: 'reglages', href: '/admin' });
    (['clair', 'sombre', 'auto'] as PreferenceTheme[]).forEach((c, i) => liste.push({
      libelle: `Thème : ${LIBELLES_THEME[c].toLowerCase()}`, icone: theme.preference === c ? 'verifier' : 'lune', surClic: () => theme.choisir(c), separateurAvant: i === 0,
    }));
    liste.push({ libelle: 'Se déconnecter', icone: 'deconnexion', surClic: () => void session.deconnexion(), separateurAvant: true });
    return liste;
  });

  async function charger(): Promise<void> {
    erreurChargement = false;
    try { await session.charger(true); } catch { erreurChargement = true; }
  }

  onMount(() => {
    theme.init();
    void charger();
    // Hors ligne : on le dit une fois, doucement.
    const horsLigne = () => toast.info('Tu es hors ligne. Canapé revient dès que le réseau revient.', 6000);
    window.addEventListener('offline', horsLigne);
    // Nouvelle version : jamais de rechargement forcé, un toast avec une action.
    let nettoyage: (() => void) | undefined;
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.getRegistration().then((reg) => {
        if (!reg) return;
        const prevenir = (sw: ServiceWorker) => {
          // Dans la salle, le toast permanent recouvrirait « Entrer dans la salle » : on le montrera à la sortie.
          if (page.url.pathname.startsWith('/seances/') && !page.url.pathname.endsWith('/nouvelle')) return;
          toast.info('Une nouvelle version est prête.', -1, {
            libelle: 'Recharger',
            surClic: () => {
              navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
              sw.postMessage({ type: 'SKIP_WAITING' });
            },
          });
        };
        if (reg.waiting && navigator.serviceWorker.controller) prevenir(reg.waiting);
        const surTrouve = () => {
          const nouveau = reg.installing;
          nouveau?.addEventListener('statechange', () => {
            if (nouveau.state === 'installed' && navigator.serviceWorker.controller) prevenir(nouveau);
          });
        };
        reg.addEventListener('updatefound', surTrouve);
        nettoyage = () => reg.removeEventListener('updatefound', surTrouve);
      });
    }
    return () => { window.removeEventListener('offline', horsLigne); nettoyage?.(); };
  });

  // Garde : non connecté → /connexion?retour=… (sauf routes qui gèrent elles-mêmes l'accès).
  $effect(() => {
    if (session.charge && !connecte && !libre && !enErreur) {
      void goto(`/connexion?retour=${encodeURIComponent(`${chemin}${page.url.search}`)}`, { replaceState: true });
    }
  });

  // La zone des toasts monte au-dessus de la barre d'onglets du téléphone.
  $effect(() => {
    document.body.classList.toggle('avec-onglets', avecNavigation);
    return () => document.body.classList.remove('avec-onglets');
  });

  // Après un changement de page, le focus revient au contenu (lecteurs d'écran et clavier).
  let principal: HTMLElement | undefined = $state();
  $effect(() => {
    void chemin;
    principal?.scrollTo?.(0, 0);
  });

  function ouvrirMoi(): void { moiOuvert = true; }
  // Arrivée sur une page : le contenu apparaît en fondu court (Web Animations). Rien ne bloque les clics pendant ce
  // temps (l'API View Transitions fige l'affichage et perd un clic rapide). Jamais vers ou depuis la salle ; rien en
  // mouvement réduit.
  afterNavigate((nav) => {
    if (nav.type === 'enter' || !principal?.animate || salle) return;
    if (nav.from?.url.pathname === nav.to?.url.pathname) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    principal.animate(
      [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
      { duration: 220, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
    );
  });
</script>

<a class="evitement" href="#contenu">Aller au contenu</a>

<!-- Toujours monté : la musique continue quand on change de page, même si le cadre ci-dessous change. -->
<LecteurMusique visible={connecte && !salle && !libre} />

{#if libre || salle || (enErreur && !connecte && (session.charge || erreurChargement))}
  <!-- Connexion, invitation, lien de séance, pages légales et erreur hors session gèrent leur page ; la salle est plein cadre. -->
  {@render children()}
{:else if erreurChargement}
  <div class="plein">
    <EtatVide icone="alerte" titre="Impossible de joindre Canapé." texte="Vérifie ta connexion, puis réessaie.">
      {#snippet actions()}<Bouton icone="actualiser" onclick={charger}>Réessayer</Bouton>{/snippet}
    </EtatVide>
  </div>
{:else if !connecte}
  <div class="plein" role="status" aria-label="Chargement"><span class="logo-attente"><Logo taille={56} /></span></div>
{:else}
  <header class="haut">
    <a class="marque" href="/" aria-label="Canapé, accueil"><Logo taille={30} mot /></a>
    <nav class="nav" aria-label="Navigation principale">
      {#each ONGLETS as o (o.id)}
        <a href={o.href} aria-current={section === o.id ? 'page' : undefined}>{o.libelle}</a>
      {/each}
    </nav>
    <div class="actions-haut">
      <Bouton variante="secondaire" icone="plus" href="/galerie?ajouter=1">Ajouter un film</Bouton>
      <Menu libelle="Menu du compte" variante="libre" elements={elementsCompte}>
        {#snippet declencheur()}<Avatar prenom={session.utilisateur?.prenom ?? '?'} couleur={session.utilisateur?.couleur ?? null} taille={40} />{/snippet}
      </Menu>
    </div>
  </header>

  <header class="haut-mobile">
    <a class="marque" href="/" aria-label="Canapé, accueil"><Logo taille={28} mot /></a>
    <Bouton variante="secondaire" taille="s" icone="plus" href="/galerie?ajouter=1">Ajouter</Bouton>
  </header>

  <main id="contenu" bind:this={principal} tabindex="-1">{@render children()}</main>

  <nav class="onglets-bas" aria-label="Navigation principale">
    {#each ONGLETS.slice(0, 5) as o (o.id)}
      <a href={o.href} aria-current={section === o.id ? 'page' : undefined}><Icone nom={o.icone} />{o.court}</a>
    {/each}
    <button type="button" aria-haspopup="dialog" aria-current={section === 'historique' || section === 'telechargements' || chemin.startsWith('/compte') || chemin.startsWith('/admin') ? 'page' : undefined} onclick={ouvrirMoi}>
      <Icone nom="utilisateur" />Moi
    </button>
  </nav>

  <MenuContextuel />

  <Modale bind:ouverte={moiOuvert} titre={session.utilisateur?.prenom ?? 'Moi'}>
    <nav class="moi" aria-label="Mon espace" onclick={() => (moiOuvert = false)} role="presentation">
      <a href="/telechargements"><Icone nom="telecharger" />Téléchargements</a>
      <a href="/historique"><Icone nom="historique" />Historique</a>
      <a href="/compte"><Icone nom="utilisateur" />Mon compte</a>
      <div class="theme-moi" role="presentation" onclick={(e) => e.stopPropagation()}><span>Apparence</span><SelecteurTheme /></div>
      {#if session.estAdmin}<a href="/admin"><Icone nom="reglages" />Administration</a>{/if}
      <button type="button" class="sortie" onclick={() => void session.deconnexion()}><Icone nom="deconnexion" />Se déconnecter</button>
    </nav>
  </Modale>
{/if}

<Toasts />

<style>
  .evitement {
    position: fixed; z-index: 2000; left: 16px; top: -80px; padding: 12px 20px; background: var(--lampe); color: var(--lampe-sur);
    border-radius: var(--r-pill); font-weight: 600; text-decoration: none; transition: top var(--d-2) var(--ease);
  }
  .evitement:focus { top: 12px; }
  .plein { min-height: 100dvh; display: grid; place-content: center; padding: var(--e-5); }
  .logo-attente { display: block; animation: respire 1.8s ease-in-out infinite; }
  @keyframes respire { 50% { opacity: 0.45; } }

  /* Bandeau de journal : papier, logo, rubriques en capitales espacées, filet d'encre dessous. */
  .haut {
    position: sticky; top: 0; z-index: 40; display: flex; align-items: stretch; gap: 40px; height: var(--barre-haute);
    padding: 0 var(--gouttiere); padding-top: env(safe-area-inset-top);
    background: var(--fond-verre); backdrop-filter: var(--flou-verre); -webkit-backdrop-filter: var(--flou-verre);
    border-bottom: 1px solid var(--filet);
  }
  @supports not (backdrop-filter: blur(1px)) { .haut { background: var(--fond); } }
  .marque { display: inline-flex; align-items: center; border-radius: var(--r-s); text-decoration: none; }
  /* Rubriques : la page courante est soulignée de rouge, au ras du filet. */
  .nav { display: flex; gap: clamp(16px, 1.7vw, 32px); margin-right: auto; min-width: 0; overflow-x: auto; scrollbar-width: none; align-self: stretch; }
  .nav a {
    display: inline-flex; align-items: center; white-space: nowrap; flex: none; border-bottom: 2px solid transparent; padding-top: 2px;
    color: var(--doux); text-decoration: none; font: 650 12.5px/1 var(--texte-police); letter-spacing: 0.12em; text-transform: uppercase;
    transition: color var(--d-1) var(--ease), border-color var(--d-1) var(--ease);
  }
  .nav a[aria-current='page'] { color: var(--texte); border-bottom-color: var(--lampe); }
  @media (hover: hover) { .nav a:not([aria-current='page']):hover { color: var(--texte); } }
  .actions-haut { display: flex; align-items: center; gap: var(--e-4); }

  main { padding: 48px var(--gouttiere) 96px; outline: none; }

  .haut-mobile, .onglets-bas { display: none; }

  @media (max-width: 640px) {
    .haut, .nav { display: none; }
    .haut-mobile {
      display: flex; align-items: center; justify-content: space-between; padding: calc(12px + env(safe-area-inset-top)) var(--gouttiere) 10px;
      border-bottom: 1px solid var(--filet); margin: 0 var(--gouttiere); padding-left: 0; padding-right: 0;
    }
    main { padding: 20px var(--gouttiere) calc(var(--barre-onglets) + env(safe-area-inset-bottom) + 32px); }
    /* Onglets du bas : un pied de page imprimé, filet d'encre dessus, onglet courant marqué de rouge. */
    .onglets-bas {
      position: fixed; z-index: 40; left: 0; right: 0; bottom: 0; padding-bottom: env(safe-area-inset-bottom);
      display: grid; grid-template-columns: repeat(6, 1fr); min-height: var(--barre-onglets);
      background: var(--fond-verre); backdrop-filter: var(--flou-verre); -webkit-backdrop-filter: var(--flou-verre);
      border-top: 1px solid var(--filet);
    }
    @supports not (backdrop-filter: blur(1px)) { .onglets-bas { background: var(--fond); } }
    .onglets-bas a, .onglets-bas button {
      display: grid; justify-items: center; align-content: center; gap: 3px; min-height: var(--barre-onglets); border: 0; border-top: 2px solid transparent; margin-top: -1px; background: transparent;
      color: var(--discret); font: 650 10.5px/1.2 var(--texte-police); letter-spacing: 0.08em; text-transform: uppercase; text-decoration: none; position: relative;
      transition: color var(--d-1) var(--ease), border-color var(--d-1) var(--ease);
    }
    .onglets-bas [aria-current='page'] { color: var(--lampe); border-top-color: var(--lampe); }
  }
  @media (min-width: 641px) and (max-width: 900px) {
    .haut { gap: 20px; }
    .nav { gap: 18px; }
  }

  .moi { display: grid; gap: 2px; margin: 0 -8px; }
  .moi a, .moi button {
    display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 0 12px; border: 0; border-radius: var(--r-m);
    background: transparent; color: var(--texte); font: 400 16px/1 var(--texte-police); text-decoration: none; text-align: left;
  }
  .moi a:hover, .moi button:hover { background: var(--s2); }
  .moi .sortie { color: var(--mal); }
  .theme-moi { display: grid; gap: 8px; padding: 8px 12px 12px; color: var(--doux); font-size: 14px; font-weight: 600; }
</style>
