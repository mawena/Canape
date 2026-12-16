// Recherche de torrents sur des sources publiques, normale ou assistée par IA (phase 33).
// `GET /api/recherche` : connexion requise et droit d'ajouter des torrents, comme l'ajout lui-même.
import type { FastifyInstance } from 'fastify';
import type { ReponseRecherche, ResultatRecherche } from '@canape/partage';
import { interdit, requeteInvalide } from '../../../commun/erreurs.ts';
import { lireReglages } from '../../comptes/service.ts';
import { classerParIa, interpreter, type ConfigIa } from './ia.ts';
import {
  adresseApibay, adresseEztv, adresseTorznab, chercherBrut, chercherXml, lireTorznabResolu, classer, dedoublonner, lireApibay, lireEztv, SOURCES,
  verifierMagnet, type ResultatRecherche as ResultatBrut, type SourceNom,
} from './recherche.ts';
import type { Torrents } from './service.ts';

interface RequeteRecherche {
  q?: string; fr?: string; type?: string; ia?: string; version?: string;
}

/** Interprétation IA : adresse et modèle en réglages (l'environnement n'est que le défaut). `null` : IA non configurée. */
function configIa(app: FastifyInstance): ConfigIa | null {
  const r = lireReglages(app.db, app.config);
  if (!r.iaAdresse) return null;
  return { adresse: r.iaAdresse, modele: r.iaModele || 'llama-3.3-70b', cle: r.iaCle };
}

/** Une requête sur une source, en parallèle des autres. `null` : la source n'a pas répondu. */
async function interrogerUn(requete: string, source: SourceNom, type: 'film' | 'serie' | undefined, torznab: { adresse: string; cle: string }): Promise<ResultatBrut[] | null> {
  if (source === 'torznab') {
    // Une adresse par indexeur (Prowlarr ne propose pas de flux unique), séparées par des virgules.
    const flux = await Promise.all(torznab.adresse.split(',').map((a) => a.trim()).filter(Boolean).map(async (a) => {
      try {
        const url = adresseTorznab(a, torznab.cle, requete, type);
        const xml = await chercherXml(url);
        return xml === null ? null : await lireTorznabResolu(xml, url.origin);
      } catch { return null; }
    }));
    return flux.every((f) => f === null) ? null : flux.flatMap((f) => f ?? []);
  }
  if (source === 'eztv') {
    const brut = await chercherBrut(adresseEztv(requete));
    return brut === null ? null : lireEztv(brut);
  }
  const cats = type === 'serie' ? [205, 208] : type === 'film' ? [201, 207, 204] : SOURCES.apibay.catégories;
  const brut = await chercherBrut(adresseApibay(requete, cats));
  return brut === null ? null : lireApibay(brut);
}

/** Interroge toutes les requêtes sur toutes les sources ; réunit les lignes et les sources muettes. */
async function interroger(requetes: string[], sources: SourceNom[], type: 'film' | 'serie' | undefined, torznab: { adresse: string; cle: string }): Promise<{
  resultats: ResultatBrut[]; enPanne: string[];
}> {
  const taches = requetes.flatMap((requete) => sources.map((source) => ({ source, p: interrogerUn(requete, source, type, torznab) })));
  const faits = await Promise.all(taches.map((t) => t.p));
  const lignes: ResultatBrut[] = [];
  const enPanne = new Set<SourceNom>();
  faits.forEach((f, i) => {
    const source = taches[i]!.source;
    if (f === null) enPanne.add(source);
    else lignes.push(...f);
  });
  return { resultats: lignes, enPanne: [...enPanne].map((s) => SOURCES[s].libelle) };
}

export function installerRoutesRecherche(app: FastifyInstance, torrents: Torrents): void {
  app.get('/api/recherche', {
    preHandler: app.exigerConnexion,
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
  }, async (req): Promise<ReponseRecherche> => {
    if (!torrents.actif) throw interdit('Les torrents sont désactivés sur ce serveur.');
    torrents.exigerDroit(req.utilisateur);
    const q = req.query as RequeteRecherche;
    const phrase = (q.q ?? '').trim().slice(0, 300);
    if (phrase.length < 2) throw requeteInvalide('Indique un titre ou quelques mots.');
    const fr = q.fr === '1';
    const type = q.type === 'serie' ? 'serie' : q.type === 'film' ? 'film' : undefined;
    const version = q.version === 'vf' || q.version === 'vostfr' ? q.version : 'peu importe';
    const ia = configIa(app);
    const sources: SourceNom[] = type === 'film' ? ['apibay'] : type === 'serie' ? ['eztv'] : ['apibay', 'eztv'];
    const torznab = { adresse: app.config.torznabAdresse, cle: app.config.torznabCle };
    if (torznab.adresse) sources.push('torznab');
    const reponse: ReponseRecherche = {
      resultats: [], sources: sources.map((s) => ({ nom: s, libelle: SOURCES[s].libelle })), enPanne: [], iaActive: ia !== null,
    };
    const avecIa = ia !== null && q.ia === '1';

    let requetes = [phrase];
    if (avecIa) {
      try {
        const i = await interpreter(ia, phrase);
        reponse.comprehension = i.explication;
        reponse.requetes = i.requetes;
        reponse.doute = i.doute;
        if (i.requetes.length) requetes = i.requetes;
      } catch (e) {
        reponse.erreurIa = (e as Error).message;
      }
    }

    const { resultats, enPanne } = await interroger(requetes, sources, type, torznab);
    reponse.enPanne = enPanne;
    let gardes = dedoublonner(resultats).filter((r) => verifierMagnet(r.magnet) !== null);
    if (fr) gardes = gardes.filter((r) => r.langue !== 'inconnue');

    if (!avecIa) {
      reponse.resultats = classer(gardes, fr).slice(0, 100) as ResultatRecherche[];
      return reponse;
    }

    // Mode IA : le modèle classe, le serveur garde le dernier mot (ordre, liens retaillés, reste trié par seeders).
    try {
      const c = await classerParIa(ia, phrase, version, gardes);
      const parId = new Map(gardes.map((r) => [r.id, r]));
      const ordonnes = c.ordre.flatMap((o) => {
        const r = parId.get(o.id);
        return r ? [{ ...r, raison: o.raison || undefined }] : [];
      });
      const vus = new Set(ordonnes.map((r) => r.id));
      const reste = classer(gardes.filter((r) => !vus.has(r.id)), fr);
      reponse.resultats = [...ordonnes, ...reste].slice(0, 100) as ResultatRecherche[];
      reponse.bilan = c.bilan;
    } catch (e) {
      reponse.erreurIa = (e as Error).message;
      reponse.resultats = classer(gardes, fr).slice(0, 100) as ResultatRecherche[];
    }
    return reponse;
  });
}
