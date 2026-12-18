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

  type Onglet = { id: NonNullable<typeof section>; libelle: string; href: string; icone: NomIcone };
  const GROUPES: Array<{ titre: string; onglets: Onglet[] }> = [
    { titre: 'Regarder', onglets: [
      { id: 'accueil', libelle: 'Ce soir', href: '/', icone: 'maison' },
      { id: 'films', libelle: 'Films', href: '/galerie', icone: 'film' },
      { id: 'series', libelle: 'Séries', href: '/series', icone: 'tele' },
      { id: 'musique', libelle: 'Musique', href: '/musique', icone: 'musique' },
    ] },
    { titre: 'Ensemble', onglets: [
      { id: 'seances', libelle: 'Séances', href: '/seances', icone: 'calendrier' },
      { id: 'playlists', libelle: 'Playlists', href: '/playlists', icone: 'playlist' },
    ] },
    { titre: 'Outils', onglets: [
      { id: 'recherche', libelle: 'Rechercher', href: '/recherche', icone: 'recherche' },
      { id: 'telechargements', libelle: 'Téléchargements', href: '/telechargements', icone: 'telecharger' },
      { id: 'historique', libelle: 'Historique', href: '/historique', icone: 'historique' },
    ] },
  ];
  /** Bibliothèque du téléphone : films, séries, musique et playlists, avec une barre de rubriques en haut de page. */
  const BIBLIOTHEQUE: Onglet[] = [GROUPES[0].onglets[1], GROUPES[0].onglets[2], GROUPES[0].onglets[3], GROUPES[1].onglets[1]];
  const dansBibliotheque = $derived(BIBLIOTHEQUE.some((o) => o.id === section));
  const dansMoi = $derived(section === 'historique' || section === 'telechargements' || chemin.startsWith('/compte') || chemin.startsWith('/admin'));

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
  <aside class="laterale">
    <a class="marque" href="/" aria-label="Canapé, accueil"><Logo taille={28} mot /></a>
    <div class="ajouter"><Bouton icone="plus" href="/galerie?ajouter=1">Ajouter un film</Bouton></div>
    <nav class="nav" aria-label="Navigation principale">
      {#each GROUPES as g (g.titre)}
        <div class="groupe">
          <span class="titre-groupe">{g.titre}</span>
          {#each g.onglets as o (o.id)}
            <a href={o.href} aria-current={section === o.id ? 'page' : undefined}><Icone nom={o.icone} taille={18} />{o.libelle}</a>
          {/each}
        </div>
      {/each}
    </nav>
    <div class="compte">
      <Menu libelle="Menu du compte" variante="libre" alignement="debut" haut elements={elementsCompte}>
        {#snippet declencheur()}
          <span class="moi-lateral">
            <Avatar prenom={session.utilisateur?.prenom ?? '?'} couleur={session.utilisateur?.couleur ?? null} taille={32} />
            <span class="nom">{session.utilisateur?.prenom ?? 'Moi'}<small>{session.estAdmin ? 'Administrateur' : 'Mon compte'}</small></span>
            <Icone nom="menu-points" taille={18} />
          </span>
        {/snippet}
      </Menu>
    </div>
  </aside>

  <header class="haut-mobile">
    <a class="marque" href="/" aria-label="Canapé, accueil"><Logo taille={26} mot /></a>
    <Bouton variante="secondaire" taille="s" icone="plus" href="/galerie?ajouter=1">Ajouter</Bouton>
  </header>

  <main id="contenu" bind:this={principal} tabindex="-1">
    {#if dansBibliotheque}
      <nav class="rubriques-bib" aria-label="Bibliothèque">
        {#each BIBLIOTHEQUE as o (o.id)}
          <a href={o.href} aria-current={section === o.id ? 'page' : undefined}>{o.libelle}</a>
        {/each}
      </nav>
    {/if}
    {@render children()}
  </main>

  <nav class="onglets-bas" aria-label="Navigation principale">
    <a href="/" aria-current={section === 'accueil' ? 'page' : undefined}><Icone nom="maison" />Accueil</a>
    <a href="/galerie" aria-current={dansBibliotheque ? 'page' : undefined}><Icone nom="bibliotheque" />Bibliothèque</a>
    <a href="/seances" aria-current={section === 'seances' ? 'page' : undefined}><Icone nom="calendrier" />Séances</a>
    <a href="/recherche" aria-current={section === 'recherche' ? 'page' : undefined}><Icone nom="recherche" />Chercher</a>
    <button type="button" aria-haspopup="dialog" aria-current={dansMoi ? 'page' : undefined} onclick={ouvrirMoi}>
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

  /* Ordinateur : menu latéral fixe à gauche, contenu sur toute la largeur restante. */
  .laterale {
    position: fixed; z-index: 40; inset: 0 auto 0 0; width: var(--barre-laterale); display: flex; flex-direction: column; gap: var(--e-5);
    padding: calc(20px + env(safe-area-inset-top)) 14px 14px; background: var(--s1); border-right: 1px solid var(--bord);
    overflow-y: auto; scrollbar-width: thin;
  }
  .marque { display: inline-flex; align-items: center; align-self: flex-start; padding: 2px 8px; border-radius: var(--r-s); text-decoration: none; color: var(--texte); }
  .nav { display: grid; gap: var(--e-5); }
  .groupe { display: grid; gap: 2px; }
  .titre-groupe { padding: 0 10px 6px; color: var(--discret); font: 550 12px/1 var(--texte-police); }
  .nav a {
    display: flex; align-items: center; gap: 12px; min-height: 36px; padding: 0 10px; border-radius: var(--r-m);
    color: var(--doux); text-decoration: none; font: 500 14px/1 var(--texte-police);
    transition: background var(--d-1) var(--ease), color var(--d-1) var(--ease);
  }
  .nav a :global(svg) { flex: none; color: var(--discret); transition: color var(--d-1) var(--ease); }
  @media (hover: hover) { .nav a:hover { background: var(--s2); color: var(--texte); } }
  .nav a[aria-current='page'] { background: var(--s2); color: var(--texte); font-weight: 600; box-shadow: inset 0 0 0 1px var(--bord); }
  .nav a[aria-current='page'] :global(svg) { color: var(--texte); }
  .compte { margin-top: auto; padding-top: var(--e-3); border-top: 1px solid var(--bord); }
  .ajouter :global(a) { width: 100%; }
  .compte :global(.declencheur) { display: flex; width: 100%; border-radius: var(--r-m); }
  .compte :global(.menu) { display: flex; width: 100%; }
  .compte :global(.pop) { width: 100%; }
  .moi-lateral {
    display: flex; align-items: center; gap: 10px; width: 100%; padding: 8px; border-radius: var(--r-m); color: var(--discret); text-align: left;
    transition: background var(--d-1) var(--ease);
  }
  .moi-lateral:hover { background: var(--s2); }
  .moi-lateral .nom { flex: 1; min-width: 0; display: grid; gap: 2px; color: var(--texte); font: 600 14px/1.2 var(--texte-police); }
  .moi-lateral small { color: var(--discret); font: 400 12px/1.2 var(--texte-police); }

  main { margin-left: var(--barre-laterale); min-width: 0; padding: 40px var(--gouttiere) 120px; outline: none; }

  .haut-mobile, .onglets-bas, .rubriques-bib { display: none; }

  /* Téléphone et tablette : barre haute, rubriques de la bibliothèque, cinq onglets en bas. */
  @media (max-width: 999px) {
    .laterale { display: none; }
    .haut-mobile {
      position: sticky; top: 0; z-index: 40; display: flex; align-items: center; justify-content: space-between;
      min-height: var(--barre-haute); padding: env(safe-area-inset-top) var(--gouttiere) 0;
      background: var(--fond-verre); backdrop-filter: var(--flou-verre); -webkit-backdrop-filter: var(--flou-verre); border-bottom: 1px solid var(--bord);
    }
    .haut-mobile .marque { padding: 2px 0; }
    main { margin-left: 0; padding: 20px var(--gouttiere) calc(var(--barre-onglets) + env(safe-area-inset-bottom) + 40px); }
    .rubriques-bib {
      display: flex; gap: 6px; margin: -4px calc(-1 * var(--gouttiere)) 20px; padding: 0 var(--gouttiere); overflow-x: auto; scrollbar-width: none;
    }
    .rubriques-bib a {
      flex: none; display: inline-flex; align-items: center; min-height: 34px; padding: 0 14px; border-radius: var(--r-pill);
      border: 1px solid var(--bord-vif); background: var(--s1); color: var(--doux); font: 550 14px/1 var(--texte-police); text-decoration: none;
    }
    .rubriques-bib a[aria-current='page'] { background: var(--lampe); border-color: var(--lampe); color: var(--lampe-sur); }
    .onglets-bas {
      position: fixed; z-index: 40; left: 0; right: 0; bottom: 0; padding-bottom: env(safe-area-inset-bottom);
      display: grid; grid-template-columns: repeat(5, 1fr); min-height: var(--barre-onglets);
      background: var(--fond-verre); backdrop-filter: var(--flou-verre); -webkit-backdrop-filter: var(--flou-verre); border-top: 1px solid var(--bord);
    }
    .onglets-bas a, .onglets-bas button {
      display: grid; justify-items: center; align-content: center; gap: 4px; min-height: var(--barre-onglets); border: 0; background: transparent;
      color: var(--discret); font: 500 11px/1.2 var(--texte-police); text-decoration: none; position: relative;
      transition: color var(--d-1) var(--ease);
    }
    .onglets-bas [aria-current='page'] { color: var(--texte); font-weight: 650; }
    .onglets-bas [aria-current='page']::before {
      content: ''; position: absolute; top: 6px; left: 50%; width: 52px; height: 30px; translate: -50% 0; border-radius: var(--r-pill);
      background: var(--s3); z-index: -1;
    }
    .onglets-bas a, .onglets-bas button { isolation: isolate; }
    .onglets-bas :global(svg) { position: relative; top: 1px; }
  }
  @supports not (backdrop-filter: blur(1px)) { .haut-mobile, .onglets-bas { background: var(--fond); } }

  .moi { display: grid; gap: 2px; margin: 0 -8px; }
  .moi a, .moi button {
    display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 0 12px; border: 0; border-radius: var(--r-m);
    background: transparent; color: var(--texte); font: 500 15px/1 var(--texte-police); text-decoration: none; text-align: left;
  }
  .moi a:hover, .moi button:hover { background: var(--s2); }
  .moi .sortie { color: var(--mal); }
  .theme-moi { display: grid; gap: 8px; padding: 8px 12px 12px; color: var(--doux); font-size: 13px; font-weight: 550; }
</style>
