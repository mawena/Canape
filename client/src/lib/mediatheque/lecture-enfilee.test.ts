import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { Film, Suivi } from '@canape/partage';
import { fractionVue, indexerSuivi, lireFilmsRegarder, ouReprendre, urlRegarder } from './lecture-enfilee.ts';

const film = (id: string, etat: Film['etat'] = 'pret'): Film => ({ id, etat, duree: 1000 }) as Film;
const suivi = (filmId: string, position: number, termine: boolean, vuLe: string): Suivi => ({ filmId, position, duree: 1000, termine, vuLe });
const f = [film('a'), film('b'), film('c'), film('d')];

describe('ouReprendre', () => {
  test('rien de vu : le premier', () => {
    assert.deepEqual(ouReprendre(f, new Map()), { index: 0, position: 0, type: 'debut' });
  });
  test('film commencé : on y revient', () => {
    const s = indexerSuivi([suivi('a', 1000, true, '2026-01-01'), suivi('b', 300, false, '2026-01-02')]);
    assert.deepEqual(ouReprendre(f, s), { index: 1, position: 300, type: 'reprise' });
  });
  test('dernier terminé : le suivant', () => {
    const s = indexerSuivi([suivi('a', 1000, true, '2026-01-01'), suivi('b', 1000, true, '2026-01-02')]);
    assert.deepEqual(ouReprendre(f, s), { index: 2, position: 0, type: 'suite' });
  });
  test('un épisode sauté plus tôt reste à voir quand la fin est vue', () => {
    const s = indexerSuivi([suivi('b', 1000, true, '2026-01-01'), suivi('c', 1000, true, '2026-01-02'), suivi('d', 1000, true, '2026-01-03')]);
    assert.deepEqual(ouReprendre(f, s), { index: 0, position: 0, type: 'suite' });
  });
  test('tout vu : on recommence', () => {
    const s = indexerSuivi(f.map((x, i) => suivi(x.id, 1000, true, `2026-01-0${i + 1}`)));
    assert.deepEqual(ouReprendre(f, s), { index: 0, position: 0, type: 'recommencer' });
  });
  test('ignore les films pas prêts ; liste vide : null', () => {
    assert.deepEqual(ouReprendre([film('x', 'analyse'), film('y')], new Map()), { index: 1, position: 0, type: 'debut' });
    assert.equal(ouReprendre([], new Map()), null);
  });
});

describe('fractionVue et adresses', () => {
  test('fraction', () => {
    assert.equal(fractionVue(undefined, 100), 0);
    assert.equal(fractionVue(suivi('a', 250, false, ''), null), 0.25);
    assert.equal(fractionVue(suivi('a', 10, true, ''), null), 1);
  });
  test('aller-retour de l\'adresse', () => {
    const u = urlRegarder(['a', 'b', 'c'], 2, 61.7);
    assert.deepEqual(lireFilmsRegarder(new URL(`http://x${u}`).searchParams), { ids: ['a', 'b', 'c'], depart: 2, position: 61 });
    assert.deepEqual(lireFilmsRegarder(new URLSearchParams('films=a,a,b&i=9')), { ids: ['a', 'b'], depart: 0, position: 0 });
  });
});
