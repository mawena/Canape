// Sagas manuelles : regroupements de films choisis à la main, imbriquables (sous-sagas).
export const MAX_SAGAS = 300;
export const MAX_FILMS_SAGA = 500;
export const MAX_PROFONDEUR_SAGA = 6;
export const LONGUEUR_MAX_NOM_SAGA = 80;

/** `GET /api/sagas` (toutes les miennes, à plat) et réponse des écritures. */
export interface SagaManuelle {
  id: string;
  nom: string;
  /** Saga qui la contient (`null` : au premier niveau). */
  parentId: string | null;
  /** Films directement dans cette saga (visibles par moi), dans l'ordre. Un film n'est que dans une saga. */
  filmIds: string[];
  majLe: string;
}

/** `POST` (nom obligatoire) et `PATCH /api/sagas/:id` : `filmIds` remplace la liste ; `parentId: null` remonte au premier niveau. */
export interface CorpsSaga {
  nom?: string;
  parentId?: string | null;
  filmIds?: string[];
}
