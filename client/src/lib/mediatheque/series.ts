import type { Film } from '@canape/partage';

/** Une série : tous les épisodes d'un même titre chez un même propriétaire. */
export interface Serie { cle: string; titre: string; proprietaireId: number; episodes: Film[]; representant: Film }

export const cleSerie = (f: Film): string => `${f.proprietaireId}|${f.titre.trim().toLowerCase()}`;

export const codeEpisode = (f: Film): string =>
  f.saison == null || f.episode == null ? '' : `S${String(f.saison).padStart(2, '0')}E${String(f.episode).padStart(2, '0')}`;

export const parSaisonEpisode = (a: Film, b: Film): number => (a.saison ?? 0) - (b.saison ?? 0) || (a.episode ?? 0) - (b.episode ?? 0);

/** Une saga : plusieurs films d'un même titre de base (« Dune », « Dune : Deuxième partie », « Dune Part Three »…) chez un même propriétaire. */
export interface Saga { saga: true; cle: string; base: string; proprietaireId: number; films: Film[]; representant: Film }

const MOTS_PARTIE = '(?:partie|part|chapitre|chapter|volume|vol|acte|episode|film)';
const ORDINAUX = '(?:premi[eè]re?|deuxi[eè]me|seconde?|troisi[eè]me|quatri[eè]me|cinqui[eè]me|first|second|third|fourth|fifth|one|two|three|four|five|un|deux|trois|quatre|cinq)';
const NOMBRE = `(?:\\d{1,2}|[ivx]{1,4}|${ORDINAUX})`;

/** Titre de base d'un film : sans accents ni casse, sans sous-titre (« : … », « - … »), sans « partie N », « 2 », « III »… */
export function baseSaga(titre: string): string {
  let t = titre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' et ');
  t = t.replace(/\s*[:–—]\s.*$/, '').replace(/\s+-\s+.*$/, '');
  t = t.replace(new RegExp(`\\s+(?:${MOTS_PARTIE}\\s+)?${NOMBRE}(?:\\s+${MOTS_PARTIE})?\\s*$`, 'i'), '');
  t = t.replace(new RegExp(`\\s+(?:${ORDINAUX}\\s+${MOTS_PARTIE}|${MOTS_PARTIE}\\s+${NOMBRE})\\s*$`, 'i'), '');
  return t.replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Titre sans sous-titre ni numéro de partie, casse et accents conservés : « Dune Part Two » → « Dune ». */
export function racineTitre(titre: string): string {
  let t = titre.replace(/\s*[:–—]\s.*$/, '').replace(/\s+-\s+.*$/, '').trim();
  t = t.replace(new RegExp(`\\s+(?:${MOTS_PARTIE}\\s+)?${NOMBRE}(?:\\s+${MOTS_PARTIE})?\\s*$`, 'i'), '');
  t = t.replace(new RegExp(`\\s+(?:${ORDINAUX}\\s+${MOTS_PARTIE}|${MOTS_PARTIE}\\s+${NOMBRE})\\s*$`, 'i'), '');
  return t.trim();
}
/** Nom affiché d'une saga : la plus courte des racines de ses titres. */
export const nomSaga = (films: Film[]): string =>
  films.flatMap((f) => [racineTitre(f.titre), f.collectionNom ? nomCollection(f.collectionNom) : '']).filter(Boolean).sort((a, b) => a.length - b.length)[0] ?? films[0]?.titre ?? '';

/** Titre complet sans accents ni ponctuation (« X-Men Origins : Wolverine » → « x men origins wolverine »). */
const titreNormalise = (titre: string): string => titre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' et ').replace(/[^a-z0-9]+/g, ' ').trim();

/** Le titre appartient-il à la saga de base `base` ? Même base, ou titre qui commence par elle (« X-Men The Last Stand » dans « x men »). */
export function estDeSaga(titre: string, base: string): boolean {
  if (baseSaga(titre) === base) return true;
  const t = titreNormalise(titre);
  return base.length >= 3 && t.startsWith(`${base} `);
}

/** Nom de collection TMDB sans « Saga » / « Collection » : « Saga Harry Potter » → « Harry Potter ». */
export const nomCollection = (nom: string): string =>
  nom.replace(/^\s*(?:la\s+)?(?:saga|collection|trilogie)\s+(?:des?\s+|du\s+|d['’]\s*)?/i, '').replace(/\s*[-–:]?\s*(?:saga|collection|trilogie|trilogy|franchise|film collection)\s*$/i, '').trim() || nom.trim();

/** Base de saga issue de la collection TMDB du film, ou `null`. */
const baseCollection = (f: Film): string | null => (f.collectionNom ? baseSaga(nomCollection(f.collectionNom)) || null : null);

/** Le film appartient-il à la saga de base `base` ? Par sa collection TMDB, sinon par son titre. */
export const filmEstDeSaga = (f: Film, base: string): boolean => baseCollection(f) === base || estDeSaga(f.titre, base);

/** Base de regroupement d'un film : la plus courte base d'un autre film dont le titre commence par elle, sinon sa propre base. */
function baseDeGroupe(titre: string, bases: ReadonlySet<string>): string {
  const propre = baseSaga(titre);
  let meilleure = propre;
  for (const b of bases) if (b.length >= 3 && b.length < meilleure.length && estDeSaga(titre, b)) meilleure = b;
  return meilleure;
}

export const cleSaga = (f: Film): string => `${f.proprietaireId}|saga|${baseCollection(f) ?? baseSaga(f.titre)}`;
export const urlSaga = (s: Saga): string => `/galerie/saga?c=${encodeURIComponent(baseSaga(s.base))}&p=${s.proprietaireId}`;

/** Regroupe les épisodes en séries, puis les films d'une même saga (deux au moins) ; garde l'ordre de la liste (le groupe prend la place de son premier élément). */
export function regrouperSeries(films: Film[], sagas = true): Array<Film | Serie | Saga> {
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
  if (!sagas) return sortie;
  const bases = new Set<string>();
  for (const e of sortie) if (!('episodes' in e) && e.categorie === 'film' && baseSaga(e.titre).length >= 2) { bases.add(baseSaga(e.titre)); const c = baseCollection(e); if (c) bases.add(c); }
  const baseDe = (e: Film): string => { const g = baseDeGroupe(e.titre, bases); return g !== baseSaga(e.titre) ? g : (baseCollection(e) ?? g); };
  const cleDe = (e: Film): string => `${e.proprietaireId}|saga|${baseDe(e)}`;
  const parBase = new Map<string, Film[]>();
  for (const e of sortie) {
    if ('episodes' in e || e.categorie !== 'film' || baseSaga(e.titre).length < 2) continue;
    parBase.set(cleDe(e), [...(parBase.get(cleDe(e)) ?? []), e]);
  }
  const vus = new Set<string>();
  return sortie.flatMap((e): Array<Film | Serie | Saga> => {
    if ('episodes' in e || e.categorie !== 'film') return [e];
    const cle = cleDe(e); const groupe = parBase.get(cle);
    if (!groupe || groupe.length < 2) return [e];
    if (vus.has(cle)) return [];
    vus.add(cle);
    const films = [...groupe].sort((a, b) => (a.annee ?? 9999) - (b.annee ?? 9999) || a.titre.localeCompare(b.titre, 'fr', { numeric: true }));
    return [{ saga: true, cle, base: baseDe(e), proprietaireId: e.proprietaireId, films, representant: films.find((f) => f.aAffiche) ?? films[0]! }];
  });
}

export const urlSerie = (s: { titre: string; proprietaireId: number }): string =>
  `/galerie/serie?t=${encodeURIComponent(s.titre)}&p=${s.proprietaireId}`;

/** Numéros d'épisodes absents d'une saison (de 1 au plus grand numéro possédé) : `{ 1: [3, 5] }`. */
export function episodesManquants(episodes: Film[]): Map<number, number[]> {
  const parSaison = new Map<number, Set<number>>();
  for (const f of episodes) {
    if (f.saison == null || f.episode == null) continue;
    (parSaison.get(f.saison) ?? parSaison.set(f.saison, new Set()).get(f.saison)!).add(f.episode);
  }
  const r = new Map<number, number[]>();
  for (const [saison, ens] of parSaison) {
    const max = Math.max(...ens);
    const trous: number[] = [];
    for (let n = 1; n < max; n++) if (!ens.has(n)) trous.push(n);
    if (trous.length) r.set(saison, trous);
  }
  return r;
}

export const codeSaisonEpisode = (saison: number, episode: number): string =>
  `S${String(saison).padStart(2, '0')}E${String(episode).padStart(2, '0')}`;
