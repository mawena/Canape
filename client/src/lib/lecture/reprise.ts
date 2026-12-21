// Lecteur seul : reprise de la lecture, vitesse et volume, retenus par l'appareil (le stockage peut manquer : jamais d'erreur).

type Stock = Pick<Storage, 'getItem' | 'setItem'> | null;
const stockParDefaut = (): Stock => (typeof localStorage === 'undefined' ? null : localStorage);

const CLE_REPRISES = 'canape.lecteur.reprises';
const CLE_REGLAGES = 'canape.lecteur.reglages';
const MAX_REPRISES = 100;
/** Sous cette position, ou à moins de cette marge de la fin, on ne reprend pas : on recommence (marges réduites pour un film très court). */
export const DEBUT_IGNORE = 15;
export const FIN_IGNOREE = 30;
const debutIgnore = (duree: number): number => (duree > 0 ? Math.min(DEBUT_IGNORE, duree * 0.1) : DEBUT_IGNORE);
const finIgnoree = (duree: number): number => (duree > 0 ? Math.min(FIN_IGNOREE, duree * 0.05) : FIN_IGNOREE);

export const VITESSES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2] as const;

export function texteVitesse(v: number): string {
  return v === 1 ? 'Normale' : `${v.toLocaleString('fr-FR')}×`;
}

/** Vitesse suivante ou précédente dans la liste (bornée). */
export function vitesseVoisine(v: number, sens: 1 | -1): number {
  const i = VITESSES.findIndex((x) => x >= v);
  const courant = i < 0 ? VITESSES.length - 1 : i;
  return VITESSES[Math.max(0, Math.min(VITESSES.length - 1, courant + sens))]!;
}

export interface ReglagesLecteur {
  volume: number;
  coupe: boolean;
  vitesse: number;
  /** Enchaîner tout seul sur l'épisode suivant après le compte à rebours. */
  autoplay: boolean;
}
export const REGLAGES_DEFAUT: ReglagesLecteur = { volume: 1, coupe: false, vitesse: 1, autoplay: true };

export function lireReglages(stock: Stock = stockParDefaut()): ReglagesLecteur {
  try {
    const p = JSON.parse(stock?.getItem(CLE_REGLAGES) ?? 'null') as Partial<ReglagesLecteur> | null;
    const volume = typeof p?.volume === 'number' && Number.isFinite(p.volume) ? Math.max(0, Math.min(1, p.volume)) : REGLAGES_DEFAUT.volume;
    const vitesse = VITESSES.find((v) => v === p?.vitesse) ?? 1;
    return { volume, coupe: p?.coupe === true, vitesse, autoplay: p?.autoplay !== false };
  } catch {
    return { ...REGLAGES_DEFAUT };
  }
}

export function ecrireReglages(r: ReglagesLecteur, stock: Stock = stockParDefaut()): void {
  try {
    stock?.setItem(CLE_REGLAGES, JSON.stringify(r));
  } catch {
    /* stockage indisponible */
  }
}

function lireTable(stock: Stock): Record<string, number> {
  try {
    const t = JSON.parse(stock?.getItem(CLE_REPRISES) ?? '{}') as unknown;
    return t && typeof t === 'object' && !Array.isArray(t) ? (t as Record<string, number>) : {};
  } catch {
    return {};
  }
}

/** Position à laquelle reprendre ce film, ou 0 si on n'a rien à reprendre. */
export function lireReprise(filmId: string, stock: Stock = stockParDefaut()): number {
  const v = lireTable(stock)[filmId];
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0;
}

/** Retient la position ; au début ou presque à la fin, oublie le film (il sera relu depuis le départ). */
export function retenirReprise(filmId: string, position: number, duree: number, stock: Stock = stockParDefaut()): void {
  if (!stock) return;
  const t = lireTable(stock);
  delete t[filmId];
  if (Number.isFinite(position) && position >= debutIgnore(duree) && !(duree > 0 && position > duree - finIgnoree(duree))) t[filmId] = Math.floor(position);
  // Ordre d'insertion = ancienneté : on garde les plus récents.
  const cles = Object.keys(t);
  for (const c of cles.slice(0, Math.max(0, cles.length - MAX_REPRISES))) delete t[c];
  try {
    stock.setItem(CLE_REPRISES, JSON.stringify(t));
  } catch {
    /* stockage indisponible */
  }
}

/** Touche numérique 0-9 → position (0 %, 10 %, … 90 %). */
export function positionDepuisChiffre(chiffre: number, duree: number): number {
  return Math.max(0, Math.min(9, chiffre)) / 10 * (duree > 0 ? duree : 0);
}
