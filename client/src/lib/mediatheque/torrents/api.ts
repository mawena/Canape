// Appels de l'API des torrents (contrat : docs/CONCEPTION.md, « Torrents (1.1) »).
import type {
  CorpsAjoutTorrent, CorpsModifTorrent, CorpusRecherche, ListeTelechargements, ReponseRecherche, Telechargement,
} from '@canape/partage';
import type { CorpsDeplacerTorrent, Visibilite } from '@canape/partage';
import { api } from '$lib/api/client.ts';

export interface PartageTorrent { visibilite?: Visibilite; partages?: number[] }

export const listerTelechargements = (signal?: AbortSignal) =>
  api.get<ListeTelechargements>('/api/torrents', signal ? { signal } : undefined);

export const ajouterParMagnet = (magnet: string, partage: PartageTorrent = {}) => api.post<Telechargement>('/api/torrents', { magnet, ...partage } satisfies CorpsAjoutTorrent);

export const ajouterParLien = (lien: string, partage: PartageTorrent = {}) => api.post<Telechargement>('/api/torrents', { lien, ...partage } satisfies CorpsAjoutTorrent);

export function ajouterParFichier(fichier: File, partage: PartageTorrent = {}): Promise<Telechargement> {
  const f = new FormData();
  // Les champs texte passent avant le fichier : le serveur les lit avec lui.
  if (partage.visibilite) { f.append('visibilite', partage.visibilite); f.append('partages', JSON.stringify(partage.partages ?? [])); }
  f.append('fichier', fichier);
  return api.post<Telechargement>('/api/torrents', f);
}

export const modifierTelechargement = (id: string, corps: CorpsModifTorrent) => api.patch<Telechargement>(`/api/torrents/${id}`, corps);
export const deplacerTelechargement = (id: string, sens: CorpsDeplacerTorrent['sens']) => api.post<Telechargement>(`/api/torrents/${id}/deplacer`, { sens } satisfies CorpsDeplacerTorrent);
export const arreterPartageTelechargement = (id: string) => api.post<Telechargement>(`/api/torrents/${id}/arreter-partage`, {});
export const relancerTelechargement = (id: string) => api.post<Telechargement>(`/api/torrents/${id}/relancer`, {});
export const supprimerTelechargement = (id: string) => api.supprimer(`/api/torrents/${id}`);

/** Recherche sur les index publics ; `signal` annule la précédente quand on relance. */
export function rechercher(corpus: CorpusRecherche, signal?: AbortSignal): Promise<ReponseRecherche> {
  const q = new URLSearchParams({ q: corpus.q });
  // Une VF voulue : le serveur écarte les noms sans langue et remonte les français.
  if (corpus.fr || corpus.version === 'vf') q.set('fr', '1');
  if (corpus.type) q.set('type', corpus.type);
  if (corpus.ia) q.set('ia', '1');
  if (corpus.version && corpus.version !== 'peu-importe') q.set('version', corpus.version);
  return api.get<ReponseRecherche>(`/api/recherche?${q}`, signal ? { signal } : undefined);
}
