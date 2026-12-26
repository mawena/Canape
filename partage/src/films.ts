// Types du module médiathèque (contrat : docs/CONCEPTION.md, « Médiathèque »).

export type EtatFilm = 'analyse' | 'pret' | 'erreur';
export type Visibilite = 'prive' | 'partage' | 'tous';
export type CategorieFilm = 'film' | 'musique';
export type VueFilms = 'miens' | 'partages' | 'tous';

/** Piste vidéo vue par ffprobe. */
export interface PisteVideoAnalysee {
  index: number;
  codec: string;
  profil: string | null;
  largeur: number;
  hauteur: number;
  /** Profondeur de couleur par composante (8, 10…). */
  profondeurBits: number;
  pixFmt: string | null;
  /** HDR (PQ / HLG / Dolby Vision) : `hdrType !== 'non'`. */
  hdr: boolean;
  /** Détail du HDR d'après `color_transfer` et les données annexes DOVI. */
  hdrType: 'non' | 'hdr10' | 'hlg' | 'dolby-vision';
  /** Profil Dolby Vision (5, 7, 8…), `null` hors Dolby Vision ou si inconnu. */
  dvProfil: number | null;
  fps: number | null;
  debit: number | null;
}

export interface PisteAudioAnalysee {
  index: number;
  codec: string;
  langue: string | null;
  titre: string | null;
  canaux: number;
  debit: number | null;
  parDefaut: boolean;
}

export interface PisteSousTitresAnalysee {
  index: number;
  codec: string;
  langue: string | null;
  titre: string | null;
  /** Piste texte (SRT, ASS, WebVTT, mov_text…) : extractible en WebVTT. Faux pour PGS, VobSub. */
  texte: boolean;
  force: boolean;
  sdh: boolean;
  parDefaut: boolean;
}

/** JSON stocké dans `films.analyse` (résultat de ffprobe, résumé). `index` = index ffprobe du flux. */
export interface Analyse {
  /** Noms de format ffprobe (« mov,mp4,m4a,3gp,3g2,mj2 », « matroska,webm »…). */
  conteneur: string;
  /** Étiquettes d'un fichier audio (titre, artiste, album, piste, année). */
  etiquettes?: { titre: string | null; artiste: string | null; album: string | null; piste: number | null; annee: number | null };
  duree: number;
  debit: number | null;
  video: PisteVideoAnalysee | null;
  audio: PisteAudioAnalysee[];
  sousTitres: PisteSousTitresAnalysee[];
}

export interface SousTitreExterne {
  id: number;
  langue: string | null;
  libelle: string;
}

/** Film tel que renvoyé par l'API (`GET /api/films`, `GET /api/films/:id`). */
export interface Film {
  id: string;
  proprietaireId: number;
  proprietairePrenom: string;
  titre: string;
  annee: number | null;
  resume: string | null;
  /** Épisode : résumé de la série (`resume` est celui de l'épisode). */
  resumeSerie?: string | null;
  genres: string[];
  realisateurs: string[];
  acteurs: string[];
  pays: string[];
  /** Collection TMDB (« Saga Harry Potter ») ; sert à regrouper les sagas. */
  collectionId: number | null;
  collectionNom: string | null;
  tmdbId: number | null;
  /** `musique` : titre (audio seul) ou clip (vidéo) de la section Musique. */
  categorie: CategorieFilm;
  artiste: string | null;
  album: string | null;
  piste: number | null;
  /** Épisode d'une série : saison et numéro (`null` pour un film). Le titre est alors celui de la série. */
  saison: number | null;
  episode: number | null;
  nomOrigine: string;
  taille: number;
  duree: number | null;
  etat: EtatFilm;
  erreur: string | null;
  visibilite: Visibilite;
  /** Identifiants des comptes avec qui le film est partagé (renseigné pour le propriétaire et l'admin). */
  partages: number[];
  aAffiche: boolean;
  aFond: boolean;
  /** Couleur dominante `#rrggbb` (lueur de l'interface), `null` si incalculable : l'interface prend la couleur lampe. */
  couleur: string | null;
  /** Change quand les images changent (pour le cache du navigateur : `?v=`). */
  versionImages: number;
  /** Analyse complète (seulement sur la fiche). */
  analyse?: Analyse | null;
  sousTitresExternes?: SousTitreExterne[];
  /** Droit de modifier, partager, supprimer. */
  modifiable: boolean;
  ajouteLe: string;
  /** Nombre de personnes qui ont envie de ce film, parmi moi et les comptes que je peux voir (phase 23). */
  nbEnvies: number;
  /** Vrai si la personne connectée a envie de ce film. */
  envie: boolean;
}

/** `PATCH /api/films/:id` */
export interface CorpsModifierFilm {
  categorie?: CategorieFilm;
  /** Saison et épisode : les deux ensemble (série), ou `null` pour les deux (film). */
  saison?: number | null;
  episode?: number | null;
  artiste?: string | null;
  album?: string | null;
  titre?: string;
  annee?: number | null;
  resume?: string | null;
  genres?: string[];
  realisateurs?: string[];
  acteurs?: string[];
  pays?: string[];
  visibilite?: Visibilite;
  partages?: number[];
}

export interface CandidatTmdb {
  tmdbId: number;
  titre: string;
  annee: number | null;
  resume: string | null;
  affiche: string | null;
}

export const EXTENSIONS_SOUS_TITRES = ['.srt', '.vtt'] as const;
export const TAILLE_MAX_SOUS_TITRES = 5 * 1024 * 1024;
/** Taille des morceaux de téléversement tus côté client. */
export const TAILLE_MORCEAU_TUS = 50 * 1024 * 1024;

// ---- Films « à voir ensemble » (phase 23) ----

/** Un film que des personnes ont envie de voir (`GET /api/envies`). */
export interface FilmAVoir {
  film: Film;
  /** Les personnes qui en ont envie, la plus ancienne envie d'abord. */
  personnes: UtilisateurEnvie[];
  /** Vrai si la personne connectée en fait partie. */
  moi: boolean;
}

export interface UtilisateurEnvie {
  id: number;
  prenom: string;
  couleur: string | null;
}

/** `PUT` et `DELETE /api/films/:id/envie` : l'état après l'appel (`nombre` : moi et les comptes que je peux voir). */
export interface EtatEnvie {
  filmId: string;
  moi: boolean;
  nombre: number;
}
