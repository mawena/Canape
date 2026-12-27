// Cœur du module : dépôt des films, droits, traitement (analyse, fiche, images), TMDB, sous-titres.
import { copyFile, link, mkdir, readdir, rename, rm, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Analyse, CategorieFilm, Film, SousTitreExterne } from '@canape/partage';
import type { FilmService, RegleAcces, ServiceMediatheque } from '../../commun/services.ts';
import type { UtilisateurConnecte } from '../../commun/auth.ts';
import { etatEnvie } from '../../commun/envies.ts';
import { idBase32, maintenantIso } from '../../commun/identifiants.ts';
import type { Config } from '../../config.ts';
import { transaction, type Base } from '../../db/index.ts';
import { comptesCiblables } from '../comptes/connus.ts';
import { analyserFichier } from './analyse.ts';
import { couleurDeImage, extraireImages, extrairePochette } from './images.ts';
import { ErreurHttp } from '../../commun/erreurs.ts';
import { analyserNomFichier, extensionAudioPlausible, extensionDe, titreMusique } from './noms.ts';
import { deviner, versVtt } from './sous-titres.ts';
import { Tmdb } from './tmdb.ts';
import { MusicBrainz } from './musicbrainz.ts';
import { decouperTitre, Itunes } from './clips.ts';
import { version } from '../../commun/version.ts';

export interface Journal {
  info: (...a: unknown[]) => void;
  warn: (...a: unknown[]) => void;
  error: (...a: unknown[]) => void;
}

export interface LigneFilm {
  id: string; proprietaire_id: number; titre: string; annee: number | null; resume: string | null; genres: string | null; realisateurs: string | null; acteurs: string | null; pays: string | null; collection_id: number | null; collection_nom: string | null;
  tmdb_id: number | null; fichier: string; nom_origine: string; taille: number; duree: number | null; analyse: string | null;
  affiche: string | null; fond: string | null; etat: 'analyse' | 'pret' | 'erreur'; erreur: string | null;
  visibilite: 'prive' | 'partage' | 'tous'; ajoute_le: string; couleur: string | null; images_version: number; segments: string | null;
  saison: number | null; episode: number | null;
  resume_serie: string | null;
  categorie: CategorieFilm; artiste: string | null; album: string | null; piste: number | null;
}

/** Déplace un fichier (copie puis suppression si les dossiers sont sur des disques différents). */
export async function deplacer(source: string, cible: string): Promise<void> {
  try {
    await rename(source, cible);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'EXDEV') throw e;
    await copyFile(source, cible);
    await unlink(source);
  }
}

/**
 * Lien physique de `source` vers `cible` (le film et le torrent partagé sont le même fichier, sans place en plus) ;
 * copie en repli (autre disque, droits insuffisants, système de fichiers sans liens), avec une explication claire.
 */
export async function lierOuCopier(source: string, cible: string, journal: Journal): Promise<'lien' | 'copie'> {
  try {
    await link(source, cible);
    return 'lien';
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code ?? '';
    const raisons: Record<string, string> = {
      EXDEV: 'le dossier des téléchargements et celui des films sont sur deux disques différents',
      EPERM: "Canapé n'a pas les droits de lecture et d'écriture sur le fichier téléchargé (Transmission doit tourner avec l'umask 2, dans le groupe canape ; fs.protected_hardlinks=1)",
      EACCES: "Canapé n'a pas les droits de lecture et d'écriture sur le fichier téléchargé (Transmission doit tourner avec l'umask 2, dans le groupe canape ; fs.protected_hardlinks=1)",
      EMLINK: 'trop de liens sur ce fichier', ENOTSUP: 'ce système de fichiers ne sait pas faire de lien physique', EOPNOTSUPP: 'ce système de fichiers ne sait pas faire de lien physique',
    };
    if (!(code in raisons)) throw e;
    journal.warn({ code }, `lien physique impossible (${raisons[code]}) : le film est copié, il prend donc de la place en plus tant que le torrent est gardé`);
    await copyFile(source, cible);
    return 'copie';
  }
}

export class Mediatheque implements ServiceMediatheque {
  readonly db: Base;
  readonly config: Config;
  readonly journal: Journal;
  readonly tmdb: Tmdb;
  private readonly musicbrainz: MusicBrainz;
  private readonly itunes: Itunes;
  private regles: RegleAcces[] = [];
  private abonnesPret: Array<(id: string) => void> = [];
  private abonnesSupprime: Array<(id: string) => void> = [];
  private file: Promise<unknown> = Promise.resolve();
  private enCours = new Set<string>();

  constructor(db: Base, config: Config, journal: Journal) {
    this.db = db;
    this.config = config;
    this.journal = journal;
    this.tmdb = new Tmdb(config.tmdbCle);
    this.musicbrainz = new MusicBrainz(config.musicbrainz, version);
    this.itunes = new Itunes(config.musicbrainz);
  }

  // ----- Service offert aux autres modules -----

  ligne(id: string): LigneFilm | null {
    return (this.db.prepare('SELECT * FROM films WHERE id = ?').get(id) as unknown as LigneFilm | undefined) ?? null;
  }

  obtenir(filmId: string): FilmService | null {
    const l = this.ligne(filmId);
    if (!l) return null;
    return {
      id: l.id, proprietaireId: l.proprietaire_id, titre: l.titre, annee: l.annee, duree: l.duree, fichier: l.fichier,
      cheminAbsolu: path.join(this.config.films, l.fichier), visibilite: l.visibilite, etat: l.etat,
      analyse: l.analyse ? (JSON.parse(l.analyse) as Analyse) : null,
    };
  }

  peutVoir(utilisateur: UtilisateurConnecte, filmId: string): boolean {
    const l = this.ligne(filmId);
    if (!l) return false;
    if (utilisateur.role === 'admin' || l.proprietaire_id === utilisateur.id || l.visibilite === 'tous') return true;
    if (l.visibilite === 'partage') {
      const p = this.db.prepare('SELECT 1 FROM films_partages WHERE film_id = ? AND utilisateur_id = ?').get(filmId, utilisateur.id);
      if (p) return true;
    }
    return this.regles.some((r) => {
      try { return r(utilisateur, filmId); } catch { return false; }
    });
  }

  peutModifier(utilisateur: UtilisateurConnecte, filmId: string): boolean {
    const l = this.ligne(filmId);
    return !!l && (utilisateur.role === 'admin' || l.proprietaire_id === utilisateur.id);
  }

  ajouterRegleAcces(regle: RegleAcces): void { this.regles.push(regle); }
  surFilmPret(cb: (filmId: string) => void): void { this.abonnesPret.push(cb); }
  surFilmSupprime(cb: (filmId: string) => void): void { this.abonnesSupprime.push(cb); }

  private notifier(abonnes: Array<(id: string) => void>, id: string): void {
    for (const cb of abonnes) {
      try { cb(id); } catch (e) { this.journal.error({ err: e }, 'abonné de la médiathèque en erreur'); }
    }
  }

  // ----- Création -----

  /** Fiche déjà présente pour ce fichier chez ce propriétaire : même nom et même taille, ou même épisode d'une série. */
  trouverDoublon(proprietaireId: number, nomOrigine: string, taille?: number): string | null {
    const memeFichier = this.db.prepare(
      `SELECT id FROM films WHERE proprietaire_id = ? AND lower(nom_origine) = lower(?) AND (? IS NULL OR taille = ?) ORDER BY ajoute_le LIMIT 1`,
    ).get(proprietaireId, nomOrigine, taille ?? null, taille ?? null) as { id: string } | undefined;
    if (memeFichier) return memeFichier.id;
    if (extensionAudioPlausible(nomOrigine)) return null;
    const a = analyserNomFichier(nomOrigine);
    if (a.saison == null || a.episode == null) return null;
    const episode = this.db.prepare(
      `SELECT id FROM films WHERE proprietaire_id = ? AND categorie = 'film' AND saison = ? AND episode = ? AND lower(trim(titre)) = lower(trim(?)) ORDER BY ajoute_le LIMIT 1`,
    ).get(proprietaireId, a.saison, a.episode, a.titre) as { id: string } | undefined;
    return episode?.id ?? null;
  }

  /** Lève une erreur 409 si le fichier est déjà dans la galerie du propriétaire. */
  verifierPasDoublon(proprietaireId: number, nomOrigine: string, taille?: number): void {
    if (this.trouverDoublon(proprietaireId, nomOrigine, taille)) {
      throw new ErreurHttp(409, 'doublon', `« ${nomOrigine} » est déjà dans ta galerie (même fichier ou même épisode). Supprime l'ancien d'abord pour le remplacer.`);
    }
  }

  /** Groupes de fiches en double (même fichier, ou même épisode d'une série) pour l'administration. */
  listerDoublons(): Array<{ proprietaireId: number; prenom: string; motif: string; films: Array<{ id: string; titre: string; taille: number; etat: string; ajouteLe: string; vus: number }> }> {
    type L = { id: string; p: number; prenom: string; titre: string; nom: string; taille: number; etat: string; ajoute: string; saison: number | null; episode: number | null; vus: number };
    const lignes = this.db.prepare(
      `SELECT f.id, f.proprietaire_id AS p, u.prenom, f.titre, f.nom_origine AS nom, f.taille, f.etat, f.ajoute_le AS ajoute, f.saison, f.episode,
              (SELECT COUNT(*) FROM progression WHERE film_id = f.id) AS vus
       FROM films f JOIN utilisateurs u ON u.id = f.proprietaire_id WHERE f.categorie = 'film' ORDER BY f.ajoute_le`,
    ).all() as L[];
    const groupes = new Map<string, { l: L[]; motif: string }>();
    for (const l of lignes) {
      const cle = l.saison != null && l.episode != null
        ? `${l.p}|ep|${l.titre.trim().toLowerCase()}|${l.saison}|${l.episode}`
        : `${l.p}|fichier|${l.nom.toLowerCase()}|${l.taille}`;
      const g = groupes.get(cle) ?? { l: [], motif: l.saison != null && l.episode != null ? 'Même épisode' : 'Même fichier' };
      g.l.push(l); groupes.set(cle, g);
    }
    return [...groupes.values()].filter((g) => g.l.length > 1).map((g) => ({
      proprietaireId: g.l[0]!.p, prenom: g.l[0]!.prenom, motif: g.motif,
      films: g.l.map((l) => ({ id: l.id, titre: l.saison != null ? `${l.titre} S${String(l.saison).padStart(2, '0')}E${String(l.episode).padStart(2, '0')}` : l.titre, taille: l.taille, etat: l.etat, ajouteLe: l.ajoute, vus: l.vus })),
    }));
  }

  /** Supprime les fiches en double (même propriétaire, même nom et même taille) : garde celle qui a le plus d'historique de lecture, sinon la plus ancienne. */
  async retirerDoublons(): Promise<number> {
    const groupes = this.db.prepare(
      `SELECT proprietaire_id AS p, lower(nom_origine) AS n, taille AS t FROM films GROUP BY proprietaire_id, lower(nom_origine), taille HAVING COUNT(*) > 1`,
    ).all() as Array<{ p: number; n: string; t: number }>;
    let retires = 0;
    for (const g of groupes) {
      const l = this.db.prepare(
        `SELECT f.id, (SELECT COUNT(*) FROM progression WHERE film_id = f.id) AS vus
         FROM films f WHERE proprietaire_id = ? AND lower(nom_origine) = ? AND taille = ?
         ORDER BY vus DESC, (f.etat = 'pret') DESC, f.ajoute_le ASC`,
      ).all(g.p, g.n, g.t) as Array<{ id: string }>;
      for (const { id } of l.slice(1)) { await this.supprimer(id); retires++; }
    }
    if (retires) this.journal.info({ retires }, 'fiches en double retirées');
    return retires;
  }

  /** Crée la fiche d'un fichier déjà reçu (déplacé ou copié dans `<films>/<id>/`) puis lance l'analyse. */
  async creerFilm(o: {
    proprietaireId: number; nomOrigine: string; source: string; copier?: boolean; taille?: number; analyser?: boolean;
    /** Lien physique (repli : copie) : le fichier source reste en place (torrent encore partagé). */
    lier?: boolean;
    /** Aucune copie : le film désigne le fichier là où il est (dossier d'un torrent partagé). */
    surPlace?: boolean;
    /** Par défaut : `musique` pour un fichier audio, `film` sinon. */
    categorie?: CategorieFilm;
  }): Promise<string> {
    this.verifierPasDoublon(o.proprietaireId, o.nomOrigine, o.taille);
    const id = idBase32(12);
    const ext = extensionDe(o.nomOrigine);
    const dossier = path.join(this.config.films, id);
    await mkdir(path.join(dossier, 'sous-titres'), { recursive: true });
    const cible = o.surPlace ? o.source : path.join(dossier, `original${ext}`);
    const fichier = o.surPlace ? path.relative(this.config.films, o.source) : `${id}/original${ext}`;
    try {
      if (o.surPlace) await stat(o.source);
      else if (o.lier) await lierOuCopier(o.source, cible, this.journal);
      else if (o.copier) await copyFile(o.source, cible);
      else await deplacer(o.source, cible);
    } catch (e) {
      await rm(dossier, { recursive: true, force: true });
      throw e;
    }
    const taille = o.taille ?? (await stat(cible)).size;
    try { this.verifierPasDoublon(o.proprietaireId, o.nomOrigine, taille); } // un envoi identique a pu finir pendant la copie
    catch (e) { await rm(dossier, { recursive: true, force: true }); throw e; }
    const categorie: CategorieFilm = o.categorie ?? (extensionAudioPlausible(o.nomOrigine) ? 'musique' : 'film');
    const { titre, annee, saison, episode } = categorie === 'musique' ? { titre: titreMusique(o.nomOrigine), annee: null, saison: undefined, episode: undefined } : analyserNomFichier(o.nomOrigine);
    this.db.prepare(
      `INSERT INTO films (id, proprietaire_id, titre, annee, fichier, nom_origine, taille, etat, ajoute_le, saison, episode, categorie)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'analyse', ?, ?, ?, ?)`,
    ).run(id, o.proprietaireId, titre, annee, fichier, o.nomOrigine, taille, maintenantIso(), saison ?? null, episode ?? null, categorie);
    if (o.analyser !== false) this.planifier(id);
    return id;
  }

  // ----- Traitement en tâche de fond (un film à la fois, pour ménager le serveur) -----

  planifier(id: string): Promise<void> {
    const p = this.file.then(() => this.traiter(id)).catch((e) => this.journal.error({ err: e, id }, 'traitement du film en erreur'));
    this.file = p;
    return p as Promise<void>;
  }

  /** Films restés à l'état « analyse » (arrêt du serveur en plein traitement). */
  /** Films ajoutés avant la gestion des séries : relit leur nom de fichier pour y retrouver saison, épisode et titre de la série. */
  rattraperSeries(): void {
    const l = this.db.prepare("SELECT id, nom_origine FROM films WHERE saison IS NULL AND categorie = 'film'").all() as Array<{ id: string; nom_origine: string }>;
    for (const { id, nom_origine } of l) {
      const a = analyserNomFichier(nom_origine);
      if (a.saison == null || a.episode == null) continue;
      this.db.prepare('UPDATE films SET saison = ?, episode = ?, titre = ?, annee = COALESCE(annee, ?) WHERE id = ?').run(a.saison, a.episode, a.titre, a.annee, id);
      if (this.tmdb.actif) void this.ficheParTmdb({ ...(this.ligne(id) as LigneFilm) }).catch(() => undefined);
    }
  }

  reprendreAnalyses(): void {
    const l = this.db.prepare("SELECT id FROM films WHERE etat = 'analyse'").all() as Array<{ id: string }>;
    for (const { id } of l) this.planifier(id);
  }

  /** Posé par le module de téléversement : supprime les envois abandonnés. */
  nettoyerTeleversements: () => Promise<number> = async () => 0;

  async attendreTraitements(): Promise<void> { await this.file; }

  private async traiter(id: string): Promise<void> {
    if (this.enCours.has(id)) return;
    this.enCours.add(id);
    try {
      let l = this.ligne(id);
      if (!l) return;
      const nice = this.config.transcodagePriorite;
      const chemin = path.join(this.config.films, l.fichier);
      let analyse: Analyse;
      try {
        analyse = await analyserFichier(chemin, { nice }, l.categorie === 'musique');
      } catch (e) {
        if (this.ligne(id)) {
          this.db.prepare("UPDATE films SET etat = 'erreur', erreur = ? WHERE id = ?").run((e as Error).message, id);
        }
        return;
      }
      if (!this.ligne(id)) return;
      this.db.prepare('UPDATE films SET analyse = ?, duree = ?, erreur = NULL WHERE id = ?').run(JSON.stringify(analyse), analyse.duree, id);

      const dossier = path.join(this.config.films, id);
      const e = analyse.etiquettes;
      if (e) {
        this.db.prepare('UPDATE films SET titre = COALESCE(?, titre), artiste = ?, album = ?, piste = ?, annee = COALESCE(?, annee) WHERE id = ?')
          .run(e.titre, e.artiste, e.album, e.piste, e.annee, id);
      }
      try {
        if (!analyse.video) {
          const pochette = await extrairePochette(chemin, dossier, nice);
          if (pochette && this.ligne(id)) {
            this.db.prepare('UPDATE films SET affiche = ?, couleur = ?, images_version = unixepoch() WHERE id = ?').run(`${id}/affiche.jpg`, await couleurDeImage(pochette, nice), id);
          }
        } else {
          const images = await extraireImages(chemin, dossier, analyse, nice);
          if (images && this.ligne(id)) {
            const couleur = await couleurDeImage(images.affiche, nice);
            this.db.prepare('UPDATE films SET affiche = ?, fond = ?, couleur = ?, images_version = unixepoch() WHERE id = ?').run(`${id}/affiche.jpg`, `${id}/fond.jpg`, couleur, id);
          }
        }
      } catch (e) {
        this.journal.warn({ err: e, id }, "extraction des images impossible");
      }

      l = this.ligne(id);
      if (l && l.categorie === 'musique') {
        try { await this.ficheMorceau(l); } catch (e) { this.journal.warn({ err: e, id }, 'recherche du morceau impossible'); }
      }
      if (l && l.categorie === 'film' && this.tmdb.actif) {
        try {
          await this.ficheParTmdb(l);
        } catch (e) {
          this.journal.warn({ err: e, id }, 'recherche TMDB impossible');
        }
      }
      if (!this.ligne(id)) return;
      this.db.prepare("UPDATE films SET etat = 'pret' WHERE id = ?").run(id);
      this.notifier(this.abonnesPret, id);
    } finally {
      this.enCours.delete(id);
    }
  }

  /** Clip ou morceau : artiste, titre, album, année et genre (iTunes, puis MusicBrainz) ; pochette si le fichier n'a pas d'image. */
  private async ficheMorceau(l: LigneFilm): Promise<void> {
    if (!this.config.musicbrainz) return;
    const lu = decouperTitre(l.titre);
    const artiste = l.artiste ?? lu.artiste;
    const titre = l.artiste ? l.titre : lu.titre;
    const itunes = await this.itunes.chercher([artiste, titre.replace(/\s+(ft|feat)\b.*$/i, '')].filter(Boolean).join(' '));
    let t: { titre: string; artiste: string; album: string | null; piste: number | null; annee: number | null } | null = itunes;
    let panne: unknown = null;
    // MusicBrainz en panne (503) : l'artiste lu dans le nom est gardé, et `genres` reste vide pour un nouvel essai.
    try { t ??= await this.musicbrainz.chercher(titre, artiste); } catch (e) { panne = e; }
    if (!this.ligne(l.id)) return;
    // `genres = []` : cherché, rien de sûr ; on n'y reviendra pas à chaque démarrage.
    this.db.prepare(
      `UPDATE films SET titre = ?, artiste = COALESCE(artiste, ?), album = COALESCE(album, ?), piste = COALESCE(piste, ?),
              annee = COALESCE(annee, ?), genres = ? WHERE id = ?`,
    ).run(l.artiste ? l.titre : (t?.titre ?? titre), t?.artiste ?? artiste, t?.album ?? null, t?.piste ?? null, t?.annee ?? null,
      panne ? null : JSON.stringify(itunes?.genre ? [itunes.genre] : []), l.id);
    if (panne) throw panne;
    const video = l.analyse ? !!(JSON.parse(l.analyse) as Analyse).video : false;
    if (video || l.affiche || !itunes?.pochette) return;
    const fichier = path.join(this.config.films, l.id, 'affiche.jpg');
    await writeFile(fichier, await this.itunes.image(itunes.pochette));
    const couleur = await couleurDeImage(fichier, this.config.transcodagePriorite);
    this.db.prepare('UPDATE films SET affiche = ?, couleur = ?, images_version = unixepoch() WHERE id = ?').run(`${l.id}/affiche.jpg`, couleur, l.id);
  }

  /** Ce qui est arrivé sans fiche (avant la clé TMDB, avant la recherche des clips, service en panne) : repris au démarrage, un par un. */
  async rattraperFiches(): Promise<number> {
    const lignes = this.db.prepare(
      `SELECT id FROM films WHERE etat = 'pret' AND ((categorie = 'musique' AND genres IS NULL)
        OR (categorie = 'film' AND (tmdb_id IS NULL OR (saison IS NOT NULL AND resume_serie IS NULL))))`,
    ).all() as Array<{ id: string }>;
    let n = 0;
    for (const { id } of lignes) {
      const l = this.ligne(id);
      if (!l) continue;
      try {
        if (l.categorie === 'musique') await this.ficheMorceau(l);
        else if (!this.tmdb.actif) continue;
        else if (l.tmdb_id != null) await this.appliquerTmdb(id, l.tmdb_id, 'serie');
        else await this.ficheParTmdb(l);
        n++;
      } catch (e) { this.journal.warn({ err: e, id }, 'fiche non retrouvée'); }
      if (l.categorie === 'film') await new Promise((r) => setTimeout(r, 300));
    }
    return n;
  }

  /** Recherche automatique : titre + année ; accepte le premier candidat si l'année concorde (à 1 près) ou unique. */
  private async ficheParTmdb(l: LigneFilm): Promise<void> {
    if (l.saison != null) {
      // Le titre identique d'abord : « 12 12 12 » donne « 12 Monkeys » en tête chez TMDB.
      const series = await this.tmdb.rechercherSerie(l.titre);
      const norme = (t: string): string => t.toLowerCase().replace(/[^\p{L}\d]+/gu, '');
      const serie = series.find((c) => norme(c.titre) === norme(l.titre)) ?? series[0];
      if (serie) await this.appliquerTmdb(l.id, serie.tmdbId, 'serie');
      return;
    }
    const candidats = await this.tmdb.rechercher(l.titre, l.annee);
    const bon = candidats.find((c) => l.annee === null || c.annee === null || Math.abs(c.annee - l.annee) <= 1) ?? null;
    if (!bon || (l.annee === null && candidats.length > 1 && candidats[0]?.titre.toLowerCase() !== l.titre.toLowerCase())) return;
    await this.appliquerTmdb(l.id, bon.tmdbId);
  }

  /** Films déjà fiches TMDB mais sans distribution (ajoutés avant la 1.57) : réalisateurs, acteurs, pays, un par un, en arrière-plan. */
  async rattraperDistribution(): Promise<number> {
    if (!this.tmdb.actif) return 0;
    const lignes = this.db.prepare("SELECT id, tmdb_id, saison FROM films WHERE tmdb_id IS NOT NULL AND (realisateurs IS NULL OR collection_nom IS NULL)").all() as unknown as Array<{ id: string; tmdb_id: number; saison: number | null }>;
    let n = 0;
    for (const l of lignes) {
      try {
        const d = await this.tmdb.details(l.tmdb_id, l.saison != null ? 'serie' : 'film');
        this.db.prepare('UPDATE films SET realisateurs = ?, acteurs = ?, pays = ?, collection_id = ?, collection_nom = ? WHERE id = ?').run(JSON.stringify(d.realisateurs), JSON.stringify(d.acteurs), JSON.stringify(d.pays), d.collectionId, d.collectionNom, l.id);
        n++;
      } catch (e) { this.journal.warn({ err: e }, 'distribution TMDB'); }
      await new Promise((r) => setTimeout(r, 300));
    }
    return n;
  }

  async appliquerTmdb(id: string, tmdbId: number, type: 'film' | 'serie' = 'film'): Promise<void> {
    const d = await this.tmdb.details(tmdbId, type);
    const dossier = path.join(this.config.films, id);
    let affiche: string | null = null;
    let fond: string | null = null;
    if (d.affiche) {
      try { await writeFile(path.join(dossier, 'affiche.jpg'), await this.tmdb.image(d.affiche, 'w500')); affiche = `${id}/affiche.jpg`; } catch (e) { this.journal.warn({ err: e }, 'affiche TMDB'); }
    }
    if (d.fond) {
      try { await writeFile(path.join(dossier, 'fond.jpg'), await this.tmdb.image(d.fond, 'w1280')); fond = `${id}/fond.jpg`; } catch (e) { this.journal.warn({ err: e }, 'fond TMDB'); }
    }
    const ligne = this.ligne(id);
    if (!ligne) return;
    // Épisode : son propre titre et son résumé ; celui de la série est gardé à part pour la page de la série.
    let resume = d.resume;
    if (type === 'serie' && ligne.saison != null && ligne.episode != null) {
      const ep = await this.tmdb.episode(tmdbId, ligne.saison, ligne.episode).catch(() => null);
      resume = [ep?.titre ? `« ${ep.titre} »` : null, ep?.resume ?? d.resume].filter(Boolean).join('\n') || null;
    }
    const couleur = affiche ? await couleurDeImage(path.join(dossier, 'affiche.jpg'), this.config.transcodagePriorite) : null;
    this.db.prepare(
      `UPDATE films SET titre = COALESCE(NULLIF(?, ''), titre), annee = COALESCE(?, annee), resume = COALESCE(?, resume),
              genres = ?, realisateurs = ?, acteurs = ?, pays = ?, collection_id = ?, collection_nom = ?, tmdb_id = ?, affiche = COALESCE(?, affiche), fond = COALESCE(?, fond),
              couleur = CASE WHEN ? IS NOT NULL THEN ? ELSE couleur END,
              images_version = CASE WHEN ? IS NOT NULL OR ? IS NOT NULL THEN unixepoch() ELSE images_version END,
              resume_serie = ? WHERE id = ?`,
    ).run(d.titre, d.annee, resume, JSON.stringify(d.genres), JSON.stringify(d.realisateurs), JSON.stringify(d.acteurs), JSON.stringify(d.pays), d.collectionId, d.collectionNom, d.tmdbId, affiche, fond, couleur, couleur, affiche, fond, type === 'serie' ? (d.resume ?? '') : null, id);
  }

  // ----- Suppression -----

  async supprimer(id: string): Promise<void> {
    const l = this.ligne(id);
    if (!l) return;
    if (l.fichier && this.estSurPlace(l.fichier)) await rm(path.join(this.config.films, l.fichier), { force: true });
    await rm(path.join(this.config.films, id), { recursive: true, force: true });
    this.db.prepare('DELETE FROM films WHERE id = ?').run(id);
    this.notifier(this.abonnesSupprime, id);
  }

  /** Le fichier du film est-il resté dans le dossier d'un torrent ? */
  estSurPlace(fichier: string): boolean {
    return path.resolve(this.config.films, fichier).startsWith(path.resolve(this.config.telechargements) + path.sep);
  }

  // ----- Partages -----

  partages(id: string): number[] {
    return (this.db.prepare('SELECT utilisateur_id FROM films_partages WHERE film_id = ? ORDER BY utilisateur_id').all(id) as Array<{ utilisateur_id: number }>)
      .map((r) => r.utilisateur_id);
  }

  definirPartages(id: string, ids: number[]): void {
    transaction(this.db, () => {
      this.db.prepare('DELETE FROM films_partages WHERE film_id = ?').run(id);
      const ins = this.db.prepare('INSERT OR IGNORE INTO films_partages (film_id, utilisateur_id) VALUES (?, ?)');
      for (const u of ids) ins.run(id, u);
    });
  }

  // ----- Sous-titres externes -----

  sousTitres(id: string): SousTitreExterne[] {
    return (this.db.prepare('SELECT id, langue, libelle FROM sous_titres_externes WHERE film_id = ? ORDER BY id').all(id) as unknown as SousTitreExterne[]);
  }

  async ajouterSousTitre(id: string, octets: Uint8Array, nomFichier: string, langue?: string | null, libelle?: string | null): Promise<SousTitreExterne> {
    const ext = extensionDe(nomFichier);
    const vtt = versVtt(octets, ext);
    const devine = deviner(nomFichier);
    const l = langue === undefined ? devine.langue : langue;
    const lib = (libelle && libelle.trim()) || devine.libelle;
    const r = this.db.prepare("INSERT INTO sous_titres_externes (film_id, langue, libelle, fichier) VALUES (?, ?, ?, '')").run(id, l, lib);
    const sid = Number(r.lastInsertRowid);
    const rel = `${id}/sous-titres/e${sid}.vtt`;
    try {
      await mkdir(path.join(this.config.films, id, 'sous-titres'), { recursive: true });
      await writeFile(path.join(this.config.films, rel), vtt, 'utf8');
    } catch (e) {
      this.db.prepare('DELETE FROM sous_titres_externes WHERE id = ?').run(sid);
      throw e;
    }
    this.db.prepare('UPDATE sous_titres_externes SET fichier = ? WHERE id = ?').run(rel, sid);
    return { id: sid, langue: l, libelle: lib };
  }

  async retirerSousTitre(id: string, sid: number): Promise<boolean> {
    const l = this.db.prepare('SELECT fichier FROM sous_titres_externes WHERE id = ? AND film_id = ?').get(sid, id) as { fichier: string } | undefined;
    if (!l) return false;
    this.db.prepare('DELETE FROM sous_titres_externes WHERE id = ?').run(sid);
    if (l.fichier) await rm(path.join(this.config.films, l.fichier), { force: true });
    return true;
  }

  // ----- Représentation API -----

  /** `visibles` : les comptes dont `u` voit les envies (`comptesCiblables`) ; à passer quand on convertit une liste, pour ne le calculer qu'une fois. */
  versFilm(l: LigneFilm, u: UtilisateurConnecte, detail = false, visibles: ReadonlySet<number> = comptesCiblables(this.db, u)): Film {
    const modifiable = u.role === 'admin' || l.proprietaire_id === u.id;
    const proprio = this.db.prepare('SELECT prenom FROM utilisateurs WHERE id = ?').get(l.proprietaire_id) as { prenom: string } | undefined;
    let genres: string[] = [];
    try { genres = l.genres ? (JSON.parse(l.genres) as string[]) : []; } catch { /* genres illisibles */ }
    const liste = (v: string | null): string[] => { try { return v ? (JSON.parse(v) as string[]) : []; } catch { return []; } };
    const envie = etatEnvie(this.db, l.id, u.id, visibles);
    const film: Film = {
      id: l.id, proprietaireId: l.proprietaire_id, proprietairePrenom: proprio?.prenom ?? '', titre: l.titre, annee: l.annee,
      resume: l.resume, resumeSerie: l.resume_serie || null, genres, realisateurs: liste(l.realisateurs), acteurs: liste(l.acteurs), pays: liste(l.pays), collectionId: l.collection_id, collectionNom: l.collection_nom || null, tmdbId: l.tmdb_id, nomOrigine: l.nom_origine, taille: l.taille, duree: l.duree, etat: l.etat,
      erreur: l.erreur, visibilite: l.visibilite, partages: modifiable ? this.partages(l.id) : [],
      aAffiche: !!l.affiche, aFond: !!l.fond, couleur: l.couleur, versionImages: this.versionImages(l),
      categorie: l.categorie, artiste: l.artiste, album: l.album, piste: l.piste,
      saison: l.saison, episode: l.episode, modifiable, ajouteLe: l.ajoute_le, nbEnvies: envie.nombre, envie: envie.moi,
    };
    if (detail) {
      film.analyse = l.analyse ? (JSON.parse(l.analyse) as Analyse) : null;
      film.sousTitresExternes = this.sousTitres(l.id);
    }
    return film;
  }

  /** Date d'écriture des images (`?v=` du navigateur) : gardée en base, mise à jour à chaque écriture (pas de lecture de fichier). */
  versionImages(l: { images_version: number }): number {
    return l.images_version;
  }

  /** Fichiers du dossier d'un film (diagnostic et tests). */
  async fichiersDuFilm(id: string): Promise<string[]> {
    return readdir(path.join(this.config.films, id)).catch(() => []);
  }
}
