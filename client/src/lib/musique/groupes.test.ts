import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Film } from '@canape/partage';
import { albums, artistes, trier , genresDe, melanger } from './groupes.ts';

const m = (id: string, titre: string, artiste: string | null, album: string | null, piste: number | null = null): Film =>
  ({ id, titre, artiste, album, piste, duree: 100, aAffiche: false, ajouteLe: id }) as Film;
const l = [m('1', 'B', 'Daft Punk', 'Discovery', 2), m('2', 'A', 'daft punk', 'Discovery', 1), m('3', 'X', 'Étienne', null), m('4', 'Z', null, null)];

test('artistes regroupés sans casse, inconnu en dernier', () => {
  const a = artistes(l);
  assert.deepEqual(a.map((g) => [g.nom, g.titres.length]), [['Daft Punk', 2], ['Étienne', 1], ['Artiste inconnu', 1]]);
});
test('albums ordonnés par piste', () => {
  const a = albums(l).find((g) => g.nom === 'Discovery')!;
  assert.deepEqual(a.titres.map((f) => f.id), ['2', '1']);
});
test('tri par titre', () => assert.deepEqual(trier(l, 'titre').map((f) => f.id), ['2', '1', '3', '4']));

test('genres : les plus fournis d’abord ; mélange sans perte', () => {
  const f = (genres: string[]) => ({ genres }) as unknown as import('@canape/partage').Film;
  assert.deepEqual(genresDe([f(['Pop']), f(['Rap']), f(['Rap'])]), ['Rap', 'Pop']);
  assert.deepEqual(melanger([1, 2, 3], () => 0).sort(), [1, 2, 3]);
});
