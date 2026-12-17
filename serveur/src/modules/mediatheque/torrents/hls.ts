// Flux HLS public (.m3u8) : playlist vérifiée (adresses publiques seulement), puis assemblée en .mp4 par ffmpeg.
import { spawn } from 'node:child_process';
import { requeteInvalide } from '../../../commun/erreurs.ts';
import { adressePublique } from './lien.ts';

const LIGNES_MAX = 20_000;

export const estHls = (lien: string): boolean => { try { return new URL(lien).pathname.toLowerCase().endsWith('.m3u8'); } catch { return false; } };

async function lirePlaylist(u: URL): Promise<string> {
  const rep = await fetch(u, { redirect: 'error', signal: AbortSignal.timeout(15_000) }).catch(() => null);
  if (!rep?.ok) throw requeteInvalide('Le flux n’est pas accessible depuis le serveur (lien expiré ou lié à ta connexion).');
  const texte = (await rep.text()).slice(0, 5_000_000);
  if (!texte.startsWith('#EXTM3U')) throw requeteInvalide('Ce lien n’est pas une playlist HLS valide.');
  return texte;
}

/** Adresse de la playlist de médias (la meilleure variante si c'est une playlist maîtresse), toutes adresses vérifiées publiques. */
export async function playlistMedias(lien: string): Promise<{ url: URL; chiffre: boolean }> {
  let url = await adressePublique(lien.trim());
  let texte = await lirePlaylist(url);
  if (texte.includes('#EXT-X-STREAM-INF')) {
    const l = texte.split(/\r?\n/);
    let meilleur = { bande: -1, uri: '' };
    for (let i = 0; i < l.length; i++) {
      if (!l[i]!.startsWith('#EXT-X-STREAM-INF')) continue;
      const bande = Number(/BANDWIDTH=(\d+)/.exec(l[i]!)?.[1] ?? 0);
      const uri = l.slice(i + 1).find((x) => x.trim() && !x.startsWith('#'));
      if (uri && bande > meilleur.bande) meilleur = { bande, uri: uri.trim() };
    }
    if (!meilleur.uri) throw requeteInvalide('Playlist HLS vide.');
    url = await adressePublique(new URL(meilleur.uri, url).href);
    texte = await lirePlaylist(url);
  }
  const lignes = texte.split(/\r?\n/);
  if (lignes.length > LIGNES_MAX) throw requeteInvalide('Playlist HLS trop longue.');
  if (/#EXT-X-KEY:(?!METHOD=NONE)/.test(texte) && /METHOD=SAMPLE-AES|KEYFORMAT=/.test(texte)) throw requeteInvalide('Ce flux est protégé (DRM) : non pris en charge.');
  const hotes = new Set<string>();
  for (const x of lignes) {
    const uri = x.startsWith('#') ? /URI="([^"]+)"/.exec(x)?.[1] : x.trim();
    if (uri) hotes.add(new URL(uri, url).href);
  }
  const vus = new Set<string>();
  for (const h of hotes) {
    const o = new URL(h).origin;
    if (vus.has(o)) continue;
    vus.add(o);
    await adressePublique(h);
  }
  return { url, chiffre: texte.includes('#EXT-X-KEY') };
}

/** Assemble le flux en `.mp4` (copie sans ré-encodage) ; `max` : taille maximale en octets. */
export function telechargerHls(url: URL, sortie: string, max: number): Promise<void> {
  return new Promise((ok, ko) => {
    const p = spawn('nice', ['-n', '10', 'ffmpeg', '-nostdin', '-loglevel', 'error', '-protocol_whitelist', 'http,https,tcp,tls,crypto',
      '-i', url.href, '-c', 'copy', '-bsf:a', 'aac_adtstoasc', '-fs', String(max), '-f', 'mp4', '-y', sortie], { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    p.stderr.on('data', (b: Buffer) => { err = (err + b.toString()).slice(-500); });
    const minuteur = setTimeout(() => p.kill('SIGKILL'), 4 * 3600_000);
    p.on('error', (e) => { clearTimeout(minuteur); ko(e); });
    p.on('close', (c) => { clearTimeout(minuteur); c === 0 ? ok() : ko(new Error(`ffmpeg ${c} : ${err}`)); });
  });
}
