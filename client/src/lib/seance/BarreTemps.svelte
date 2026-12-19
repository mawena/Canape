<script lang="ts">
  // Barre de temps partagée : curseur accessible (role="slider"), couches tampon et lu, glisser au pointeur.
  import { formaterDuree, formaterTemps } from './synchro.ts';
  import { api } from '$lib/api/client.ts';

  interface Planche { prete: boolean; url?: string; intervalle: number; colonnes: number; largeur: number; hauteur: number }

  interface Props {
    temps: number;
    duree: number;
    tampon: number;
    surAller: (s: number) => void;
    /** Film dont on montre des aperçus au survol (absent = juste le temps). */
    filmId?: string;
  }
  let { temps, duree, tampon, surAller, filmId }: Props = $props();
  let planche = $state<Planche | null>(null);
  let essais = 0;
  /** Charge la planche au premier survol ; le serveur la fabrique à la demande (202), on réessaie au survol suivant. */
  function chargerPlanche(): void {
    if (!filmId || planche?.prete || essais > 12) return;
    essais++;
    const id = filmId;
    api.get<Planche>(`/api/films/${id}/vignettes`).then((p) => { if (id === filmId && p.prete) planche = p; }, () => { essais = 99; });
  }
  $effect(() => { filmId; planche = null; essais = 0; });
  const vignette = $derived.by(() => {
    if (!planche?.prete || survol === null) return null;
    const i = Math.floor(survol / planche.intervalle);
    return { x: -(i % planche.colonnes) * planche.largeur, y: -Math.floor(i / planche.colonnes) * planche.hauteur };
  });
  let piste: HTMLDivElement | undefined = $state();
  let glisse: number | null = $state(null);
  /** Position survolée (souris), pour l'infobulle du temps. */
  let survol: number | null = $state(null);

  const affiche = $derived(glisse ?? temps);
  const pct = (s: number): number => (duree > 0 ? Math.max(0, Math.min(100, (s / duree) * 100)) : 0);

  function depuis(e: PointerEvent): number {
    const r = piste!.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * duree;
  }
  function bas(e: PointerEvent): void {
    if (!duree) return;
    piste!.setPointerCapture(e.pointerId);
    glisse = depuis(e);
  }
  function deplace(e: PointerEvent): void {
    if (glisse !== null) glisse = depuis(e);
    if (e.pointerType === 'mouse' && duree > 0) { survol = depuis(e); chargerPlanche(); }
  }
  function haut(e: PointerEvent): void {
    if (glisse === null) return;
    surAller(depuis(e));
    glisse = null;
  }
  function clavier(e: KeyboardEvent): void {
    const pas = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : 0;
    if (!pas) return;
    e.preventDefault();
    e.stopPropagation();
    surAller(temps + pas);
  }
</script>

<div class="ligne">
  <span class="t">{formaterTemps(affiche)}</span>
  <div
    class="zone" bind:this={piste} role="slider" tabindex="0" aria-label="Position dans le film" aria-valuemin="0" aria-valuemax={Math.round(duree)}
    aria-valuenow={Math.round(affiche)} aria-valuetext="{formaterDuree(affiche)} sur {formaterDuree(duree)}" data-test="barre-temps"
    onpointerdown={bas} onpointermove={deplace} onpointerup={haut} onpointercancel={() => (glisse = null)} onpointerleave={() => (survol = null)} onkeydown={clavier}
  >
    <div class="rail">
      <div class="tampon" style:width="{pct(tampon)}%"></div>
      <div class="lu" style:width="{pct(affiche)}%"></div>
      <div class="poignee" style:left="{pct(affiche)}%"></div>
      {#if survol !== null && glisse === null}
        <span class="bulle" style:left="clamp(88px, {pct(survol)}%, calc(100% - 88px))" data-test="barre-survol">
          {#if vignette && planche}<span class="vignette" style:width="{planche.largeur}px" style:height="{planche.hauteur}px" style:background-image="url({planche.url})" style:background-position="{vignette.x}px {vignette.y}px"></span>{/if}
          {formaterTemps(survol)}
        </span>
      {/if}
    </div>
  </div>
  <span class="t">{formaterTemps(duree)}</span>
</div>

<style>
  .ligne { display: flex; align-items: center; gap: 12px; color: #fff; }
  .t { font-variant-numeric: tabular-nums; font-size: 13px; min-width: 3.2em; text-align: center; }
  .zone { flex: 1; height: 32px; display: flex; align-items: center; cursor: pointer; touch-action: none; }
  .rail { position: relative; width: 100%; height: 6px; border-radius: 3px; background: rgba(255, 255, 255, 0.22); transition: height 120ms; }
  .zone:hover .rail, .zone:focus-visible .rail { height: 10px; }
  .tampon, .lu { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 3px; }
  .tampon { background: rgba(255, 255, 255, 0.28); }
  .lu { background: var(--lampe); }
  .vignette { display: block; margin-bottom: 4px; border-radius: 3px; background-repeat: no-repeat; }
  .bulle { position: absolute; bottom: 18px; text-align: center; transform: translateX(-50%); padding: 2px 6px; border-radius: 4px; background: rgba(0, 0, 0, 0.8); font-size: 12px; font-variant-numeric: tabular-nums; pointer-events: none; }
  .poignee { position: absolute; top: 50%; width: 16px; height: 16px; margin: -8px 0 0 -8px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.5); }
</style>
