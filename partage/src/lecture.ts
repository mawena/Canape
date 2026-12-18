// Types du module lecture (contrat : docs/CONCEPTION.md, « Lecture » et « Lecture universelle »).

export type ModeLecture = 'direct' | 'hls';

export interface PisteAudioPlan {
  index: number;
  langue: string | null;
  libelle: string;
  canaux: number;
  parDefaut: boolean;
}

export interface SousTitresPlan {
  /** `p<index>` piste intégrée, `e<id>` externe. */
  cle: string;
  langue: string | null;
  /** Libellé affichable : langue, « forcés », « SDH ». */
  libelle: string;
  force: boolean;
  sdh: boolean;
  url: string;
}

export type EtatPreparation = 'attente' | 'encours' | 'prete' | 'erreur';

/** Versions allégées, tirées d'une version préparée, du plus léger au plus lourd. */
export const QUALITES = ['480p', '720p', '1080p'] as const;
export type Qualite = (typeof QUALITES)[number];

/** Hauteur visée par chaque qualité ; la largeur suit les proportions du film. */
export const HAUTEURS_QUALITE: Record<Qualite, number> = { '480p': 480, '720p': 720, '1080p': 1080 };

/** Version allégée d'un film, une par qualité. `url` n'est renseignée que si elle est prête. */
export interface QualitePreparee {
  qualite: Qualite;
  etat: EtatPreparation;
  progression: number;
  taille: number | null;
  url: string | null;
}

/** Qualité choisie par le spectateur : une qualité précise, `originale` (la version complète) ou `auto` (selon la connexion). */
export type ChoixQualite = Qualite | 'auto' | 'originale';

/** Qualités allégées disponibles pour une préparation : celles strictement plus basses que la version préparée. */
export function qualitesPour(hauteurPreparee: number): Qualite[] {
  return QUALITES.filter((q) => HAUTEURS_QUALITE[q] < hauteurPreparee);
}

export interface ResumePreparation {
  etat: EtatPreparation;
  progression: number;
}

/** `GET /api/films/:id/lecture?audio=<index>` */
export interface PlanDeLecture {
  mode: ModeLecture;
  url: string;
  duree: number;
  pistesAudio: PisteAudioPlan[];
  sousTitres: SousTitresPlan[];
  /** Pourquoi ce mode, en français (« Conversion du son seul », « Vidéo HEVC convertie »…). */
  raison: string;
  preparation: ResumePreparation | null;
  /** Versions allégées de la version préparée, du plus léger au plus lourd (vide si le film se lit autrement). */
  qualites: QualitePreparee[];
  /** Ajout : sous-titres image (PGS, VobSub) que le navigateur ne sait pas afficher. */
  sousTitresImage?: SousTitresIgnores[];
  /** Ajout : la version complète (préparée, sinon celle lue telle quelle) et sa hauteur, pour le choix de la qualité. */
  originale?: { url: string; hauteur: number };
}

/** Piste de sous-titres exclue du plan (image : non affichable). */
export interface SousTitresIgnores {
  langue: string | null;
  libelle: string;
}

/** Valeur de `:audio` dans les adresses `/media/:id/hls/:audio/…` quand le film n'a aucune piste audio. */
export const AUDIO_SANS = 'sans';

/** Ligne de `GET /api/films/:id/preparations`. */
export interface Preparation {
  filmId: string;
  pisteAudio: number;
  etat: EtatPreparation;
  progression: number;
  taille: number | null;
  creeLe: string;
  termineLe: string | null;
  erreur: string | null;
  /** Ajout : titre du film (renseigné dans `GET /api/admin/lecture`). */
  titre?: string;
}

/** `GET /api/admin/lecture` */
export interface EtatLectureAdmin {
  conversionsALaVolee: Array<{
    filmId: string;
    titre: string;
    pisteAudio: number;
    spectateurs: number;
    vitesse: number | null;
    /** Ajouts : `copie` (son seul) ou `conversion` (image), préréglage x264 en cours. */
    mode?: 'copie' | 'conversion';
    preset?: string;
  }>;
  preparations: Preparation[];
  /** Ajout : versions allégées (480p, 720p, 1080p) en file ou en cours. */
  qualites: Array<QualitePreparee & { filmId: string; pisteAudio: number; titre: string; erreur: string | null }>;
  charge: { cpu1min: number; coeurs: number };
  cache: { octets: number; max: number };
}

export const DUREE_SEGMENT_HLS = 6;

/** Passage repéré dans un film (d'après les chapitres du fichier) : générique de début, générique de fin ou résumé. */
export type TypeSegment = 'opening' | 'ending' | 'resume';
export interface Segment {
  type: TypeSegment;
  /** Secondes. */
  debut: number;
  fin: number;
}
