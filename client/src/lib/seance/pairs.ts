import type { EtatPair } from './appel.ts';

/** Délai (ms) au-delà duquel une liaison coupée est affichée comme « image perdue ». */
export const DELAI_IMAGE_PERDUE = 8000;

export interface PairSuivi {
  cid: string;
  pair: EtatPair;
  imagePerdue: boolean;
}

/**
 * Met à jour `imagePerdue` de chaque pair et le registre `perduDepuis` (début de la coupure).
 * Une liaison saine efface le suivi ; une liaison coupée depuis plus de DELAI_IMAGE_PERDUE ms est marquée.
 */
export function verifierImagesPerdues(pairs: PairSuivi[], perduDepuis: Map<string, number>, maintenant: number): void {
  for (const p of pairs) {
    const mauvais = p.pair === 'disconnected' || p.pair === 'failed';
    if (!mauvais) {
      perduDepuis.delete(p.cid);
      p.imagePerdue = false;
      continue;
    }
    const depuis = perduDepuis.get(p.cid) ?? maintenant;
    perduDepuis.set(p.cid, depuis);
    if (maintenant - depuis > DELAI_IMAGE_PERDUE) p.imagePerdue = true;
  }
}
