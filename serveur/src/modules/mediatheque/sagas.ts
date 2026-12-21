// Sagas manuelles : créer, renommer, imbriquer, supprimer, y ranger des films (quel que soit leur titre).
import type { FastifyInstance } from 'fastify';
import {
  LONGUEUR_MAX_NOM_SAGA, MAX_FILMS_SAGA, MAX_PROFONDEUR_SAGA, MAX_SAGAS, type CorpsSaga, type SagaManuelle,
} from '@canape/partage';
import { introuvable, requeteInvalide } from '../../commun/erreurs.ts';
import { idBase32, maintenantIso } from '../../commun/identifiants.ts';
import type { Mediatheque } from './mediatheque.ts';

interface LigneSaga { id: string; nom: string; parent_id: string | null; maj_le: string }
type Utilisateur = Parameters<Mediatheque['peutVoir']>[0];

export function installerSagas(app: FastifyInstance, med: Mediatheque): void {
  const pre = { preHandler: app.exigerConnexion };
  const db = app.db;

  function nomValide(nom: unknown): string {
    if (typeof nom !== 'string' || !nom.trim()) throw requeteInvalide('Le nom de la saga est obligatoire.');
    const n = nom.trim();
    if (n.length > LONGUEUR_MAX_NOM_SAGA) throw requeteInvalide(`Le nom est limité à ${LONGUEUR_MAX_NOM_SAGA} caractères.`);
    return n;
  }

  function filmIdsValides(brut: unknown, u: Utilisateur): string[] {
    if (!Array.isArray(brut) || brut.some((x) => typeof x !== 'string')) throw requeteInvalide('filmIds doit être une liste d\'identifiants.');
    const ids = [...new Set(brut as string[])];
    if (ids.length > MAX_FILMS_SAGA) throw requeteInvalide(`Une saga contient au plus ${MAX_FILMS_SAGA} films.`);
    for (const id of ids) if (!med.ligne(id) || !med.peutVoir(u, id)) throw requeteInvalide('Film introuvable.');
    return ids;
  }

  const mienne = (id: string, uid: number): LigneSaga => {
    const l = db.prepare('SELECT id, nom, parent_id, maj_le FROM sagas WHERE id = ? AND proprietaire_id = ?').get(id, uid) as LigneSaga | undefined;
    if (!l) throw introuvable('Saga introuvable.');
    return l;
  };

  /** Ancêtres d'une saga (elle comprise), de la saga vers la racine. */
  function lignee(id: string | null): string[] {
    const r: string[] = [];
    for (let c = id; c && r.length <= MAX_PROFONDEUR_SAGA + 2; ) {
      r.push(c);
      c = (db.prepare('SELECT parent_id FROM sagas WHERE id = ?').get(c) as { parent_id: string | null } | undefined)?.parent_id ?? null;
    }
    return r;
  }

  /** Hauteur du sous-arbre d'une saga (elle comprise). */
  function hauteur(id: string): number {
    const enfants = db.prepare('SELECT id FROM sagas WHERE parent_id = ?').all(id) as Array<{ id: string }>;
    return 1 + Math.max(0, ...enfants.map((e) => hauteur(e.id)));
  }

  function parentValide(parentId: unknown, uid: number, id: string | null): string | null {
    if (parentId === null || parentId === undefined) return null;
    if (typeof parentId !== 'string') throw requeteInvalide('parentId invalide.');
    mienne(parentId, uid);
    const anc = lignee(parentId);
    if (id && anc.includes(id)) throw requeteInvalide('Une saga ne peut pas être rangée dans elle-même ni dans l\'une de ses sous-sagas.');
    if (anc.length + (id ? hauteur(id) : 1) > MAX_PROFONDEUR_SAGA) throw requeteInvalide(`Les sagas s'imbriquent sur ${MAX_PROFONDEUR_SAGA} niveaux au plus.`);
    return parentId;
  }

  function remplacerFilms(id: string, ids: string[]): void {
    db.prepare('DELETE FROM sagas_films WHERE saga_id = ?').run(id);
    ajouterFilms(id, ids, 0);
  }

  /** Range les films dans la saga, à partir du rang donné ; un film déjà dans une autre saga la quitte. */
  function ajouterFilms(id: string, ids: string[], debut: number): void {
    const sortir = db.prepare('DELETE FROM sagas_films WHERE film_id = ? AND saga_id IN (SELECT id FROM sagas WHERE proprietaire_id = (SELECT proprietaire_id FROM sagas WHERE id = ?))');
    const ins = db.prepare('INSERT INTO sagas_films (saga_id, rang, film_id) VALUES (?, ?, ?)');
    ids.forEach((f, i) => { sortir.run(f, id); ins.run(id, debut + i, f); });
  }

  function versSaga(l: LigneSaga, u: Utilisateur): SagaManuelle {
    const rangs = db.prepare('SELECT film_id FROM sagas_films WHERE saga_id = ? ORDER BY rang').all(l.id) as Array<{ film_id: string }>;
    return { id: l.id, nom: l.nom, parentId: l.parent_id, majLe: l.maj_le, filmIds: rangs.map((r) => r.film_id).filter((f) => med.ligne(f) && med.peutVoir(u, f)) };
  }
  const detail = (id: string, u: Utilisateur): SagaManuelle => versSaga(mienne(id, u.id), u);
  const toucher = (id: string): void => { db.prepare('UPDATE sagas SET maj_le = ? WHERE id = ?').run(maintenantIso(), id); };

  function transaction<T>(f: () => T): T {
    db.exec('BEGIN');
    try { const r = f(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
  }

  app.get('/api/sagas', pre, async (req): Promise<SagaManuelle[]> => {
    const u = req.utilisateur;
    const lignes = db.prepare('SELECT id, nom, parent_id, maj_le FROM sagas WHERE proprietaire_id = ? ORDER BY nom COLLATE NOCASE, id').all(u.id) as unknown as LigneSaga[];
    return lignes.map((l) => versSaga(l, u));
  });

  app.post('/api/sagas', pre, async (req, reply): Promise<SagaManuelle> => {
    const u = req.utilisateur;
    const c = (req.body ?? {}) as CorpsSaga;
    const nom = nomValide(c.nom);
    const parent = parentValide(c.parentId, u.id, null);
    const ids = c.filmIds === undefined ? [] : filmIdsValides(c.filmIds, u);
    const n = (db.prepare('SELECT COUNT(*) AS n FROM sagas WHERE proprietaire_id = ?').get(u.id) as { n: number }).n;
    if (n >= MAX_SAGAS) throw requeteInvalide(`Vous ne pouvez pas avoir plus de ${MAX_SAGAS} sagas.`);
    const id = idBase32();
    const maintenant = maintenantIso();
    transaction(() => {
      db.prepare('INSERT INTO sagas (id, proprietaire_id, parent_id, nom, cree_le, maj_le) VALUES (?, ?, ?, ?, ?, ?)').run(id, u.id, parent, nom, maintenant, maintenant);
      remplacerFilms(id, ids);
    });
    reply.code(201);
    return detail(id, u);
  });

  app.patch('/api/sagas/:id', pre, async (req): Promise<SagaManuelle> => {
    const u = req.utilisateur;
    const id = (req.params as { id: string }).id;
    mienne(id, u.id);
    const c = (req.body ?? {}) as CorpsSaga;
    if (c.nom === undefined && c.parentId === undefined && c.filmIds === undefined) throw requeteInvalide('Rien à modifier.');
    const nom = c.nom === undefined ? undefined : nomValide(c.nom);
    const parent = c.parentId === undefined ? undefined : parentValide(c.parentId, u.id, id);
    const ids = c.filmIds === undefined ? undefined : filmIdsValides(c.filmIds, u);
    transaction(() => {
      if (nom !== undefined) db.prepare('UPDATE sagas SET nom = ? WHERE id = ?').run(nom, id);
      if (parent !== undefined) db.prepare('UPDATE sagas SET parent_id = ? WHERE id = ?').run(parent, id);
      if (ids !== undefined) remplacerFilms(id, ids);
      toucher(id);
    });
    return detail(id, u);
  });

  // Supprimer une saga ne touche pas aux films ; ses sous-sagas remontent d'un niveau.
  app.delete('/api/sagas/:id', pre, async (req, reply) => {
    const id = (req.params as { id: string }).id;
    const l = mienne(id, req.utilisateur.id);
    transaction(() => {
      db.prepare('UPDATE sagas SET parent_id = ? WHERE parent_id = ?').run(l.parent_id, id);
      db.prepare('DELETE FROM sagas WHERE id = ?').run(id);
    });
    return reply.code(204).send();
  });

  // Ajoute des films en fin de saga (ils quittent leur saga actuelle) : « Ajouter à une saga ».
  app.post('/api/sagas/:id/films', pre, async (req): Promise<SagaManuelle> => {
    const u = req.utilisateur;
    const id = (req.params as { id: string }).id;
    mienne(id, u.id);
    const ids = filmIdsValides((req.body as { filmIds?: unknown } | null)?.filmIds, u);
    transaction(() => {
      const present = new Set((db.prepare('SELECT film_id FROM sagas_films WHERE saga_id = ?').all(id) as Array<{ film_id: string }>).map((r) => r.film_id));
      const nouveaux = ids.filter((f) => !present.has(f));
      const r = db.prepare('SELECT COUNT(*) AS n, COALESCE(MAX(rang), -1) AS m FROM sagas_films WHERE saga_id = ?').get(id) as { n: number; m: number };
      if (r.n + nouveaux.length > MAX_FILMS_SAGA) throw requeteInvalide(`Une saga contient au plus ${MAX_FILMS_SAGA} films.`);
      ajouterFilms(id, nouveaux, r.m + 1);
      toucher(id);
    });
    return detail(id, u);
  });

  app.delete('/api/sagas/:id/films/:filmId', pre, async (req): Promise<SagaManuelle> => {
    const u = req.utilisateur;
    const { id, filmId } = req.params as { id: string; filmId: string };
    mienne(id, u.id);
    db.prepare('DELETE FROM sagas_films WHERE saga_id = ? AND film_id = ?').run(id, filmId);
    toucher(id);
    return detail(id, u);
  });
}
