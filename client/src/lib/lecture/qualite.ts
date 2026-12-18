// Choix de la qualité de lecture (rien que pour cet appareil) : préférence, version originale, ou automatique selon la connexion.
import {
  HAUTEURS_QUALITE, QUALITES, qualitesPour, type ChoixQualite, type PlanDeLecture, type Qualite, type QualitePreparee,
} from '@canape/partage';
import { formatPourcent } from './formats.ts';

interface Reseau extends EventTarget { saveData?: boolean; effectiveType?: string }
const connection = (): Reseau | undefined => (navigator as unknown as { connection?: Reseau }).connection;

/** Réseau de l'appareil, ou `undefined` si le navigateur ne le dit pas. */
export const connexionReseau = connection;

/** Réseau jugé faible d'après l'API Network Information (absente : connexion supposée bonne). */
export function connexionFaible(c: { saveData?: boolean; effectiveType?: string } | undefined): boolean {
  if (!c) return false;
  return c.saveData === true || ['slow-2g', '2g', '3g'].includes(c.effectiveType ?? '');
}

/**
 * Version allégée lue d'après la préférence, `null` pour la version originale : une qualité précise si elle est prête ;
 * `auto` = la plus légère si le réseau est faible, l'originale sinon.
 */
export function qualiteRetenue(pref: ChoixQualite | null, versions: QualitePreparee[], faible: boolean): Qualite | null {
  const pretes = versions.filter((v) => v.etat === 'prete').map((v) => v.qualite);
  if (pretes.length === 0 || pref === 'originale') return null;
  if (pref && pref !== 'auto') return pretes.includes(pref) ? pref : null;
  return faible ? pretes[0]! : null;
}

/** Plan dont l'adresse pointe sur la version retenue : une version allégée, sinon l'originale (plan inchangé hors version préparée). */
export function appliquerQualite(plan: PlanDeLecture, pref: ChoixQualite | null, faible: boolean): PlanDeLecture {
  if (plan.mode !== 'direct' || plan.qualites.length === 0) return plan;
  const q = qualiteRetenue(pref, plan.qualites, faible);
  const url = q ? plan.qualites.find((v) => v.qualite === q)?.url : null;
  if (q && url) return { ...plan, url, raison: `Version ${q}, lue directement` };
  return plan.originale ? { ...plan, url: plan.originale.url, raison: 'Version préparée, lue directement' } : plan;
}

/**
 * Versions allégées à montrer dans le menu, de la plus légère à la plus lourde : celles du plan,
 * sinon celles que la préparation du film (en attente ou en cours) donnera.
 */
export function versionsAffichees(plan: PlanDeLecture): QualitePreparee[] {
  if (plan.qualites.length > 0) return plan.qualites;
  const p = plan.preparation;
  if (!plan.originale || !p || p.etat === 'erreur' || p.etat === 'prete') return [];
  return qualitesPour(plan.originale.hauteur).map((qualite) => ({ qualite, etat: 'attente' as const, progression: 0, taille: null, url: null }));
}

/** Où en sont les versions pas encore prêtes, en une ligne ; `null` quand elles le sont toutes. */
export function aideQualites(plan: PlanDeLecture, versions: QualitePreparee[]): string | null {
  const p = plan.preparation;
  if (plan.qualites.length === 0 && versions.length > 0 && p) {
    return p.etat === 'encours' ? `Après la préparation du film (${formatPourcent(p.progression)})` : 'Après la préparation du film (en attente)';
  }
  const etats = versions.filter((v) => v.etat !== 'prete').map((v) =>
    v.etat === 'encours' ? `${v.qualite} en préparation (${formatPourcent(v.progression)})` : `${v.qualite} ${v.etat === 'erreur' ? 'en échec' : 'en attente'}`);
  return etats.length > 0 ? etats.join(' · ') : null;
}

/** Libellés du menu : automatique, originale, puis de la plus légère à la plus lourde. */
export const LIBELLES_QUALITE: Array<{ valeur: ChoixQualite; libelle: string }> = [
  { valeur: 'auto', libelle: 'Automatique (selon la connexion)' },
  { valeur: 'originale', libelle: 'Originale' },
  ...QUALITES.map((q) => ({ valeur: q as ChoixQualite, libelle: q })),
];

/** La hauteur d'une qualité, pour trier ou décrire. */
export const hauteur = (q: Qualite): number => HAUTEURS_QUALITE[q];
