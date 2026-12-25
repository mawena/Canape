import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import path from 'node:path';

export interface ServeurIce {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export interface Config {
  hote: string;
  port: number;
  urlPublique: string;
  /** Origine (schéma + hôte + port) de `urlPublique`, utilisée pour le contrôle d'`Origin`. */
  origine: string;
  /** `true` si l'adresse publique est en HTTPS (cookie Secure, HSTS). */
  https: boolean;
  derriereProxy: boolean;
  donnees: string;
  films: string;
  cache: string;
  televersements: string;
  /** Torrents activés (`CANAPE_TORRENTS`). */
  torrents: boolean;
  /** Données des torrents en cours (`<id>/…`) et `.torrent` gardés (`.torrents/`). */
  telechargements: string;
  /** Téléchargements actifs en même temps. */
  torrentSimultanes: number;
  /** Dossier local des téléchargements en cours (Transmission les déplace à la fin vers le dossier final) ; vide = écrire directement dans le dossier final. */
  torrentPartiel: string;
  /** Octets/s reçus au plus (0 = sans limite). */
  torrentDebitMax: number;
  /** Octets/s envoyés au plus (0 = sans limite). */
  torrentEnvoiMax: number;
  /** Ratio de partage après la fin (0 = on arrête dès la fin). */
  torrentPartage: number;
  /** Port d'écoute des pairs (0 = au hasard). */
  torrentPort: number;
  /** Interne (essais) : ni DHT, ni trackers publics, ni UPnP/NAT-PMP, ni découverte locale ; suivi plus rapide. */
  torrentIsole: boolean;
  /** Interne (essais) : pairs `hôte:port` ajoutés à chaque torrent (un `.torrent` ne dit pas où est le pair local). */
  torrentPairs: string[];
  /** Moteur des torrents : `auto` (Transmission s'il répond, sinon WebTorrent), `transmission` ou `webtorrent`. */
  torrentMoteur: 'auto' | 'transmission' | 'webtorrent';
  /** Adresse du RPC de Transmission (`CANAPE_TRANSMISSION_URL`). */
  transmissionUrl: string;
  transmissionUtilisateur: string;
  transmissionMotDePasse: string;
  /** Partage des torrents privés après la fin : `null` = toujours (jusqu'à ce que l'utilisateur les retire), sinon un ratio. */
  torrentPartagePrives: number | null;
  /** Octets. */
  televersementMax: number;
  quotaDefaut: number;
  cacheMax: number;
  transcodageFils: number;
  transcodagePriorite: number;
  preparationAuto: boolean;
  /**
   * Remplacer l'original par la version préparée complète (`CANAPE_REMPLACER_ORIGINAUX`) : `oui` (défaut), `non`, ou
   * l'identifiant d'un film pour l'essayer sur lui seul en gardant son original.
   */
  remplacerOriginaux: string;
  /** Charge système maximale (charge moyenne par cœur) avant de lancer une version allégée (`CANAPE_QUALITES_CHARGE`, 0.8). */
  qualitesCharge: number;
  /** Interne (essais) : durée de l'entracte entre deux films, en secondes (`CANAPE_ENTRACTE_SECONDES`, 300 par défaut). */
  entracteSecondes: number;
  tmdbCle: string;
  /** Retrouver en ligne (MusicBrainz) les étiquettes manquantes des morceaux (`CANAPE_MUSICBRAINZ`, actif par défaut). */
  musicbrainz: boolean;
  /** Recherche IA : adresse de service compatible OpenAI (vide : recherche IA désactivée). */
  iaAdresse: string;
  /** Source de recherche Torznab (Jackett, Prowlarr) : trackers francophones. Vide : désactivée (`CANAPE_TORZNAB_URL`, `CANAPE_TORZNAB_CLE`). */
  torznabAdresse: string;
  torznabCle: string;
  iaModele: string;
  iaCle: string;
  ice: ServeurIce[];
  turnUrls: string[];
  turnSecret: string;
  tlsCert: string;
  tlsCle: string;
  /** Connexion facultative par Portier (OpenID Connect) ; `null` = désactivée (défaut). */
  portier: ConfigPortier | null;
}

export interface ConfigPortier {
  /** Émetteur (`issuer`) sans « / » final, ex. `https://portier.mawena.cloud`. */
  emetteur: string;
  clientId: string;
  clientSecret: string;
  /** Adresse de retour (`redirect_uri`) déclarée chez Portier. */
  retour: string;
  /** Nom Portier (`preferred_username`) ou e-mail, en minuscules → identifiant du compte Canapé lié. */
  comptes: Map<string, string>;
}

export const ICE_DEFAUT: ServeurIce[] = [{ urls: 'stun:stun.l.google.com:19302' }];

const UNITES: Record<string, number> = {
  '': 1, B: 1,
  K: 1024, KB: 1024, KO: 1024, KIB: 1024,
  M: 1024 ** 2, MB: 1024 ** 2, MO: 1024 ** 2, MIB: 1024 ** 2,
  G: 1024 ** 3, GB: 1024 ** 3, GO: 1024 ** 3, GIB: 1024 ** 3,
  T: 1024 ** 4, TB: 1024 ** 4, TO: 1024 ** 4, TIB: 1024 ** 4,
};

/** « 100G », « 512M », « 1.5 Go », « 1024 » → octets. */
export function analyserTaille(valeur: string, nom = 'taille'): number {
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*([a-zA-Z]*)\s*$/.exec(valeur);
  const facteur = m ? UNITES[(m[2] ?? '').toUpperCase()] : undefined;
  if (!m || facteur === undefined) throw new Error(`${nom} : taille invalide (« ${valeur} », attendu par exemple 100G ou 512M).`);
  return Math.floor(Number((m[1] ?? '0').replace(',', '.')) * facteur);
}

/** Lit un fichier `CLÉ=valeur` (lignes vides et `#` ignorées, guillemets facultatifs). */
export function lireFichierConfig(chemin: string): Record<string, string> {
  const valeurs: Record<string, string> = {};
  for (const brut of readFileSync(chemin, 'utf8').split(/\r?\n/)) {
    const ligne = brut.trim();
    if (!ligne || ligne.startsWith('#')) continue;
    const i = ligne.indexOf('=');
    if (i < 1) continue;
    const cle = ligne.slice(0, i).trim();
    let val = ligne.slice(i + 1).trim();
    if (val.length >= 2 && ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'")))) {
      val = val.slice(1, -1);
    }
    valeurs[cle] = val;
  }
  return valeurs;
}

function entier(v: string | undefined, defaut: number, nom: string, min: number, max: number): number {
  if (v === undefined || v === '') return defaut;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`${nom} doit être un entier entre ${min} et ${max} (reçu « ${v} »).`);
  }
  return n;
}

function booleen(v: string | undefined, defaut: boolean): boolean {
  if (v === undefined || v === '') return defaut;
  return ['1', 'true', 'oui', 'yes', 'on'].includes(v.toLowerCase());
}

function choix<T extends string>(v: string | undefined, valeurs: readonly T[], defaut: T, nom: string): T {
  if (v === undefined || v.trim() === '') return defaut;
  const m = v.trim().toLowerCase() as T;
  if (!valeurs.includes(m)) throw new Error(`${nom} doit valoir ${valeurs.join(', ')} (reçu « ${v} »).`);
  return m;
}

/** `toujours` (défaut) → `null` ; sinon un ratio (0 = on arrête dès la fin). */
function partagePrives(v: string | undefined): number | null {
  if (v === undefined || v.trim() === '' || v.trim().toLowerCase() === 'toujours') return null;
  return decimal(v, 0, 'CANAPE_TORRENT_PARTAGE_PRIVES', 0, 1000);
}

/** `nom:identifiant, autre@exemple.fr:identifiant2` → table (clés en minuscules). */
export function analyserComptesPortier(v: string): Map<string, string> {
  const table = new Map<string, string>();
  for (const brut of v.split(',')) {
    const morceau = brut.trim();
    if (!morceau) continue;
    const i = morceau.lastIndexOf(':');
    const cle = i > 0 ? morceau.slice(0, i).trim().toLowerCase() : '';
    const identifiant = i > 0 ? morceau.slice(i + 1).trim() : '';
    if (!cle || !identifiant) {
      throw new Error(`CANAPE_PORTIER_COMPTES : « ${morceau} » n'est pas de la forme nom-portier:identifiant-canape.`);
    }
    table.set(cle, identifiant);
  }
  return table;
}

function configPortier(v: Record<string, string | undefined>, urlPublique: string): ConfigPortier | null {
  if (!booleen(v['CANAPE_PORTIER'], false)) return null;
  const emetteur = (v['CANAPE_PORTIER_EMETTEUR'] || 'https://portier.mawena.cloud').trim().replace(/\/+$/, '');
  try {
    const u = new URL(emetteur);
    if (u.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)) throw new Error('https attendu');
  } catch {
    throw new Error(`CANAPE_PORTIER_EMETTEUR n'est pas une adresse https valide (« ${emetteur} »).`);
  }
  let clientSecret = v['CANAPE_PORTIER_SECRET'] || '';
  const fichierSecret = v['CANAPE_PORTIER_SECRET_FICHIER'] || '';
  if (!clientSecret && fichierSecret) {
    try {
      clientSecret = readFileSync(fichierSecret, 'utf8').trim();
    } catch (e) {
      throw new Error(`CANAPE_PORTIER_SECRET_FICHIER illisible (« ${fichierSecret} » : ${(e as Error).message}).`);
    }
  }
  if (!clientSecret) throw new Error('CANAPE_PORTIER=1 demande CANAPE_PORTIER_SECRET ou CANAPE_PORTIER_SECRET_FICHIER.');
  const retour = (v['CANAPE_PORTIER_RETOUR'] || `${urlPublique}/api/portier/retour`).trim();
  try {
    new URL(retour);
  } catch {
    throw new Error(`CANAPE_PORTIER_RETOUR n'est pas une adresse valide (« ${retour} »).`);
  }
  return {
    emetteur,
    clientId: (v['CANAPE_PORTIER_CLIENT_ID'] || 'canape').trim(),
    clientSecret,
    retour,
    comptes: analyserComptesPortier(v['CANAPE_PORTIER_COMPTES'] || ''),
  };
}

function decimal(v: string | undefined, defaut: number, nom: string, min: number, max: number): number {
  if (v === undefined || v === '') return defaut;
  const n = Number(v.replace(',', '.'));
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new Error(`${nom} doit être un nombre entre ${min} et ${max} (reçu « ${v} »).`);
  }
  return n;
}

function taille(v: string | undefined, defaut: string, nom: string): number {
  return analyserTaille(v === undefined || v === '' ? defaut : v, nom);
}

/**
 * Construit la configuration. `env` : variables d'environnement (prioritaires sur le fichier) ;
 * `fichier` : chemin d'un fichier `CLÉ=valeur` facultatif (sinon `CANAPE_CONFIG`).
 */
export function chargerConfig(env: Record<string, string | undefined> = process.env, fichier: string | null = null): Config {
  const chemin = fichier ?? env['CANAPE_CONFIG'] ?? null;
  const v: Record<string, string | undefined> = chemin ? lireFichierConfig(chemin) : {};
  for (const [k, val] of Object.entries(env)) if (k.startsWith('CANAPE_') && val !== undefined) v[k] = val;

  let ice = ICE_DEFAUT;
  if (v['CANAPE_ICE']) {
    try {
      const j: unknown = JSON.parse(v['CANAPE_ICE']);
      if (!Array.isArray(j)) throw new Error("ce n'est pas une liste");
      ice = j as ServeurIce[];
    } catch (e) {
      throw new Error(`CANAPE_ICE n'est pas du JSON valide (${(e as Error).message}).`);
    }
  }

  const urlPublique = (v['CANAPE_URL_PUBLIQUE'] || 'http://localhost:8080').replace(/\/+$/, '');
  let origine: string;
  try {
    origine = new URL(urlPublique).origin;
  } catch {
    throw new Error(`CANAPE_URL_PUBLIQUE n'est pas une adresse valide (« ${urlPublique} »).`);
  }
  const fils = Math.max(1, Math.floor(availableParallelism() / 2));

  return {
    hote: v['CANAPE_HOTE'] || '127.0.0.1',
    port: entier(v['CANAPE_PORT'], 8080, 'CANAPE_PORT', 0, 65535),
    urlPublique,
    origine,
    https: origine.startsWith('https:'),
    derriereProxy: booleen(v['CANAPE_DERRIERE_PROXY'], false),
    donnees: path.resolve(v['CANAPE_DONNEES'] || './donnees'),
    films: path.resolve(v['CANAPE_FILMS'] || './films'),
    cache: path.resolve(v['CANAPE_CACHE'] || './cache'),
    televersements: path.resolve(v['CANAPE_TELEVERSEMENTS'] || './televersements'),
    torrents: booleen(v['CANAPE_TORRENTS'], true),
    // Par défaut à côté des envois (VPS : /srv/canape/telechargements), pour qu'une mise à jour sans ce réglage dans
    // canape.conf n'aille pas écrire dans le dossier de l'application, où le service n'a pas le droit d'écrire.
    telechargements: path.resolve(
      v['CANAPE_TELECHARGEMENTS']
        || path.join(path.dirname(path.resolve(v['CANAPE_TELEVERSEMENTS'] || './televersements')), 'telechargements'),
    ),
    torrentPartiel: (v['CANAPE_TORRENT_PARTIEL'] ?? '').trim(),
    torrentSimultanes: entier(v['CANAPE_TORRENT_SIMULTANES'], 2, 'CANAPE_TORRENT_SIMULTANES', 1, 50),
    torrentDebitMax: taille(v['CANAPE_TORRENT_DEBIT_MAX'], '0', 'CANAPE_TORRENT_DEBIT_MAX'),
    torrentEnvoiMax: taille(v['CANAPE_TORRENT_ENVOI_MAX'], '1M', 'CANAPE_TORRENT_ENVOI_MAX'),
    torrentPartage: decimal(v['CANAPE_TORRENT_PARTAGE'], 0, 'CANAPE_TORRENT_PARTAGE', 0, 1000),
    torrentPort: entier(v['CANAPE_TORRENT_PORT'], 0, 'CANAPE_TORRENT_PORT', 0, 65535),
    torrentMoteur: choix(v['CANAPE_TORRENT_MOTEUR'], ['auto', 'transmission', 'webtorrent'] as const, 'auto', 'CANAPE_TORRENT_MOTEUR'),
    transmissionUrl: v['CANAPE_TRANSMISSION_URL'] || 'http://127.0.0.1:9091/transmission/rpc',
    transmissionUtilisateur: v['CANAPE_TRANSMISSION_UTILISATEUR'] || '',
    transmissionMotDePasse: v['CANAPE_TRANSMISSION_MOT_DE_PASSE'] || '',
    torrentPartagePrives: partagePrives(v['CANAPE_TORRENT_PARTAGE_PRIVES']),
    torrentIsole: booleen(v['CANAPE_TORRENT_ISOLE'], false),
    torrentPairs: (v['CANAPE_TORRENT_PAIRS'] || '').split(',').map((s) => s.trim()).filter(Boolean),
    televersementMax: taille(v['CANAPE_TELEVERSEMENT_MAX'], '100G', 'CANAPE_TELEVERSEMENT_MAX'),
    quotaDefaut: taille(v['CANAPE_QUOTA_DEFAUT'], '100G', 'CANAPE_QUOTA_DEFAUT'),
    cacheMax: taille(v['CANAPE_CACHE_MAX'], '20G', 'CANAPE_CACHE_MAX'),
    transcodageFils: entier(v['CANAPE_TRANSCODAGE_FILS'], fils, 'CANAPE_TRANSCODAGE_FILS', 1, 256),
    transcodagePriorite: entier(v['CANAPE_TRANSCODAGE_PRIORITE'], 10, 'CANAPE_TRANSCODAGE_PRIORITE', 0, 19),
    preparationAuto: booleen(v['CANAPE_PREPARATION_AUTO'], true),
    remplacerOriginaux: v['CANAPE_REMPLACER_ORIGINAUX']?.trim() || 'oui',
    qualitesCharge: Number.isFinite(Number(v['CANAPE_QUALITES_CHARGE'])) && Number(v['CANAPE_QUALITES_CHARGE']) > 0
      ? Number(v['CANAPE_QUALITES_CHARGE']) : 0.8,
    entracteSecondes: entier(v['CANAPE_ENTRACTE_SECONDES'], 300, 'CANAPE_ENTRACTE_SECONDES', 1, 3600),
    tmdbCle: v['CANAPE_TMDB_CLE'] || '',
    musicbrainz: booleen(v['CANAPE_MUSICBRAINZ'], true),
    iaAdresse: v['CANAPE_IA_ADRESSE'] || '',
    torznabAdresse: (v['CANAPE_TORZNAB_URL'] || '').trim(),
    torznabCle: v['CANAPE_TORZNAB_CLE'] || '',
    iaModele: v['CANAPE_IA_MODELE'] || 'llama-3.3-70b',
    iaCle: v['CANAPE_IA_CLE'] || '',
    ice,
    turnUrls: (v['CANAPE_TURN_URLS'] || '').split(',').map((s) => s.trim()).filter(Boolean),
    turnSecret: v['CANAPE_TURN_SECRET'] || '',
    tlsCert: v['CANAPE_TLS_CERT'] || '',
    tlsCle: v['CANAPE_TLS_CLE'] || '',
    portier: configPortier(v, urlPublique),
  };
}
