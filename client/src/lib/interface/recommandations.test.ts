import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Film, Suivi } from '@canape/partage';
import { pourToi } from './recommandations.ts';

const film = (id: string, genres: string[], extra: Partial<Film> = {}): Film =>
  ({ id, titre: id, genres, etat: 'pret', categorie: 'film', saison: null, episode: null, annee: 2020, proprietaireId: 1, ...extra }) as Film;
const vu = (filmId: string): Suivi => ({ filmId, position: 100, duree: 100, termine: true, vuLe: '2026-01-01' });

test('pour toi : les genres déjà regardés, jamais un film déjà vu', () => {
  const films = [film('a', ['Action']), film('b', ['Action']), film('c', ['Romance']), film('d', ['Action', 'Science-fiction'])];
  const r = pourToi(films, [vu('a')]);
  assert.deepEqual(r.map((f) => f.id).sort(), ['b', 'd']);
});
test('pour toi : rien sans historique', () => {
  assert.deepEqual(pourToi([film('a', ['Action'])], []), []);
});
