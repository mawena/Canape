// Lecture enchaînée (saison, playlist) : où reprendre, avancement de chaque film, lien vers le lecteur.
import type { Film, Suivi } from '@canape/partage';

export type SuiviParFilm = ReadonlyMap<string, Suivi>;

export const indexerSuivi = (liste: Suivi[]): Map<string, Suivi> => new Map(liste.map((s) => [s.filmId, s]));

/** Part déjà vue d'un film, de 0 à 1 (1 si vu en entier). */
export function fractionVue(s: Suivi | undefined, duree: number | null): number {
  if (!s) return 0;
  if (s.termine) return 1;
  const d = s.duree ?? duree ?? 0;
  return d > 0 ? Math.min(1, Math.max(0, s.position / d)) : 0;
}

export type TypeReprise = 'debut' | 'reprise' | 'suite' | 'recommencer';
export interface Reprise { index: number; position: number; type: TypeReprise }

/**
 * Où reprendre dans une liste ordonnée de films prêts :
 * - un film commencé (le dernier regardé) → on y revient à sa position ;
 * - sinon, le film qui suit le dernier terminé ;
 * - rien de vu → le premier ; tout vu → on recommence au premier.
 */
export function ouReprendre(films: Film[], suivi: SuiviParFilm): Reprise | null {
  const lisibles = films.map((f, i) => ({ f, i })).filter((x) => x.f.etat === 'pret');
  if (!lisibles.length) return null;
  const vus = lisibles.flatMap((x) => { const s = suivi.get(x.f.id); return s ? [{ ...x, s }] : []; });
  if (!vus.length) return { index: lisibles[0]!.i, position: 0, type: 'debut' };
  const recents = [...vus].sort((a, b) => b.s.vuLe.localeCompare(a.s.vuLe));
  const commence = recents.find((x) => !x.s.termine && x.s.position > 0);
  if (commence) return { index: commence.i, position: commence.s.position, type: 'reprise' };
  // Dernier film terminé dans l'ordre de la liste (le plus avancé), puis le suivant non terminé.
  const dernierTermine = Math.max(...vus.filter((x) => x.s.termine).map((x) => x.i));
  const suite = lisibles.find((x) => x.i > dernierTermine && !suivi.get(x.f.id)?.termine);
  if (suite) return { index: suite.i, position: 0, type: 'suite' };
  const reste = lisibles.find((x) => !suivi.get(x.f.id)?.termine);
  if (reste) return { index: reste.i, position: 0, type: 'suite' };
  return { index: lisibles[0]!.i, position: 0, type: 'recommencer' };
}

/** Adresse de la lecture enchaînée : `films` = identifiants dans l'ordre, `i` = film de départ (position éventuelle en `t`). */
export function urlRegarder(ids: string[], depart = 0, position = 0): string {
  const p = new URLSearchParams({ films: ids.join(',') });
  if (depart > 0) p.set('i', String(depart));
  if (position > 0) p.set('t', String(Math.floor(position)));
  return `/regarder?${p}`;
}

export function lireFilmsRegarder(params: URLSearchParams): { ids: string[]; depart: number; position: number } {
  const ids = [...new Set((params.get('films') ?? '').split(',').map((x) => x.trim()).filter(Boolean))].slice(0, 200);
  const i = Number(params.get('i') ?? 0);
  const t = Number(params.get('t') ?? 0);
  return {
    ids,
    depart: Number.isInteger(i) && i >= 0 && i < ids.length ? i : 0,
    position: Number.isFinite(t) && t > 0 ? t : 0,
  };
}

/** Durée cumulée de ce qu'il reste à voir (secondes). */
export function resteAVoir(films: Film[], suivi: SuiviParFilm): number {
  return films.reduce((s, f) => {
    const d = f.duree ?? 0;
    return s + d * (1 - fractionVue(suivi.get(f.id), f.duree));
  }, 0);
}
