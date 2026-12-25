// Règles des téléchargements par torrent : base, droits, quota, file d'attente, choix des fichiers, import final.
// Le moteur (processus enfant) ne fait que télécharger ; tout ce qui décide est ici.
import { existsSync, statSync } from 'node:fs';
import { copyFile, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { TAILLE_MAX_SOUS_TITRES, type CorpsModifTorrent, type EtatTorrent, type Visibilite, type FichierTorrent, type MoteurTorrent, type Telechargement } from '@canape/partage';
import type { UtilisateurConnecte } from '../../../commun/auth.ts';
import { ErreurHttp, interdit, introuvable, requeteInvalide } from '../../../commun/erreurs.ts';
import { idBase32, maintenantIso } from '../../../commun/identifiants.ts';
import type { Mediatheque } from '../mediatheque.ts';
import { octetsUtilises } from '../televersement.ts';
import { comptesCiblables } from '../../comptes/connus.ts';
import { creerDossierGroupe, ouvertAuGroupe, ouvrirAuGroupe } from './dossiers.ts';
import { appliquerChoix, associerSousTitres, choixParDefaut, decrire, estImportable, FICHIERS_MAX } from './fichiers.ts';
import { Moteur, type MoteurTorrents } from './moteur.ts';
import { MoteurTransmission } from './moteur-transmission.ts';
import type { DeEnfant, EtatTorrentEnfant } from './protocole.ts';
import { securiserMagnet, securiserTorrent } from './securite.ts';

export interface LigneTelechargement {
  id: string; proprietaire_id: number; info_hash: string; source: string; nom: string | null; etat: EtatTorrent;
  fichiers: string | null; octets_total: number | null; octets_recus: number; films: string; erreur: string | null;
  cree_le: string; ordre: number; termine_le: string | null; visibilite: Visibilite; partages: string;
  moteur: MoteurTorrent; prive: number; en_partage: number; ratio: number | null; message_tracker: string | null;
}

/** Ce qui est ajouté : un lien déjà validé, ou un `.torrent` déjà lu. */
export type SourceAjout =
  | { magnet: string; infoHash: string; nom: string | null }
  | { fichier: Uint8Array; infoHash: string; nom: string | null };

const ACTIFS: EtatTorrent[] = ['metadonnees', 'telechargement'];
const EN_COURS: EtatTorrent[] = ['metadonnees', 'telechargement', 'pause', 'import'];
/** Sans informations du torrent au bout de ce temps (aucun pair ?), le téléchargement s'arrête en erreur. */
const DELAI_METADONNEES_MS = 15 * 60_000;
/** Un partage après la fin ne dure jamais plus de ça, même sans preneur. */
const DUREE_PARTAGE_MAX_MS = 24 * 3600_000;
const DOSSIER_TORRENTS = '.torrents';

const jsonOu = <T>(texte: string | null, defaut: T): T => {
  if (!texte) return defaut;
  try { return JSON.parse(texte) as T; } catch { return defaut; }
};

export class Torrents {
  /** Moteur WebTorrent (processus enfant) : le secours quand Transmission ne répond pas. */
  readonly moteur: Moteur;
  /** Moteur Transmission (RPC JSON). */
  readonly transmission: MoteurTransmission;
  private readonly moteurs: Record<MoteurTorrent, MoteurTorrents>;
  /** Torrents confiés au moteur (au plus `torrentSimultanes` en téléchargement). */
  private readonly envoyes = new Set<string>();
  private readonly debutMeta = new Map<string, number>();
  private readonly vivant = new Map<string, EtatTorrentEnfant>();
  /** Torrents partagés après leur fin (`CANAPE_TORRENT_PARTAGE` > 0) : leurs données restent jusqu'au ratio. */
  private readonly partages = new Set<string>();
  private readonly imports = new Set<string>();
  private readonly travaux = new Set<Promise<unknown>>();
  private minuteur: NodeJS.Timeout | null = null;
  private fermeture = false;

  private readonly app: FastifyInstance;
  private readonly med: Mediatheque;

  private rapatriement: Promise<void> = Promise.resolve();

  constructor(app: FastifyInstance, med: Mediatheque) {
    this.app = app;
    this.med = med;
    this.moteur = new Moteur(app.config, app.log);
    this.transmission = new MoteurTransmission(app.config, app.log);
    this.moteurs = { webtorrent: this.moteur, transmission: this.transmission };
    for (const [nom, m] of Object.entries(this.moteurs) as Array<[MoteurTorrent, MoteurTorrents]>) {
      m.on('message', (msg) => this.suivre(Promise.resolve().then(() => this.surMessage(msg, nom))));
      m.on('demarre', () => this.surDemarrage(nom));
      m.on('mort', () => this.surMort(nom));
    }
    // Un film supprimé emporte son fichier : le torrent qui le partageait ne peut plus continuer.
    med.surFilmSupprime((filmId) => {
      const lignes = this.db.prepare('SELECT id FROM telechargements WHERE en_partage = 1 AND instr(films, ?) > 0').all(JSON.stringify(filmId)) as Array<{ id: string }>;
      for (const l of lignes) this.suivre(this.finPartage(l.id));
    });
  }

  private get config() { return this.app.config; }
  private get db() { return this.app.db; }
  get actif(): boolean { return this.config.torrents; }

  private dossier(id: string): string { return path.join(this.config.telechargements, id); }
  private fichierTorrent(id: string): string { return path.join(this.config.telechargements, DOSSIER_TORRENTS, `${id}.torrent`); }

  /** Garde une tâche de fond pour l'attendre à la fermeture et ne jamais laisser une promesse sans `catch`. */
  private suivre(p: Promise<unknown> | void): void {
    if (!p) return;
    const t: Promise<unknown> = p.catch((err) => this.app.log.error({ err }, 'torrents : erreur interne')).finally(() => this.travaux.delete(t));
    this.travaux.add(t);
  }

  // ----- Cycle de vie -----

  async demarrer(): Promise<void> {
    await mkdir(path.join(this.config.telechargements, DOSSIER_TORRENTS), { recursive: true });
    await this.nettoyer();
    if (!this.actif) return;
    if (this.transmissionVoulu()) {
      // Transmission écrit dans ces dossiers (groupe canape) : le dossier doit être en 2770. Canapé ne peut pas le
      // corriger lui-même en production (RestrictSUIDSGID refuse le bit setgid) : il le signale.
      this.verifierDossierTelechargements();
      this.transmission.demarrer();
      // Le moteur est connu avant d'accepter des ajouts (`auto` : Transmission s'il répond, sinon WebTorrent).
      await Promise.race([this.transmission.premiereReponse, new Promise((r) => setTimeout(r, 4000).unref())]);
    }
    // Un import interrompu est refait ; les téléchargements reprennent (les morceaux reçus sont revérifiés).
    for (const l of this.lignesParEtat('import')) this.suivre(this.importer(l.id));
    this.reprendrePartages();
    this.suivre(this.rapatrier());
    this.planifier();
    this.minuteur = setInterval(() => this.verifierDelais(), 30_000);
    this.minuteur.unref();
  }

  async arreter(): Promise<void> {
    this.fermeture = true;
    if (this.minuteur) clearInterval(this.minuteur);
    await Promise.allSettled([...this.travaux]);
    await this.moteur.arreter();
    await this.transmission.arreter();
  }

  /** Transmission est-il à surveiller ? (mode `auto` ou `transmission`, ou des lignes déjà confiées à lui). */
  private transmissionVoulu(): boolean {
    if (this.config.torrentMoteur !== 'webtorrent') return true;
    return !!this.db.prepare("SELECT 1 FROM telechargements WHERE moteur = 'transmission' AND (en_partage = 1 OR etat IN ('metadonnees','telechargement','pause','import'))").get();
  }

  private moteurDe(l: Pick<LigneTelechargement, 'moteur'>): MoteurTorrents { return this.moteurs[l.moteur]; }

  /** Moteur qui doit porter cette ligne : Transmission dès qu'il répond (`auto`), ou toujours (`transmission`). */
  private moteurPour(l: Pick<LigneTelechargement, 'moteur'>): MoteurTorrent {
    if (l.moteur === 'transmission') return 'transmission';
    const mode = this.config.torrentMoteur;
    if (mode === 'transmission' || (mode === 'auto' && this.transmission.actif)) return 'transmission';
    return 'webtorrent';
  }

  /** Les torrents privés (ou partagés) finis reprennent leur partage dans Transmission au démarrage de Canapé. */
  private reprendrePartages(): void {
    for (const l of this.db.prepare("SELECT * FROM telechargements WHERE en_partage = 1 AND etat = 'termine'").all() as unknown as LigneTelechargement[]) {
      if (l.moteur !== 'transmission' || !existsSync(this.dossier(l.id))) {
        // Plus de données à partager (effacées à la main ?) : le partage s'arrête, le film reste.
        this.db.prepare('UPDATE telechargements SET en_partage = 0 WHERE id = ?').run(l.id);
        continue;
      }
      this.partages.add(l.id);
      this.enregistrerTransmission(l);
      this.demanderPartage(l);
    }
  }

  /** Donne (ou redonne) un torrent à Transmission ; sans effet s'il le connaît déjà. */
  private enregistrerTransmission(l: LigneTelechargement): void {
    const fichiers = jsonOu<FichierTorrent[]>(l.fichiers, []);
    const choix = fichiers.filter((f) => f.choisi).map((f) => f.index);
    this.transmission.demarrer();
    this.transmission.envoyer({
      t: 'ajouter', id: l.id, infoHash: l.info_hash, dossier: this.dossier(l.id),
      ...(l.source.startsWith('magnet:') ? { magnet: l.source } : { fichier: path.join(this.config.telechargements, l.source) }),
      ...(choix.length ? { choix } : {}),
    });
  }

  private veutPartager(l: LigneTelechargement): boolean {
    return l.prive ? this.config.torrentPartagePrives !== 0 : this.config.torrentPartage > 0;
  }

  private demanderPartage(l: LigneTelechargement): void {
    if (l.prive) this.transmission.envoyer({ t: 'partager', id: l.id, ratio: this.config.torrentPartagePrives, delaiMs: null });
    else {
      const ecoule = l.termine_le ? Date.now() - Date.parse(l.termine_le) : 0;
      this.transmission.envoyer({ t: 'partager', id: l.id, ratio: this.config.torrentPartage, delaiMs: Math.max(1000, DUREE_PARTAGE_MAX_MS - ecoule) });
    }
  }

  /** Efface les dossiers et `.torrent` dont plus personne n'a besoin (arrêt brutal, partage interrompu…). */
  private async nettoyer(): Promise<void> {
    const racine = this.config.telechargements;
    const lignes = new Map((this.db.prepare('SELECT id, etat, en_partage FROM telechargements').all() as Array<{ id: string; etat: EtatTorrent; en_partage: number }>).map((l) => [l.id, l]));
    // Un torrent encore partagé garde son dossier (les données) et son `.torrent`.
    const utile = (id: string): boolean => { const l = lignes.get(id); return !!l && (EN_COURS.includes(l.etat) || (l.etat === 'termine' && l.en_partage === 1)); };
    for (const nom of await readdir(racine).catch(() => [] as string[])) {
      if (nom === DOSSIER_TORRENTS) continue;
      const l = lignes.get(nom);
      if (!l || ((l.etat === 'termine' || l.etat === 'annule') && !utile(nom))) await this.viderDossier(nom);
    }
    const gardes = path.join(racine, DOSSIER_TORRENTS);
    for (const nom of await readdir(gardes).catch(() => [] as string[])) {
      if (!utile(nom.replace(/\.torrent$/, ''))) await rm(path.join(gardes, nom), { force: true });
    }
  }

  /** Efface le dossier d'un torrent, sauf les fichiers qu'un film désigne : ils n'existent qu'ici. */
  private async viderDossier(id: string): Promise<void> {
    const dossier = path.resolve(this.dossier(id));
    const gardes = new Set((this.db.prepare('SELECT fichier FROM films').all() as Array<{ fichier: string }>)
      .map((f) => path.resolve(this.config.films, f.fichier)).filter((f) => f.startsWith(dossier + path.sep)));
    if (!gardes.size) return rm(dossier, { recursive: true, force: true });
    const vider = async (d: string): Promise<void> => {
      for (const e of await readdir(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (gardes.has(p)) continue;
        if (!e.isDirectory()) await rm(p, { force: true });
        else if ([...gardes].some((g) => g.startsWith(p + path.sep))) await vider(p);
        else await rm(p, { recursive: true, force: true });
      }
    };
    await vider(dossier);
  }

  /**
   * Plus de partage : les films restés dans le dossier d'un torrent rejoignent `<films>/<id>/`. La copie passe d'un
   * disque à l'autre (plusieurs minutes) ; interrompue, elle est refaite au démarrage suivant. Un seul passage à la fois.
   */
  private rapatrier(): Promise<void> {
    const suite = this.rapatriement.then(() => this.rapatrierTout());
    this.rapatriement = suite.catch(() => undefined);
    return suite;
  }

  private async rapatrierTout(): Promise<void> {
    const films = this.db.prepare('SELECT id, fichier FROM films').all() as Array<{ id: string; fichier: string }>;
    for (const f of films) {
      if (this.fermeture || !f.fichier || !this.med.estSurPlace(f.fichier)) continue;
      const source = path.resolve(this.config.films, f.fichier);
      const id = path.relative(path.resolve(this.config.telechargements), source).split(path.sep)[0]!;
      const l = this.ligne(id);
      // Encore partagé, import en cours ou à relancer : le fichier reste où il est.
      if (this.partages.has(id) || (l && (l.etat !== 'termine' || l.en_partage === 1))) continue;
      const rel = `${f.id}/original${path.extname(source).toLowerCase()}`;
      const cible = path.join(this.config.films, rel);
      try {
        await mkdir(path.dirname(cible), { recursive: true });
        await copyFile(source, `${cible}.partiel`);
        await rename(`${cible}.partiel`, cible);
        if (!this.db.prepare('UPDATE films SET fichier = ? WHERE id = ?').run(rel, f.id).changes) {
          await rm(path.dirname(cible), { recursive: true, force: true }); // supprimé pendant la copie
        }
        await rm(source, { force: true });
        await this.viderDossier(id);
      } catch (err) {
        await rm(`${cible}.partiel`, { force: true });
        this.app.log.error({ err, filmId: f.id, id }, 'déplacement vers la vidéothèque en échec (refait au prochain démarrage)');
      }
    }
  }

  /** « Arrêter le partage » : le torrent quitte le moteur, puis ses films rejoignent la vidéothèque (en tâche de fond). */
  async arreterPartage(u: UtilisateurConnecte, id: string): Promise<Telechargement> {
    const l = this.visible(u, id);
    if (!l.en_partage && !this.partages.has(id)) throw new ErreurHttp(409, 'conflit', "Ce téléchargement n'est pas en partage.");
    this.partages.add(id);
    await this.finPartage(id);
    this.vivant.delete(id);
    return this.vue(this.ligne(id)!);
  }

  // ----- Lecture -----

  ligne(id: string): LigneTelechargement | null {
    return (this.db.prepare('SELECT * FROM telechargements WHERE id = ?').get(id) as unknown as LigneTelechargement | undefined) ?? null;
  }

  private lignesParEtat(...etats: EtatTorrent[]): LigneTelechargement[] {
    return this.db.prepare(`SELECT * FROM telechargements WHERE etat IN (${etats.map(() => '?').join(',')}) ORDER BY ordre, rowid`)
      .all(...etats) as unknown as LigneTelechargement[];
  }

  peutAjouter(u: UtilisateurConnecte): boolean {
    return this.actif && (u.role === 'admin' || (u.peutTeleverser && u.peutTorrent));
  }

  /** 403 si le compte ne peut pas ajouter de torrent (message distinct quand seul `peut_torrent` manque). */
  exigerDroit(u: UtilisateurConnecte): void {
    if (this.peutAjouter(u)) return;
    if (u.peutTeleverser && !u.peutTorrent) throw interdit("L'ajout par torrent n'est pas ouvert pour ton compte.");
    throw interdit("Tu n'as pas le droit d'ajouter des films.");
  }

  /** Ligne visible par l'utilisateur (la sienne ; l'admin les voit toutes), sinon 404. */
  visible(u: UtilisateurConnecte, id: string): LigneTelechargement {
    const l = this.ligne(id);
    if (!l || (u.role !== 'admin' && l.proprietaire_id !== u.id)) throw introuvable('Téléchargement introuvable.');
    return l;
  }

  lister(u: UtilisateurConnecte): Telechargement[] {
    const lignes = (u.role === 'admin'
      ? this.db.prepare('SELECT * FROM telechargements ORDER BY cree_le DESC, rowid DESC').all()
      : this.db.prepare('SELECT * FROM telechargements WHERE proprietaire_id = ? ORDER BY cree_le DESC, rowid DESC').all(u.id)) as unknown as LigneTelechargement[];
    return lignes.map((l) => this.vue(l));
  }

  /** Base + dernier état connu du moteur. */
  vue(l: LigneTelechargement): Telechargement {
    const fichiers = jsonOu<FichierTorrent[]>(l.fichiers, []);
    const v = ACTIFS.includes(l.etat) || (l.etat === 'termine' && l.en_partage) ? this.vivant.get(l.id) : undefined;
    const proprio = this.db.prepare('SELECT prenom FROM utilisateurs WHERE id = ?').get(l.proprietaire_id) as { prenom: string } | undefined;
    const termine = l.etat === 'termine' || l.etat === 'import';
    const octetsTotal = l.octets_total;
    const octetsRecus = termine && octetsTotal !== null ? octetsTotal : (v?.octetsRecus ?? l.octets_recus);
    const debit = v?.debit ?? 0;
    const progression = octetsTotal ? Math.min(1, octetsRecus / octetsTotal) : termine ? 1 : 0;
    return {
      id: l.id, proprietaireId: l.proprietaire_id, proprietairePrenom: proprio?.prenom ?? '', nom: l.nom, infoHash: l.info_hash,
      etat: l.etat, progression, octetsRecus, octetsTotal, debit, debitEnvoi: v?.debitEnvoi ?? 0, pairs: v?.pairs ?? 0,
      resteSecondes: l.etat === 'telechargement' && octetsTotal !== null && debit > 0 ? Math.ceil(Math.max(0, octetsTotal - octetsRecus) / debit) : null,
      fichiers, filmIds: jsonOu<string[]>(l.films, []), erreur: l.etat === 'erreur' ? l.erreur : null,
      prive: l.prive === 1, enPartage: l.etat === 'termine' && l.en_partage === 1, ratio: v?.ratio ?? l.ratio,
      sources: v?.sources ?? null, demandeurs: v?.demandeurs ?? null,
      messageTracker: this.messageDe(l, v), moteur: l.moteur,
      visibilite: l.visibilite, partages: jsonOu<number[]>(l.partages, []),
      creeLe: l.cree_le, termineLe: l.termine_le, ordre: l.ordre,
    };
  }

  /** Réponse d'un tracker qui refuse, ou (Transmission en panne) l'explication de l'attente. */
  private messageDe(l: LigneTelechargement, v: EtatTorrentEnfant | undefined): string | null {
    if (l.etat === 'termine' || l.etat === 'annule') return null;
    if (l.moteur === 'transmission' && ACTIFS.includes(l.etat) && !this.transmission.actif && this.transmission.derniereErreur) {
      return `${this.transmission.derniereErreur} Le téléchargement reprendra dès que Transmission répondra.`;
    }
    return (v ? v.messageTracker : undefined) ?? l.message_tracker ?? null;
  }

  // ----- Ajout -----

  async ajouter(u: UtilisateurConnecte, source: SourceAjout, partage?: { visibilite?: unknown; partages?: unknown }): Promise<Telechargement> {
    if (!this.actif) throw interdit('Les torrents sont désactivés sur ce serveur.');
    this.exigerDroit(u);
    const doublon = this.db.prepare(`SELECT 1 FROM telechargements WHERE info_hash = ? AND (etat IN (${EN_COURS.map(() => '?').join(',')}) OR en_partage = 1)`)
      .get(source.infoHash, ...EN_COURS);
    if (doublon) throw new ErreurHttp(409, 'conflit', 'Ce torrent est déjà en cours de téléchargement.');
    const choix = partage?.visibilite !== undefined || partage?.partages !== undefined ? this.validerPartage(u, partage) : { visibilite: 'prive' as Visibilite, partages: [] as number[] };
    const id = idBase32(12);
    let ref: string;
    if ('magnet' in source) ref = await securiserMagnet(source.magnet);
    else {
      let octets: Buffer;
      try { octets = await securiserTorrent(source.fichier); } catch { throw requeteInvalide("Ce fichier n'est pas un .torrent lisible."); }
      ref = path.posix.join(DOSSIER_TORRENTS, `${id}.torrent`);
      await mkdir(path.dirname(this.fichierTorrent(id)), { recursive: true });
      await writeFile(this.fichierTorrent(id), octets);
    }
    this.db.prepare(
      `INSERT INTO telechargements (id, proprietaire_id, info_hash, source, nom, etat, moteur, cree_le, ordre)
       VALUES (?, ?, ?, ?, ?, 'metadonnees', ?, ?, (SELECT COALESCE(MAX(ordre), 0) + 1 FROM telechargements))`,
    ).run(id, u.id, source.infoHash, ref, source.nom, this.moteurPour({ moteur: 'webtorrent' }), maintenantIso());
    if (choix.visibilite !== 'prive') this.db.prepare('UPDATE telechargements SET visibilite = ?, partages = ? WHERE id = ?').run(choix.visibilite, JSON.stringify(choix.partages), id);
    this.planifier();
    // Pas de place tout de suite : le contrat veut « telechargement » avec 0 pair et 0 de débit, jusqu'à son tour.
    if (!this.envoyes.has(id)) this.db.prepare("UPDATE telechargements SET etat = 'telechargement' WHERE id = ? AND etat = 'metadonnees'").run(id);
    return this.vue(this.ligne(id)!);
  }

  /** Valide un partage demandé (visibilité + comptes ciblables). */
  validerPartage(u: UtilisateurConnecte, c: { visibilite?: unknown; partages?: unknown }, proprietaire = u.id): { visibilite: Visibilite; partages: number[] } {
    const v = c.visibilite ?? 'prive';
    if (v !== 'prive' && v !== 'partage' && v !== 'tous') throw requeteInvalide('Visibilité inconnue.');
    let partages: number[] = [];
    if (v === 'partage') {
      const l = c.partages ?? [];
      if (!Array.isArray(l) || l.some((n) => !Number.isInteger(n))) throw requeteInvalide('Liste de partage invalide.');
      partages = [...new Set(l as number[])].filter((n) => n !== proprietaire);
      const ok = comptesCiblables(this.db, u);
      if (partages.some((n) => !ok.has(n))) throw requeteInvalide('Un des comptes choisis n’existe pas.');
    }
    return { visibilite: v, partages };
  }

  private appliquerPartage(filmId: string, visibilite: Visibilite, partages: number[]): void {
    this.db.prepare('UPDATE films SET visibilite = ? WHERE id = ?').run(visibilite, filmId);
    this.med.definirPartages(filmId, visibilite === 'partage' ? partages : []);
  }

  /** Change le partage d'un téléchargement : mémorisé pour l'import, appliqué tout de suite aux films déjà créés. */
  definirPartage(u: UtilisateurConnecte, id: string, c: { visibilite?: unknown; partages?: unknown }): Telechargement {
    const l = this.visible(u, id);
    if (l.proprietaire_id !== u.id && u.role !== 'admin') throw interdit('Ce téléchargement n’est pas à toi.');
    const { visibilite, partages } = this.validerPartage(u, c, l.proprietaire_id);
    this.db.prepare('UPDATE telechargements SET visibilite = ?, partages = ? WHERE id = ?').run(visibilite, JSON.stringify(partages), id);
    for (const f of jsonOu<string[]>(l.films, [])) this.appliquerPartage(f, visibilite, partages);
    return this.vue(this.ligne(id)!);
  }

  // ----- File d'attente : au plus `torrentSimultanes` actifs -----

  /**
   * Confie au moteur les `torrentSimultanes` premiers téléchargements de la file (ordre modifiable). Un torrent
   * remonté devant les autres prend la place du dernier actif, mis en attente (ses données restent).
   */
  planifier(): void {
    if (!this.actif || this.fermeture) return;
    const file = this.lignesParEtat(...ACTIFS);
    const voulus = new Set(file.slice(0, this.config.torrentSimultanes).map((l) => l.id));
    for (const l of file) {
      if (!this.envoyes.has(l.id) || voulus.has(l.id)) continue;
      this.liberer(l.id);
      this.suivre(this.moteurDe(l).pause(l.id));
    }
    for (const l of file) {
      if (!voulus.has(l.id) || this.envoyes.has(l.id)) continue;
      this.envoyes.add(l.id);
      this.suivre(this.confier(l));
    }
  }

  /** Déplace un torrent dans la file (parmi ceux que l'utilisateur voit ; les autres gardent leur place). */
  deplacer(u: UtilisateurConnecte, id: string, sens: unknown): Telechargement {
    this.visible(u, id);
    if (sens !== 'haut' && sens !== 'bas' && sens !== 'debut' && sens !== 'fin') throw requeteInvalide('Sens inconnu (haut, bas, debut ou fin).');
    const file = this.lignesParEtat('metadonnees', 'telechargement', 'pause').filter((l) => u.role === 'admin' || l.proprietaire_id === u.id);
    const i = file.findIndex((l) => l.id === id);
    if (i < 0) throw new ErreurHttp(409, 'conflit', "Ce téléchargement n'est plus dans la file d'attente.");
    const j = sens === 'haut' ? i - 1 : sens === 'bas' ? i + 1 : sens === 'debut' ? 0 : file.length - 1;
    if (j >= 0 && j < file.length && j !== i) {
      const ids = file.map((l) => l.id);
      ids.splice(j, 0, ids.splice(i, 1)[0]!);
      const places = file.map((l) => l.ordre).sort((a, b) => a - b);
      const maj = this.db.prepare('UPDATE telechargements SET ordre = ? WHERE id = ?');
      ids.forEach((x, k) => maj.run(places[k]!, x));
      this.planifier();
    }
    return this.vue(this.ligne(id)!);
  }

  private async confier(l: LigneTelechargement): Promise<void> {
    // Transmission répond (ou revient) : une ligne qui était sur WebTorrent passe à Transmission, dans le même dossier
    // (il revérifie les morceaux déjà reçus).
    const cible = this.moteurPour(l);
    if (cible !== l.moteur) {
      this.db.prepare('UPDATE telechargements SET moteur = ? WHERE id = ?').run(cible, l.id);
      this.app.log.info({ id: l.id, de: l.moteur, vers: cible }, 'téléchargement confié à un autre moteur');
      await this.moteurs[l.moteur].retirer(l.id, false);
      this.vivant.delete(l.id);
      l = { ...l, moteur: cible };
    }
    if (!l.fichiers) {
      // Son tour est venu : on cherche les informations du torrent.
      this.db.prepare("UPDATE telechargements SET etat = 'metadonnees' WHERE id = ? AND etat = 'telechargement'").run(l.id);
      this.debutMeta.set(l.id, Date.now());
    }
    const moteur = this.moteurDe(l);
    moteur.demarrer();
    if (l.moteur === 'transmission') await this.preparerDossier(l.id);
    // Si le moteur n'est pas encore prêt, `surDemarrage` renverra tout.
    if (l.moteur === 'transmission') this.enregistrerTransmission(l);
    else {
      const fichiers = jsonOu<FichierTorrent[]>(l.fichiers, []);
      const choix = fichiers.filter((f) => f.choisi).map((f) => f.index);
      const magnet = l.source.startsWith('magnet:');
      moteur.envoyer({
        t: 'ajouter', id: l.id, dossier: this.dossier(l.id),
        ...(magnet ? { magnet: l.source } : { fichier: path.join(this.config.telechargements, l.source) }),
        ...(choix.length ? { choix } : {}),
      });
    }
  }

  /**
   * Dossier du torrent ouvert au groupe (`2770`) : Transmission (groupe canape) y écrit, Canapé y lit et y lie. Créé
   * sans chmod (voir dossiers.ts) ; un dossier qui existe déjà (version précédente, ou WebTorrent avant le passage à
   * Transmission) est ouvert au groupe avec son contenu.
   */
  private async preparerDossier(id: string): Promise<void> {
    const dossier = this.dossier(id);
    if (existsSync(dossier)) {
      const n = ouvrirAuGroupe(dossier);
      if (n) this.app.log.info({ id, entrees: n }, 'dossier du téléchargement ouvert au groupe canape pour Transmission');
    } else {
      creerDossierGroupe(dossier);
    }
    if (!ouvertAuGroupe(statSync(dossier).mode, true)) {
      this.app.log.warn({ id, dossier }, "le dossier du téléchargement n'est pas ouvert au groupe canape : Transmission ne pourra pas y écrire");
    }
  }

  /** Signale un dossier des téléchargements qui n'est pas en 2770 (groupe canape, setgid) : à corriger par l'installateur. */
  private verifierDossierTelechargements(): void {
    try {
      const mode = statSync(this.config.telechargements).mode;
      if (!ouvertAuGroupe(mode, true) || (mode & 0o2000) === 0) {
        this.app.log.warn({ dossier: this.config.telechargements, mode: (mode & 0o7777).toString(8) },
          "le dossier des téléchargements n'est pas en 2770 : Transmission risque de ne pas pouvoir y écrire (sudo deploiement/installer-transmission.sh le corrige)");
      }
    } catch {
      // Dossier absent : créé au premier téléchargement.
    }
  }

  private surDemarrage(nom: MoteurTorrent): void {
    for (const id of [...this.envoyes]) {
      const l = this.ligne(id);
      if (!l || !ACTIFS.includes(l.etat)) continue;
      if (l.moteur === nom || (nom === 'transmission' && this.moteurPour(l) === 'transmission')) this.suivre(this.confier(l));
    }
    this.planifier();
  }

  /** Le moteur est mort : les états connus ne valent plus (WebTorrent : les partages en cours s'arrêtent). */
  private surMort(nom: MoteurTorrent): void {
    for (const id of [...this.vivant.keys()]) if (this.ligne(id)?.moteur === nom) this.vivant.delete(id);
    if (nom === 'webtorrent') for (const id of [...this.partages]) if (this.ligne(id)?.moteur === 'webtorrent') this.suivre(this.finPartage(id));
  }

  private verifierDelais(): void {
    const maintenant = Date.now();
    for (const [id, debut] of this.debutMeta) {
      const l = this.ligne(id);
      if (!l || l.fichiers || l.etat !== 'metadonnees') { this.debutMeta.delete(id); continue; }
      if (maintenant - debut > DELAI_METADONNEES_MS) {
        const mt = this.vivant.get(id)?.messageTracker ?? l.message_tracker;
        this.suivre(this.echec(id, `Aucun pair n'a répondu : impossible de récupérer les informations du torrent.${mt ? ` ${mt}` : ''}`));
      }
    }
  }

  // ----- Messages du moteur -----

  private surMessage(m: DeEnfant, nom: MoteurTorrent): Promise<void> | void {
    switch (m.t) {
      case 'metadonnees': return this.surMetadonnees(m);
      case 'etat': this.surEtat(m.torrents); return;
      case 'termine': return this.surTermine(m.id);
      // WebTorrent retire lui-même le torrent en erreur ; Transmission donne déjà un message complet.
      case 'erreur': return this.echec(m.id, nom === 'webtorrent' ? this.messageMoteur(m.message) : m.message, { moteurDejaRetire: nom === 'webtorrent' });
      case 'partage_fini': return this.finPartage(m.id);
      default: return;
    }
  }

  private messageMoteur(brut: string): string {
    return `Le torrent n'a pas pu être téléchargé : ${brut}`;
  }

  private surEtat(liste: EtatTorrentEnfant[]): void {
    const maj = this.db.prepare('UPDATE telechargements SET octets_recus = ? WHERE id = ? AND octets_recus <> ?');
    for (const e of liste) {
      const l = this.ligne(e.id);
      const partage = l?.etat === 'termine' && l.en_partage === 1;
      if (!l || !(ACTIFS.includes(l.etat) || partage)) continue;
      this.vivant.set(e.id, e);
      if (e.octetsTotal > 0 && !partage) maj.run(e.octetsRecus, e.id, e.octetsRecus);
      const ratio = e.ratio ?? null;
      const mt = e.messageTracker ?? null;
      if (ratio !== l.ratio || mt !== l.message_tracker) {
        this.db.prepare('UPDATE telechargements SET ratio = ?, message_tracker = ? WHERE id = ?').run(ratio, mt, e.id);
      }
    }
  }

  private async surMetadonnees(m: Extract<DeEnfant, { t: 'metadonnees' }>): Promise<void> {
    const l = this.ligne(m.id);
    if (!l || !ACTIFS.includes(l.etat)) return;
    this.debutMeta.delete(m.id);
    if (m.fichiers.length > FICHIERS_MAX) {
      return this.echec(m.id, `Ce torrent contient trop de fichiers (plus de ${FICHIERS_MAX}).`);
    }
    // Reprise : le choix déjà fait est gardé ; sinon, le choix par défaut.
    let fichiers = jsonOu<FichierTorrent[] | null>(l.fichiers, null);
    if (!fichiers || fichiers.length !== m.fichiers.length) {
      fichiers = decrire(m.fichiers);
      const choix = choixParDefaut(fichiers);
      if (!choix.length) return this.echec(m.id, 'Ce torrent ne contient pas de vidéo.');
      fichiers = appliquerChoix(fichiers, choix);
    }
    const total = this.tailleChoisie(fichiers);
    if (this.quotaDepasse(l.proprietaire_id, l.id, total)) {
      return this.echec(m.id, 'Ton espace est plein : ce téléchargement dépasse ton quota.');
    }
    this.db.prepare("UPDATE telechargements SET nom = ?, fichiers = ?, octets_total = ?, etat = 'telechargement', prive = ? WHERE id = ?")
      .run(m.nom || l.nom, JSON.stringify(fichiers), total, m.prive ? 1 : l.prive, m.id);
    this.moteurDe(l).envoyer({ t: 'choisir', id: m.id, fichiers: fichiers.filter((f) => f.choisi).map((f) => f.index) });
  }

  private tailleChoisie(fichiers: FichierTorrent[]): number {
    return fichiers.filter((f) => f.choisi).reduce((n, f) => n + f.taille, 0);
  }

  /** Le propriétaire dépasserait-il son quota avec `total` octets de plus (cet envoi exclu) ? */
  private quotaDepasse(proprietaireId: number, id: string, total: number): boolean {
    const p = this.db.prepare('SELECT role, quota_octets FROM utilisateurs WHERE id = ?').get(proprietaireId) as { role: string; quota_octets: number | null } | undefined;
    if (!p || p.role === 'admin' || p.quota_octets === null) return false;
    return octetsUtilises(this.app, proprietaireId, id) + total > p.quota_octets;
  }

  /** Erreur : le torrent quitte le moteur, ses données partielles sont effacées. */
  private async echec(id: string, message: string, o: { moteurDejaRetire?: boolean; garderDonnees?: boolean } = {}): Promise<void> {
    const l = this.ligne(id);
    if (!l || !EN_COURS.includes(l.etat)) return;
    this.db.prepare("UPDATE telechargements SET etat = 'erreur', erreur = ?, termine_le = ? WHERE id = ?").run(message, maintenantIso(), id);
    this.liberer(id);
    this.partages.delete(id);
    if (!o.moteurDejaRetire) await this.moteurDe(l).retirer(id, !o.garderDonnees);
    else if (!o.garderDonnees) await rm(this.dossier(id), { recursive: true, force: true });
    await rm(this.fichierTorrent(id), { force: true });
    this.planifier();
  }

  private liberer(id: string): void {
    this.envoyes.delete(id);
    this.vivant.delete(id);
    this.debutMeta.delete(id);
  }

  private async surTermine(id: string): Promise<void> {
    const l = this.ligne(id);
    if (!l || l.etat !== 'telechargement') return;
    this.db.prepare("UPDATE telechargements SET etat = 'import', octets_recus = COALESCE(octets_total, octets_recus) WHERE id = ?").run(id);
    this.liberer(id);
    this.planifier();
    await this.importer(id, true);
  }

  // ----- Fin : les films arrivent dans la galerie -----

  /** `enLigne` : le torrent est encore dans le moteur (téléchargement qui vient de finir). */
  private async importer(id: string, enLigne = false): Promise<void> {
    if (this.imports.has(id)) return;
    this.imports.add(id);
    try {
      const l = this.ligne(id);
      if (!l) return;
      let partage: boolean;
      if (l.moteur === 'transmission') {
        // Le fichier reste en place (le film en est un lien physique) : le torrent est retiré ou partagé après l'import.
        if (!enLigne && (l.source.startsWith('magnet:') || existsSync(path.join(this.config.telechargements, l.source)))) this.enregistrerTransmission(l); // reprise après un arrêt : Transmission le retrouve par son empreinte
        partage = this.veutPartager(l);
        if (partage) { this.partages.add(id); this.demanderPartage(l); }
      } else {
        partage = this.config.torrentPartage > 0 && enLigne;
        if (partage) {
          this.partages.add(id);
          this.moteur.envoyer({ t: 'partager', id, ratio: this.config.torrentPartage, delaiMs: DUREE_PARTAGE_MAX_MS });
        } else if (enLigne) {
          await this.moteur.retirer(id, false);
        }
      }
      await this.importerFichiers(id, partage);
    } catch (e) {
      this.partages.delete(id);
      this.app.log.error({ err: e, id }, "import d'un torrent en erreur");
      await this.echec(id, `Les films n'ont pas pu être ajoutés à ta galerie : ${(e as Error).message}`, { garderDonnees: true });
    } finally {
      this.imports.delete(id);
    }
  }

  private async importerFichiers(id: string, partage: boolean): Promise<void> {
    const l = this.ligne(id);
    if (!l || l.etat !== 'import') return;
    const tm = l.moteur === 'transmission';
    const fichiers = jsonOu<FichierTorrent[]>(l.fichiers, []);
    const dossier = this.dossier(id);
    const dedans = (chemin: string): string => {
      const absolu = path.resolve(dossier, chemin);
      if (absolu !== dossier && !absolu.startsWith(dossier + path.sep)) throw new Error(`chemin suspect dans le torrent (${chemin})`);
      return absolu;
    };
    const videos = fichiers.filter((f) => f.choisi && estImportable(f));
    const sousTitres = associerSousTitres(videos, fichiers.filter((f) => f.choisi && f.sousTitres));
    const filmIds = jsonOu<string[]>(l.films, []);
    let doublons = 0;
    for (const v of videos) {
      const source = dedans(v.chemin);
      const existe = await stat(source).then((s) => s.isFile(), () => false);
      // Un import interrompu : la vidéo déjà déplacée dans la galerie n'est pas refaite.
      if (!existe) {
        if (filmIds.length) continue;
        throw new Error(`le fichier ${path.posix.basename(v.chemin)} est introuvable`);
      }
      let filmId: string;
      try {
        filmId = await this.med.creerFilm({
          proprietaireId: l.proprietaire_id, nomOrigine: path.posix.basename(v.chemin), source, surPlace: partage, lier: tm, taille: v.taille,
        });
      } catch (err) {
        if (err instanceof ErreurHttp && err.code === 'doublon') { doublons++; continue; } // déjà dans la galerie : ignoré
        throw err;
      }
      if (l.visibilite && l.visibilite !== 'prive') this.appliquerPartage(filmId, l.visibilite, jsonOu<number[]>(l.partages, []));
      filmIds.push(filmId);
      this.db.prepare('UPDATE telechargements SET films = ? WHERE id = ?').run(JSON.stringify(filmIds), id);
      for (const s of sousTitres.get(v.index) ?? []) {
        try {
          const octets = await readFile(dedans(s.chemin));
          if (octets.length > TAILLE_MAX_SOUS_TITRES) continue;
          await this.med.ajouterSousTitre(filmId, octets, path.posix.basename(s.chemin));
        } catch (err) {
          this.app.log.warn({ err, id }, 'sous-titres du torrent ignorés');
        }
      }
    }
    if (!filmIds.length) throw new Error(doublons ? 'déjà dans ta galerie' : 'aucune vidéo ni morceau à ajouter');
    this.db.prepare("UPDATE telechargements SET etat = 'termine', films = ?, termine_le = ?, erreur = NULL, en_partage = ? WHERE id = ?")
      .run(JSON.stringify(filmIds), maintenantIso(), tm && partage ? 1 : 0, id);
    if (tm) {
      if (partage) return; // le torrent et ses données restent pour le partage ; `.torrent` gardé pour la reprise
      // Pas de partage : Transmission l'oublie avec ses données, le film a les siennes.
      await this.transmission.retirer(id, true);
      await rm(dossier, { recursive: true, force: true });
      await rm(this.fichierTorrent(id), { force: true });
      return;
    }
    await rm(this.fichierTorrent(id), { force: true });
    if (!partage) await rm(dossier, { recursive: true, force: true });
  }

  /** Ratio de partage atteint (ou durée maximale, ou torrent retiré de Transmission) : le partage s'arrête, les données inutiles sont effacées. */
  private async finPartage(id: string): Promise<void> {
    if (!this.partages.delete(id)) return;
    const l = this.ligne(id);
    if (l) await this.moteurDe(l).retirer(id, false);
    this.db.prepare('UPDATE telechargements SET en_partage = 0 WHERE id = ?').run(id);
    await rm(this.fichierTorrent(id), { force: true });
    await this.viderDossier(id);
    this.suivre(this.rapatrier());
  }

  // ----- Modification et annulation par le propriétaire -----

  async modifier(u: UtilisateurConnecte, id: string, corps: CorpsModifTorrent): Promise<Telechargement> {
    const l = this.visible(u, id);
    if (!this.actif) throw interdit('Les torrents sont désactivés sur ce serveur.');
    if (corps.visibilite !== undefined || corps.partages !== undefined) {
      const t = this.definirPartage(u, id, corps);
      if (corps.fichiers === undefined && corps.pause === undefined) return t;
    }
    if (corps.fichiers === undefined && corps.pause === undefined) throw requeteInvalide('Rien à modifier (fichiers ou pause).');
    if (!['metadonnees', 'telechargement', 'pause'].includes(l.etat)) {
      throw new ErreurHttp(409, 'conflit', l.etat === 'erreur' ? "Ce téléchargement est en erreur : retire-le et ajoute-le de nouveau." : 'Ce téléchargement est terminé ou annulé.');
    }
    if (corps.pause !== undefined && typeof corps.pause !== 'boolean') throw requeteInvalide('« pause » doit valoir vrai ou faux.');

    let fichiers = jsonOu<FichierTorrent[] | null>(l.fichiers, null);
    let choix: number[] | null = null;
    if (corps.fichiers !== undefined) {
      if (!fichiers) throw new ErreurHttp(409, 'conflit', "Les informations du torrent ne sont pas encore reçues : attends un instant.");
      const liste = corps.fichiers;
      if (!Array.isArray(liste) || liste.some((n) => !Number.isInteger(n) || n < 0 || n >= fichiers!.length)) {
        throw requeteInvalide('La liste des fichiers choisis est invalide.');
      }
      choix = [...new Set(liste)];
      if (!choix.some((i) => fichiers![i] && estImportable(fichiers![i]!))) throw requeteInvalide('Choisis au moins une vidéo ou un morceau.');
      fichiers = appliquerChoix(fichiers, choix);
      const total = this.tailleChoisie(fichiers);
      if (this.quotaDepasse(l.proprietaire_id, l.id, total)) {
        throw new ErreurHttp(507, 'quota_depasse', 'Ton espace est plein : ce choix dépasse ton quota.');
      }
      this.db.prepare('UPDATE telechargements SET fichiers = ?, octets_total = ? WHERE id = ?').run(JSON.stringify(fichiers), total, id);
      if (this.envoyes.has(id) || (l.etat === 'pause' && l.moteur === 'transmission')) this.moteurDe(l).envoyer({ t: 'choisir', id, fichiers: choix });
    }

    if (corps.pause === true && l.etat !== 'pause') {
      this.db.prepare("UPDATE telechargements SET etat = 'pause' WHERE id = ?").run(id);
      this.liberer(id);
      await this.moteurDe(l).pause(id);
      this.planifier();
    } else if (corps.pause === false && l.etat === 'pause') {
      this.db.prepare('UPDATE telechargements SET etat = ? WHERE id = ?').run(fichiers ? 'telechargement' : 'metadonnees', id);
      this.planifier();
    }
    return this.vue(this.ligne(id)!);
  }

  /**
   * Relance une ligne en erreur. Données gardées (échec de l'ajout à la galerie) : l'import reprend depuis le dossier.
   * Sinon le torrent retourne dans la file (Transmission revérifie ce qui est déjà reçu).
   */
  async relancer(u: UtilisateurConnecte, id: string): Promise<Telechargement> {
    const l = this.visible(u, id);
    if (!this.actif) throw interdit('Les torrents sont désactivés sur ce serveur.');
    if (l.etat !== 'erreur') throw new ErreurHttp(409, 'conflit', "Ce téléchargement n'est pas en erreur : il n'y a rien à relancer.");
    if (this.imports.has(id)) throw new ErreurHttp(409, 'conflit', "L'ajout à ta galerie est déjà en cours.");
    const fichiers = jsonOu<FichierTorrent[] | null>(l.fichiers, null);
    // Import à reprendre seulement si les vidéos choisies sont bien sur le disque ; sinon (dossier vide, fichiers perdus),
    // le torrent est retéléchargé.
    const videos = fichiers?.filter((f) => f.choisi && estImportable(f)) ?? [];
    if (fichiers && videos.length > 0 && videos.every((f) => existsSync(path.join(this.dossier(id), f.chemin)))) {
      this.db.prepare("UPDATE telechargements SET etat = 'import', erreur = NULL, termine_le = NULL WHERE id = ?").run(id);
      this.suivre(this.importer(id));
      return this.vue(this.ligne(id)!);
    }
    if (!l.source.startsWith('magnet:') && !existsSync(path.join(this.config.telechargements, l.source))) {
      throw new ErreurHttp(409, 'conflit', "Le fichier .torrent n'est plus là : retire la ligne et ajoute le torrent de nouveau.");
    }
    const doublon = this.db.prepare(`SELECT 1 FROM telechargements WHERE info_hash = ? AND id <> ? AND (etat IN (${EN_COURS.map(() => '?').join(',')}) OR en_partage = 1)`)
      .get(l.info_hash, id, ...EN_COURS);
    if (doublon) throw new ErreurHttp(409, 'conflit', 'Ce torrent est déjà en cours de téléchargement.');
    if (l.octets_total !== null && this.quotaDepasse(l.proprietaire_id, id, l.octets_total)) {
      throw new ErreurHttp(507, 'quota_depasse', 'Ton espace est plein : libère de la place avant de relancer.');
    }
    this.db.prepare('UPDATE telechargements SET etat = ?, erreur = NULL, termine_le = NULL WHERE id = ?').run(fichiers ? 'telechargement' : 'metadonnees', id);
    this.planifier();
    if (!this.envoyes.has(id)) this.db.prepare("UPDATE telechargements SET etat = 'telechargement' WHERE id = ? AND etat = 'metadonnees'").run(id);
    return this.vue(this.ligne(id)!);
  }

  /** Arrête et efface un téléchargement en cours ; retire de la liste une ligne finie, en erreur ou annulée. */
  async retirer(u: UtilisateurConnecte, id: string): Promise<void> {
    const l = this.visible(u, id);
    if (l.etat === 'import') throw new ErreurHttp(409, 'conflit', "Les films sont en train d'être ajoutés à ta galerie : réessaie dans un instant.");
    if (['metadonnees', 'telechargement', 'pause'].includes(l.etat)) {
      this.db.prepare("UPDATE telechargements SET etat = 'annule', termine_le = ?, erreur = NULL WHERE id = ?").run(maintenantIso(), id);
      this.liberer(id);
      await this.moteurDe(l).retirer(id, true);
      await rm(this.dossier(id), { recursive: true, force: true });
      await rm(this.fichierTorrent(id), { force: true });
      this.planifier();
      return;
    }
    // Ligne finie, encore partagée : le torrent s'arrête ; les fichiers des films restent, le reste part.
    if (l.en_partage || this.partages.has(id)) {
      this.partages.delete(id);
      this.vivant.delete(id);
      await this.moteurDe(l).retirer(id, false);
    }
    // Ligne finie : retirée de la liste (les données gardées d'une erreur d'import partent avec elle).
    this.db.prepare('DELETE FROM telechargements WHERE id = ?').run(id);
    await rm(this.fichierTorrent(id), { force: true });
    await this.viderDossier(id);
    this.suivre(this.rapatrier());
  }
}
