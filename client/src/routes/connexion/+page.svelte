<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { ErreurApi } from '$lib/api/client.ts';
  import { retourSur } from '$lib/comptes/format.ts';
  import { session } from '$lib/comptes/session.svelte.ts';
  import { Bouton, Carte, Champ, Chargement, Logo } from '$lib/ui/index.ts';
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
  <a class="marque" href="/" aria-label="Canapé"><Logo taille={44} mot /></a>
  <h1>Le même film, au même instant, chacun chez soi.</h1>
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
</main>

<style>
  main {
    min-height: 100%; display: grid; place-content: center; justify-items: center; gap: var(--e-5); padding: var(--e-7) var(--e-4); text-align: center;
    background: var(--fond); border-top: 6px solid var(--lampe);
  }
  .marque { text-decoration: none; margin-bottom: var(--e-2); }
  h1 { color: var(--texte); font: 400 clamp(2.4rem, 6.5vw, 3.75rem) / 1 var(--titre); letter-spacing: -0.01em; max-width: 16ch; text-wrap: balance; margin-bottom: var(--e-3); }
  main :global(.carte) { width: min(420px, calc(100vw - 2 * var(--e-4))); text-align: left; border: 1px solid var(--texte); border-radius: var(--r-l); padding: var(--e-7); }
  form { display: grid; gap: var(--e-4); }
  .portier { display: grid; gap: var(--e-3); margin: var(--e-4) 0; }
  .ou { justify-self: center; color: var(--doux); font-size: 0.85rem; }
  .erreur-portier { margin: 0; color: var(--mal); font-size: 0.9rem; }
  .aide { margin: 0; color: var(--doux); font-size: 0.9rem; }
  .aide a { color: var(--lampe); font-weight: 600; }
</style>
