// Préparation : conversion complète en MP4 lisible partout, une à la fois, à basse priorité.
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { availableParallelism, loadavg } from 'node:os';
import path from 'node:path';
import { AUDIO_SANS, type Analyse, type Preparation } from '@canape/partage';
import { maintenantIso } from '../../commun/identifiants.ts';
import type { FilmService } from '../../commun/services.ts';
import type { Config } from '../../config.ts';
import { transaction, type Base } from '../../db/index.ts';
import { analyserFichier } from '../mediatheque/analyse.ts';
import { argsComplet, NOM_COMPLET, reprendreAnalyse } from './complet.ts';
import { argsPreparation, dimensionsCible } from './commandes.ts';
import type { GestionnaireConversions } from './conversions.ts';
import { choisirPiste } from './plan.ts';
import { Processus } from './processus.ts';
import type { GestionnaireQualites } from './qualites.ts';

interface Ligne {
  film_id: string;
  piste_audio: number;
  etat: Preparation['etat'];
  progression: number;
  fichier: string | null;
  taille: number | null;
  cree_le: string;
  termine_le: string | null;
  erreur: string | null;
}

export function versPreparation(l: Ligne): Preparation {
  return {
    filmId: l.film_id, pisteAudio: l.piste_audio, etat: l.etat, progression: l.progression, taille: l.taille,
    creeLe: l.cree_le, termineLe: l.termine_le, erreur: l.erreur,
  };
}

const nomAudio = (a: number) => (a < 0 ? AUDIO_SANS : String(a));
// Charge (par cœur, `CANAPE_QUALITES_CHARGE`) au-delà de laquelle une préparation non demandée à la main
// attend ; au-delà de PATIENCE_MS elle passe outre : une file qui n'avance jamais est pire.
const PATIENCE_MS = 10 * 60 * 1000;
// Une pause, ou un tampon large, espacent les requêtes d'un lecteur : large marge avant de toucher au fichier.
const REPOS_APRES_LECTURE_MS = 30 * 60 * 1000;

export class GestionnairePreparations {
  private readonly db: Base;
  private readonly config: Config;
  private readonly conversions: GestionnaireConversions;
  private readonly film: (id: string) => FilmService | null;
  private readonly journal: { info: (m: string) => void; warn: (m: string) => void };
  private minuteur: NodeJS.Timeout | null = null;
  private courante: { filmId: string; audio: number; proc: Processus; sortie: string } | null = null;
  private manuelles = new Set<string>();
  private ferme = false;
  /** Remplacement d'un original en cours (un seul à la fois). */
  private remplacement: Promise<void> | null = null;
  /** Films dont le fichier complet n'a pas pu être fait : pas de nouvel essai avant un redémarrage. */
  private refuses = new Set<string>();
  /** Dernière lecture de chaque film : son fichier ne change pas pendant qu'on le regarde. */
  private lus = new Map<string, number>();

  constructor(
    db: Base, config: Config, conversions: GestionnaireConversions, film: (id: string) => FilmService | null,
    journal: { info: (m: string) => void; warn: (m: string) => void },
  ) {
    this.db = db;
    this.config = config;
    this.conversions = conversions;
    this.film = film;
    this.journal = journal;
  }

  /** Versions allégées, branchées par le module après construction (le même gestionnaire les tient). */
  qualites: GestionnaireQualites | null = null;

  noterLecture(filmId: string): void {
    this.lus.set(filmId, Date.now());
  }

  /** Reprise propre : ce qui était en cours au dernier arrêt repart de zéro. */
  demarrer(): void {
    this.db.prepare("UPDATE preparations SET etat = 'attente', progression = 0 WHERE etat = 'encours'").run();
    if (this.minuteur) clearInterval(this.minuteur);
    this.minuteur = setInterval(() => this.tic(), 1000);
    this.minuteur.unref();
  }

  async arreterTout(): Promise<void> {
    this.ferme = true;
    if (this.minuteur) clearInterval(this.minuteur);
    await Processus.arreterTous();
    await this.remplacement;
  }

  lignes(filmId?: string): Preparation[] {
    const r = filmId
      ? this.db.prepare('SELECT * FROM preparations WHERE film_id = ? ORDER BY piste_audio').all(filmId)
      : this.db.prepare('SELECT * FROM preparations ORDER BY cree_le').all();
    return (r as unknown as Ligne[]).map(versPreparation);
  }

  ligne(filmId: string, audio: number): Preparation | null {
    const l = this.db.prepare('SELECT * FROM preparations WHERE film_id = ? AND piste_audio = ?').get(filmId, audio) as Ligne | undefined;
    return l ? versPreparation(l) : null;
  }

  /** Chemin absolu de la version préparée si elle est prête. */
  cheminPrepare(filmId: string, audio: number): string | null {
    const l = this.db.prepare("SELECT fichier FROM preparations WHERE film_id = ? AND piste_audio = ? AND etat = 'prete'").get(filmId, audio) as
      | { fichier: string | null } | undefined;
    if (!l?.fichier) return null;
    const p = path.join(this.config.films, l.fichier);
    return existsSync(p) ? p : null;
  }

  /** Met en file (ou remet en file après une erreur). `manuelle` : demandée par une personne (pas d'attente de calme). */
  mettreEnFile(filmId: string, audio: number, manuelle: boolean): Preparation {
    const existante = this.ligne(filmId, audio);
    if (existante && existante.etat !== 'erreur') return existante;
    if (manuelle) this.manuelles.add(`${filmId}:${audio}`);
    this.db.prepare(
      `INSERT INTO preparations (film_id, piste_audio, etat, progression, cree_le) VALUES (?, ?, 'attente', 0, ?)
       ON CONFLICT (film_id, piste_audio) DO UPDATE SET etat = 'attente', progression = 0, erreur = NULL, cree_le = excluded.cree_le`,
    ).run(filmId, audio, maintenantIso());
    return this.ligne(filmId, audio) as Preparation;
  }

  /** Annule et supprime une préparation (en cours, en file ou prête). */
  async retirer(filmId: string, audio: number): Promise<void> {
    if (this.courante && this.courante.filmId === filmId && this.courante.audio === audio) {
      const c = this.courante;
      this.courante = null;
      await c.proc.arreter();
      rmSync(c.sortie, { force: true });
    }
    this.db.prepare('DELETE FROM preparations WHERE film_id = ? AND piste_audio = ?').run(filmId, audio);
    this.manuelles.delete(`${filmId}:${audio}`);
    await this.qualites?.oublier(filmId, audio);
    rmSync(path.join(this.config.films, filmId, 'preparations', `${nomAudio(audio)}.mp4`), { force: true });
  }

  /** Film supprimé : arrête la préparation en cours et efface les fichiers (les lignes partent avec le film). */
  async surFilmSupprime(filmId: string): Promise<void> {
    if (this.courante?.filmId === filmId) {
      const c = this.courante;
      this.courante = null;
      await c.proc.arreter();
    }
    await this.qualites?.oublier(filmId);
    rmSync(path.join(this.config.films, filmId, 'preparations'), { recursive: true, force: true });
  }

  /** Octets occupés par les versions préparées. */
  octets(): number {
    const r = this.db.prepare('SELECT COALESCE(SUM(taille), 0) AS t FROM preparations').get() as { t: number };
    return r.t;
  }

  private tic(): void {
    if (this.ferme) return;
    const occupe = this.conversions.actives() > 0;
    const c = this.courante;
    if (c) {
      if (occupe && !c.proc.suspendu) c.proc.suspendre();
      else if (!occupe && c.proc.suspendu) c.proc.reprendre();
      return;
    }
    if (occupe || this.remplacement) return;
    const suivante = this.db.prepare("SELECT * FROM preparations WHERE etat = 'attente' ORDER BY cree_le, piste_audio LIMIT 1").get() as Ligne | undefined;
    if (!suivante) return this.remplacerSuivant();
    const manuelle = this.manuelles.has(`${suivante.film_id}:${suivante.piste_audio}`);
    const patiente = Date.now() - Date.parse(suivante.cree_le) > PATIENCE_MS;
    if (!manuelle && !patiente && loadavg()[0]! / availableParallelism() > this.config.qualitesCharge) return;
    this.demarrerUne(suivante);
  }

  /** Film dont la préparation est prête et dont l'original peut partir (jamais pendant un partage). */
  private remplacerSuivant(): void {
    const reglage = this.config.remplacerOriginaux;
    if (reglage === 'non') return;
    const lignes = this.db.prepare("SELECT DISTINCT film_id FROM preparations WHERE etat = 'prete' ORDER BY film_id").all() as Array<{ film_id: string }>;
    for (const { film_id: id } of lignes) {
      if ((reglage !== 'oui' && id !== reglage) || this.refuses.has(id)) continue;
      if (Date.now() - (this.lus.get(id) ?? 0) < REPOS_APRES_LECTURE_MS) continue;
      const film = this.film(id);
      // `..` : le fichier est encore dans le dossier d'un torrent, donc partagé.
      if (!film || film.etat !== 'pret' || !film.analyse?.video || film.fichier.startsWith('..')) continue;
      if (path.posix.basename(film.fichier) === NOM_COMPLET) continue;
      const piste = choisirPiste(film.analyse, null);
      const prepare = this.cheminPrepare(id, piste?.index ?? -1);
      if (!prepare) continue;
      this.remplacement = this.remplacer(id, prepare, film.cheminAbsolu, film.analyse, piste?.index ?? -1, reglage !== 'oui')
        .catch((e) => {
          this.refuses.add(id);
          this.journal.warn(`lecture : original de ${id} gardé : ${(e as Error).message}`);
        })
        .finally(() => { this.remplacement = null; });
      return;
    }
  }

  /** Fabrique le fichier complet, le vérifie, le désigne comme film, puis efface l'original (gardé en mode essai). */
  private async remplacer(id: string, prepare: string, original: string, analyse: Analyse, ancien: number, essai: boolean): Promise<void> {
    const rel = `${id}/${NOM_COMPLET}`;
    const finale = path.join(this.config.films, rel);
    const sortie = `${finale}.partiel.mp4`;
    mkdirSync(path.dirname(finale), { recursive: true });
    const proc = new Processus('ffmpeg', argsComplet(prepare, original, analyse, sortie), { nice: 19 });
    this.courante = { filmId: id, audio: ancien, proc, sortie };
    try {
      const fin = await proc.fini;
      if (fin.arretVoulu) return;
      if (fin.code !== 0) throw new Error(fin.erreur.split('\n').slice(-1)[0] || `code ${fin.code}`);
      const nouvelle = reprendreAnalyse(analyse, await analyserFichier(sortie, { nice: 19 }));
      if (!nouvelle) throw new Error('le fichier complet ne correspond pas à l’original');
      // Le film a pu être supprimé pendant la conversion ; regardé entre-temps, il sera repris plus tard.
      if (!this.film(id) || Date.now() - (this.lus.get(id) ?? 0) < REPOS_APRES_LECTURE_MS) return;
      renameSync(sortie, finale);
      const index = nouvelle.audio[0]?.index ?? -1;
      transaction(this.db, () => {
        const taille = statSync(finale).size;
        this.db.prepare('UPDATE films SET fichier = ?, taille = ?, analyse = ?, duree = ? WHERE id = ?')
          .run(rel, taille, JSON.stringify(nouvelle), nouvelle.duree, id);
        this.db.prepare('DELETE FROM preparations WHERE film_id = ? AND piste_audio <> ?').run(id, ancien);
        this.db.prepare('DELETE FROM preparations_qualites WHERE film_id = ? AND piste_audio <> ?').run(id, ancien);
        this.db.prepare('UPDATE preparations SET piste_audio = ?, fichier = ?, taille = ? WHERE film_id = ?').run(index, rel, taille, id);
        this.db.prepare('UPDATE preparations_qualites SET piste_audio = ? WHERE film_id = ?').run(index, id);
      });
      // Les extraits en cache portent les numéros de piste de l'ancien fichier.
      rmSync(path.join(this.config.cache, id), { recursive: true, force: true });
      this.nettoyerPreparations(id);
      if (!essai) rmSync(original, { force: true });
      this.journal.info(`lecture : ${id} tient maintenant en un seul fichier complet${essai ? ' (essai : original gardé)' : ''}`);
    } finally {
      if (this.courante?.proc === proc) this.courante = null;
      rmSync(sortie, { force: true });
    }
  }

  /** Ne garde dans `preparations/` que les fichiers encore désignés en base (les versions allégées). */
  private nettoyerPreparations(id: string): void {
    const gardes = new Set((this.db.prepare('SELECT fichier FROM preparations_qualites WHERE film_id = ? AND fichier IS NOT NULL').all(id) as Array<{ fichier: string }>)
      .map((l) => path.join(this.config.films, l.fichier)));
    const dossier = path.join(this.config.films, id, 'preparations');
    if (!existsSync(dossier)) return;
    for (const nom of readdirSync(dossier)) if (!gardes.has(path.join(dossier, nom))) rmSync(path.join(dossier, nom), { recursive: true, force: true });
  }

  private erreur(l: Ligne, message: string): void {
    this.db.prepare("UPDATE preparations SET etat = 'erreur', erreur = ? WHERE film_id = ? AND piste_audio = ?").run(message, l.film_id, l.piste_audio);
  }

  private demarrerUne(l: Ligne): void {
    const film = this.film(l.film_id);
    const analyse = film?.analyse;
    if (!film || !analyse?.video) return this.erreur(l, "Ce film n'est pas prêt.");
    const piste = l.piste_audio < 0 ? null : analyse.audio.find((a) => a.index === l.piste_audio) ?? null;
    if (l.piste_audio >= 0 && !piste) return this.erreur(l, "Cette piste audio n'existe pas.");
    const dossier = path.join(this.config.films, l.film_id, 'preparations');
    mkdirSync(dossier, { recursive: true });
    const finale = path.join(dossier, `${nomAudio(l.piste_audio)}.mp4`);
    const sortie = `${finale}.partiel.mp4`;
    const v = analyse.video;
    const copie = v.codec === 'h264' && !v.hdr && v.profondeurBits <= 8 && v.largeur <= 2048 && v.hauteur <= 1088;
    const args = argsPreparation({
      entree: film.cheminAbsolu, sortie, videoIndex: v.index, audioIndex: piste?.index ?? null, video: v, copieVideo: copie,
      fils: this.config.transcodageFils,
    });
    const lastMaj = { t: 0 };
    const proc = new Processus('ffmpeg', args, {
      nice: 19,
      surProgression: (p) => {
        const maintenant = Date.now();
        if (maintenant - lastMaj.t < 1000) return;
        lastMaj.t = maintenant;
        const prog = Math.min(0.99, p.seconde / Math.max(1, analyse.duree));
        this.db.prepare('UPDATE preparations SET progression = ? WHERE film_id = ? AND piste_audio = ?').run(prog, l.film_id, l.piste_audio);
      },
    });
    this.courante = { filmId: l.film_id, audio: l.piste_audio, proc, sortie };
    this.db.prepare("UPDATE preparations SET etat = 'encours', progression = 0, erreur = NULL WHERE film_id = ? AND piste_audio = ?").run(l.film_id, l.piste_audio);
    this.journal.info(`lecture : préparation de ${l.film_id} (piste ${l.piste_audio}) démarrée`);
    void proc.fini.then((fin) => {
      if (this.courante?.proc === proc) this.courante = null;
      if (fin.arretVoulu) {
        rmSync(sortie, { force: true });
        return;
      }
      if (fin.code === 0 && existsSync(sortie)) {
        renameSync(sortie, finale);
        const rel = path.relative(this.config.films, finale);
        this.db.prepare(
          "UPDATE preparations SET etat = 'prete', progression = 1, fichier = ?, taille = ?, termine_le = ?, erreur = NULL WHERE film_id = ? AND piste_audio = ?",
        ).run(rel, statSync(finale).size, maintenantIso(), l.film_id, l.piste_audio);
        this.manuelles.delete(`${l.film_id}:${l.piste_audio}`);
        this.journal.info(`lecture : préparation de ${l.film_id} terminée`);
        this.qualites?.proposer(l.film_id, l.piste_audio, dimensionsCible(v.largeur, v.hauteur).hauteur, true);
      } else {
        rmSync(sortie, { force: true });
        this.erreur(l, `La préparation a échoué : ${fin.erreur.split('\n').slice(-1)[0] || `code ${fin.code}`}`);
        this.journal.warn(`lecture : préparation de ${l.film_id} en échec : ${fin.erreur}`);
      }
    });
  }
}
