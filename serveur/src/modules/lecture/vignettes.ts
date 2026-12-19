// Aperçus de la barre de temps : une planche de vignettes par film (images clés seulement, donc rapide), gardée dans le cache.
import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import { executer } from '../../commun/ffmpeg.ts';

export interface PlancheVignettes { intervalle: number; colonnes: number; lignes: number; largeur: number; hauteur: number }

const LARGEUR = 160;
const COLONNES = 10;

/** Intervalle entre deux vignettes : une centaine au plus, jamais moins de 5 s. */
export function geometrie(duree: number): PlancheVignettes {
  const intervalle = Math.max(5, Math.ceil(duree / 100));
  const n = Math.max(1, Math.ceil(duree / intervalle));
  return { intervalle, colonnes: COLONNES, lignes: Math.ceil(n / COLONNES), largeur: LARGEUR, hauteur: 90 };
}

export class Vignettes {
  private readonly enCours = new Map<string, Promise<void>>();
  private file: Promise<void> = Promise.resolve();
  private readonly cache: string;
  constructor(cache: string) { this.cache = cache; }

  fichier(filmId: string): string { return path.join(this.cache, filmId, 'vignettes', 'planche.jpg'); }
  prete(filmId: string): boolean { return existsSync(this.fichier(filmId)); }

  /** Lance (une seule fois, un film à la fois) la fabrication de la planche. */
  demander(filmId: string, source: string, duree: number): void {
    if (this.prete(filmId) || this.enCours.has(filmId) || !(duree > 0)) return;
    const g = geometrie(duree);
    const sortie = this.fichier(filmId);
    const tmp = `${sortie}.tmp.jpg`;
    const travail = this.file.then(async () => {
      mkdirSync(path.dirname(sortie), { recursive: true });
      const r = await executer('ffmpeg', [
        '-v', 'error', '-y', '-skip_frame', 'nokey', '-i', source, '-an', '-sn', '-frames:v', '1',
        '-vf', `fps=1/${g.intervalle},scale=${g.largeur}:${g.hauteur}:force_original_aspect_ratio=decrease,pad=${g.largeur}:${g.hauteur}:(ow-iw)/2:(oh-ih)/2,tile=${g.colonnes}x${g.lignes}`,
        '-q:v', '6', tmp,
      ], { nice: 15 });
      if (r.code === 0 && existsSync(tmp)) renameSync(tmp, sortie);
      else rmSync(tmp, { force: true });
    }).catch(() => undefined).finally(() => { this.enCours.delete(filmId); });
    this.enCours.set(filmId, travail);
    this.file = travail;
  }

  async attendreTout(): Promise<void> { await Promise.all(this.enCours.values()); }
}
