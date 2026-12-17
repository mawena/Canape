// Types des playlists (listes de films personnelles) et du suivi de lecture solo.
import type { Film } from './films.ts';

export const MAX_PLAYLISTS = 100;
export const MAX_FILMS_PLAYLIST = 200;
export const LONGUEUR_MAX_NOM_PLAYLIST = 80;

/** Une affiche de couverture (les quatre premiers films de la playlist qui en ont une). */
export interface CouverturePlaylist {
  filmId: string;
  versionImages: number;
}

/** `GET /api/playlists` : une playlist sans ses films. */
export interface PlaylistResume {
  id: string;
  nom: string;
  /** Films visibles par moi (un film supprimé ou devenu privé n'est pas compté). */
  nbFilms: number;
  /** Durée cumulée en secondes des films visibles dont la durée est connue. */
  duree: number;
  couvertures: CouverturePlaylist[];
  majLe: string;
}

/** `GET /api/playlists/:id` */
export interface Playlist {
  id: string;
  nom: string;
  majLe: string;
  films: Film[];
}

/** `POST` (nom obligatoire) et `PATCH /api/playlists/:id` : `filmIds` remplace toute la liste, dans l'ordre. */
export interface CorpsPlaylist {
  nom?: string;
  filmIds?: string[];
}

/** Où j'en suis dans un film, hors salle ou en salle (table `progression`). */
export interface Suivi {
  filmId: string;
  position: number;
  duree: number | null;
  termine: boolean;
  vuLe: string;
}

/** `PUT /api/films/:id/suivi` */
export interface CorpsSuivi {
  position: number;
  duree?: number | null;
  /** Force « vu » (true) ou « pas vu » (false) ; absent : déduit de la position (95 % de la durée). */
  termine?: boolean;
}
