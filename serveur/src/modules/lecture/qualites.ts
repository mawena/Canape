// Versions allégées (480p, 720p, 1080p) tirées d'une version préparée : une à la fois, à basse priorité.
// Elles ne démarrent qu'une préparation terminée et attendent qu'aucune conversion à la volée ne tourne.
import { existsSync, mkdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { availableParallelism, loadavg } from 'node:os';
import path from 'node:path';
import { AUDIO_SANS, HAUTEURS_QUALITE, QUALITES, qualitesPour, type Qualite, type QualitePreparee } from '@canape/partage';
import { maintenantIso } from '../../commun/identifiants.ts';
import type { FilmService } from '../../commun/services.ts';
import type { Config } from '../../config.ts';
import type { Base } from '../../db/index.ts';
import { argsQualite } from './commandes.ts';
import type { GestionnaireConversions } from './conversions.ts';
import { Processus } from './processus.ts';

interface Ligne {
  film_id: string;
  piste_audio: number;
  qualite: Qualite;
  etat: QualitePreparee['etat'];
  progression: number;
  fichier: string | null;
  taille: number | null;
  cree_le: string;
  termine_le: string | null;
  erreur: string | null;
}

const nomAudio = (a: number) => (a < 0 ? AUDIO_SANS : String(a));
const nomFichier = (a: number, q: Qualite) => `${nomAudio(a)}-${q}.mp4`;
/** Au-delà, une version attendue passe outre la charge : une file qui n'avance jamais est pire. */
const PATIENCE_MS = 10 * 60 * 1000;

export class GestionnaireQualites {
  private readonly db: Base;
  private readonly config: Config;
  private readonly conversions: GestionnaireConversions;
  private readonly film: (id: string) => FilmService | null;
  private readonly journal: { info: (m: string) => void; warn: (m: string) => void };
  /** Prédicat : une préparation tourne déjà (on ne lance pas deux ffmpeg lourds de front). */
  private readonly preparationEnCours: () => boolean;
  private minuteur: NodeJS.Timeout | null = null;
  private courante: { filmId: string; audio: number; qualite: Qualite; proc: Processus; sortie: string } | null = null;
  private manuelles = new Set<string>();
  private ferme = false;

  constructor(
    db: Base, config: Config, conversions: GestionnaireConversions, film: (id: string) => FilmService | null,
    preparationEnCours: () => boolean, journal: { info: (m: string) => void; warn: (m: string) => void },
  ) {
    this.db = db;
    this.config = config;
    this.conversions = conversions;
    this.film = film;
    this.preparationEnCours = preparationEnCours;
    this.journal = journal;
  }

  demarrer(): void {
    this.db.prepare("UPDATE preparations_qualites SET etat = 'attente', progression = 0 WHERE etat = 'encours'").run();
    if (this.minuteur) clearInterval(this.minuteur);
    this.minuteur = setInterval(() => this.tic(), 2000);
    this.minuteur.unref();
  }

  async arreterTout(): Promise<void> {
    this.ferme = true;
    if (this.minuteur) clearInterval(this.minuteur);
    await Processus.arreterTous();
  }

  lignes(filmId: string, audio: number): QualitePreparee[] {
    const r = this.db.prepare('SELECT * FROM preparations_qualites WHERE film_id = ? AND piste_audio = ? ORDER BY qualite').all(filmId, audio) as unknown as Ligne[];
    return r.map((l) => ({ qualite: l.qualite, etat: l.etat, progression: l.progression, taille: l.taille, url: null }));
  }

  /** Toutes les versions allégées connues (administration). */
  toutes(): Array<QualitePreparee & { filmId: string; pisteAudio: number; erreur: string | null }> {
    const r = this.db.prepare('SELECT * FROM preparations_qualites ORDER BY cree_le').all() as unknown as Ligne[];
    return r.map((l) => ({
      filmId: l.film_id, pisteAudio: l.piste_audio, qualite: l.qualite, etat: l.etat, progression: l.progression, taille: l.taille, url: null,
      erreur: l.erreur,
    }));
  }

  /** Les versions allégées attendues d'après la hauteur préparée, prêtes ou non. */
  attendues(filmId: string, audio: number, hauteurPreparee: number): QualitePreparee[] {
    const connues = new Map(this.lignes(filmId, audio).map((l) => [l.qualite, l]));
    return qualitesPour(hauteurPreparee).map((q) => connues.get(q) ?? { qualite: q, etat: 'attente' as const, progression: 0, taille: null, url: null });
  }

  /** Chemin absolu d'une version allégée prête, sinon `null`. */
  chemin(filmId: string, audio: number, q: Qualite): string | null {
    const l = this.db.prepare(
      "SELECT fichier FROM preparations_qualites WHERE film_id = ? AND piste_audio = ? AND qualite = ? AND etat = 'prete'",
    ).get(filmId, audio, q) as { fichier: string | null } | undefined;
    if (!l?.fichier) return null;
    const p = path.join(this.config.films, l.fichier);
    return existsSync(p) ? p : null;
  }

  /** Met en file toutes les versions allégées d'un film préparé (appelé à la fin d'une préparation). */
  proposer(filmId: string, audio: number, hauteurPreparee: number, manuelle: boolean): void {
    for (const q of qualitesPour(hauteurPreparee)) this.mettreEnFile(filmId, audio, q, manuelle);
  }

  /** Met en file les versions allégées jamais demandées (films préparés avant leur arrivée) ; ne relance pas les échecs. */
  completer(filmId: string, audio: number, hauteurPreparee: number): void {
    const connues = new Set(this.lignes(filmId, audio).map((l) => l.qualite));
    for (const q of qualitesPour(hauteurPreparee)) if (!connues.has(q)) this.mettreEnFile(filmId, audio, q, false);
  }

  mettreEnFile(filmId: string, audio: number, q: Qualite, manuelle: boolean): QualitePreparee {
    const existante = this.db.prepare('SELECT etat FROM preparations_qualites WHERE film_id = ? AND piste_audio = ? AND qualite = ?')
      .get(filmId, audio, q) as { etat: string } | undefined;
    if (!existante || existante.etat === 'erreur') {
      if (manuelle) this.manuelles.add(`${filmId}:${audio}:${q}`);
      this.db.prepare(
        `INSERT INTO preparations_qualites (film_id, piste_audio, qualite, etat, progression, cree_le) VALUES (?, ?, ?, 'attente', 0, ?)
         ON CONFLICT (film_id, piste_audio, qualite) DO UPDATE SET etat = 'attente', progression = 0, erreur = NULL, cree_le = excluded.cree_le`,
      ).run(filmId, audio, q, maintenantIso());
    }
    return this.lignes(filmId, audio).find((l) => l.qualite === q)!;
  }

  /** Film supprimé (sans `audio`) ou préparation retirée (avec `audio`) : arrête et efface les versions allégées. */
  async oublier(filmId: string, audio?: number): Promise<void> {
    const c = this.courante;
    if (c && c.filmId === filmId && (audio === undefined || c.audio === audio)) {
      this.courante = null;
      await c.proc.arreter();
      rmSync(c.sortie, { force: true });
    }
    if (audio === undefined) {
      this.db.prepare('DELETE FROM preparations_qualites WHERE film_id = ?').run(filmId);
      rmSync(path.join(this.config.films, filmId, 'preparations'), { recursive: true, force: true });
      return;
    }
    this.db.prepare('DELETE FROM preparations_qualites WHERE film_id = ? AND piste_audio = ?').run(filmId, audio);
    for (const q of QUALITES) rmSync(path.join(this.config.films, filmId, 'preparations', nomFichier(audio, q)), { force: true });
  }

  octets(): number {
    const r = this.db.prepare('SELECT COALESCE(SUM(taille), 0) AS t FROM preparations_qualites').get() as { t: number };
    return r.t;
  }

  private tic(): void {
    if (this.ferme) return;
    const c = this.courante;
    const occupe = this.conversions.actives() > 0 || this.preparationEnCours();
    if (c) {
      if (occupe && !c.proc.suspendu) c.proc.suspendre();
      else if (!occupe && c.proc.suspendu) c.proc.reprendre();
      return;
    }
    if (occupe) return;
    const suivante = this.db.prepare("SELECT * FROM preparations_qualites WHERE etat = 'attente' ORDER BY cree_le LIMIT 1").get() as Ligne | undefined;
    if (!suivante) return;
    const manuelle = this.manuelles.has(`${suivante.film_id}:${suivante.piste_audio}:${suivante.qualite}`);
    const patiente = Date.now() - Date.parse(suivante.cree_le) > PATIENCE_MS;
    if (!manuelle && !patiente && loadavg()[0]! / availableParallelism() > this.config.qualitesCharge) return;
    this.demarrerUne(suivante);
  }

  private erreur(l: Ligne, message: string): void {
    this.db.prepare(
      "UPDATE preparations_qualites SET etat = 'erreur', erreur = ? WHERE film_id = ? AND piste_audio = ? AND qualite = ?",
    ).run(message, l.film_id, l.piste_audio, l.qualite);
  }

  private demarrerUne(l: Ligne): void {
    const film = this.film(l.film_id);
    if (!film || !film.analyse?.video) return this.erreur(l, "Ce film n'est pas prêt.");
    const prepare = this.db.prepare("SELECT fichier FROM preparations WHERE film_id = ? AND piste_audio = ? AND etat = 'prete'")
      .get(l.film_id, l.piste_audio) as { fichier: string | null } | undefined;
    const entree = prepare?.fichier ? path.join(this.config.films, prepare.fichier) : null;
    if (!entree || !existsSync(entree)) return this.erreur(l, 'La version préparée a disparu.');
    const dossier = path.join(this.config.films, l.film_id, 'preparations');
    mkdirSync(dossier, { recursive: true });
    const finale = path.join(dossier, nomFichier(l.piste_audio, l.qualite));
    const sortie = `${finale}.partiel.mp4`;
    const args = argsQualite({
      entree, sortie, hauteur: HAUTEURS_QUALITE[l.qualite],
      copieAudio: true, audioIndex: l.piste_audio < 0 ? null : 0, fils: this.config.transcodageFils,
    });
    const lastMaj = { t: 0 };
    const proc = new Processus('ffmpeg', args, {
      nice: 19,
      surProgression: (p) => {
        const maintenant = Date.now();
        if (maintenant - lastMaj.t < 1000) return;
        lastMaj.t = maintenant;
        this.db.prepare(
          'UPDATE preparations_qualites SET progression = ? WHERE film_id = ? AND piste_audio = ? AND qualite = ?',
        ).run(Math.min(0.99, p.seconde / Math.max(1, film.analyse?.duree ?? 1)), l.film_id, l.piste_audio, l.qualite);
      },
    });
    this.courante = { filmId: l.film_id, audio: l.piste_audio, qualite: l.qualite, proc, sortie };
    this.db.prepare(
      "UPDATE preparations_qualites SET etat = 'encours', progression = 0, erreur = NULL WHERE film_id = ? AND piste_audio = ? AND qualite = ?",
    ).run(l.film_id, l.piste_audio, l.qualite);
    this.journal.info(`lecture : version ${l.qualite} de ${l.film_id} (piste ${l.piste_audio}) démarrée`);
    void proc.fini.then((fin) => {
      if (this.courante?.proc === proc) this.courante = null;
      if (fin.arretVoulu) {
        rmSync(sortie, { force: true });
        return;
      }
      if (fin.code === 0 && existsSync(sortie)) {
        renameSync(sortie, finale);
        this.db.prepare(
          "UPDATE preparations_qualites SET etat = 'prete', progression = 1, fichier = ?, taille = ?, termine_le = ?, erreur = NULL WHERE film_id = ? AND piste_audio = ? AND qualite = ?",
        ).run(path.relative(this.config.films, finale), statSync(finale).size, maintenantIso(), l.film_id, l.piste_audio, l.qualite);
        this.manuelles.delete(`${l.film_id}:${l.piste_audio}:${l.qualite}`);
        this.journal.info(`lecture : version ${l.qualite} de ${l.film_id} terminée`);
      } else {
        rmSync(sortie, { force: true });
        this.erreur(l, `La version allégée a échoué : ${fin.erreur.split('\n').slice(-1)[0] || `code ${fin.code}`}`);
        this.journal.warn(`lecture : version ${l.qualite} de ${l.film_id} en échec : ${fin.erreur}`);
      }
    });
  }
}
