// TMDB (facultatif : seulement si CANAPE_TMDB_CLE est définie). Clé v3 (`api_key`) ou jeton v4 (`Bearer`).
import type { CandidatTmdb } from '@canape/partage';

const API = 'https://api.themoviedb.org/3';
const IMAGES = 'https://image.tmdb.org/t/p';

export interface DetailsTmdb {
  tmdbId: number;
  titre: string;
  annee: number | null;
  resume: string | null;
  genres: string[];
  realisateurs: string[];
  acteurs: string[];
  pays: string[];
  collectionId: number | null;
  collectionNom: string;
  affiche: string | null;
  fond: string | null;
}

interface ResultatBrut {
  id: number; title?: string; name?: string; first_air_date?: string; release_date?: string; overview?: string; poster_path?: string | null; backdrop_path?: string | null;
  genres?: Array<{ name: string }>;
  production_countries?: Array<{ name: string }>;
  credits?: { cast?: Array<{ name: string }>; crew?: Array<{ name: string; job?: string }> };
  created_by?: Array<{ name: string }>;
  belongs_to_collection?: { id: number; name: string } | null;
}

const unique = (l: string[]): string[] => [...new Set(l.map((n) => n.trim()).filter(Boolean))];
const annee = (d?: string): number | null => (d && /^\d{4}/.test(d) ? Number(d.slice(0, 4)) : null);

export class Tmdb {
  cle: string;
  constructor(cle: string) { this.cle = cle; }

  get actif(): boolean { return this.cle !== ''; }

  private async appeler<T>(chemin: string, params: Record<string, string> = {}): Promise<T> {
    const url = new URL(`${API}${chemin}`);
    const entetes: Record<string, string> = { Accept: 'application/json' };
    if (this.cle.length > 40) entetes['Authorization'] = `Bearer ${this.cle}`;
    else url.searchParams.set('api_key', this.cle);
    url.searchParams.set('language', 'fr-FR');
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    const r = await fetch(url, { headers: entetes, signal: AbortSignal.timeout(10_000) });
    if (!r.ok) throw new Error(`TMDB a répondu ${r.status}.`);
    return (await r.json()) as T;
  }

  async rechercher(titre: string, an: number | null): Promise<CandidatTmdb[]> {
    const params: Record<string, string> = { query: titre, include_adult: 'false' };
    if (an) params['year'] = String(an);
    const j = await this.appeler<{ results?: ResultatBrut[] }>('/search/movie', params);
    return (j.results ?? []).slice(0, 10).map((r) => ({
      tmdbId: r.id, titre: r.title ?? '', annee: annee(r.release_date), resume: r.overview || null, affiche: r.poster_path ?? null,
    }));
  }

  /** Chemin d'affiche (`/xxx.jpg`) du meilleur résultat d'une recherche par titre, film ou série ; `null` sans résultat illustré. */
  async rechercherAffiche(titre: string, an: number | null, type: 'film' | 'serie'): Promise<string | null> {
    const params: Record<string, string> = { query: titre, include_adult: 'false' };
    if (an) params[type === 'serie' ? 'first_air_date_year' : 'year'] = String(an);
    const j = await this.appeler<{ results?: Array<{ poster_path?: string | null }> }>(type === 'serie' ? '/search/tv' : '/search/movie', params);
    return (j.results ?? []).find((r) => r.poster_path)?.poster_path ?? null;
  }

  async rechercherSerie(titre: string): Promise<CandidatTmdb[]> {
    const j = await this.appeler<{ results?: ResultatBrut[] }>('/search/tv', { query: titre, include_adult: 'false' });
    return (j.results ?? []).slice(0, 10).map((r) => ({
      tmdbId: r.id, titre: r.name ?? '', annee: annee(r.first_air_date), resume: r.overview || null, affiche: r.poster_path ?? null,
    }));
  }

  async details(tmdbId: number, type: 'film' | 'serie' = 'film'): Promise<DetailsTmdb> {
    const r = await this.appeler<ResultatBrut>(type === 'serie' ? `/tv/${tmdbId}` : `/movie/${tmdbId}`, { append_to_response: 'credits' });
    return {
      tmdbId: r.id, titre: (type === 'serie' ? r.name : r.title) ?? '', annee: annee(type === 'serie' ? r.first_air_date : r.release_date), resume: r.overview || null,
      genres: (r.genres ?? []).map((g) => g.name),
      realisateurs: unique(type === 'serie' ? (r.created_by ?? []).map((p) => p.name) : (r.credits?.crew ?? []).filter((p) => p.job === 'Director').map((p) => p.name)),
      acteurs: unique((r.credits?.cast ?? []).map((p) => p.name)).slice(0, 15),
      pays: unique((r.production_countries ?? []).map((p) => p.name)),
      collectionId: r.belongs_to_collection?.id ?? null, collectionNom: r.belongs_to_collection?.name ?? '',
      affiche: r.poster_path ?? null, fond: r.backdrop_path ?? null,
    };
  }

  /** Titre et résumé d'un épisode ; un titre passe-partout (« Épisode 3 ») est ignoré. */
  async episode(serieId: number, saison: number, episode: number): Promise<{ titre: string | null; resume: string | null }> {
    const r = await this.appeler<{ name?: string; overview?: string }>(`/tv/${serieId}/season/${saison}/episode/${episode}`);
    const titre = r.name?.trim() ?? '';
    return { titre: /^(épisode|episode)\s*\d+$/i.test(titre) ? null : titre || null, resume: r.overview?.trim() || null };
  }

  /** Télécharge une image TMDB (`taille` : w185, w500, w1280…). */
  async image(chemin: string, taille: string): Promise<Buffer> {
    if (!/^\/[A-Za-z0-9_-]+\.(jpg|png)$/.test(chemin)) throw new Error('Chemin d’image invalide.');
    const r = await fetch(`${IMAGES}/${taille}${chemin}`, { signal: AbortSignal.timeout(20_000) });
    if (!r.ok) throw new Error(`Image TMDB : ${r.status}.`);
    return Buffer.from(await r.arrayBuffer());
  }
}
