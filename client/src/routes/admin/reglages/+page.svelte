<script lang="ts">
  import type { Reglages } from '@canape/partage';
  import { api, ErreurApi } from '$lib/api/client.ts';
  import { analyserTaille, formaterOctets } from '$lib/comptes/format.ts';
  import { Bouton, Carte, Champ, Chargement, Interrupteur, toast } from '$lib/ui/index.ts';

  let reglages = $state<Reglages | null>(null);
  let quota = $state('');
  let erreurQuota = $state<string | null>(null);
  let envoi = $state(false);
  let quotaInscrit = $state('');
  let erreurQuotaInscrit = $state<string | null>(null);
  let maxInscrits = $state('');
  let erreurMax = $state<string | null>(null);
  let envoiInscription = $state(false);
  let iaAdresse = $state('');
  let iaModele = $state('');
  let iaCle = $state('');
  let erreurIa = $state<string | null>(null);
  let envoiIa = $state(false);

  $effect(() => {
    api.get<Reglages>('/api/admin/reglages').then((r) => { reglages = r; quota = formaterOctets(r.quotaDefautOctets); quotaInscrit = formaterOctets(r.quotaInscriptionOctets); maxInscrits = String(r.maxComptesInscrits); iaAdresse = r.iaAdresse; iaModele = r.iaModele; iaCle = r.iaCle; }, () => toast.erreur('Impossible de lire les réglages.'));
  });

  async function enregistrer(corps: Partial<Reglages>): Promise<boolean> {
    try {
      reglages = await api.patch<Reglages>('/api/admin/reglages', corps);
      toast.ok('Enregistré.');
      return true;
    } catch (x) {
      toast.erreur(x instanceof ErreurApi ? x.message : 'Impossible d’enregistrer.');
      return false;
    }
  }

  async function enregistrerQuota(e: SubmitEvent): Promise<void> {
    e.preventDefault();
    erreurQuota = null;
    const o = analyserTaille(quota.replace(/\s/g, ''));
    if (o === null) { erreurQuota = 'Taille illisible. Exemple : 100 Go.'; return; }
    envoi = true;
    if (await enregistrer({ quotaDefautOctets: o }) && reglages) quota = formaterOctets(reglages.quotaDefautOctets);
    envoi = false;
  }

  async function enregistrerInscription(e: SubmitEvent): Promise<void> {
    e.preventDefault();
    erreurQuotaInscrit = null; erreurMax = null;
    const o = analyserTaille(quotaInscrit.replace(/\s/g, ''));
    if (o === null) { erreurQuotaInscrit = 'Taille illisible. Exemple : 20 Go.'; return; }
    const n = Number(maxInscrits.trim());
    if (!Number.isInteger(n) || n < 0) { erreurMax = 'Indique un nombre entier, par exemple 100.'; return; }
    envoiInscription = true;
    if (await enregistrer({ quotaInscriptionOctets: o, maxComptesInscrits: n }) && reglages) {
      quotaInscrit = formaterOctets(reglages.quotaInscriptionOctets);
      maxInscrits = String(reglages.maxComptesInscrits);
    }
    envoiInscription = false;
  }

  async function enregistrerIa(e: SubmitEvent): Promise<void> {
    e.preventDefault();
    erreurIa = null;
    const adresse = iaAdresse.trim().replace(/\/+$/, '');
    if (adresse && !/^https?:\/\/[^\s]+$/.test(adresse)) { erreurIa = 'Adresse illisible : elle doit commencer par http:// ou https://.'; return; }
    envoiIa = true;
    if (await enregistrer({ iaAdresse: adresse === '' ? '' : `${adresse}/`, iaModele: iaModele.trim(), iaCle: iaCle.trim() }) && reglages) {
      iaAdresse = reglages.iaAdresse; iaModele = reglages.iaModele; iaCle = reglages.iaCle;
    }
    envoiIa = false;
  }
</script>

<svelte:head><title>Réglages · Canapé</title></svelte:head>

<h1>Réglages</h1>
{#if !reglages}
  <Chargement />
{:else}
  <Carte titre="Préparation automatique">
    <label class="bascule">
      <input type="checkbox" checked={reglages.preparationAuto} onchange={(e) => enregistrer({ preparationAuto: e.currentTarget.checked })} />
      Convertir à l'avance, quand le serveur est calme, les films qui ne se lisent pas directement.
    </label>
  </Carte>
  <Carte titre="Quota des nouveaux comptes">
    <form onsubmit={enregistrerQuota}>
      <Champ libelle="Espace donné à chaque nouveau spectateur" bind:value={quota} aide="Par exemple 100 Go. Les administrateurs n'ont pas de limite." erreur={erreurQuota} />
      <Bouton type="submit" chargement={envoi}>Enregistrer</Bouton>
    </form>
  </Carte>
  <Carte titre="Inscriptions libres">
    <div class="bloc" data-test="reglages-inscription">
      <Interrupteur
        coche={reglages.inscriptionsOuvertes} libelle="Inscriptions libres"
        aide="N'importe qui peut créer un compte sur la page d'inscription, sans invitation."
        surChangement={(v) => enregistrer({ inscriptionsOuvertes: v })}
      />
      <Interrupteur
        coche={reglages.torrentsInscrits} libelle="Torrents pour les inscrits"
        aide="Attention : chaque inscrit pourrait alors faire télécharger des torrents à ton serveur, avec sa bande passante, son disque et la responsabilité qui va avec. Laisse fermé si tu ne connais pas tes inscrits."
        surChangement={(v) => enregistrer({ torrentsInscrits: v })}
      />
      <form onsubmit={enregistrerInscription}>
        <Champ libelle="Quota d'un compte inscrit" bind:value={quotaInscrit} aide="Espace donné à chaque nouvel inscrit, par exemple 20 Go." erreur={erreurQuotaInscrit} data-test="quota-inscrit" />
        <Champ libelle="Nombre maximal de comptes inscrits" bind:value={maxInscrits} inputmode="numeric" aide="Au-delà, la page d'inscription annonce que les inscriptions sont complètes." erreur={erreurMax} data-test="max-inscrits" />
        <Bouton type="submit" chargement={envoiInscription}>Enregistrer</Bouton>
      </form>
    </div>
  </Carte>
  <Carte titre="Recherche assistée par IA" data-test="reglages-ia">
    <form onsubmit={enregistrerIa}>
      <p class="aide">
        Facultatif. Avec un service compatible OpenAI (Venice, OpenRouter, Mistral, un modèle local…), la page
        Recherche comprend une phrase vague, lance d'autres requêtes, dont des françaises, et classe les résultats.
        Sans adresse, l'onglet « Avec l'IA » disparaît et la recherche normale reste.
      </p>
      <Champ libelle="Adresse du service" bind:value={iaAdresse} placeholder="https://api.exemple.com/v1/"
        aide="L'adresse de base, jusqu'à /v1/. Le serveur y ajoute /chat/completions." erreur={erreurIa} data-test="ia-adresse" />
      <Champ libelle="Modèle" bind:value={iaModele} placeholder="llama-3.3-70b"
        aide="Nom exact du modèle attendu par le service." data-test="ia-modele" />
      <Champ libelle="Clé" bind:value={iaCle} type="password" aide="Envoyée en clé Bearer. Laisse vide si le service n'en demande pas (modèle local)." data-test="ia-cle" />
      <Bouton type="submit" chargement={envoiIa}>Enregistrer</Bouton>
    </form>
  </Carte>
{/if}

<style>
  .bloc { display: grid; gap: var(--e-4); }
  form { display: grid; gap: var(--e-3); }
  .bascule { display: flex; gap: var(--e-3); align-items: flex-start; line-height: 1.5; min-height: 44px; }
  .bascule input { width: 20px; height: 20px; flex: none; margin-top: 2px; accent-color: var(--lampe); }
  .aide { color: var(--doux); max-width: 75ch; }
</style>
