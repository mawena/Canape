// Ajout par lien : télécharge un fichier .torrent à une adresse http(s) publique (ou suit une redirection vers un magnet).
import parseTorrent from 'parse-torrent';
import { TAILLE_MAX_FICHIER_TORRENT } from '@canape/partage';
import { requeteInvalide } from '../../../commun/erreurs.ts';
import { analyserMagnet } from './fichiers.ts';
import { filtrerParDns, hoteInterdit } from './securite.ts';
import type { SourceAjout } from './service.ts';

const REDIRECTIONS_MAX = 3;

export async function adressePublique(texte: string): Promise<URL> {
  let u: URL;
  try { u = new URL(texte); } catch { throw requeteInvalide('Ce lien n’est pas une adresse valide.'); }
  if (!['http:', 'https:'].includes(u.protocol)) throw requeteInvalide('Seuls les liens http(s) et magnet sont acceptés.');
  if (hoteInterdit(u.hostname) || (await filtrerParDns([u.href])).length === 0) {
    throw requeteInvalide('Ce lien pointe vers une adresse non publique : refusé.');
  }
  return u;
}

/** Récupère le .torrent derrière `lien` et le transforme en source d'ajout. */
export async function sourceDepuisLien(lien: string, recuperer: typeof fetch = fetch): Promise<SourceAjout> {
  let courante = await adressePublique(lien.trim());
  for (let saut = 0; saut <= REDIRECTIONS_MAX; saut++) {
    let rep: Response;
    try {
      rep = await recuperer(courante, { redirect: 'manual', signal: AbortSignal.timeout(15_000), headers: { 'user-agent': 'Canape' } });
    } catch { throw requeteInvalide('Impossible de joindre ce lien.'); }
    if (rep.status >= 300 && rep.status < 400) {
      const suite = rep.headers.get('location');
      if (!suite) throw requeteInvalide('Redirection invalide.');
      if (/^magnet:/i.test(suite)) { const m = analyserMagnet(suite); return { magnet: m.magnet, infoHash: m.infoHash, nom: m.nom }; }
      courante = await adressePublique(new URL(suite, courante).href);
      continue;
    }
    if (!rep.ok) throw requeteInvalide(`Le lien a répondu ${rep.status}.`);
    const declare = Number(rep.headers.get('content-length') ?? 0);
    if (declare > TAILLE_MAX_FICHIER_TORRENT) throw requeteInvalide('Ce fichier est trop gros pour un .torrent (1 Mo au plus).');
    const octets = Buffer.from(await rep.arrayBuffer());
    if (octets.length === 0 || octets.length > TAILLE_MAX_FICHIER_TORRENT) throw requeteInvalide('Ce lien ne donne pas un .torrent lisible (1 Mo au plus).');
    try {
      const t = await parseTorrent(octets);
      if (!t.infoHash) throw new Error('pas de hash');
      return { fichier: octets, infoHash: t.infoHash.toLowerCase(), nom: t.name ?? null };
    } catch { throw requeteInvalide('Ce lien ne donne pas un fichier .torrent lisible.'); }
  }
  throw requeteInvalide('Trop de redirections.');
}

/** Ouvre `lien` (adresses publiques seulement, redirections revérifiées) et renvoie la réponse prête à être lue. */
export async function ouvrirLienPublic(lien: string, recuperer: typeof fetch = fetch): Promise<Response> {
  let courante = await adressePublique(lien.trim());
  for (let saut = 0; saut <= REDIRECTIONS_MAX; saut++) {
    let rep: Response;
    try { rep = await recuperer(courante, { redirect: 'manual', signal: AbortSignal.timeout(30_000), headers: { 'user-agent': 'Canape' } }); }
    catch { throw requeteInvalide('Impossible de joindre ce lien.'); }
    if (rep.status >= 300 && rep.status < 400) {
      const suite = rep.headers.get('location');
      if (!suite) throw requeteInvalide('Redirection invalide.');
      courante = await adressePublique(new URL(suite, courante).href);
      continue;
    }
    if (!rep.ok || !rep.body) throw requeteInvalide(`Le lien a répondu ${rep.status}.`);
    return rep;
  }
  throw requeteInvalide('Trop de redirections.');
}
