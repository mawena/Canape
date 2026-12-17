// Analyse du nom d'une release (`Matrix.COLLECTION.1999.2160p.BluRay.x265-QTZ`) : titre propre, année, saison/épisode,
// clé de regroupement, qualité, codec, HDR, audio, groupe. Fonction pure : aucun accès réseau ni base.
import type { LangueRecherche, ResultatRecherche } from '@canape/partage';

/** Champs structurés d'une release (tous renseignés, `null` quand le nom ne les donne pas). */
export type AnalyseRelease = Pick<ResultatRecherche,
  'titre' | 'annee' | 'saison' | 'episode' | 'cleTitre' | 'resolution' | 'sourceVideo' | 'codec' | 'hdr' | 'audio' | 'equipe'
  | 'langue' | 'versionLangue'>;

/** Langue devinée dans un nom (`FRENCH`, `TRUEFRENCH`, `VFF`, `VF2`, `VFQ`, `DUAL`, `MULTI`, `VOSTFR`…). */
export function langueDe(nom: string): LangueRecherche {
  const n = nom.toUpperCase();
  if (/\b(VOSTFR|VOST|SUBFRENCH|SUBFR?)\b/.test(n)) return 'vostfr';
  if (/\b(MULTI|DUAL)\b/.test(n)) return 'multi';
  if (/\b(TRUEFRENCH|FRENCH|VF[FQI2]?|VOF|FRA|FR)\b/.test(n)) return 'vf';
  return 'inconnue';
}

// Un mot du nom est limité par autre chose qu'une lettre ou un chiffre (points, tirets, espaces, crochets).
const D = '(?<![A-Za-z0-9])';
const F = '(?![A-Za-z0-9])';
const re = (motif: string): RegExp => new RegExp(`${D}(?:${motif})${F}`, 'i');

const EXTENSION = /\.(mkv|mp4|avi|m4v|mov|webm|ts|wmv|mpg|mpeg|iso)$/i;
/** Étiquettes de site (`[EZTVx.to]`, `[YTS.MX]`) : retirées avant l'analyse. */
const ETIQUETTE_SITE = /\[[^\]]*\.(?:to|com|org|net|me|ch|cc|mx|lt|ag|io|ws|si|is)[^\]]*\]/gi;

const MOTS_COFFRET = /^(collection|integrale|intégrale|integral|saga|trilogie|quadrilogie|pack|coffret|complete|anthology|integralite)$/i;
/** Mots qui ne font plus partie du titre (qualité, langue, éditions). */
const MOTS_FIN_TITRE = new RegExp(`^(?:${[
  'multi', 'vff', 'vf', 'vf2', 'vfq', 'vfi', 'vof', 'truefrench', 'french', 'vostfr', 'vost', 'subfrench', 'dual', 'vo', 'ad',
  '2160p', '1080p', '1080i', '720p', '576p', '480p', '4k', 'uhd', '4klight', 'hdlight', 'remux', 'bluray', 'blu-ray', 'bdrip',
  'brrip', 'web', 'web-dl', 'webdl', 'webrip', 'hdtv', 'dvdrip', 'dvdscr', 'hdrip', 'cam', 'hdcam', 'ts', 'hdts', 'telesync',
  'x264', 'x265', 'h264', 'h265', 'hevc', 'avc', 'av1', 'xvid', 'hdr', 'hdr10', 'dv', 'dovi', 'sdr',
  'repack', 'proper', 'internal', 'extended', 'unrated', 'remastered', 'directors', 'imax', 'hybrid', 'rerip',
].join('|')})$`, 'i');

const normaliser = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ').trim();

/** Premier motif trouvé parmi `liste` (ordre de priorité), avec sa valeur normalisée. */
function premier(texte: string, liste: Array<[RegExp, string]>): string | null {
  for (const [motif, valeur] of liste) if (motif.test(texte)) return valeur;
  return null;
}

function resolutionDe(t: string): AnalyseRelease['resolution'] {
  return premier(t, [[re('2160p|4k|4klight|uhd'), '2160p'], [re('1080[pi]'), '1080p'], [re('720p'), '720p'], [re('576p'), '576p'], [re('480p'), '480p']]) as AnalyseRelease['resolution'];
}

function sourceDe(t: string): string | null {
  return premier(t, [
    [re('remux'), 'REMUX'], [re('4klight'), '4KLight'], [re('hdlight'), 'HDLight'], [re('blu[-.]?ray|bluray'), 'BluRay'],
    [re('bdrip|brrip'), 'BDRip'], [re('web[-.]?dl'), 'WEB-DL'], [re('webrip'), 'WEBRip'], [re('web'), 'WEB'], [re('hdtv'), 'HDTV'],
    [re('dvdrip'), 'DVDRip'], [re('dvdscr'), 'DVDScr'], [re('hdrip'), 'HDRip'], [re('hdcam|cam'), 'CAM'], [re('hdts|telesync|ts'), 'TS'],
  ]);
}

function codecDe(t: string): string | null {
  return premier(t, [
    [re('x265'), 'x265'], [re('h[. ]?265'), 'H.265'], [re('hevc'), 'HEVC'], [re('x264'), 'x264'], [re('h[. ]?264'), 'H.264'],
    [re('avc'), 'AVC'], [re('av1'), 'AV1'], [re('xvid'), 'XviD'],
  ]);
}

function hdrDe(t: string): string | null {
  const v: string[] = [];
  if (re('dv|dovi|dolby[. ]?vision').test(t)) v.push('DV');
  const plus = re('hdr10(?:\\+|plus|p)').test(t) || /HDR10\+/i.test(t);
  if (plus) v.push('HDR10+');
  if (re('hdr10').test(t)) v.push('HDR10');
  if (!plus && !v.includes('HDR10') && re('hdr').test(t)) v.push('HDR');
  if (re('hlg').test(t)) v.push('HLG');
  if (!v.length && re('sdr').test(t)) v.push('SDR');
  return v.length ? v.join(' · ') : null;
}

const CODECS_AUDIO: Record<string, string> = {
  truehd: 'TrueHD', 'dts-hd-ma': 'DTS-HD MA', 'dts-hd': 'DTS-HD', 'dts-x': 'DTS:X', dts: 'DTS', eac3: 'EAC3', 'e-ac-3': 'EAC3',
  ddp: 'DDP', 'dd+': 'DDP', dd: 'DD', ac3: 'AC3', aac: 'AAC', flac: 'FLAC', opus: 'Opus', lpcm: 'LPCM',
};

function audioDe(t: string): string | null {
  const m = new RegExp(`${D}(TrueHD|DTS[-. ]?HD[-. ]?MA|DTS[-. ]?HD|DTS[-. ]?X|DTS|E-?AC-?3|DDP|DD\\+|DD|AC-?3|AAC|FLAC|Opus|LPCM)`
    + `(?:[-. ]?(Atmos))?(?:[-. ]?([1-9])[.]([0-2]))?${F}`, 'i').exec(t);
  if (!m) return null;
  const cle = m[1]!.toLowerCase().replace(/[. ]/g, '-').replace(/^dts-hd-?ma$/, 'dts-hd-ma').replace(/^dts-?x$/, 'dts-x')
    .replace(/^dts-?hd$/, 'dts-hd').replace(/^e-?ac-?3$/, 'eac3').replace(/^ac-3$/, 'ac3');
  const base = CODECS_AUDIO[cle] ?? m[1]!;
  const canaux = m[3] ? `${m[3]}.${m[4]}` : '';
  // « DDP5.1 » reste collé (usage des releases), le reste est espacé.
  if (canaux && !m[2] && /^(DDP|DD|AAC|AC3|EAC3)$/.test(base)) return `${base}${canaux}`;
  return [base, m[2] ? 'Atmos' : '', canaux].filter(Boolean).join(' ');
}

function versionLangueDe(t: string): string | null {
  const multi = re('multi|dual').test(t);
  const m = re('vostfr|vost|subfrench|truefrench|french|vff|vf2|vfq|vfi|vof|vf').exec(t);
  const variante = m ? (/^(vostfr|vost|subfrench)$/i.test(m[0]) ? 'VOSTFR' : m[0].toUpperCase()) : '';
  const libelle = [multi ? 'MULTI' : '', variante].filter(Boolean).join(' ');
  return libelle || null;
}

function equipeDe(nom: string): string | null {
  let s = nom.replace(ETIQUETTE_SITE, '').replace(EXTENSION, '').trim();
  let avant = '';
  while (avant !== s) { avant = s; s = s.replace(/\s*\[[^\]]*\]\s*$/, '').trim(); }
  const m = /-([A-Za-z0-9_]{2,24})$/.exec(s);
  if (!m || /^(dl|hd|ma|x|rip|light|ray|dub|web|dl5)$/i.test(m[1]!)) return null;
  return m[1]!;
}

/** Majuscule à chaque mot si le titre est entièrement en minuscules (`ted the animated series`). */
const embellir = (t: string): string => (t === t.toLowerCase() ? t.replace(/(^|\s)(\p{L})/gu, (_, a: string, b: string) => `${a}${b.toUpperCase()}`) : t);

/** Analyse le nom d'une release. Les champs absents du nom valent `null`. */
export function analyserRelease(brut: string): AnalyseRelease {
  const equipe = equipeDe(brut);
  const net = brut.replace(ETIQUETTE_SITE, ' ').replace(EXTENSION, '').replace(/[\[\]()_]/g, ' ');
  // Forme « à points » pour les motifs de qualité (les espaces valent des points).
  const points = net.replace(/\s+/g, '.');
  const mots = net.split(/[.\s]+/).filter(Boolean);

  let saison: number | null = null;
  let episode: number | null = null;
  let plage = false;
  let coffret = false;
  let fin = mots.length;
  let annee: number | null = null;
  let caAnnee = -1;
  const estAnnee = (m: string | undefined): boolean => !!m && /^(19|20)\d{2}$/.test(m) && Number(m) <= 2030;

  for (let i = 0; i < mots.length; i++) {
    const m = mots[i]!;
    const s = /^S(\d{1,2})(?:E(\d{1,3}))?(?:[-E]\S*)?$/i.exec(m);
    const x = /^(\d{1,2})x(\d{2,3})$/i.exec(m);
    if (s || x) {
      if (saison === null) { saison = Number((s ?? x)![1]); episode = (s ? s[2] : x![2]) ? Number(s ? s[2] : x![2]) : null; }
      if (s && /-S\d/i.test(m)) plage = true;
      if (i > 0) { fin = Math.min(fin, i); }
      continue;
    }
    if (/^(season|saison)$/i.test(m) && /^\d{1,2}$/.test(mots[i + 1] ?? '') && i > 0) {
      if (saison === null) saison = Number(mots[i + 1]);
      fin = Math.min(fin, i);
      continue;
    }
    if (i > 0 && MOTS_COFFRET.test(m)) { coffret = true; fin = Math.min(fin, i); continue; }
    if (i > 0 && estAnnee(m) && caAnnee < 0) {
      // Deux années de suite sans mot de coffret : la première appartient au titre (« Blade Runner 2049 2017 »).
      if (estAnnee(mots[i + 1]) && !coffret && !mots.slice(0, i).some((t) => MOTS_COFFRET.test(t)) && !estAnnee(mots[i + 2])) continue;
      caAnnee = i;
      annee = Number(m);
      fin = Math.min(fin, i);
      continue;
    }
    if (i > 0 && MOTS_FIN_TITRE.test(m)) fin = Math.min(fin, i);
  }
  // Une plage de saisons (S01-S03) est un coffret, sans saison unique.
  if (plage) { coffret = true; saison = null; episode = null; }
  if (saison === null && !coffret && /\bcomplete\b/i.test(brut)) coffret = true;

  const titre = embellir(mots.slice(0, Math.max(1, fin)).join(' ').replace(/\s*-\s*$/, '').trim()) || nettoyerTitreVide(brut);
  const cle = [normaliser(titre), annee ?? '', saison !== null ? `s${String(saison).padStart(2, '0')}` : '', coffret && saison === null ? 'collection' : '']
    .filter((p) => p !== '').join(' ');

  return {
    titre, annee, saison, episode, cleTitre: cle,
    resolution: resolutionDe(points), sourceVideo: sourceDe(points), codec: codecDe(points), hdr: hdrDe(points), audio: audioDe(points),
    equipe, langue: langueDe(brut), versionLangue: versionLangueDe(points),
  };
}

const nettoyerTitreVide = (brut: string): string => brut.replace(/[._]+/g, ' ').trim();
