// MusicBrainz (gratuit, sans clé) : retrouve artiste, album, piste et année d'un morceau dont les étiquettes manquent.
// Un appel par seconde au plus (règle du service) et un User-Agent qui nomme le client.
const API = 'https://musicbrainz.org/ws/2/recording';
const ATTENTE_MS = 1100;
const SCORE_MIN = 90;

export interface EtiquettesTrouvees { titre: string; artiste: string; album: string | null; piste: number | null; annee: number | null }

interface Enregistrement {
  score?: number; title?: string;
  'artist-credit'?: Array<{ name?: string; artist?: { name?: string } }>;
  releases?: Array<{ title?: string; date?: string; status?: string; media?: Array<{ track?: Array<{ number?: string }> }> }>;
}

const echapper = (t: string): string => t.replace(/(["\\])/g, '\\$1');

/** Choisit le meilleur résultat d'une recherche : score élevé, artiste connu, sortie officielle de préférence. Pur, testé. */
export function choisirEnregistrement(reponse: { recordings?: Enregistrement[] } | null | undefined): EtiquettesTrouvees | null {
  const r = reponse?.recordings?.find((x) => (x.score ?? 0) >= SCORE_MIN && x.title && x['artist-credit']?.[0]);
  if (!r) return null;
  const ac = r['artist-credit']![0]!;
  const artiste = (ac.name ?? ac.artist?.name ?? '').trim();
  if (!artiste) return null;
  const sortie = r.releases?.find((x) => x.status === 'Official' && x.title) ?? r.releases?.find((x) => x.title);
  const piste = Number(sortie?.media?.[0]?.track?.[0]?.number);
  const annee = Number(sortie?.date?.slice(0, 4));
  return {
    titre: r.title!.trim(), artiste, album: sortie?.title?.trim() || null,
    piste: Number.isInteger(piste) && piste > 0 ? piste : null, annee: Number.isInteger(annee) && annee > 1000 ? annee : null,
  };
}

export class MusicBrainz {
  private file: Promise<unknown> = Promise.resolve();
  private readonly actif: boolean;
  private readonly version: string;
  private readonly recuperer: typeof fetch;
  private readonly attenteMs: number;
  constructor(actif: boolean, version: string, recuperer: typeof fetch = fetch, attenteMs = ATTENTE_MS) {
    this.actif = actif; this.version = version; this.recuperer = recuperer; this.attenteMs = attenteMs;
  }

  /** Cherche un morceau par titre (et artiste s'il est connu). Rend null si rien de sûr. Les appels s'enchaînent à 1 par seconde. */
  chercher(titre: string, artiste?: string | null): Promise<EtiquettesTrouvees | null> {
    if (!this.actif || !titre.trim()) return Promise.resolve(null);
    const tache = this.file.then(async () => {
      try { return await this.appeler(titre, artiste); }
      finally { await new Promise((ok) => setTimeout(ok, this.attenteMs)); }
    });
    this.file = tache.catch(() => undefined);
    return tache;
  }

  private async appeler(titre: string, artiste?: string | null): Promise<EtiquettesTrouvees | null> {
    const q = `recording:"${echapper(titre.trim())}"` + (artiste?.trim() ? ` AND artist:"${echapper(artiste.trim())}"` : '');
    const url = new URL(API);
    url.searchParams.set('query', q); url.searchParams.set('fmt', 'json'); url.searchParams.set('limit', '5');
    const demander = (): Promise<Response> => this.recuperer(url, { headers: { 'User-Agent': `Canape/${this.version} (https://canape.mawena.cloud)`, Accept: 'application/json' }, signal: AbortSignal.timeout(10_000) });
    let r = await demander();
    // Service chargé : un second essai après une pause.
    if (r.status === 503) { await new Promise((ok) => setTimeout(ok, this.attenteMs * 3)); r = await demander(); }
    if (!r.ok) throw new Error(`MusicBrainz a répondu ${r.status}.`);
    return choisirEnregistrement((await r.json()) as { recordings?: Enregistrement[] });
  }
}
