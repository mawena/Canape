import type { Film } from '@canape/partage';

/** Une série : tous les épisodes d'un même titre chez un même propriétaire. */
export interface Serie { cle: string; titre: string; proprietaireId: number; episodes: Film[]; representant: Film }

export const cleSerie = (f: Film): string => `${f.proprietaireId}|${f.titre.trim().toLowerCase()}`;

export const codeEpisode = (f: Film): string =>
  f.saison == null || f.episode == null ? '' : `S${String(f.saison).padStart(2, '0')}E${String(f.episode).padStart(2, '0')}`;

export const parSaisonEpisode = (a: Film, b: Film): number => (a.saison ?? 0) - (b.saison ?? 0) || (a.episode ?? 0) - (b.episode ?? 0);

/** Regroupe les épisodes en séries ; garde les films tels quels et l'ordre de la liste (la série prend la place de son premier épisode). */
export function regrouperSeries(films: Film[]): Array<Film | Serie> {
  const series = new Map<string, Serie>();
  const sortie: Array<Film | Serie> = [];
  for (const f of films) {
    if (f.saison == null) { sortie.push(f); continue; }
    const cle = cleSerie(f);
    let s = series.get(cle);
    if (!s) { s = { cle, titre: f.titre, proprietaireId: f.proprietaireId, episodes: [], representant: f }; series.set(cle, s); sortie.push(s); }
    s.episodes.push(f);
    if (!s.representant.aAffiche && f.aAffiche) s.representant = f;
  }
  for (const s of series.values()) s.episodes.sort(parSaisonEpisode);
  return sortie;
}

export const urlSerie = (s: { titre: string; proprietaireId: number }): string =>
  `/galerie/serie?t=${encodeURIComponent(s.titre)}&p=${s.proprietaireId}`;
