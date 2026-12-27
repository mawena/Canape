// Précédent, Suivant ou un choix dans la liste : si la vidéo jouait, la suivante démarre toute seule. Le lecteur
// affiché dit s'il joue ; l'état est relevé juste avant de changer de film et repris par le lecteur d'après (qui peut
// être un autre composant, sur une autre page).
let sonde: (() => boolean) | null = null;
let aLancer = false;

/** Déclare le lecteur affiché ; rend la fonction qui le retire. */
export function declarerLecteur(joue: () => boolean): () => void {
  sonde = joue;
  return () => {
    if (sonde === joue) sonde = null;
  };
}

/** À appeler juste avant de passer à un autre film. */
export function enchainer(): void {
  aLancer = sonde?.() ?? false;
}

/** Lancement depuis une liste (aléatoire, « Tout lire ») : le premier film démarre tout seul. */
export function lancerAuDepart(): void {
  aLancer = true;
}

/** Vrai une seule fois : le film qui s'ouvre doit démarrer. */
export function prendreEnchainement(): boolean {
  const oui = aLancer;
  aLancer = false;
  return oui;
}
