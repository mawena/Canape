// Version complète : la préparation (image H.264) reçoit toutes les pistes audio et les sous-titres texte de
// l'original, puis le remplace : un film ne reste plus en deux exemplaires.
import type { Analyse, PisteAudioAnalysee } from '@canape/partage';
import { choisirPiste } from './plan.ts';

export const NOM_COMPLET = 'complet.mp4';

/** Pistes audio dans l'ordre du fichier complet : celle par défaut d'abord (c'est celle que le navigateur lit). */
export function ordreAudio(analyse: Analyse): PisteAudioAnalysee[] {
  const defaut = choisirPiste(analyse, null);
  return defaut ? [defaut, ...analyse.audio.filter((p) => p.index !== defaut.index)] : [];
}

export function argsComplet(prepare: string, original: string, analyse: Analyse, sortie: string): string[] {
  const audio = ordreAudio(analyse);
  const sousTitres = analyse.sousTitres.filter((s) => s.texte);
  const a = ['-nostdin', '-hide_banner', '-loglevel', 'error', '-progress', 'pipe:1', '-nostats', '-i', prepare, '-i', original, '-map', '0:v:0'];
  for (const p of audio) a.push('-map', `1:${p.index}`);
  for (const s of sousTitres) a.push('-map', `1:${s.index}`);
  a.push('-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ac', '2', '-ar', '48000');
  if (sousTitres.length) a.push('-c:s', 'mov_text');
  audio.forEach((p, i) => {
    a.push(`-disposition:a:${i}`, i === 0 ? 'default' : '0', `-metadata:s:a:${i}`, `language=${p.langue ?? 'und'}`);
  });
  sousTitres.forEach((s, i) => a.push(`-disposition:s:${i}`, '0', `-metadata:s:s:${i}`, `language=${s.langue ?? 'und'}`));
  a.push('-map_metadata', '-1', '-map_chapters', '1', '-dn', '-movflags', '+faststart', '-f', 'mp4', '-y', sortie);
  return a;
}

/**
 * Analyse du fichier complet, avec les titres et drapeaux (forcé, SDH) de l'original, que le MP4 ne garde pas.
 * `null` si une piste audio, un sous-titre ou la durée ne correspondent pas : l'original doit alors rester.
 */
export function reprendreAnalyse(origine: Analyse, complet: Analyse): Analyse | null {
  const audio = ordreAudio(origine);
  const sousTitres = origine.sousTitres.filter((s) => s.texte);
  if (!complet.video || complet.audio.length !== audio.length || complet.sousTitres.length !== sousTitres.length) return null;
  if (Math.abs(complet.duree - origine.duree) > Math.max(2, origine.duree * 0.005)) return null;
  return {
    ...complet,
    audio: complet.audio.map((p, i) => ({ ...p, langue: audio[i]!.langue, titre: audio[i]!.titre, parDefaut: i === 0 })),
    sousTitres: complet.sousTitres.map((s, i) => {
      const o = sousTitres[i]!;
      return { ...s, langue: o.langue, titre: o.titre, force: o.force, sdh: o.sdh, parDefaut: o.parDefaut };
    }),
  };
}
