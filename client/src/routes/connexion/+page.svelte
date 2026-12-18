<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { ErreurApi } from '$lib/api/client.ts';
  import { retourSur } from '$lib/comptes/format.ts';
  import { session } from '$lib/comptes/session.svelte.ts';
  import { Bouton, Carte, Champ, Chargement, Icone, Logo } from '$lib/ui/index.ts';
  import PiedLegal from '../_legal/PiedLegal.svelte';

  let identifiant = $state('');
  let motDePasse = $state('');
  let erreur = $state<string | null>(null);
  let envoi = $state(false);
  let prete = $state(false);

  const retour = $derived(retourSur(page.url.searchParams.get('retour')));
  const lienPortier = $derived(`/api/portier/depart?retour=${encodeURIComponent(retour)}`);
  const MESSAGES_PORTIER: Record<string, string> = {
    non_lie: "Ce compte Portier n'est lié à aucun compte Canapé. Connecte-toi avec ton identifiant et ton mot de passe.",
    refuse: 'Portier a refusé la connexion à Canapé.',
    expire: 'La connexion par Portier a pris trop de temps. Réessaie.',
    echec: "La connexion par Portier n'a pas abouti. Réessaie, ou connecte-toi avec ton mot de passe.",
  };
  const erreurPortier = $derived.by(() => {
    const code = page.url.searchParams.get('portier');
    return code ? (MESSAGES_PORTIER[code] ?? MESSAGES_PORTIER['echec']) : null;
  });

  $effect(() => {
    session.charger().then(() => {
      if (session.utilisateur) void goto(retour, { replaceState: true });
      else prete = true;
    }, () => { prete = true; });
  });

  async function envoyer(e: SubmitEvent): Promise<void> {
    e.preventDefault();
    erreur = null;
    envoi = true;
    try {
      await session.connexion(identifiant.trim(), motDePasse);
      await goto(retour, { replaceState: true });
    } catch (x) {
      erreur = x instanceof ErreurApi ? x.message : 'Quelque chose a coincé. Réessaie dans un instant.';
    } finally {
      envoi = false;
    }
  }
</script>

<svelte:head>
  <title>Connexion · Canapé</title>
  <meta name="description" content="Canapé : le même film, au même instant, chacun chez soi. Connecte-toi pour retrouver tes films et tes séances." />
</svelte:head>

<main>
  <section class="presentation">
    <a class="marque" href="/" aria-label="Canapé"><Logo taille={36} mot /></a>
    <h1>Le même film, au même instant, chacun chez soi.</h1>
    <ul class="atouts">
      <li><Icone nom="lecture" taille={18} /><span><strong>Lecture synchronisée.</strong> Pause, avance, reprise : tout le monde suit, à la seconde.</span></li>
      <li><Icone nom="chat" taille={18} /><span><strong>Comme sur le canapé.</strong> Voix, caméra et messages pendant le film.</span></li>
      <li><Icone nom="bouclier" taille={18} /><span><strong>Chez toi.</strong> Tes films restent sur ton serveur, rien ne part ailleurs.</span></li>
    </ul>
  </section>
  <div class="formulaire">
  {#if !prete}
    <Chargement />
  {:else if session.installationRequise}
    <Carte titre="Bienvenue chez toi.">
      <p>Aucun compte n'existe encore. Ouvre le lien d'invitation affiché dans le journal du serveur (ou créé avec <code>canape admin inviter --role admin</code>) pour créer le compte administrateur.</p>
    </Carte>
  {:else}
    <Carte titre="Se connecter">
      <form onsubmit={envoyer}>
        <Champ libelle="Identifiant" bind:value={identifiant} autocomplete="username" required autocapitalize="none" spellcheck={false} />
        <Champ libelle="Mot de passe" bind:value={motDePasse} type="password" autocomplete="current-password" required erreur={erreur} />
        <Bouton type="submit" chargement={envoi} disabled={!identifiant || !motDePasse}>Se connecter</Bouton>
      </form>
      {#if session.portier}
        <div class="portier">
          <span class="ou">ou</span>
          <Bouton variante="secondaire" href={lienPortier} data-sveltekit-reload data-test="connexion-portier">Se connecter via Portier</Bouton>
          {#if erreurPortier}<p class="erreur-portier" role="alert">{erreurPortier}</p>{/if}
        </div>
      {/if}
      {#if session.inscriptionOuverte}
        <p class="aide">Pas de compte ? <a href="/inscription" data-test="lien-inscription">Créer un compte</a></p>
      {:else}
        <p class="aide">Pas de compte ? Il faut une invitation.</p>
      {/if}
    </Carte>
  {/if}
  <PiedLegal regles />
  </div>
</main>

<style>
  /* Deux colonnes sur ordinateur : la promesse à gauche, sur l'encre ; le formulaire à droite, sur le papier. */
  main { min-height: 100dvh; display: grid; grid-template-columns: minmax(380px, 5fr) 7fr; background: var(--fond); }
  .presentation {
    display: flex; flex-direction: column; justify-content: center; gap: var(--e-6); padding: var(--e-9) clamp(32px, 5vw, 80px);
    background: var(--s1); border-right: 1px solid var(--bord);
  }
  .marque { align-self: flex-start; text-decoration: none; color: var(--texte); border-radius: var(--r-s); }
  h1 { color: var(--texte); font: 650 clamp(2rem, 3.4vw, 3rem) / 1.08 var(--titre); letter-spacing: -0.03em; max-width: 18ch; text-wrap: balance; }
  .atouts { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--e-4); max-width: 46ch; }
  .atouts li { display: flex; gap: 12px; align-items: flex-start; color: var(--doux); font-size: 15px; line-height: 1.5; }
  .atouts li :global(svg) { flex: none; margin-top: 2px; color: var(--texte); }
  .atouts strong { color: var(--texte); font-weight: 600; }
  .formulaire { display: grid; align-content: center; justify-items: start; gap: var(--e-5); padding: var(--e-9) clamp(32px, 6vw, 96px); }
  .formulaire :global(.carte) { width: min(420px, 100%); text-align: left; padding: var(--e-7); border-radius: var(--r-xl); box-shadow: var(--ombre-3); }
  form { display: grid; gap: var(--e-4); }
  .portier { display: grid; gap: var(--e-3); margin: var(--e-4) 0; }
  .ou { justify-self: center; color: var(--discret); font-size: 0.8125rem; }
  .erreur-portier { margin: 0; color: var(--mal); font-size: 0.875rem; }
  .aide { margin: var(--e-4) 0 0; color: var(--doux); font-size: 0.875rem; }
  .aide a { color: var(--texte); font-weight: 600; text-underline-offset: 3px; }
  @media (max-width: 899px) {
    main { grid-template-columns: 1fr; align-content: start; }
    .presentation { padding: calc(var(--e-7) + env(safe-area-inset-top)) var(--gouttiere) var(--e-6); gap: var(--e-4); border-right: 0; border-bottom: 1px solid var(--bord); }
    h1 { font-size: clamp(1.75rem, 7vw, 2.25rem); }
    .atouts { gap: var(--e-3); }
    .atouts li { font-size: 14px; }
    .formulaire { padding: var(--e-6) var(--gouttiere) var(--e-8); justify-items: stretch; }
    .formulaire :global(.carte) { width: 100%; padding: var(--e-5); border-radius: var(--r-l); }
  }
</style>
