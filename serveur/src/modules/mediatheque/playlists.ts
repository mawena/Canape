// Playlists (listes de films personnelles et ordonnées) et suivi de lecture solo (reprise, « vu »).
import type { FastifyInstance } from 'fastify';
import {
  LONGUEUR_MAX_NOM_PLAYLIST, MAX_FILMS_PLAYLIST, MAX_PLAYLISTS,
  type CorpsPlaylist, type CorpsSuivi, type Playlist, type PlaylistResume, type Suivi,
} from '@canape/partage';
import { introuvable, requeteInvalide } from '../../commun/erreurs.ts';
import { idBase32, maintenantIso } from '../../commun/identifiants.ts';
import { comptesCiblables } from '../comptes/connus.ts';
import type { Mediatheque } from './mediatheque.ts';

interface LignePlaylist { id: string; nom: string; maj_le: string }
interface LigneSuivi { film_id: string; position: number; duree: number | null; termine: number; vu_le: string }

const versSuivi = (l: LigneSuivi): Suivi => ({ filmId: l.film_id, position: l.position, duree: l.duree, termine: l.termine === 1, vuLe: l.vu_le });

export function installerPlaylists(app: FastifyInstance, med: Mediatheque): void {
  const pre = { preHandler: app.exigerConnexion };

  function nomValide(nom: unknown): string {
    if (typeof nom !== 'string' || !nom.trim()) throw requeteInvalide('Le nom de la playlist est obligatoire.');
    const n = nom.trim();
    if (n.length > LONGUEUR_MAX_NOM_PLAYLIST) throw requeteInvalide(`Le nom est limité à ${LONGUEUR_MAX_NOM_PLAYLIST} caractères.`);
    return n;
  }

  function filmIdsValides(brut: unknown, u: Parameters<Mediatheque['peutVoir']>[0]): string[] {
    if (!Array.isArray(brut) || brut.some((x) => typeof x !== 'string')) throw requeteInvalide('filmIds doit être une liste d\'identifiants.');
    const ids = [...new Set(brut as string[])];
    if (ids.length > MAX_FILMS_PLAYLIST) throw requeteInvalide(`Une playlist contient au plus ${MAX_FILMS_PLAYLIST} films.`);
    for (const id of ids) if (!med.ligne(id) || !med.peutVoir(u, id)) throw requeteInvalide('Film introuvable.');
    return ids;
  }

  function mienne(id: string, uid: number): LignePlaylist {
    const l = app.db.prepare('SELECT id, nom, maj_le FROM playlists WHERE id = ? AND proprietaire_id = ?').get(id, uid) as LignePlaylist | undefined;
    if (!l) throw introuvable('Playlist introuvable.');
    return l;
  }

  /** Les films de la playlist que je peux encore voir, dans l'ordre. */
  function lignesFilms(id: string, u: Parameters<Mediatheque['peutVoir']>[0]) {
    const rangs = app.db.prepare('SELECT film_id FROM playlists_films WHERE playlist_id = ? ORDER BY rang').all(id) as Array<{ film_id: string }>;
    return rangs.flatMap((r) => { const l = med.ligne(r.film_id); return l && med.peutVoir(u, l.id) ? [l] : []; });
  }

  function remplacerFilms(id: string, ids: string[]): void {
    app.db.prepare('DELETE FROM playlists_films WHERE playlist_id = ?').run(id);
    const ins = app.db.prepare('INSERT INTO playlists_films (playlist_id, rang, film_id) VALUES (?, ?, ?)');
    ids.forEach((f, i) => ins.run(id, i, f));
  }

  function resume(l: LignePlaylist, u: Parameters<Mediatheque['peutVoir']>[0]): PlaylistResume {
    const films = lignesFilms(l.id, u);
    return {
      id: l.id, nom: l.nom, nbFilms: films.length,
      duree: Math.round(films.reduce((s, f) => s + (f.duree ?? 0), 0)),
      couvertures: films.filter((f) => f.affiche).slice(0, 4).map((f) => ({ filmId: f.id, versionImages: med.versionImages(f) })),
      majLe: l.maj_le,
    };
  }

  app.get('/api/playlists', pre, async (req): Promise<PlaylistResume[]> => {
    const u = req.utilisateur;
    const lignes = app.db.prepare('SELECT id, nom, maj_le FROM playlists WHERE proprietaire_id = ? ORDER BY maj_le DESC, id').all(u.id) as unknown as LignePlaylist[];
    return lignes.map((l) => resume(l, u));
  });

  app.post('/api/playlists', pre, async (req, reply): Promise<Playlist> => {
    const u = req.utilisateur;
    const corps = (req.body ?? {}) as CorpsPlaylist;
    const nom = nomValide(corps.nom);
    const ids = corps.filmIds === undefined ? [] : filmIdsValides(corps.filmIds, u);
    const n = (app.db.prepare('SELECT COUNT(*) AS n FROM playlists WHERE proprietaire_id = ?').get(u.id) as { n: number }).n;
    if (n >= MAX_PLAYLISTS) throw requeteInvalide(`Vous ne pouvez pas avoir plus de ${MAX_PLAYLISTS} playlists.`);
    const id = idBase32();
    const maintenant = maintenantIso();
    app.db.exec('BEGIN');
    try {
      app.db.prepare('INSERT INTO playlists (id, proprietaire_id, nom, cree_le, maj_le) VALUES (?, ?, ?, ?, ?)').run(id, u.id, nom, maintenant, maintenant);
      remplacerFilms(id, ids);
      app.db.exec('COMMIT');
    } catch (e) { app.db.exec('ROLLBACK'); throw e; }
    reply.code(201);
    return detail(id, u);
  });

  function detail(id: string, u: Parameters<Mediatheque['peutVoir']>[0]): Playlist {
    const l = mienne(id, u.id);
    const visibles = comptesCiblables(app.db, u);
    return { id: l.id, nom: l.nom, majLe: l.maj_le, films: lignesFilms(id, u).map((f) => med.versFilm(f, u, false, visibles)) };
  }

  app.get('/api/playlists/:id', pre, async (req): Promise<Playlist> => detail((req.params as { id: string }).id, req.utilisateur));

  app.patch('/api/playlists/:id', pre, async (req): Promise<Playlist> => {
    const u = req.utilisateur;
    const id = (req.params as { id: string }).id;
    mienne(id, u.id);
    const corps = (req.body ?? {}) as CorpsPlaylist;
    if (corps.nom === undefined && corps.filmIds === undefined) throw requeteInvalide('Rien à modifier.');
    const nom = corps.nom === undefined ? undefined : nomValide(corps.nom);
    const ids = corps.filmIds === undefined ? undefined : filmIdsValides(corps.filmIds, u);
    app.db.exec('BEGIN');
    try {
      if (nom !== undefined) app.db.prepare('UPDATE playlists SET nom = ? WHERE id = ?').run(nom, id);
      if (ids !== undefined) remplacerFilms(id, ids);
      app.db.prepare('UPDATE playlists SET maj_le = ? WHERE id = ?').run(maintenantIso(), id);
      app.db.exec('COMMIT');
    } catch (e) { app.db.exec('ROLLBACK'); throw e; }
    return detail(id, u);
  });

  app.delete('/api/playlists/:id', pre, async (req, reply) => {
    const id = (req.params as { id: string }).id;
    mienne(id, req.utilisateur.id);
    app.db.prepare('DELETE FROM playlists WHERE id = ?').run(id);
    return reply.code(204).send();
  });

  // Ajoute un film en fin de playlist (sans doublon) : pour le bouton « Ajouter à une playlist ».
  app.post('/api/playlists/:id/films/:filmId', pre, async (req): Promise<Playlist> => {
    const u = req.utilisateur;
    const { id, filmId } = req.params as { id: string; filmId: string };
    mienne(id, u.id);
    if (!med.ligne(filmId) || !med.peutVoir(u, filmId)) throw introuvable('Film introuvable.');
    const present = app.db.prepare('SELECT 1 FROM playlists_films WHERE playlist_id = ? AND film_id = ?').get(id, filmId);
    if (!present) {
      const r = app.db.prepare('SELECT COUNT(*) AS n, COALESCE(MAX(rang), -1) AS m FROM playlists_films WHERE playlist_id = ?').get(id) as { n: number; m: number };
      if (r.n >= MAX_FILMS_PLAYLIST) throw requeteInvalide(`Une playlist contient au plus ${MAX_FILMS_PLAYLIST} films.`);
      app.db.prepare('INSERT INTO playlists_films (playlist_id, rang, film_id) VALUES (?, ?, ?)').run(id, r.m + 1, filmId);
      app.db.prepare('UPDATE playlists SET maj_le = ? WHERE id = ?').run(maintenantIso(), id);
    }
    return detail(id, u);
  });

  // Les playlists qui contiennent ce film (cases cochées du sélecteur).
  app.get('/api/films/:id/playlists', pre, async (req): Promise<string[]> => {
    const rows = app.db.prepare(
      'SELECT p.id FROM playlists p JOIN playlists_films pf ON pf.playlist_id = p.id WHERE p.proprietaire_id = ? AND pf.film_id = ?',
    ).all(req.utilisateur.id, (req.params as { id: string }).id) as Array<{ id: string }>;
    return rows.map((r) => r.id);
  });

  // --- Suivi de lecture solo (table `progression`, partagée avec les séances) ---

  // Mon suivi sur une liste de films (`?ids=a,b,c`) ou, sans paramètre, sur tous mes films commencés.
  app.get('/api/suivi', pre, async (req): Promise<Suivi[]> => {
    const ids = ((req.query as { ids?: string }).ids ?? '').split(',').filter(Boolean).slice(0, 500);
    const lignes = ids.length
      ? app.db.prepare(`SELECT film_id, position, duree, termine, vu_le FROM progression WHERE utilisateur_id = ? AND film_id IN (${ids.map(() => '?').join(',')})`).all(req.utilisateur.id, ...ids)
      : app.db.prepare('SELECT film_id, position, duree, termine, vu_le FROM progression WHERE utilisateur_id = ? ORDER BY vu_le DESC LIMIT 500').all(req.utilisateur.id);
    return (lignes as unknown as LigneSuivi[]).map(versSuivi);
  });

  app.put('/api/films/:id/suivi', pre, async (req): Promise<Suivi> => {
    const u = req.utilisateur;
    const id = (req.params as { id: string }).id;
    if (!med.ligne(id) || !med.peutVoir(u, id)) throw introuvable('Film introuvable.');
    const c = (req.body ?? {}) as CorpsSuivi;
    if (typeof c.position !== 'number' || !Number.isFinite(c.position) || c.position < 0) throw requeteInvalide('Position invalide.');
    const duree = typeof c.duree === 'number' && Number.isFinite(c.duree) && c.duree > 0 ? c.duree : (med.ligne(id)?.duree ?? null);
    const termine = typeof c.termine === 'boolean' ? c.termine : duree !== null && c.position >= duree * 0.95;
    const position = termine && c.termine === true && c.position === 0 ? 0 : c.position;
    app.db.prepare(
      `INSERT INTO progression (utilisateur_id, film_id, position, duree, seance_id, termine, vu_le) VALUES (?, ?, ?, ?, NULL, ?, ?)
       ON CONFLICT (utilisateur_id, film_id) DO UPDATE SET position = excluded.position, duree = excluded.duree, termine = excluded.termine, vu_le = excluded.vu_le`,
    ).run(u.id, id, position, duree, termine ? 1 : 0, maintenantIso());
    return versSuivi(app.db.prepare('SELECT film_id, position, duree, termine, vu_le FROM progression WHERE utilisateur_id = ? AND film_id = ?').get(u.id, id) as unknown as LigneSuivi);
  });

  app.delete('/api/films/:id/suivi', pre, async (req, reply) => {
    app.db.prepare('DELETE FROM progression WHERE utilisateur_id = ? AND film_id = ?').run(req.utilisateur.id, (req.params as { id: string }).id);
    return reply.code(204).send();
  });
}
