// Routes HTTP du module médiathèque (liste, fiche, modification, suppression, images, TMDB, sous-titres externes).
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { CorpsModifierFilm, Film, VueFilms } from '@canape/partage';
import { EXTENSIONS_SOUS_TITRES } from '@canape/partage';
import { ErreurHttp, introuvable, requeteInvalide } from '../../commun/erreurs.ts';
import { comptesCiblables } from '../comptes/connus.ts';
import { createWriteStream } from 'node:fs';
import { rm } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { ouvrirLienPublic } from './torrents/lien.ts';
import { estHls, playlistMedias, telechargerHls } from './torrents/hls.ts';
import { extensionAudioPlausible, extensionVideoPlausible } from './noms.ts';
import { idBase32 } from '../../commun/identifiants.ts';
import { octetsUtilises } from './televersement.ts';
import { servirFichier } from '../lecture/media.ts';
import { type LigneFilm, type Mediatheque } from './mediatheque.ts';

const listeDe = (v: string | null): string[] => { try { return v ? (JSON.parse(v) as string[]) : []; } catch { return []; } };
const VUES = new Set<VueFilms>(['miens', 'partages', 'tous']);

export function installerRoutes(app: FastifyInstance, med: Mediatheque): void {
  const pre = { preHandler: app.exigerConnexion };

  app.get('/api/admin/doublons', { preHandler: app.exigerAdmin }, async () => med.listerDoublons());
  app.post('/api/admin/doublons/retirer', { preHandler: app.exigerAdmin }, async () => ({ retires: await med.retirerDoublons() }));

  /** Film visible par l'utilisateur, sinon 404 (pas d'indice d'existence). */
  function visible(req: FastifyRequest, id: string): LigneFilm {
    const l = med.ligne(id);
    if (!l || !med.peutVoir(req.utilisateur, id)) throw introuvable('Film introuvable.');
    return l;
  }
  function modifiable(req: FastifyRequest, id: string): LigneFilm {
    const l = visible(req, id);
    if (!med.peutModifier(req.utilisateur, id)) {
      // Un film que l'on voit mais que l'on ne possède pas : refus clair.
      throw new ErreurHttp(403, 'interdit', "Seul le propriétaire du film peut le modifier.");
    }
    return l;
  }

  /** Ajoute un film en le téléchargeant depuis un lien direct (fichier vidéo) : validation tout de suite, copie en tâche de fond. */
  app.post('/api/films/depuis-lien', { ...pre, config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req, reply) => {
    const u = req.utilisateur;
    if (!u.peutTeleverser && u.role !== 'admin') throw new ErreurHttp(403, 'interdit', "Tu n'as pas le droit d'ajouter des films.");
    const lien = (req.body as { lien?: unknown } | null)?.lien;
    if (typeof lien !== 'string' || !lien.trim()) throw requeteInvalide('Colle l’adresse du fichier vidéo ou audio.');
    if (estHls(lien)) {
      const { url: liste } = await playlistMedias(lien);
      const nomHls = (decodeURIComponent(new URL(lien).pathname.split('/').filter(Boolean).slice(-2, -1)[0] ?? '') || 'flux') + '.mp4';
      med.verifierPasDoublon(u.id, nomHls);
      const sortie = path.join(app.config.televersements, `lien-${idBase32(12)}.mp4`);
      void (async () => {
        try {
          await telechargerHls(liste, sortie, app.config.televersementMax);
          await med.creerFilm({ proprietaireId: u.id, nomOrigine: nomHls, source: sortie });
        } catch (e) {
          app.log.warn({ err: e, lien: liste.host }, 'téléchargement HLS échoué');
        } finally { await rm(sortie, { force: true }); }
      })();
      return reply.code(202).send({ nom: nomHls, taille: 0 });
    }
    const rep = await ouvrirLienPublic(lien);
    const url = new URL(rep.url || lien);
    const dispo = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(rep.headers.get('content-disposition') ?? '')?.[1];
    const nom = decodeURIComponent(dispo ?? url.pathname.split('/').filter(Boolean).pop() ?? '').trim();
    if (!nom || !(extensionVideoPlausible(nom) || extensionAudioPlausible(nom))) {
      await rep.body?.cancel();
      throw new ErreurHttp(415, 'type_non_pris_en_charge', "Ce lien ne pointe pas vers une vidéo ni vers un son (extension non reconnue).");
    }
    const taille = Number(rep.headers.get('content-length') ?? 0);
    try { med.verifierPasDoublon(u.id, nom, taille || undefined); } catch (e) { await rep.body?.cancel(); throw e; }
    if (taille > app.config.televersementMax) { await rep.body?.cancel(); throw new ErreurHttp(413, 'trop_volumineux', 'Ce fichier dépasse la taille maximale autorisée.'); }
    if (u.role !== 'admin' && u.quotaOctets !== null && octetsUtilises(app, u.id) + taille > u.quotaOctets) {
      await rep.body?.cancel(); throw new ErreurHttp(507, 'quota_depasse', 'Ton espace est plein : ce fichier dépasse ton quota.');
    }
    const fichier = path.join(app.config.televersements, `lien-${idBase32(12)}`);
    void (async () => {
      try {
        let recu = 0;
        const flux = Readable.fromWeb(rep.body as import('node:stream/web').ReadableStream);
        flux.on('data', (b: Buffer) => { recu += b.length; if (recu > app.config.televersementMax) flux.destroy(new Error('trop gros')); });
        await pipeline(flux, createWriteStream(fichier));
        await med.creerFilm({ proprietaireId: u.id, nomOrigine: nom, source: fichier });
      } catch (e) {
        app.log.warn({ err: e, lien: url.host }, 'téléchargement par lien échoué');
      } finally { await rm(fichier, { force: true }); }
    })();
    return reply.code(202).send({ nom, taille });
  });

  app.get('/api/films', pre, async (req): Promise<Film[]> => {
    const q = req.query as { vue?: string; q?: string; tri?: string; categorie?: string; genre?: string; personne?: string; pays?: string };
    const categorie = q.categorie === 'musique' ? 'musique' : 'film';
    const vue = (q.vue ?? 'tous') as VueFilms;
    if (!VUES.has(vue)) throw requeteInvalide('Vue inconnue (miens, partages ou tous).');
    const u = req.utilisateur;
    const recherche = (q.q ?? '').trim().toLowerCase();
    const tri = q.tri ?? 'recents';
    const lignes = app.db.prepare('SELECT * FROM films').all() as unknown as LigneFilm[];
    const retenues = lignes.filter((l) => {
      if (l.categorie !== categorie) return false;
      if (vue === 'miens') { if (l.proprietaire_id !== u.id) return false; }
      else if (!med.peutVoir(u, l.id)) return false;
      else if (vue === 'partages' && l.proprietaire_id === u.id) return false;
      if (recherche && !l.titre.toLowerCase().includes(recherche) && !(l.artiste ?? '').toLowerCase().includes(recherche) && !(l.album ?? '').toLowerCase().includes(recherche) && !l.nom_origine.toLowerCase().includes(recherche) && !listeDe(l.realisateurs).concat(listeDe(l.acteurs)).some((n) => n.toLowerCase().includes(recherche))) return false;
      if (q.genre && !listeDe(l.genres).includes(q.genre)) return false;
      if (q.pays && !listeDe(l.pays).includes(q.pays)) return false;
      if (q.personne && !listeDe(l.realisateurs).includes(q.personne) && !listeDe(l.acteurs).includes(q.personne)) return false;
      return true;
    });
    retenues.sort((a, b) => {
      if (tri === 'artiste') return (a.artiste ?? '').localeCompare(b.artiste ?? '', 'fr', { sensitivity: 'base' }) || (a.album ?? '').localeCompare(b.album ?? '', 'fr', { sensitivity: 'base' }) || (a.piste ?? 0) - (b.piste ?? 0) || a.titre.localeCompare(b.titre, 'fr');
      if (tri === 'titre') return a.titre.localeCompare(b.titre, 'fr', { sensitivity: 'base' });
      if (tri === 'annee') return (b.annee ?? 0) - (a.annee ?? 0) || a.titre.localeCompare(b.titre, 'fr');
      return b.ajoute_le.localeCompare(a.ajoute_le);
    });
    const visibles = comptesCiblables(app.db, u);
    return retenues.map((l) => med.versFilm(l, u, false, visibles));
  });

  app.get('/api/films/:id', pre, async (req): Promise<Film> => {
    const l = visible(req, (req.params as { id: string }).id);
    return med.versFilm(l, req.utilisateur, true);
  });

  app.patch('/api/films/:id', pre, async (req): Promise<Film> => {
    const id = (req.params as { id: string }).id;
    modifiable(req, id);
    const c = (req.body ?? {}) as CorpsModifierFilm;
    const sets: string[] = [];
    const vals: Array<string | number | null> = [];
    if (c.titre !== undefined) {
      const t = String(c.titre).trim();
      if (!t || t.length > 300) throw requeteInvalide('Le titre doit faire entre 1 et 300 caractères.');
      sets.push('titre = ?'); vals.push(t);
    }
    if (c.annee !== undefined) {
      if (c.annee !== null && (!Number.isInteger(c.annee) || c.annee < 1880 || c.annee > 2100)) throw requeteInvalide("L'année n'est pas valide.");
      sets.push('annee = ?'); vals.push(c.annee);
    }
    if (c.resume !== undefined) {
      if (c.resume !== null && String(c.resume).length > 5000) throw requeteInvalide('Le résumé est trop long.');
      sets.push('resume = ?'); vals.push(c.resume === null || String(c.resume).trim() === '' ? null : String(c.resume).trim());
    }
    for (const champ of ['genres', 'realisateurs', 'acteurs', 'pays'] as const) {
      const v = c[champ];
      if (v === undefined) continue;
      if (!Array.isArray(v) || v.length > 60 || v.some((n) => typeof n !== 'string' || n.trim() === '' || n.length > 120)) throw requeteInvalide('Liste invalide (60 noms au plus).');
      sets.push(`${champ} = ?`); vals.push(JSON.stringify([...new Set(v.map((n) => n.trim()))]));
    }
    for (const champ of ['artiste', 'album'] as const) {
      const v = c[champ];
      if (v === undefined) continue;
      if (v !== null && String(v).length > 300) throw requeteInvalide('Texte trop long.');
      sets.push(`${champ} = ?`); vals.push(v === null || String(v).trim() === '' ? null : String(v).trim());
    }
    if (c.categorie !== undefined) {
      if (!['film', 'musique'].includes(c.categorie)) throw requeteInvalide('Catégorie inconnue.');
      sets.push('categorie = ?'); vals.push(c.categorie);
    }
    if (c.saison !== undefined || c.episode !== undefined) {
      const { saison, episode } = c;
      const nul = saison === null && episode === null;
      const ok = (n: unknown): boolean => Number.isInteger(n) && (n as number) >= 0 && (n as number) < 10000;
      if (!nul && !(ok(saison) && ok(episode))) throw requeteInvalide('Saison et épisode doivent aller ensemble (nombres entiers).');
      sets.push('saison = ?', 'episode = ?'); vals.push(saison as number | null, episode as number | null);
    }
    if (c.visibilite !== undefined) {
      if (!['prive', 'partage', 'tous'].includes(c.visibilite)) throw requeteInvalide('Visibilité inconnue.');
      sets.push('visibilite = ?'); vals.push(c.visibilite);
    }
    let partages: number[] | undefined;
    if (c.partages !== undefined) {
      if (!Array.isArray(c.partages) || c.partages.some((n) => !Number.isInteger(n))) throw requeteInvalide('Liste de partage invalide.');
      const proprietaire = med.ligne(id)!.proprietaire_id;
      partages = [...new Set(c.partages)].filter((n) => n !== proprietaire);
      const existants = comptesCiblables(app.db, req.utilisateur);
      if (partages.some((n) => !existants.has(n))) throw requeteInvalide('Un des comptes choisis n’existe pas.');
    }
    if (sets.length) app.db.prepare(`UPDATE films SET ${sets.join(', ')} WHERE id = ?`).run(...vals, id);
    if (partages) med.definirPartages(id, partages);
    return med.versFilm(med.ligne(id)!, req.utilisateur, true);
  });

  app.delete('/api/films/:id', pre, async (req, reply) => {
    const id = (req.params as { id: string }).id;
    modifiable(req, id);
    await med.supprimer(id);
    return reply.code(204).send();
  });

  // ----- Audio d'un titre (le fichier d'origine, avec Range) -----
  app.get('/api/films/:id/audio', pre, async (req, reply) => {
    const l = visible(req, (req.params as { id: string }).id);
    if (l.categorie !== 'musique' || l.etat !== 'pret') throw introuvable('Ce titre n’est pas prêt.');
    return servirFichier(req, reply, path.join(app.config.films, l.fichier), { type: typeAudio(l.fichier) });
  });

  // ----- Téléchargement du fichier d'origine (film, épisode, titre) -----
  app.get('/api/films/:id/telecharger', pre, async (req, reply) => {
    const l = visible(req, (req.params as { id: string }).id);
    if (l.etat !== 'pret') throw introuvable('Ce fichier n’est pas prêt.');
    const ext = path.extname(l.fichier);
    const nom = (l.nom_origine && path.extname(l.nom_origine) ? l.nom_origine : `${l.titre}${ext}`).replace(/[\\/\r\n"]/g, '_');
    const ascii = nom.replace(/[^\x20-\x7e]/g, '_');
    reply.header('Content-Disposition', `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(nom)}`);
    return servirFichier(req, reply, path.join(app.config.films, l.fichier), { cache: 'private, no-store' });
  });

  // ----- Images -----
  async function image(req: FastifyRequest, reply: FastifyReply, quoi: 'affiche' | 'fond') {
    const l = visible(req, (req.params as { id: string }).id);
    const rel = l[quoi];
    if (!rel) throw introuvable('Pas d’image pour ce film.');
    const fichier = path.join(app.config.films, rel);
    const s = await stat(fichier).catch(() => null);
    if (!s) throw introuvable('Pas d’image pour ce film.');
    const versionne = typeof (req.query as { v?: string }).v === 'string';
    return reply
      .header('Cache-Control', versionne ? 'private, max-age=31536000, immutable' : 'private, no-cache')
      .header('Content-Length', s.size)
      .type('image/jpeg')
      .send(createReadStream(fichier));
  }
  app.get('/api/films/:id/affiche', pre, (req, reply) => image(req, reply, 'affiche'));
  app.get('/api/films/:id/fond', pre, (req, reply) => image(req, reply, 'fond'));

  // ----- TMDB -----
  function exigerTmdb(): void {
    if (!med.tmdb.actif) throw new ErreurHttp(409, 'tmdb_inactif', "TMDB n'est pas configuré sur ce serveur (CANAPE_TMDB_CLE).");
  }
  app.post('/api/films/:id/tmdb/recherche', pre, async (req) => {
    const l = modifiable(req, (req.params as { id: string }).id);
    exigerTmdb();
    const requete = String(((req.body ?? {}) as { requete?: string }).requete ?? l.titre).trim();
    if (!requete) throw requeteInvalide('La recherche est vide.');
    try { return await (l.saison != null ? med.tmdb.rechercherSerie(requete) : med.tmdb.rechercher(requete, null)); } catch (e) { throw new ErreurHttp(502, 'tmdb_indisponible', `TMDB ne répond pas : ${(e as Error).message}`); }
  });
  app.post('/api/films/:id/tmdb', pre, async (req) => {
    const id = (req.params as { id: string }).id;
    modifiable(req, id);
    exigerTmdb();
    const tmdbId = Number(((req.body ?? {}) as { tmdbId?: number }).tmdbId);
    if (!Number.isInteger(tmdbId) || tmdbId <= 0) throw requeteInvalide('Identifiant TMDB invalide.');
    try { await med.appliquerTmdb(id, tmdbId, med.ligne(id)!.saison != null ? 'serie' : 'film'); } catch (e) { throw new ErreurHttp(502, 'tmdb_indisponible', `TMDB ne répond pas : ${(e as Error).message}`); }
    return med.versFilm(med.ligne(id)!, req.utilisateur, true);
  });

  // ----- Sous-titres externes -----
  app.post('/api/films/:id/sous-titres', pre, async (req, reply) => {
    const id = (req.params as { id: string }).id;
    modifiable(req, id);
    if (!req.isMultipart()) throw new ErreurHttp(415, 'type_non_pris_en_charge', 'Envoie le fichier en multipart/form-data.');
    const fichier = await req.file();
    if (!fichier) throw requeteInvalide('Aucun fichier reçu.');
    const ext = path.extname(fichier.filename).toLowerCase();
    if (!(EXTENSIONS_SOUS_TITRES as readonly string[]).includes(ext)) throw new ErreurHttp(415, 'type_non_pris_en_charge', 'Seuls les fichiers .srt et .vtt sont acceptés.');
    let octets: Buffer;
    try { octets = await fichier.toBuffer(); } catch { throw new ErreurHttp(413, 'trop_volumineux', 'Ce fichier de sous-titres dépasse 5 Mo.'); }
    if (fichier.file.truncated) throw new ErreurHttp(413, 'trop_volumineux', 'Ce fichier de sous-titres dépasse 5 Mo.');
    const champ = (n: string): string | undefined => {
      const f = fichier.fields[n] as { value?: unknown } | undefined;
      return typeof f?.value === 'string' ? f.value : undefined;
    };
    let st;
    try { st = await med.ajouterSousTitre(id, octets, fichier.filename, champ('langue') || undefined, champ('libelle')); }
    catch (e) { throw requeteInvalide(`Sous-titres illisibles : ${(e as Error).message}`); }
    return reply.code(201).send(st);
  });
  app.delete('/api/films/:id/sous-titres/:sid', pre, async (req, reply) => {
    const { id, sid } = req.params as { id: string; sid: string };
    modifiable(req, id);
    if (!(await med.retirerSousTitre(id, Number(sid)))) throw introuvable('Sous-titres introuvables.');
    return reply.code(204).send();
  });
}

const TYPES_AUDIO: Record<string, string> = {
  '.mp3': 'audio/mpeg', '.flac': 'audio/flac', '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.opus': 'audio/ogg; codecs=opus', '.m4a': 'audio/mp4',
  '.aac': 'audio/aac', '.wav': 'audio/wav', '.wma': 'audio/x-ms-wma', '.aif': 'audio/aiff', '.aiff': 'audio/aiff',
  '.mp4': 'video/mp4', '.webm': 'video/webm',
};
const typeAudio = (fichier: string): string => TYPES_AUDIO[path.extname(fichier).toLowerCase()] ?? 'application/octet-stream';
