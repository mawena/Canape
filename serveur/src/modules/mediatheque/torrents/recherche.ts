// Recherche de torrents sur des sources publiques (APIBay / The Pirate Bay, EZTV) : requêtes, lecture des réponses,
// nettoyage des noms. Aucune base de données ni État ici : tout est fonctionnel et testable sous Node.
//
// Firepower : les réponses viennent d'Internet. Elles sont toujours relues et filtrées ici, puis les liens magnet sont
// de nouveau validés par `analyserMagnet` avant l'ajout (le serveur ne fait jamais confiance à une source).
import type { LangueRecherche, ResultatRecherche as ResultatPartage, SourceRecherche } from '@canape/partage';
import { analyserRelease, langueDe, type AnalyseRelease } from './release.ts';
import { analyserMagnet, estVideo, EXTENSIONS_VIDEO_TORRENT } from './fichiers.ts';

/** Source interrogée (type partagé). */
export type SourceNom = SourceRecherche;

export const SOURCES: Record<SourceNom, { libelle: string; adresses: string[]; catégories: number[] }> = {
  apibay: {
    libelle: 'The Pirate Bay',
    adresses: ['https://apibay.org/q.php', 'https://apibay.org/q.php'],
    // 200 = vidéo, 201 = films, 205 = séries, 207 = films HD, 208 = séries HD. Le reste (`104` musique, `212`…)
    // sort en `autres` et n'est gardé que sur demande.
    catégories: [201, 207, 204, 205, 208],
  },
  eztv: {
    libelle: 'EZTV',
    adresses: ['https://eztvx.to/api/get-torrents'],
    catégories: [],
  },
  torznab: {
    libelle: 'Torznab (Jackett / Prowlarr)',
    adresses: [],
    catégories: [2000, 5000],
  },
};

/** Réponse brute d'APIBay : `info_hash` en hexadécimal, `size` en octets sous forme de chaîne. */
interface BrutApibay {
  id: string; name: string; info_hash: string; leechers: string; seeders: string; size: string; num_files: string;
  username: string; added: string; status: string; category: string; imdb: string;
}

/** Réponse brute d'EZTV : `hash` en hexadécimal, `size_bytes` en chaîne. */
interface BrutEztv {
  id: number; hash: string; filename: string; size_bytes: string; seeds: number; peers: number; date_released_unix: number;
  magnet_url: string; imdb_id: string;
}

/** Résultat présenté à l'utilisateur (jamais un objet de la source tel quel). */
export type ResultatRecherche = Omit<ResultatPartage, 'raison' | 'image' | keyof Omit<AnalyseRelease, 'langue'>>;

/** Langue devinée dans le nom du torrent (le serveur ne la vérifie pas : c'est un tri, pas une promesse). */
export type Langue = LangueRecherche;

/** Vidéo principale d'un torrent d'après son nom : extension et taille devinable (0 si inconnue). */
const EXTENSIONS = new RegExp(`\\.(${EXTENSIONS_VIDEO_TORRENT.join('|')})$`, 'i');

/** Nettoyage doux d'un nom de torrent téléchargé : sans caractères de contrôle ni surlongueur. */
export function nettoyerNom(brut: string): string {
  return brut.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
}

/** Le nom annonce une vidéo (ou la racine d'un coffret, sans extension mais avec des marqueurs connus). */
export function estProbablementVideo(nom: string): boolean {
  if (EXTENSIONS.test(nom)) return true;
  // Un coffret APIBay est `Nom.2024.1080p.BluRay.x264-Grp` : plusieurs fichiers, dont des vidéos.
  return /\.(mkv|mp4|avi|m4v|mov|webm)\b/i.test(nom) || EXTENSIONS.test(`${nom}.mkv`);
}

// ----- Requêtes -----

/** Adresse APIBay pour une recherche, filtrée par catégories (jamais tout l'index). */
export function adresseApibay(requete: string, catégories = SOURCES.apibay.catégories): URL {
  const u = new URL(SOURCES.apibay.adresses[0]!);
  u.searchParams.set('q', requete);
  u.searchParams.set('cat', catégories.join(','));
  return u;
}

/** Adresse EZTV (API sans clé, 100 résultats par page, tours de pages). */
export function adresseEztv(requete: string, tour = 1): URL {
  const u = new URL(SOURCES.eztv.adresses[0]!);
  u.searchParams.set('limit', '100');
  u.searchParams.set('page', String(tour));
  u.searchParams.set('keywords', requete);
  return u;
}

// ----- Lecture des réponses -----

/** Adresse de recherche Torznab (`base` : flux du indexeur, ex. `…/api/v2.0/indexers/all/results/torznab/api`). */
export function adresseTorznab(base: string, cle: string, requete: string, type?: 'film' | 'serie'): URL {
  const u = new URL(base);
  u.searchParams.set('apikey', cle);
  u.searchParams.set('t', type === 'serie' ? 'tvsearch' : type === 'film' ? 'movie' : 'search');
  u.searchParams.set('q', requete);
  u.searchParams.set('cat', type === 'serie' ? '5000' : type === 'film' ? '2000' : '2000,5000');
  return u;
}

/** Réponse texte (XML) d'une source Torznab, bornée en taille et en durée. `null` : pas de réponse utile. */
export async function chercherXml(url: URL): Promise<string | null> {
  let r: Response;
  try {
    r = await fetch(url, { headers: { Accept: 'application/xml', 'User-Agent': 'Canape (recherche de films)' }, signal: AbortSignal.timeout(20_000) });
  } catch { return null; }
  if (!r.ok) return null;
  const t = await r.text().catch(() => '');
  return t && t.length <= 4_000_000 && /<rss[\s>]/.test(t) ? t : null;
}

/** Réponse JSON d'une source, bornée en taille et en durée. `null` si le serveur ne répond pas utilement. */
export async function chercherBrut(url: URL): Promise<unknown | null> {
  let r: Response;
  try {
    r = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'Canape (recherche de films)' },
      signal: AbortSignal.timeout(12_000),
    });
  } catch { return null; }
  if (!r.ok) return null;
  const texte = await r.text().catch(() => '');
  if (!texte || texte.length > 4_000_000) return null;
  try { return JSON.parse(texte); } catch { return null; }
}

const entier = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
};
const texte = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Lignes APIBay exploitables (vidéo lisible, hash hexadécimal de 40). */
export function lireApibay(brut: unknown): ResultatRecherche[] {
  if (!Array.isArray(brut)) return [];
  const sortie: ResultatRecherche[] = [];
  for (const ligne of brut as BrutApibay[]) {
    if (!ligne || typeof ligne !== 'object') continue;
    const hash = texte(ligne.info_hash).toLowerCase();
    if (!/^[0-9a-f]{40}$/.test(hash)) continue;
    const nom = nettoyerNom(texte(ligne.name));
    // APIBay répond par une ligne `No results returned` (hash de zéros) quand il n'y a rien.
    if (!nom || /^no results/i.test(nom) || hash === '0'.repeat(40)) continue;
    if (!estProbablementVideo(nom)) continue;
    const cat = entier(ligne.category);
    // Catégories vidéo seulement (200 à 299). Les autres index (audio, logiciels) ne sont pas des films à montrer.
    if (cat < 200 || cat >= 300) continue;
    sortie.push({
      id: `apibay:${hash}`, source: 'apibay', nom, taille: entier(ligne.size), seeders: entier(ligne.seeders),
      leechers: entier(ligne.leechers), date: ligne.added ? new Date(entier(ligne.added) * 1000).toISOString() : null,
      catégorie: catégorieApibay(cat), langue: langueDe(nom), magnet: magnetDe(`apibay:${hash}`, hash, nom), imdb: texte(ligne.imdb) || null,
    });
  }
  return sortie;
}

/** Lignes EZTV exploitables (l'API renvoie des torrents d'épisodes récents). */
export function lireEztv(brut: unknown): ResultatRecherche[] {
  const t = brut as { torrents?: unknown } | null;
  if (!t || !Array.isArray(t.torrents)) return [];
  const sortie: ResultatRecherche[] = [];
  for (const ligne of t.torrents as BrutEztv[]) {
    if (!ligne || typeof ligne !== 'object') continue;
    const hash = texte(ligne.hash).toLowerCase();
    if (!/^[0-9a-f]{40}$/.test(hash)) continue;
    const nom = nettoyerNom(texte(ligne.filename) || texte(ligne.magnet_url.split('dn=')[1]?.split('&')[0] ?? ''));
    if (!nom || !EXTENSIONS.test(nom)) continue;
    sortie.push({
      id: `eztv:${hash}`, source: 'eztv', nom, taille: entier(ligne.size_bytes), seeders: entier(ligne.seeds),
      leechers: entier(ligne.peers), date: ligne.date_released_unix ? new Date(ligne.date_released_unix * 1000).toISOString() : null,
      catégorie: 'Série', langue: langueDe(nom), magnet: magnetDe(`eztv:${hash}`, hash, nom), imdb: texte(ligne.imdb_id).replace(/^tt/, '') || null,
    });
  }
  return sortie;
}

const decoderXml = (s: string): string => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

/** Un élément du flux Torznab, avant résolution : le hash vient de l'attribut `infohash`, d'un magnet, ou plus tard du lien. */
interface LigneTorznab { res: ResultatRecherche | null; lien: string; nom: string; base: Omit<ResultatRecherche, 'id' | 'magnet' | 'nom'> }

function extraireTorznab(xml: string): LigneTorznab[] {
  const sortie: LigneTorznab[] = [];
  for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const attr = (nom: string): string => {
      const m = new RegExp(`<torznab:attr\\s+name="${nom}"\\s+value="([^"]*)"`).exec(item!);
      return m ? decoderXml(m[1]!) : '';
    };
    const balise = (nom: string): string => {
      const m = new RegExp(`<${nom}>([\\s\\S]*?)</${nom}>`).exec(item!);
      return m ? decoderXml(m[1]!.trim()) : '';
    };
    const nom = nettoyerNom(balise('title'));
    if (!nom || !estProbablementVideo(nom)) continue;
    const seeders = entier(attr('seeders'));
    const date = Date.parse(balise('pubDate'));
    const base = {
      source: 'torznab' as const, indexeur: balise('prowlarrindexer') || balise('jackettindexer') || null, taille: entier(attr('size') || balise('size')), seeders,
      leechers: Math.max(0, entier(attr('peers')) - seeders), date: Number.isNaN(date) ? null : new Date(date).toISOString(),
      catégorie: /^5/.test(attr('category')) ? 'Série' : 'Film', langue: langueDe(nom), imdb: attr('imdbid').replace(/^tt/, '') || null,
    };
    const lien = balise('link');
    const hash = (attr('infohash') || /btih:([0-9a-fA-F]{40})/.exec(attr('magneturl') + lien)?.[1] || '').toLowerCase();
    sortie.push({ res: /^[0-9a-f]{40}$/.test(hash) ? { ...base, id: `torznab:${hash}`, nom, magnet: magnetDe('', hash, nom) } : null, lien, nom, base });
  }
  return sortie;
}

/** Lignes d'un flux Torznab portant déjà leur hash (sans appel réseau). */
export function lireTorznab(xml: string): ResultatRecherche[] {
  return extraireTorznab(xml).flatMap((l) => (l.res ? [l.res] : []));
}

/**
 * Comme `lireTorznab`, mais résout aussi les éléments sans hash (trackers francophones) : le lien de Prowlarr redirige
 * vers un magnet, dont on ne lit que le hash. Seuls les liens de la même origine que l'indexeur sont suivis ; au plus
 * `max` éléments, les mieux fournis d'abord.
 */
export async function lireTorznabResolu(xml: string, origine: string, max = 30): Promise<ResultatRecherche[]> {
  const lignes = extraireTorznab(xml);
  const aResoudre = lignes.filter((l) => !l.res && l.lien.startsWith(`${origine}/`))
    .sort((x, y) => y.base.seeders - x.base.seeders).slice(0, max);
  await Promise.all(aResoudre.map(async (l) => {
    try {
      const r = await fetch(l.lien, { redirect: 'manual', signal: AbortSignal.timeout(8_000) });
      const hash = (/btih:([0-9a-fA-F]{40})/.exec(r.headers.get('location') ?? '')?.[1] ?? '').toLowerCase();
      if (hash) l.res = { ...l.base, id: `torznab:${hash}`, nom: l.nom, magnet: magnetDe('', hash, l.nom) };
    } catch { /* lien muet : l'élément est simplement écarté */ }
  }));
  return lignes.flatMap((l) => (l.res ? [l.res] : []));
}

export const LECTURES: Record<SourceNom, (brut: unknown) => ResultatRecherche[]> = {
  apibay: lireApibay, eztv: lireEztv, torznab: (brut) => (typeof brut === 'string' ? lireTorznab(brut) : []),
};

/** Lien magnet reconstruit (trackers publics standards TPB/EZTV, retirés ensuite par `securiserMagnet`). */
const TRACKERS_PUBLICS = [
  'udp://tracker.opentrackr.org:1337/announce',
  'udp://open.stealth.si:80/announce',
  'udp://tracker.torrent.eu.org:451/announce',
  'udp://exodus.desync.com:6969/announce',
];
export function magnetDe(_id: string, hash: string, nom: string): string {
  const tr = TRACKERS_PUBLICS.map((t) => `&tr=${encodeURIComponent(t)}`).join('');
  return `magnet:?xt=urn:btih:${hash}&dn=${encodeURIComponent(nom)}${tr}`;
}

function catégorieApibay(cat: number): string {
  if (cat === 205 || cat === 208) return 'Série';
  if (cat === 204) return 'Clip';
  return 'Film';
}

/** Tri : les langues françaises d'abord si demandé, puis les seeders (les disponibles en tête). */
export function classer(resultats: ResultatRecherche[], vfDAbord: boolean): ResultatRecherche[] {
  if (!vfDAbord) return [...resultats].sort((a, b) => b.seeders - a.seeders);
  const rang: Record<Langue, number> = { vf: 0, multi: 1, vostfr: 2, inconnue: 3 };
  return [...resultats].sort((a, b) => rang[langueDe(a.nom)] - rang[langueDe(b.nom)] || b.seeders - a.seeders);
}

/** Plafond des résultats renvoyés. */
export const PLAFOND_RESULTATS = 200;

/**
 * Garde au plus `max` résultats sans qu'une source n'évince les autres (les seeders d'EZTV ne doivent pas chasser Torznab) :
 * chaque source a droit à une part égale, le reste est redistribué dans l'ordre reçu. L'ordre de la liste est conservé.
 */
export function plafonner<T extends { source: string }>(liste: T[], max = PLAFOND_RESULTATS): T[] {
  if (liste.length <= max) return liste;
  const sources = [...new Set(liste.map((r) => r.source))];
  const part = Math.floor(max / sources.length);
  const pris = new Set<T>();
  const compte = new Map<string, number>();
  for (const r of liste) {
    const n = compte.get(r.source) ?? 0;
    if (n < part) { pris.add(r); compte.set(r.source, n + 1); }
  }
  for (const r of liste) {
    if (pris.size >= max) break;
    pris.add(r);
  }
  return liste.filter((r) => pris.has(r));
}

/** Adresse de l'affiche d'un résultat, servie par Canapé (jamais l'adresse d'un site externe). */
export function adresseAffiche(titre: string, annee: number | null, serie: boolean): string {
  const p = new URLSearchParams({ titre });
  if (annee) p.set('annee', String(annee));
  p.set('type', serie ? 'serie' : 'film');
  return `/api/recherche/affiche?${p.toString()}`;
}

/** Résultat complet pour le client : ligne brute + analyse du nom + affiche. */
export function enrichir(r: ResultatRecherche): ResultatPartage {
  const a = analyserRelease(r.nom);
  const serie = a.saison !== null || a.episode !== null || r.catégorie === 'Série';
  return { ...r, ...a, langue: r.langue, image: adresseAffiche(a.titre, a.annee, serie) };
}

// ----- Garde-fous sur les liens trouvés -----

/** Taille d'un magnet téléchargé ≠ d'un lien collé : on garde les mêmes règles, en souplesse. */
export function verifierMagnet(magnet: string): string | null {
  try { return analyserMagnet(magnet).magnet; } catch { return null; }
}

/**
 * Enlève les doublons (même hash, ou même nom avec même taille) et garde l'ordre. Deux sources peuvent renvoyer le
 * même torrent : l'empreinte est le seul critère sûr, le nom ne sert qu'entre résultats exactement identiques.
 */
export function dedoublonner(resultats: ResultatRecherche[]): ResultatRecherche[] {
  const vus = new Set<string>();
  const sortie: ResultatRecherche[] = [];
  for (const r of resultats) {
    const cle = `${r.nom.toLowerCase()}|${r.taille}`;
    if (vus.has(r.id) || vus.has(cle)) continue;
    vus.add(r.id);
    vus.add(cle);
    sortie.push(r);
  }
  return sortie;
}

export { estVideo, langueDe };
