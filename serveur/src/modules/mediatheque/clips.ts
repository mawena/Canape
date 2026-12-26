// Fiche d'un clip ou d'un morceau : découpe « Artiste - Titre » du nom, puis recherche iTunes (gratuit, sans clé).
const API = 'https://itunes.apple.com/search';
// Apple tolère une vingtaine d'appels par minute.
const ATTENTE_MS = 3100;

export interface Morceau { artiste: string | null; titre: string }
export interface FicheMorceau { titre: string; artiste: string; album: string | null; piste: number | null; annee: number | null; genre: string | null; pochette: string | null }
export interface ResultatItunes {
  trackName?: string; artistName?: string; collectionName?: string; trackNumber?: number; releaseDate?: string; primaryGenreName?: string; artworkUrl100?: string;
}

const BRUIT = /[\s([]*(?<![\p{L}\d])(clip officiel|official\s+(music\s+|lyrics?\s+)?(video|audio|clip)|(music|lyrics?)\s+video|vid[eé]o\s+(officielle|lyrics)|audio\s+officiel|official|paroles)(?![\p{L}\d]).*$/iu;

/** « GIMS - Sapés comme jamais Clip officiel ft. Niska » → { artiste: « GIMS », titre: « Sapés comme jamais » }. */
export function decouperTitre(nom: string): Morceau {
  const net = nom.replace(BRUIT, '').trim() || nom.trim();
  const m = /^(.+?)\s+[-–—]\s+(.+)$/.exec(net);
  return m ? { artiste: m[1]!.trim(), titre: m[2]!.trim() } : { artiste: null, titre: net };
}

/** Minuscules sans accents ni apostrophes (les noms de fichiers les perdent souvent). */
const norme = (t: string): string => t.normalize('NFD').replace(/\p{M}|['’]/gu, '').toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim();
const coeur = (t: string): string => norme(t.replace(/\s*[([].*?[)\]]/g, '').split(' - ')[0]!);
const VARIANTE = /\b(remix|live|karaoke|instrumental|acoustic|sped up|slowed|cover|edit)\b/;

/** Le résultat dont le titre et au moins un mot de l'artiste figurent dans la recherche ; l'original avant les variantes. Rien de sûr : null. */
export function choisirMorceau(resultats: ResultatItunes[], recherche: string): FicheMorceau | null {
  const q = ` ${norme(recherche)} `;
  const bons = resultats.filter((r) => r.trackName && r.artistName && coeur(r.trackName) !== ''
    && q.includes(` ${coeur(r.trackName)} `) && norme(r.artistName).split(' ').some((m) => m.length > 1 && q.includes(` ${m} `)));
  const variante = (r: ResultatItunes): number => Number(VARIANTE.test(norme(r.trackName!)) && !VARIANTE.test(q));
  // « Bryan Adams » cherché : ses propres titres avant un duo de circonstance, ses albums avant une compilation.
  const seul = (r: ResultatItunes): number => Number(!q.includes(` ${norme(r.artistName!)} `));
  const compile = (r: ResultatItunes): number => Number(/\b(hits|best of|compilation|friends|nrj|m6)\b/.test(norme(r.collectionName ?? '')));
  const r = bons.sort((a, b) => coeur(b.trackName!).length - coeur(a.trackName!).length || variante(a) - variante(b)
    || seul(a) - seul(b) || compile(a) - compile(b)
    || (a.releaseDate ?? '9999').localeCompare(b.releaseDate ?? '9999'))[0];
  if (!r) return null;
  const annee = Number(r.releaseDate?.slice(0, 4));
  return {
    titre: r.trackName!.trim(), artiste: r.artistName!.trim(), album: r.collectionName?.replace(/ - (Single|EP)$/i, '').trim() || null,
    piste: r.trackNumber && r.trackNumber > 0 ? r.trackNumber : null, annee: annee > 1000 ? annee : null,
    genre: r.primaryGenreName?.trim() || null, pochette: r.artworkUrl100?.replace('100x100bb', '600x600bb') ?? null,
  };
}

export class Itunes {
  private file: Promise<unknown> = Promise.resolve();
  private readonly actif: boolean;
  private readonly recuperer: typeof fetch;
  private readonly attenteMs: number;
  constructor(actif: boolean, recuperer: typeof fetch = fetch, attenteMs = ATTENTE_MS) {
    this.actif = actif; this.recuperer = recuperer; this.attenteMs = attenteMs;
  }

  chercher(recherche: string): Promise<FicheMorceau | null> {
    if (!this.actif || !recherche.trim()) return Promise.resolve(null);
    const tache = this.file.then(async () => {
      try {
        const url = new URL(API);
        for (const [k, v] of Object.entries({ term: recherche, media: 'music', entity: 'song', limit: '25', country: 'FR', lang: 'fr_fr' })) url.searchParams.set(k, v);
        const r = await this.recuperer(url, { signal: AbortSignal.timeout(10_000) });
        if (!r.ok) throw new Error(`iTunes a répondu ${r.status}.`);
        return choisirMorceau(((await r.json()) as { results?: ResultatItunes[] }).results ?? [], recherche);
      } finally { await new Promise((ok) => setTimeout(ok, this.attenteMs)); }
    });
    this.file = tache.catch(() => undefined);
    return tache;
  }

  /** Pochette : seulement depuis les serveurs d'images d'Apple. */
  async image(adresse: string): Promise<Buffer> {
    if (!/^https:\/\/[a-z0-9-]+\.mzstatic\.com\//.test(adresse)) throw new Error('Adresse de pochette refusée.');
    const r = await this.recuperer(adresse, { signal: AbortSignal.timeout(20_000) });
    if (!r.ok) throw new Error(`Pochette : ${r.status}.`);
    return Buffer.from(await r.arrayBuffer());
  }
}
