// Appels de l'API médiathèque.
import type { CategorieFilm, CandidatTmdb, CorpsPlaylist, CorpsSaga, SagaManuelle, CorpsSuivi, Playlist, PlaylistResume, Suivi, CorpsModifierFilm, EtatEnvie, Film, FilmAVoir, SousTitreExterne, UtilisateurPublic, VueFilms } from '@canape/partage';
import { api } from '$lib/api/client.ts';

export type TriFilms = 'recents' | 'titre' | 'annee' | 'artiste';

export const listerFilms = (vue: VueFilms, q: string, tri: TriFilms, signal?: AbortSignal, categorie: CategorieFilm = 'film', criteres: { genre?: string; personne?: string; pays?: string } = {}) => {
  const p = new URLSearchParams({ vue, tri, categorie });
  for (const [k, v] of Object.entries(criteres)) if (v) p.set(k, v);
  if (q.trim()) p.set('q', q.trim());
  return api.get<Film[]>(`/api/films?${p}`, signal ? { signal } : undefined);
};
export const obtenirFilm = (id: string) => api.get<Film>(`/api/films/${id}`);
export const modifierFilm = (id: string, corps: CorpsModifierFilm) => api.patch<Film>(`/api/films/${id}`, corps);
export const supprimerFilm = (id: string) => api.supprimer(`/api/films/${id}`);
export const listerComptes = () => api.get<UtilisateurPublic[]>('/api/utilisateurs');
export const rechercherTmdb = (id: string, requete: string) => api.post<CandidatTmdb[]>(`/api/films/${id}/tmdb/recherche`, { requete });
export const appliquerTmdb = (id: string, tmdbId: number) => api.post<Film>(`/api/films/${id}/tmdb`, { tmdbId });
export const retirerSousTitre = (id: string, sid: number) => api.supprimer(`/api/films/${id}/sous-titres/${sid}`);
export function ajouterSousTitre(id: string, fichier: File): Promise<SousTitreExterne> {
  const f = new FormData();
  f.append('fichier', fichier);
  return api.post<SousTitreExterne>(`/api/films/${id}/sous-titres`, f);
}

/** Adresse d'une image d'un film (le `?v=` change avec les images : cache HTTP long). */
export const urlImage = (f: Pick<Film, 'id' | 'versionImages'>, quoi: 'affiche' | 'fond') => `/api/films/${f.id}/${quoi}?v=${f.versionImages}`;

// ---- Films « à voir ensemble » ----
export const listerEnvies = () => api.get<FilmAVoir[]>('/api/envies');
export const marquerEnvie = (id: string) => api.put<EtatEnvie>(`/api/films/${id}/envie`);
export const retirerEnvie = (id: string) => api.supprimer<EtatEnvie>(`/api/films/${id}/envie`);

// ---- Playlists et suivi de lecture ----
export const listerPlaylists = () => api.get<PlaylistResume[]>('/api/playlists');
export const obtenirPlaylist = (id: string) => api.get<Playlist>(`/api/playlists/${id}`);
export const creerPlaylist = (corps: CorpsPlaylist) => api.post<Playlist>('/api/playlists', corps);
export const modifierPlaylist = (id: string, corps: CorpsPlaylist) => api.patch<Playlist>(`/api/playlists/${id}`, corps);
export const supprimerPlaylist = (id: string) => api.supprimer(`/api/playlists/${id}`);
export const ajouterAPlaylist = (id: string, filmId: string) => api.post<Playlist>(`/api/playlists/${id}/films/${filmId}`);
export const playlistsDuFilm = (filmId: string) => api.get<string[]>(`/api/films/${filmId}/playlists`);
export const listerSuivi = (ids: string[]) => api.get<Suivi[]>(`/api/suivi${ids.length ? `?ids=${ids.join(',')}` : ''}`);
export const noterSuivi = (filmId: string, corps: CorpsSuivi) => api.put<Suivi>(`/api/films/${filmId}/suivi`, corps);
export const effacerSuivi = (filmId: string) => api.supprimer(`/api/films/${filmId}/suivi`);

// ---- Sagas manuelles ----
export const listerSagas = () => api.get<SagaManuelle[]>('/api/sagas');
export const creerSaga = (corps: CorpsSaga) => api.post<SagaManuelle>('/api/sagas', corps);
export const modifierSaga = (id: string, corps: CorpsSaga) => api.patch<SagaManuelle>(`/api/sagas/${id}`, corps);
export const supprimerSaga = (id: string) => api.supprimer(`/api/sagas/${id}`);
export const ajouterFilmsASaga = (id: string, filmIds: string[]) => api.post<SagaManuelle>(`/api/sagas/${id}/films`, { filmIds });
export const retirerFilmDeSaga = (id: string, filmId: string) => api.supprimer(`/api/sagas/${id}/films/${filmId}`);
