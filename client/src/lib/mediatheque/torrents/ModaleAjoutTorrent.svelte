<script lang="ts">
  /**
   * <ModaleAjoutTorrent bind:ouverte fichierInitial={file} />
   * « Ajouter par torrent » : un lien magnet à coller, ou un fichier `.torrent` (≤ 1 Mo) à déposer ou choisir.
   * `fichierInitial` : un `.torrent` déjà déposé sur la galerie, présélectionné à l'ouverture.
   */
  import { Bouton, Icone, Modale, toast } from '$lib/ui/index.ts';
  import { formaterTaille } from '../formats.ts';
  import type { Visibilite } from '@canape/partage';
  import PartageChoix from '../PartageChoix.svelte';
  import { erreurFichierTorrent, erreurMagnet } from './logique.ts';
  import { telechargements } from './telechargements.svelte.ts';

  interface Props { ouverte: boolean; fichierInitial?: File | null }
  let { ouverte = $bindable(), fichierInitial = null }: Props = $props();

  let magnet = $state('');
  let fichiers: File[] = $state([]);
  let erreur: string | null = $state(null);
  let erreurFichier: string | null = $state(null);
  let envoi = $state(false);
  let visibilite: Visibilite = $state('prive');
  let choisis: number[] = $state([]);
  let survol = $state(false);
  let selecteur: HTMLInputElement | undefined = $state();

  // À chaque ouverture : on repart de zéro (avec le fichier déposé, s'il y en a un).
  let etaitOuverte = false;
  $effect(() => {
    if (ouverte && !etaitOuverte) {
      magnet = ''; erreur = null; erreurFichier = null; envoi = false; survol = false;
      fichiers = []; visibilite = 'prive'; choisis = [];
      if (fichierInitial) prendre([fichierInitial]);
    }
    etaitOuverte = ouverte;
  });

  function prendre(liste: Iterable<File> | null | undefined): void {
    if (!liste) return;
    erreurFichier = null;
    for (const f of liste) {
      const e = erreurFichierTorrent(f.name, f.size);
      if (e) { erreurFichier = `${f.name} : ${e}`; continue; }
      if (!fichiers.some((x) => x.name === f.name && x.size === f.size)) fichiers = [...fichiers, f];
    }
    if (fichiers.length) { magnet = ''; erreur = null; }
  }

  function enMagnet(): void { erreur = null; if (magnet.trim()) { fichiers = []; erreurFichier = null; } }

  async function envoyer(ev: Event): Promise<void> {
    ev.preventDefault();
    if (envoi) return;
    erreur = null;
    const sources: Parameters<typeof telechargements.ajouter>[0][] = fichiers.length
      ? fichiers.map((f) => ({ fichier: f }))
      : magnet.split(/\s+/).filter(Boolean).map((l) => (/^https?:\/\//i.test(l) ? { lien: l } : { magnet: l }));
    if (!sources.length) { erreur = 'Colle un lien magnet.'; return; }
    for (const src of sources) {
      if ('magnet' in src) { const e = erreurMagnet(src.magnet); if (e) { erreur = e; return; } }
    }
    envoi = true;
    const rates: string[] = [];
    let ok = 0; let dernier = '';
    for (const src of sources) {
      try { const t = await telechargements.ajouter(src, visibilite === 'prive' ? {} : { visibilite, partages: visibilite === 'partage' ? choisis : [] }); ok++; dernier = t.nom ?? ''; }
      catch (e) { rates.push(e instanceof Error ? e.message : 'L’ajout a échoué.'); }
    }
    envoi = false;
    if (!rates.length) {
      ouverte = false;
      toast.ok(ok === 1 ? (dernier ? `« ${dernier} » est en route.` : 'C’est parti : on récupère les informations du torrent.') : `${ok} torrents sont en route.`);
    } else {
      erreur = `${ok} ajouté${ok > 1 ? 's' : ''}, ${rates.length} échec${rates.length > 1 ? 's' : ''} : ${rates[0]}`;
      if (ok) toast.ok(`${ok} torrent${ok > 1 ? 's' : ''} en route.`);
    }
  }

  function depose(e: DragEvent): void {
    e.preventDefault(); e.stopPropagation(); survol = false;
    prendre(e.dataTransfer?.files);
  }
</script>

<Modale bind:ouverte titre="Ajouter par torrent">
  <form id="form-torrent" onsubmit={envoyer} novalidate>
    <label class="zone">
      <span>Liens magnet ou adresses de .torrent (un par ligne)</span>
      <textarea bind:value={magnet} oninput={enMagnet} rows="3" placeholder="magnet:?xt=urn:btih:…&#10;https://…/fichier.torrent" autocomplete="off" spellcheck="false" data-test="champ-magnet" disabled={fichiers.length > 0}></textarea>
      <small>Colle un ou plusieurs liens : les films arriveront dans ta galerie quand ils seront téléchargés.</small>
    </label>
    {#if erreur && !fichiers.length}<p class="erreur" role="alert"><Icone nom="alerte" taille={16} /> {erreur}</p>{/if}

    <p class="ou" aria-hidden="true"><span>ou</span></p>

    <div class="depot" class:survol class:rempli={fichiers.length > 0} role="group" aria-label="Fichier .torrent"
      ondragenter={(e) => { e.preventDefault(); e.stopPropagation(); survol = true; }}
      ondragover={(e) => { e.preventDefault(); e.stopPropagation(); survol = true; }}
      ondragleave={() => (survol = false)} ondrop={depose}>
      {#if fichiers.length}
        <Icone nom="verifier" />
        <p class="nom">{#each fichiers as f (f.name + f.size)}<strong>{f.name}</strong> <span class="t-petit">{formaterTaille(f.size)}</span><br />{/each}</p>
        <Bouton variante="secondaire" taille="s" onclick={() => selecteur?.click()}>Ajouter d’autres</Bouton>
        <Bouton variante="discret" taille="s" onclick={() => { fichiers = []; if (selecteur) selecteur.value = ''; }}>Tout retirer</Bouton>
      {:else}
        <Icone nom="televerser" />
        <p>Dépose un ou plusieurs fichiers <strong>.torrent</strong> ici</p>
        <Bouton variante="secondaire" taille="s" onclick={() => selecteur?.click()}>Choisir des fichiers</Bouton>
      {/if}
      <input bind:this={selecteur} type="file" multiple accept=".torrent,application/x-bittorrent" hidden data-test="fichier-torrent"
        onchange={() => { prendre(selecteur?.files); if (selecteur) selecteur.value = ''; }} />
    </div>
    {#if erreurFichier}<p class="erreur" role="alert"><Icone nom="alerte" taille={16} /> {erreurFichier}</p>{/if}
    {#if fichiers.length && erreur}<p class="erreur" role="alert"><Icone nom="alerte" taille={16} /> {erreur}</p>{/if}
    <fieldset class="partage">
      <legend>Qui pourra voir {fichiers.length > 1 || magnet.trim().split(/\s+/).length > 1 ? 'ces films' : 'ce film'} ?</legend>
      <PartageChoix bind:visibilite bind:choisis nom="partage-ajout" />
    </fieldset>
  </form>
  {#snippet pied()}
    <Bouton variante="discret" onclick={() => (ouverte = false)}>Annuler</Bouton>
    <Bouton type="submit" form="form-torrent" chargement={envoi} data-test="envoyer-torrent" disabled={!fichiers.length && !magnet.trim()}>Ajouter</Bouton>
  {/snippet}
</Modale>

<style>
  form { display: grid; gap: var(--e-4); }
  .partage { margin: 0; padding: var(--e-3) 0 0; border: 0; border-top: 1px solid var(--bord); }
  .partage legend { padding: 0 var(--e-2) 0 0; font-weight: 600; font-size: 0.9375rem; }
  .zone { display: grid; gap: var(--e-2); }
  .zone small { color: var(--discret); }
  textarea { width: 100%; box-sizing: border-box; padding: var(--e-3); border: 1px solid var(--bord-champ); border-radius: var(--r-m); background: var(--fond-champ, transparent); color: var(--texte); font: inherit; resize: vertical; }
  textarea:disabled { opacity: 0.5; }
  .ou { display: flex; align-items: center; gap: var(--e-3); margin: 0; color: var(--discret); font-size: 0.875rem; }
  .ou::before, .ou::after { content: ''; flex: 1; height: 1px; background: var(--bord); }
  .depot { display: flex; align-items: center; gap: var(--e-3); flex-wrap: wrap; padding: var(--e-4); border: 2px dashed var(--bord-champ); border-radius: var(--r-m); color: var(--doux); transition: background var(--d-2) var(--ease), border-color var(--d-2) var(--ease); }
  .depot p { margin: 0; flex: 1; min-width: 140px; }
  .depot.survol { border-color: var(--lampe); background: var(--lampe-fond); color: var(--texte); }
  .depot.rempli { border-style: solid; border-color: var(--ok); color: var(--texte); }
  .nom { overflow-wrap: anywhere; }
  .erreur { display: flex; gap: var(--e-2); align-items: center; margin: 0; color: var(--mal); font-size: 0.9375rem; }
</style>
