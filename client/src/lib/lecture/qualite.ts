// Choix de la qualité de lecture (rien que pour cet appareil) : préférence, ou automatique selon la connexion.
import { HAUTEURS_QUALITE, QUALITES, type ChoixQualite, type PlanDeLecture, type Qualite, type QualitePreparee } from '@canape/partage';

interface Reseau extends EventTarget { saveData?: boolean; effectiveType?: string }
const connection = (): Reseau | undefined => (navigator as unknown as { connection?: Reseau }).connection;

/** Réseau de l'appareil, ou `undefined` si le navigateur ne le dit pas. */
export const connexionReseau = connection;

/** Réseau jugé faible d'après l'API Network Information (absente : connexion supposée bonne). */
export function connexionFaible(c: { saveData?: boolean; effectiveType?: string } | undefined): boolean {
  if (!c) return false;
  return c.saveData === true || ['slow-2g', '2g', '3g'].includes(c.effectiveType ?? '');
}

/** Qualité lue d'après la préférence : `auto` = la plus légère si le réseau est faible, la plus haute sinon. */
export function qualiteRetenue(pref: ChoixQualite | null, versions: QualitePreparee[], faible: boolean): Qualite | null {
  const pretes = versions.filter((v) => v.etat === 'prete').map((v) => v.qualite);
  if (pretes.length === 0) return null;
  if (pref && pref !== 'auto') return pretes.includes(pref) ? pref : null;
  return faible ? pretes[0]! : pretes[pretes.length - 1]!;
}

/** Plan dont l'adresse pointe sur la version retenue (le plan inchangé si aucune version ne convient). */
export function appliquerQualite(plan: PlanDeLecture, pref: ChoixQualite | null, faible: boolean): PlanDeLecture {
  if (plan.mode !== 'direct' || plan.qualites.length === 0) return plan;
  const q = qualiteRetenue(pref, plan.qualites, faible);
  const url = q ? plan.qualites.find((v) => v.qualite === q)?.url : null;
  if (!q || !url) return plan;
  return { ...plan, url, raison: `Version ${q}, lue directement` };
}

/** Libellés du menu, de « la plus légère » à « la plus lourde ». */
export const LIBELLES_QUALITE: Array<{ valeur: ChoixQualite; libelle: string }> = [
  { valeur: 'auto', libelle: 'Automatique (selon la connexion)' },
  ...QUALITES.map((q) => ({ valeur: q as ChoixQualite, libelle: q })),
];

/** La hauteur d'une qualité, pour trier ou décrire. */
export const hauteur = (q: Qualite): number => HAUTEURS_QUALITE[q];
