import type { Film } from '@canape/partage';

export interface GroupeMusique {
  cle: string;
  nom: string;
  /** Artiste d'un album (le plus fréquent de ses titres). */
  artiste: string | null;
  titres: Film[];
  albums: number;
  duree: number;
  representant: Film;
}

export type TriTitres = 'artiste' | 'titre' | 'album' | 'recents' | 'duree';

const norm = (s: string | null): string => (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const cmp = (a: string, b: string): number => a.localeCompare(b, 'fr', { sensitivity: 'base', numeric: true });

/** Ordre d'un album : numéro de piste, puis titre. */
export const parPiste = (a: Film, b: Film): number => (a.piste ?? 9999) - (b.piste ?? 9999) || cmp(a.titre, b.titre);

function groupes(titres: Film[], cleDe: (f: Film) => string, nomDe: (f: Film) => string): GroupeMusique[] {
  const m = new Map<string, GroupeMusique>();
  for (const f of titres) {
    const cle = cleDe(f);
    let g = m.get(cle);
    if (!g) { g = { cle, nom: nomDe(f), artiste: f.artiste, titres: [], albums: 0, duree: 0, representant: f }; m.set(cle, g); }
    g.titres.push(f); g.duree += f.duree ?? 0;
    if (!g.representant.aAffiche && f.aAffiche) g.representant = f;
  }
  return [...m.values()];
}

export function artistes(titres: Film[]): GroupeMusique[] {
  const l = groupes(titres, (f) => norm(f.artiste), (f) => f.artiste?.trim() || 'Artiste inconnu');
  for (const g of l) g.albums = new Set(g.titres.map((f) => norm(f.album))).size;
  return l.sort((a, b) => (a.cle === '' ? 1 : b.cle === '' ? -1 : cmp(a.nom, b.nom)));
}

export function albums(titres: Film[]): GroupeMusique[] {
  const l = groupes(titres, (f) => `${norm(f.album)}|${norm(f.artiste)}`, (f) => f.album?.trim() || 'Sans album');
  for (const g of l) { g.titres.sort(parPiste); g.albums = 1; }
  return l.sort((a, b) => cmp(a.artiste ?? '￿', b.artiste ?? '￿') || cmp(a.nom, b.nom));
}

export function trier(titres: Film[], tri: TriTitres): Film[] {
  const t = [...titres];
  switch (tri) {
    case 'titre': return t.sort((a, b) => cmp(a.titre, b.titre));
    case 'album': return t.sort((a, b) => cmp(a.album ?? '￿', b.album ?? '￿') || parPiste(a, b));
    case 'duree': return t.sort((a, b) => (b.duree ?? 0) - (a.duree ?? 0));
    case 'recents': return t.sort((a, b) => b.ajouteLe.localeCompare(a.ajouteLe));
    default: return t.sort((a, b) => cmp(a.artiste ?? '￿', b.artiste ?? '￿') || cmp(a.album ?? '', b.album ?? '') || parPiste(a, b));
  }
}

/** Genres présents, les plus fournis d'abord. */
export function genresDe(titres: Film[]): string[] {
  const n = new Map<string, number>();
  for (const f of titres) for (const g of f.genres) n.set(g, (n.get(g) ?? 0) + 1);
  return [...n.keys()].sort((a, b) => n.get(b)! - n.get(a)! || cmp(a, b));
}

/** Copie mélangée (Fisher-Yates). */
export function melanger<T>(liste: T[], hasard: () => number = Math.random): T[] {
  const l = [...liste];
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(hasard() * (i + 1)); [l[i], l[j]] = [l[j]!, l[i]!]; }
  return l;
}
