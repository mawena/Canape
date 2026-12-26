// Branche une vidéo sur un plan de lecture (contrat : docs/CONCEPTION.md, « Lecture »).
//
// API (utilisée par la salle, ne pas la changer) :
//   chargerPlan(filmId, pisteAudio)  → Promise<PlanDeLecture>
//       `pisteAudio` négatif = piste par défaut (aucun `?audio=` envoyé).
//   attacherLecture(video, plan)     → () => void   (détache tout : hls.js, source, pistes de sous-titres)
// Ajouts : `moteurPour` (choix du moteur, pur), `EVENEMENT_ERREUR_LECTURE`, `reglagesHls`, et un troisième argument
// facultatif `{ differe: true }` : avec hls.js, le manifeste (et donc la conversion côté serveur) n'est demandé qu'à
// la première lecture ; `{ lecture: true }` la demande tout de suite (enchaînement). En lecture directe ou HLS natif, c'est `preload="none"` posé par l'appelant qui fait attendre.
//
// Chaque `<track>` ajouté porte `id = cle` (`p<index>` / `e<id>`), `label = libelle`, `srclang` si la langue est connue,
// et démarre désactivé (`mode = 'disabled'`) : l'appelant active celui qu'il veut.
// Quand la lecture échoue pour de bon, la vidéo reçoit l'évènement `canape-erreur-lecture` (`detail.message`).
import type { PlanDeLecture, Segment } from '@canape/partage';
import type { HlsConfig } from 'hls.js';
import { api } from '../api/client.ts';

export const EVENEMENT_ERREUR_LECTURE = 'canape-erreur-lecture';

/** `GET /api/films/:id/lecture?audio=` ; une piste négative veut dire « piste par défaut ». */
export function chargerPlan(filmId: string, pisteAudio: number): Promise<PlanDeLecture> {
  const requete = pisteAudio >= 0 ? `?audio=${pisteAudio}` : '';
  return api.get<PlanDeLecture>(`/api/films/${encodeURIComponent(filmId)}/lecture${requete}`);
}

/** `GET /api/films/:id/segments` : génériques repérés par les chapitres du fichier (vide sans chapitres). */
export async function chargerSegments(filmId: string): Promise<Segment[]> {
  const r = await api.get<{ segments: Segment[] }>(`/api/films/${encodeURIComponent(filmId)}/segments`);
  return r.segments;
}

export type Moteur = 'direct' | 'hlsjs' | 'natif';

/** Lecture directe, hls.js (MediaSource présent) ou HLS natif (iPhone : pas de MediaSource). */
export function moteurPour(plan: Pick<PlanDeLecture, 'mode'>, aMediaSource: boolean): Moteur {
  if (plan.mode === 'direct') return 'direct';
  return aMediaSource ? 'hlsjs' : 'natif';
}

/**
 * Réglages hls.js pour une VOD dont les segments arrivent lentement (conversion à la volée) : délais et reprises
 * longs, tampon raisonnable, pas de mode faible latence.
 */
export function reglagesHls(): Partial<HlsConfig> {
  const reprise = { maxNumRetry: 6, retryDelayMs: 1000, maxRetryDelayMs: 8000 };
  const politique = (premierOctetMs: number, totalMs: number) => ({
    default: { maxTimeToFirstByteMs: premierOctetMs, maxLoadTimeMs: totalMs, timeoutRetry: reprise, errorRetry: reprise },
  });
  return {
    lowLatencyMode: false,
    enableWorker: true,
    maxBufferLength: 30,
    maxMaxBufferLength: 60,
    backBufferLength: 30,
    maxBufferHole: 0.5,
    nudgeMaxRetry: 10,
    manifestLoadPolicy: politique(60_000, 90_000),
    playlistLoadPolicy: politique(60_000, 90_000),
    fragLoadPolicy: politique(60_000, 120_000),
  };
}

function signaler(video: HTMLVideoElement, message: string): void {
  video.dispatchEvent(new CustomEvent(EVENEMENT_ERREUR_LECTURE, { detail: { message } }));
}

function ajouterPistes(video: HTMLVideoElement, plan: PlanDeLecture): HTMLTrackElement[] {
  return plan.sousTitres.map((s) => {
    const piste = document.createElement('track');
    piste.kind = 'subtitles';
    piste.id = s.cle;
    piste.label = s.libelle;
    if (s.langue) piste.srclang = s.langue;
    piste.src = s.url;
    video.appendChild(piste);
    piste.track.mode = 'disabled';
    return piste;
  });
}

/** Branche `video` sur `plan` et rend la fonction qui détache tout proprement. */
export function attacherLecture(video: HTMLVideoElement, plan: PlanDeLecture, options: { differe?: boolean; lecture?: boolean } = {}): () => void {
  let detache = false;
  let hls: { destroy(): void } | null = null;
  const pistes = ajouterPistes(video, plan);
  const moteur = moteurPour(plan, typeof MediaSource !== 'undefined');
  // Lecture différée : la source hls.js n'est chargée qu'au premier `play` (demandé, ou noté s'il arrive trop tôt).
  let lancer: (() => void) | null = null;
  let lectureDemandee = false;
  const differe = !!options.differe && !options.lecture;
  // Refusée par le navigateur (iPhone sans geste) : la vidéo reste en pause, avec son bouton « Lecture ».
  const lire = (): void => {
    if (options.lecture) void video.play()?.catch(() => undefined);
  };
  const surPremiereLecture = (): void => {
    lectureDemandee = true;
    lancer?.();
  };

  if (moteur === 'hlsjs') {
    if (differe) video.addEventListener('play', surPremiereLecture, { once: true });
    void import('hls.js')
      .then(({ default: Hls }) => {
        if (detache) return;
        if (!Hls.isSupported()) {
          video.src = plan.url;
          lire();
          return;
        }
        const h = new Hls(reglagesHls());
        hls = h;
        let reprises: number[] = [];
        h.on(Hls.Events.ERROR, (_e, donnees) => {
          if (!donnees.fatal) return;
          const maintenant = Date.now();
          reprises = reprises.filter((t) => maintenant - t < 60_000);
          if (reprises.length >= 5) {
            h.destroy();
            hls = null;
            signaler(video, 'La lecture a rencontré une erreur. Recharge la page pour réessayer.');
            return;
          }
          reprises.push(maintenant);
          if (donnees.type === Hls.ErrorTypes.NETWORK_ERROR) h.startLoad();
          else if (donnees.type === Hls.ErrorTypes.MEDIA_ERROR) h.recoverMediaError();
          else {
            h.destroy();
            hls = null;
            signaler(video, 'La lecture a rencontré une erreur. Recharge la page pour réessayer.');
          }
        });
        if (!differe) {
          h.loadSource(plan.url);
          h.attachMedia(video);
          lire();
          return;
        }
        h.attachMedia(video);
        lancer = () => {
          lancer = null;
          h.loadSource(plan.url);
        };
        // `play` arrivé avant hls.js : brancher la source a interrompu cette lecture, on la relance.
        if (lectureDemandee) {
          lancer();
          if (video.paused) void video.play().catch(() => undefined);
        }
      })
      .catch(() => signaler(video, "Le lecteur n'a pas pu démarrer."));
  } else {
    video.src = plan.url;
    lire();
  }

  return () => {
    detache = true;
    lancer = null;
    video.removeEventListener('play', surPremiereLecture);
    hls?.destroy();
    hls = null;
    for (const p of pistes) p.remove();
    video.removeAttribute('src');
    video.load();
  };
}

/**
 * Prépare la lecture d'un film à venir (l'épisode suivant) : charge son plan, puis, en HLS, la liste de lecture et les
 * premiers segments. Le serveur lance ainsi la conversion avant que l'on appuie sur Suivant, et le navigateur garde
 * les segments en cache. Silencieux : une erreur ne gêne jamais la lecture en cours.
 */
export async function prechargerFilm(filmId: string): Promise<void> {
  try {
    const plan = await chargerPlan(filmId, -1);
    if (plan.mode === 'direct') {
      await fetch(plan.url, { headers: { Range: 'bytes=0-1048575' }, credentials: 'include' }).then((r) => r.arrayBuffer());
      return;
    }
    let url = new URL(plan.url, location.href);
    for (let i = 0; i < 2; i++) {
      const texte = await fetch(url, { credentials: 'include' }).then((r) => r.text());
      const lignes = texte.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
      if (!lignes.length) return;
      if (texte.includes('#EXT-X-STREAM-INF')) { url = new URL(lignes[0]!, url); continue; }
      for (const l of lignes.slice(0, 2)) await fetch(new URL(l, url), { credentials: 'include' }).then((r) => r.arrayBuffer());
      return;
    }
  } catch {
    /* sans importance */
  }
}
