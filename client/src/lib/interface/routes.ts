// Règles de navigation de l'interface : quelles routes gèrent elles-mêmes la connexion, laquelle est la salle.
export const ROUTES_LIBRES = [/^\/connexion(\/|$)/, /^\/invitation(\/|$)/, /^\/rejoindre(\/|$)/, /^\/inscription(\/|$)/, /^\/regles(\/|$)/,
  /^\/mentions-legales(\/|$)/, /^\/confidentialite(\/|$)/, /^\/cgu(\/|$)/];

/** Routes qui gèrent elles-mêmes l'accès (connexion, invitation, lien de séance) : pas de garde, pas de navigation. */
export function estRouteLibre(chemin: string): boolean {
  return ROUTES_LIBRES.some((r) => r.test(chemin));
}

/** La salle `/seances/<id>` est plein cadre, sans navigation (`/seances/nouvelle` est la création : navigation normale). */
export function estSalle(chemin: string): boolean {
  return /^\/seances\/(?!nouvelle\/?$)[^/]+\/?$/.test(chemin);
}

export type Section = 'accueil' | 'films' | 'series' | 'musique' | 'playlists' | 'recherche' | 'seances' | 'telechargements' | 'historique' | null;

/** Section de la navigation active pour un chemin. */
export function sectionActive(chemin: string): Section {
  if (chemin === '/') return 'accueil';
  if (/^\/recherche(\/|$)/.test(chemin)) return 'recherche';
  if (/^\/series(\/|$)|^\/galerie\/serie(\/|$)/.test(chemin)) return 'series';
  if (/^\/(galerie|films|regarder)(\/|$)/.test(chemin)) return 'films';
  if (/^\/musique(\/|$)/.test(chemin)) return 'musique';
  if (/^\/playlists(\/|$)/.test(chemin)) return 'playlists';
  if (/^\/seances(\/|$)/.test(chemin)) return 'seances';
  if (/^\/telechargements(\/|$)/.test(chemin)) return 'telechargements';
  if (/^\/historique(\/|$)/.test(chemin)) return 'historique';
  return null;
}
