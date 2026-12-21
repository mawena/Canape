// Types du téléchargement de films par torrent (contrat : docs/CONCEPTION.md, « Torrents »).
import type { Visibilite } from './films.ts';

/**
 * - `metadonnees` : on récupère la liste des fichiers du torrent (lien magnet) ;
 * - `telechargement` : les fichiers choisis se téléchargent ;
 * - `pause` : arrêté par son propriétaire ;
 * - `import` : téléchargement fini, les films sont créés dans la galerie ;
 * - `termine` : les films sont dans la galerie (`filmIds`) ;
 * - `erreur` : voir `erreur` (pas de vidéo, quota dépassé, torrent illisible…) ;
 * - `annule` : retiré par son propriétaire (les données partielles sont effacées).
 */
/** Moteur de téléchargement. */
export type MoteurTorrent = 'transmission' | 'webtorrent';

export type EtatTorrent = 'metadonnees' | 'telechargement' | 'pause' | 'import' | 'termine' | 'erreur' | 'annule';

export interface FichierTorrent {
  /** Index du fichier dans le torrent. */
  index: number;
  /** Chemin dans le torrent (`Dossier/Film.mkv`). */
  chemin: string;
  taille: number;
  /** Fichier vidéo (d'après son extension) : chaque vidéo choisie devient un film. */
  video: boolean;
  /** Fichier audio (`.mp3`, `.flac`…) : chaque morceau choisi rejoint la section Musique. */
  audio?: boolean;
  /** Sous-titres `.srt`/`.vtt` : ajoutés au film de la vidéo du même dossier. */
  sousTitres: boolean;
  choisi: boolean;
}

/** Un téléchargement par torrent (ligne de `GET /api/torrents`). */
export interface Telechargement {
  id: string;
  /** Place dans la file d'attente : plus petit = plus tôt (les premiers téléchargent). */
  ordre: number;
  proprietaireId: number;
  proprietairePrenom: string;
  /** Nom du torrent, ou `null` tant que ses informations ne sont pas reçues. */
  nom: string | null;
  infoHash: string;
  etat: EtatTorrent;
  /** 0 à 1, sur les fichiers choisis. */
  progression: number;
  octetsRecus: number;
  /** Taille des fichiers choisis, `null` tant que les informations ne sont pas reçues. */
  octetsTotal: number | null;
  /** Octets par seconde reçus (0 hors téléchargement). */
  debit: number;
  /** Octets par seconde envoyés. */
  debitEnvoi: number;
  /** Nombre de pairs connectés. */
  pairs: number;
  /** Estimation du temps restant (s), `null` si inconnue. */
  resteSecondes: number | null;
  /** Vide tant que les informations du torrent ne sont pas reçues. */
  fichiers: FichierTorrent[];
  /** Films créés à la fin (`termine`). */
  filmIds: string[];
  /** Message en français si `etat === 'erreur'`. */
  erreur: string | null;
  /** Torrent privé (drapeau `private` : ni DHT ni échange de pairs, seulement ses trackers). */
  prive: boolean;
  /** Le fichier est encore partagé (après `termine`) ; « Retirer » arrête le partage, le film reste. */
  enPartage: boolean;
  /** Ratio envoyé / reçu, `null` si inconnu. */
  ratio: number | null;
  /** Sources (pairs qui ont tout) et demandeurs (pairs qui téléchargent) selon les trackers ; `null` si inconnus (moteur intégré, tracker muet). */
  sources: number | null;
  demandeurs: number | null;
  /** Dernière réponse des trackers quand elle explique un problème (refus, erreur), en clair ; sinon `null`. */
  messageTracker: string | null;
  /** Moteur qui télécharge : Transmission sur le serveur, ou WebTorrent intégré (secours). */
  moteur: MoteurTorrent;
  /** Partage prévu ou appliqué aux films de ce téléchargement. */
  visibilite: Visibilite;
  partages: number[];
  creeLe: string;
  termineLe: string | null;
}

/** `GET /api/torrents` */
export interface ListeTelechargements {
  /** Les torrents sont activés sur ce serveur (`CANAPE_TORRENTS`) et l'utilisateur a le droit d'en ajouter. */
  peutAjouter: boolean;
  /** Les siens ; l'admin voit ceux de tout le monde. Les plus récents d'abord. */
  telechargements: Telechargement[];
}

/** `POST /api/torrents` en JSON (ou multipart avec un fichier `.torrent`). */
export interface CorpsAjoutTorrent {
  magnet?: string;
  /** Adresse http(s) d'un fichier .torrent que le serveur télécharge. */
  lien?: string;
  /** Qui verra les films obtenus (par défaut : personne d'autre). */
  visibilite?: Visibilite;
  partages?: number[];
}

/** `PATCH /api/torrents/:id` */
/** Déplacement d'un torrent dans la file d'attente (`POST /api/torrents/:id/deplacer`). */
export interface CorpsDeplacerTorrent {
  sens: 'haut' | 'bas' | 'debut' | 'fin';
}

export interface CorpsModifTorrent {
  /** Index des fichiers à télécharger (au moins une vidéo). */
  fichiers?: number[];
  /** `true` met en pause, `false` reprend. */
  pause?: boolean;
  /** Change qui verra les films (déjà créés ou à venir). */
  visibilite?: Visibilite;
  partages?: number[];
}

/** Taille maximale d'un fichier `.torrent` envoyé. */
export const TAILLE_MAX_FICHIER_TORRENT = 1024 * 1024;
/** Rafraîchissement conseillé de la liste côté client pendant un téléchargement (ms). */
export const INTERVALLE_SUIVI_TORRENTS = 2000;

// ----- Recherche de torrents (phase 33) -----

/** Source publique interrogée : The Pirate Bay (APIBay) ou EZTV (séries). */
export type SourceRecherche = 'apibay' | 'eztv' | 'torznab';

/** Langue devinée dans le nom d'un torrent : simple tri, sans garantie. */
export type LangueRecherche = 'vf' | 'vostfr' | 'multi' | 'inconnue';

/** Un torrent trouvé. `magnet` est déjà prêt pour `POST /api/torrents`. */
export interface ResultatRecherche {
  id: string;
  source: SourceRecherche;
  /** Nom de l'indexeur d'origine (« C411 », « Torrent9 »…) quand la source en regroupe plusieurs. */
  indexeur?: string | null;
  nom: string;
  /** Taille en octets (0 si la source ne la donne pas). */
  taille: number;
  seeders: number;
  leechers: number;
  date: string | null;
  catégorie: string;
  langue: LangueRecherche;
  magnet: string;
  /** Identifiant IMDb sans `tt` (`null` si absent). */
  imdb: string | null;
  /** Libellé fin de la version (« MULTI VFF », « VFQ », « VOSTFR », « TRUEFRENCH »…), `null` si inconnue. */
  versionLangue: string | null;
  /** Titre nettoyé (sans année, saison/épisode ni étiquettes techniques ; points remplacés par des espaces). */
  titre: string;
  annee: number | null;
  saison: number | null;
  episode: number | null;
  /** Clé de regroupement stable : titre sans accents en minuscules + année (+ `s01` pour une série ; `collection` pour un coffret). */
  cleTitre: string;
  resolution: '2160p' | '1080p' | '720p' | '576p' | '480p' | null;
  /** WEB-DL, WEBRip, BluRay, REMUX, HDLight, 4KLight, DVDRip, HDTV, CAM… */
  sourceVideo: string | null;
  /** x265, x264, H.265, H.264, AV1, HEVC… */
  codec: string | null;
  /** DV, HDR10+, HDR10, HDR, SDR… (combinaisons jointes par « · »). */
  hdr: string | null;
  /** TrueHD Atmos 7.1, EAC3 Atmos 5.1, DTS-HD MA, DDP5.1, AAC… */
  audio: string | null;
  /** Groupe de release (après le dernier `-`). */
  equipe: string | null;
  /** Affiche servie par Canapé (`/api/recherche/affiche?titre=…&annee=…&type=film|serie`), jamais une URL externe. */
  image: string | null;
  /** Raison donnée par l'IA (seulement en mode IA). */
  raison?: string;
}

/** `GET /api/recherche` : champ libre et filtres. */
export interface CorpusRecherche {
  q: string;
  /** `0` : tout ; `1` : français seulement (VF, VOSTFR, MULTI). */
  fr?: boolean;
  /** `film` ou `serie` : catégorie visée (facultative). */
  type?: 'film' | 'serie';
  /** Mode IA : comprendre la phrase et classer. */
  ia?: boolean;
  /** Version demandée en mode IA : `vf`, `vostfr`, `peu-importe`. */
  version?: 'vf' | 'vostfr' | 'peu-importe';
}

/** `GET /api/recherche` : résultats et, en mode IA, ce que le modèle a compris. */
export interface ReponseRecherche {
  resultats: ResultatRecherche[];
  sources: Array<{ nom: SourceRecherche; libelle: string }>;
  /** Sources qui n'ont pas répondu (nom lisible). */
  enPanne: string[];
  /** Mode IA disponible sur ce serveur. */
  iaActive: boolean;
  /** En mode IA : interprétation, classement et bilan du modèle. */
  comprehension?: string;
  requetes?: string[];
  doute?: string | null;
  bilan?: string;
  /** Phrase d'erreur de l'IA, sans bloquer la recherche normale. */
  erreurIa?: string;
}
