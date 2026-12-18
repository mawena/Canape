import type { Film } from '@canape/partage';
import { modifierFilm } from './api.ts';

/** Renomme une saga : le nouveau nom remplace le début du titre de chaque film (« Dune Part Two » → « Duna Part Two »). */
export async function renommerSaga(films: Film[], nom: string, nouveau: string): Promise<void> {
  const ancien = nom.toLowerCase();
  for (const f of films) {
    if (f.modifiable && f.titre.toLowerCase().startsWith(ancien)) await modifierFilm(f.id, { titre: nouveau + f.titre.slice(nom.length) });
  }
}

/** Renomme une série : tous ses épisodes prennent le nouveau titre. */
export async function renommerSerie(episodes: Film[], nouveau: string): Promise<void> {
  for (const f of episodes) if (f.modifiable) await modifierFilm(f.id, { titre: nouveau });
}
