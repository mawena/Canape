// Sagas manuelles côté interface : arbre, films d'une saga et de ses sous-sagas, chemin, choix d'un parent.
import type { Film, SagaManuelle } from '@canape/partage';

export const urlSagaManuelle = (id: string): string => `/galerie/sagas?id=${encodeURIComponent(id)}`;

/** Saga de chaque film (`film → saga`), pour masquer dans la galerie les films rangés dans une saga. */
export function sagaDeChaqueFilm(sagas: readonly SagaManuelle[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const s of sagas) for (const f of s.filmIds) m.set(f, s.id);
  return m;
}

export const sousSagas = (sagas: readonly SagaManuelle[], id: string | null): SagaManuelle[] => sagas.filter((s) => s.parentId === id);

/** La saga et toutes ses sous-sagas, à tous les niveaux. */
export function descendantes(sagas: readonly SagaManuelle[], id: string): SagaManuelle[] {
  const r: SagaManuelle[] = [];
  const pile = [id];
  while (pile.length) {
    const courant = pile.pop()!;
    for (const s of sagas) if (s.parentId === courant && !r.includes(s)) { r.push(s); pile.push(s.id); }
  }
  return r;
}

/** Identifiants de tous les films de la saga et de ses sous-sagas. */
export function idsFilmsSaga(sagas: readonly SagaManuelle[], id: string): string[] {
  const racine = sagas.find((s) => s.id === id);
  return [...new Set([...(racine?.filmIds ?? []), ...descendantes(sagas, id).flatMap((s) => s.filmIds)])];
}

/** De la racine jusqu'à la saga (comprise). */
export function chemin(sagas: readonly SagaManuelle[], id: string): SagaManuelle[] {
  const r: SagaManuelle[] = [];
  for (let c = sagas.find((s) => s.id === id); c && r.length < 20; c = c.parentId ? sagas.find((s) => s.id === c!.parentId) : undefined) r.unshift(c);
  return r;
}

/** Sagas dans l'ordre d'un arbre (parents avant enfants), avec leur profondeur, sans `sauf` ni ses sous-sagas. */
export function arbre(sagas: readonly SagaManuelle[], sauf: string | null = null): Array<{ saga: SagaManuelle; niveau: number }> {
  const exclues = new Set(sauf ? [sauf, ...descendantes(sagas, sauf).map((s) => s.id)] : []);
  const r: Array<{ saga: SagaManuelle; niveau: number }> = [];
  const aller = (parent: string | null, niveau: number): void => {
    for (const s of sousSagas(sagas, parent)) if (!exclues.has(s.id)) { r.push({ saga: s, niveau }); aller(s.id, niveau + 1); }
  };
  aller(null, 0);
  return r;
}

/** Film qui sert d'affiche à une saga : le premier qui en a une, dans la saga puis ses sous-sagas. */
export function representantSaga(sagas: readonly SagaManuelle[], id: string, films: readonly Film[]): Film | undefined {
  const parId = new Map(films.map((f) => [f.id, f]));
  const ordre = [id, ...descendantes(sagas, id).map((s) => s.id)];
  const candidats = ordre.flatMap((sid) => sagas.find((s) => s.id === sid)?.filmIds ?? []).flatMap((f) => parId.get(f) ?? []);
  return candidats.find((f) => f.aAffiche) ?? candidats[0];
}

/** Film de remplacement pour la carte d'une saga vide (la carte affiche alors une affiche générée avec le nom). */
export function filmVide(nom: string): Film {
  return {
    id: '', proprietaireId: 0, proprietairePrenom: '', titre: nom, annee: null, resume: null, genres: [], realisateurs: [], acteurs: [], pays: [], collectionId: null, collectionNom: null, tmdbId: null, categorie: 'film',
    artiste: null, album: null, piste: null, saison: null, episode: null, nomOrigine: '', taille: 0, duree: null, etat: 'pret', erreur: null,
    visibilite: 'prive', partages: [], aAffiche: false, aFond: false, couleur: null, versionImages: 0, modifiable: true, ajouteLe: '', nbEnvies: 0, envie: false,
  } as Film;
}
