// Reconnaissance des génériques : les chapitres du fichier (« Opening », « OP », « Ending », « Credits », « Recap »…).
import type { Segment, TypeSegment } from '@canape/partage';
import { executer } from '../../commun/ffmpeg.ts';

export interface ChapitreBrut { debut: number; fin: number; titre: string }

const NOMS: Array<[TypeSegment, RegExp]> = [
  ['opening', /^(?:op\d*|opening(?:\s*\d+)?|intro(?:duction)?|g[ée]n[ée]rique(?:\s+de\s+d[ée]but)?|title\s*sequence|main\s*title)$/i],
  ['ending', /^(?:ed\d*|ending(?:\s*\d+)?|outro|credits?|end\s*credits?|closing|g[ée]n[ée]rique\s+de\s+fin|cr[ée]dits?)$/i],
  ['resume', /^(?:recap|previously(?:\s+on)?|r[ée]sum[ée]|pr[ée]c[ée]demment)$/i],
];

/** Type d'un chapitre d'après son titre (« Opening », « OP1 », « Ending 2 », « End Credits »…), sinon `null`. */
export function typeDeChapitre(titre: string): TypeSegment | null {
  const t = titre.trim().replace(/[\s_\-:.]+$/, '');
  for (const [type, re] of NOMS) if (re.test(t)) return type;
  return null;
}

/** Segments reconnus, dans l'ordre ; ignore ceux de moins de 5 s ou de plus de la moitié du film. */
export function segmentsDeChapitres(chapitres: ChapitreBrut[], duree: number): Segment[] {
  const sortie: Segment[] = [];
  for (const c of chapitres) {
    const type = typeDeChapitre(c.titre);
    const long = c.fin - c.debut;
    if (!type || !(long >= 5) || (duree > 0 && long > duree / 2)) continue;
    sortie.push({ type, debut: c.debut, fin: c.fin });
  }
  return sortie.sort((a, b) => a.debut - b.debut);
}

/** `ffprobe -show_chapters` ; liste vide si le fichier n'a pas de chapitres ou n'est pas lisible. */
export async function lireSegments(fichier: string, duree: number): Promise<Segment[]> {
  const r = await executer('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_chapters', fichier], { nice: 10 });
  if (r.code !== 0) return [];
  try {
    const j = JSON.parse(r.stdout) as { chapters?: Array<{ start_time?: string; end_time?: string; tags?: Record<string, string> }> };
    const bruts = (j.chapters ?? []).map((c) => ({
      debut: Number(c.start_time), fin: Number(c.end_time), titre: c.tags?.['title'] ?? c.tags?.['TITLE'] ?? '',
    })).filter((c) => Number.isFinite(c.debut) && Number.isFinite(c.fin));
    return segmentsDeChapitres(bruts, duree);
  } catch {
    return [];
  }
}
