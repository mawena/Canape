// Menu au clic droit : un seul menu pour toute l'application, ouvert à la position du curseur.
import type { Film } from '@canape/partage';
import type { ElementMenu } from '$lib/ui/types.ts';

export interface CibleMenu {
  /** Films concernés (une série ou une saga : tous ses films). */
  films: Film[];
  titre: string;
  /** Adresse de la fiche. */
  href?: string;
  /** Lecture directe (titres de musique). */
  lire?: () => void;
  /** Renommage d'un groupe (saga ou série) : nom actuel et action. */
  /** Saga manuelle : « Supprimer » retire la saga et garde les films. */
  sagaManuelle?: { id: string; nom: string };
  renommer?: { libelle: string; nom: string; appliquer: (nouveau: string) => Promise<void> };
}

class MenuContextuel {
  ouvert = $state(false);
  x = $state(0);
  y = $state(0);
  cible: CibleMenu | null = $state(null);
  playlist = $state(false);
  suppression = $state(false);
  deplacement = $state(false);
  renommage = $state(false);
  rangerSaga = $state(false);
  suppressionSaga = $state(false);

  /** À brancher sur `oncontextmenu` : remplace le menu du navigateur. */
  ouvrir(e: MouseEvent, cible: CibleMenu): void {
    e.preventDefault(); e.stopPropagation();
    this.cible = cible; this.x = e.clientX; this.y = e.clientY; this.ouvert = true;
  }
  /** Bouton « ⋯ » (écran tactile, sans clic droit) : ouvre le menu sous le bouton. */
  ouvrirSous(e: MouseEvent, cible: CibleMenu): void {
    e.preventDefault(); e.stopPropagation();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    this.cible = cible; this.x = r.right - 200; this.y = r.bottom + 4; this.ouvert = true;
  }
  fermer(): void { this.ouvert = false; }
}
export const menuContextuel = new MenuContextuel();
/** Annonce qu'une page doit recharger son catalogue (déplacement, suppression). */
export const EVENEMENT_CATALOGUE = 'canape:catalogue';
export type { ElementMenu };
