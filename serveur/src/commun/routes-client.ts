/**
 * Routes connues de l'application monopage (client/src/routes). Un chemin qui n'en fait pas
 * partie reçoit la page du client avec le statut 404 (le client affiche alors sa page d'erreur).
 * Le test `routes-client.test.ts` vérifie que cette liste suit le dossier des routes.
 */
export const ROUTES_CLIENT: RegExp[] = [
  /^\/$/,
  /^\/(connexion|inscription|regles|cgu|confidentialite|mentions-legales|compte|historique|galerie|recherche|seances|playlists|regarder|apercu-ui|musique|series|telechargements)\/?$/,
  /^\/admin(\/(invitations|lecture|reglages|stockage|utilisateurs))?\/?$/,
  /^\/(seances\/nouvelle|recherche\/titre)\/?$/,
  /^\/(galerie|seances|playlists|invitation|rejoindre)\/[^/]+\/?$/,
];

export function estRouteClient(chemin: string): boolean {
  return ROUTES_CLIENT.some((r) => r.test(chemin));
}
