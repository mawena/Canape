// Lignes du chat de la salle : construction et plafond (logique pure, sortie de `salle.svelte.ts`).
import { LIMITES_WS } from '@canape/partage';
import type { MessageChatWs } from './types.ts';

export interface LigneChat {
  cle: string;
  genre: 'message' | 'systeme';
  utilisateurId: number | null;
  prenom: string | null;
  texte: string;
  heure: number;
  soi: boolean;
}

/** Nombre de lignes gardées en mémoire dans la salle. */
export const LIGNES_MAX = 200;

/** Ligne d'un message reçu ; `soi` quand l'auteur est le compte `moiId`. L'heure illisible devient l'heure d'arrivée. */
export function ligneDe(m: MessageChatWs, moiId: number | null, maintenant = Date.now()): LigneChat {
  return {
    cle: `m${m.id}`, genre: 'message', utilisateurId: m.utilisateurId, prenom: m.prenom, texte: m.texte,
    heure: Date.parse(m.envoyeLe) || maintenant, soi: m.utilisateurId !== null && m.utilisateurId === moiId,
  };
}

/** Ligne de service (« Camille est arrivé »), sans auteur. */
export function ligneSysteme(numero: number, texte: string, maintenant = Date.now()): LigneChat {
  return { cle: `s${numero}`, genre: 'systeme', utilisateurId: null, prenom: null, texte, heure: maintenant, soi: false };
}

/** Ajoute une ligne en ne gardant que les `LIGNES_MAX` dernières. */
export function ajouterLigne(lignes: LigneChat[], ligne: LigneChat): LigneChat[] {
  return [...lignes, ligne].slice(-LIGNES_MAX);
}

/** Texte prêt à envoyer (espaces retirés), ou `null` s'il est vide ou trop long. */
export function texteEnvoyable(texte: string): string | null {
  const t = texte.trim();
  return !t || t.length > LIMITES_WS.texteMessageMax ? null : t;
}

/** Secondes à afficher pour un compte à rebours qui se termine à `fin` (jamais moins de 1 tant qu'il court). */
export function secondesRestantes(fin: number, maintenant = Date.now()): number {
  return Math.max(1, Math.ceil((fin - maintenant) / 1000));
}
