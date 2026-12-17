// Regroupement, tri et filtres des résultats de recherche (fonctions pures, sans Svelte).
import type { LangueRecherche, ResultatRecherche, SourceRecherche } from '@canape/partage';

export type Resultat = ResultatRecherche;
export type TypeTitre = 'film' | 'serie';

export interface Groupe {
  cle: string;
  titre: string;
  annee: number | null;
  type: TypeTitre;
  image: string | null;
  versions: Resultat[];
  meilleureResolution: string | null;
  langues: LangueRecherche[];
  seeders: number;
  /** Rang du premier résultat dans la réponse (pertinence). */
  rang: number;
}

export const RESOLUTIONS = ['2160p', '1080p', '720p', '576p', '480p'] as const;
export type Tri = 'pertinence' | 'recent' | 'seeders' | 'gros' | 'petit' | 'titre';
export const TRIS: Array<{ id: Tri; libelle: string }> = [
  { id: 'pertinence', libelle: 'Pertinence' },
  { id: 'recent', libelle: 'Plus récent' },
  { id: 'seeders', libelle: 'Plus de seeders' },
  { id: 'gros', libelle: 'Plus gros' },
  { id: 'petit', libelle: 'Plus petit' },
  { id: 'titre', libelle: 'Titre A → Z' },
];

export interface Filtres {
  resolutions: string[];
  langues: LangueRecherche[];
  sourcesVideo: string[];
  codecs: string[];
  hdr: boolean;
  origines: SourceRecherche[];
  /** En Go. */
  tailleMin: number | null;
  tailleMax: number | null;
  seedersMin: number;
  type: 'tout' | TypeTitre;
}

export const FILTRES_VIDES: Filtres = {
  resolutions: [], langues: [], sourcesVideo: [], codecs: [], hdr: false, origines: [],
  tailleMin: null, tailleMax: null, seedersMin: 0, type: 'tout',
};

const GO = 1024 ** 3;

export function normaliserTexte(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function typeDe(r: Resultat): TypeTitre {
  if (r.saison != null || r.episode != null || r.source === 'eztv') return 'serie';
  return /s[eé]rie|tv|show/i.test(r.catégorie) ? 'serie' : 'film';
}

export function cleDe(r: Resultat): string {
  if (r.cleTitre) return r.cleTitre;
  return normaliserTexte(r.titre || r.nom).slice(0, 80) || r.id;
}

export function titreDe(r: Resultat): string { return r.titre?.trim() || r.nom; }

export function rangResolution(res: string | null | undefined): number {
  const i = RESOLUTIONS.indexOf(res as (typeof RESOLUTIONS)[number]);
  return i < 0 ? RESOLUTIONS.length : i;
}

function langueDe(r: Resultat): LangueRecherche { return r.langue; }

export function filtrer(resultats: Resultat[], f: Filtres, sauf?: keyof Filtres): Resultat[] {
  const actif = (k: keyof Filtres) => k !== sauf;
  return resultats.filter((r) => {
    if (actif('type') && f.type !== 'tout' && typeDe(r) !== f.type) return false;
    if (actif('resolutions') && f.resolutions.length && !f.resolutions.includes(r.resolution ?? '?')) return false;
    if (actif('langues') && f.langues.length && !f.langues.includes(langueDe(r))) return false;
    if (actif('sourcesVideo') && f.sourcesVideo.length && !f.sourcesVideo.includes(r.sourceVideo ?? '?')) return false;
    if (actif('codecs') && f.codecs.length && !f.codecs.includes(r.codec ?? '?')) return false;
    if (actif('hdr') && f.hdr && (!r.hdr || r.hdr === 'SDR')) return false;
    if (actif('origines') && f.origines.length && !f.origines.includes(r.source)) return false;
    if (actif('tailleMin') && f.tailleMin != null && r.taille < f.tailleMin * GO) return false;
    if (actif('tailleMax') && f.tailleMax != null && r.taille > f.tailleMax * GO) return false;
    if (actif('seedersMin') && r.seeders < f.seedersMin) return false;
    return true;
  });
}

export function grouper(resultats: Resultat[]): Groupe[] {
  const map = new Map<string, Groupe>();
  resultats.forEach((r, i) => {
    const cle = cleDe(r);
    let g = map.get(cle);
    if (!g) {
      g = { cle, titre: titreDe(r), annee: r.annee ?? null, type: typeDe(r), image: null, versions: [], meilleureResolution: null, langues: [], seeders: 0, rang: i };
      map.set(cle, g);
    }
    g.versions.push(r);
    if (!g.image && r.image) g.image = r.image;
    if (g.annee == null && r.annee != null) g.annee = r.annee;
    if (typeDe(r) === 'serie') g.type = 'serie';
    if (r.resolution && rangResolution(r.resolution) < rangResolution(g.meilleureResolution)) g.meilleureResolution = r.resolution;
    if (!g.langues.includes(r.langue)) g.langues.push(r.langue);
    g.seeders = Math.max(g.seeders, r.seeders);
  });
  const ordreLangue: LangueRecherche[] = ['vf', 'multi', 'vostfr', 'inconnue'];
  for (const g of map.values()) g.langues.sort((a, b) => ordreLangue.indexOf(a) - ordreLangue.indexOf(b));
  return [...map.values()];
}

const dateMs = (r: Resultat) => (r.date ? Date.parse(r.date) || 0 : 0);

export function trier(groupes: Groupe[], tri: Tri): Groupe[] {
  const max = (g: Groupe, f: (r: Resultat) => number) => Math.max(...g.versions.map(f));
  const min = (g: Groupe, f: (r: Resultat) => number) => Math.min(...g.versions.map(f));
  const copie = [...groupes];
  switch (tri) {
    case 'recent': return copie.sort((a, b) => max(b, dateMs) - max(a, dateMs) || a.rang - b.rang);
    case 'seeders': return copie.sort((a, b) => b.seeders - a.seeders || a.rang - b.rang);
    case 'gros': return copie.sort((a, b) => max(b, (r) => r.taille) - max(a, (r) => r.taille) || a.rang - b.rang);
    case 'petit': return copie.sort((a, b) => min(a, (r) => r.taille || Infinity) - min(b, (r) => r.taille || Infinity) || a.rang - b.rang);
    case 'titre': return copie.sort((a, b) => a.titre.localeCompare(b.titre, 'fr', { sensitivity: 'base' }) || a.rang - b.rang);
    default: return copie.sort((a, b) => a.rang - b.rang);
  }
}

/** Valeurs d'une dimension avec leur nombre de résultats (les autres filtres appliqués). */
export function compteurs(
  resultats: Resultat[], f: Filtres, cle: 'resolutions' | 'langues' | 'sourcesVideo' | 'codecs' | 'origines',
): Array<{ valeur: string; nombre: number }> {
  const lire = (r: Resultat): string | null => {
    switch (cle) {
      case 'resolutions': return r.resolution ?? null;
      case 'langues': return r.langue;
      case 'sourcesVideo': return r.sourceVideo ?? null;
      case 'codecs': return r.codec ?? null;
      default: return r.source;
    }
  };
  const n = new Map<string, number>();
  for (const r of filtrer(resultats, f, cle)) { const v = lire(r); if (v) n.set(v, (n.get(v) ?? 0) + 1); }
  for (const v of f[cle]) if (!n.has(v)) n.set(v, 0);
  const sortie = [...n].map(([valeur, nombre]) => ({ valeur, nombre }));
  if (cle === 'resolutions') return sortie.sort((a, b) => rangResolution(a.valeur) - rangResolution(b.valeur));
  return sortie.sort((a, b) => b.nombre - a.nombre || a.valeur.localeCompare(b.valeur));
}

export function nbFiltresActifs(f: Filtres): number {
  return f.resolutions.length + f.langues.length + f.sourcesVideo.length + f.codecs.length + f.origines.length
    + (f.hdr ? 1 : 0) + (f.tailleMin != null ? 1 : 0) + (f.tailleMax != null ? 1 : 0) + (f.seedersMin > 0 ? 1 : 0) + (f.type !== 'tout' ? 1 : 0);
}

// ----- Version recommandée et regroupement des versions -----

const scoreLangue = (l: LangueRecherche) => (l === 'multi' ? 3 : l === 'vf' ? 3 : l === 'vostfr' ? 1 : 0);

/** VF/MULTI d'abord, puis meilleure résolution, puis seeders. */
export function comparerVersions(a: Resultat, b: Resultat): number {
  return scoreLangue(b.langue) - scoreLangue(a.langue)
    || rangResolution(a.resolution) - rangResolution(b.resolution)
    || b.seeders - a.seeders;
}

export function recommandee(versions: Resultat[]): Resultat | null {
  const vivantes = versions.filter((v) => v.seeders > 0);
  const base = vivantes.length ? vivantes : versions;
  return [...base].sort(comparerVersions)[0] ?? null;
}

export interface SectionVersions { cle: string; titre: string; versions: Resultat[] }

/** Film : par résolution. Série : par saison puis épisode (épisode seul = pack de saison, avant les épisodes). */
export function sectionsVersions(versions: Resultat[], type: TypeTitre): SectionVersions[] {
  if (type === 'film') {
    const m = new Map<string, Resultat[]>();
    for (const v of versions) { const k = v.resolution ?? 'Autres'; (m.get(k) ?? m.set(k, []).get(k)!).push(v); }
    return [...m].sort((a, b) => rangResolution(a[0]) - rangResolution(b[0]))
      .map(([k, vs]) => ({ cle: k, titre: k === 'Autres' ? 'Autres versions' : k, versions: vs.sort(comparerVersions) }));
  }
  const m = new Map<string, Resultat[]>();
  for (const v of versions) {
    const k = v.saison == null ? 'x' : String(v.saison).padStart(3, '0');
    const kk = v.episode == null ? `${k}-000` : `${k}-${String(v.episode).padStart(4, '0')}`;
    (m.get(kk) ?? m.set(kk, []).get(kk)!).push(v);
  }
  return [...m].sort((a, b) => a[0].localeCompare(b[0])).map(([k, vs]) => {
    const [s, e] = k.split('-');
    const titre = s === 'x' ? (e === '000' ? 'Hors saison' : `Épisode ${Number(e)}`)
      : e === '0000' || e === '000' ? `Saison ${Number(s)} (intégrale ou pack)` : `Saison ${Number(s)} · épisode ${Number(e)}`;
    return { cle: k, titre, versions: vs.sort(comparerVersions) };
  });
}

// ----- État dans l'URL -----

const liste = (p: URLSearchParams, k: string) => (p.get(k) ?? '').split(',').filter(Boolean);
const nombre = (p: URLSearchParams, k: string) => { const v = p.get(k); if (v == null || v === '') return null; const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : null; };

export function lireUrl(p: URLSearchParams): { filtres: Filtres; tri: Tri } {
  const langues = liste(p, 'l').filter((l): l is LangueRecherche => ['vf', 'multi', 'vostfr', 'inconnue'].includes(l));
  const origines = liste(p, 's').filter((o): o is SourceRecherche => ['apibay', 'eztv', 'torznab'].includes(o));
  const t = p.get('t');
  const tri = p.get('tri') as Tri | null;
  return {
    filtres: {
      resolutions: liste(p, 'r'), langues, sourcesVideo: liste(p, 'v'), codecs: liste(p, 'c'), hdr: p.get('h') === '1', origines,
      tailleMin: nombre(p, 'min'), tailleMax: nombre(p, 'max'), seedersMin: nombre(p, 'g') ?? 0,
      type: t === 'film' || t === 'serie' ? t : 'tout',
    },
    tri: tri && TRIS.some((x) => x.id === tri) ? tri : 'pertinence',
  };
}

/** Écrit filtres et tri dans `p` (efface d'abord les clés gérées). */
export function ecrireUrl(p: URLSearchParams, f: Filtres, tri: Tri): void {
  for (const k of ['r', 'l', 'v', 'c', 'h', 's', 'min', 'max', 'g', 't', 'tri']) p.delete(k);
  if (f.resolutions.length) p.set('r', f.resolutions.join(','));
  if (f.langues.length) p.set('l', f.langues.join(','));
  if (f.sourcesVideo.length) p.set('v', f.sourcesVideo.join(','));
  if (f.codecs.length) p.set('c', f.codecs.join(','));
  if (f.hdr) p.set('h', '1');
  if (f.origines.length) p.set('s', f.origines.join(','));
  if (f.tailleMin != null) p.set('min', String(f.tailleMin));
  if (f.tailleMax != null) p.set('max', String(f.tailleMax));
  if (f.seedersMin > 0) p.set('g', String(f.seedersMin));
  if (f.type !== 'tout') p.set('t', f.type);
  if (tri !== 'pertinence') p.set('tri', tri);
}

export function initiales(titre: string): string {
  const mots = titre.replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(Boolean);
  return (mots.length > 1 ? mots[0]![0]! + mots[1]![0]! : (mots[0] ?? '?').slice(0, 2)).toUpperCase();
}
