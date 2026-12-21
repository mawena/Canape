import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Tmdb } from '../../src/modules/mediatheque/tmdb.ts';

test('TMDB : réalisateurs, acteurs et pays tirés des crédits', async () => {
  const t = new Tmdb('cle');
  const vrai = globalThis.fetch;
  globalThis.fetch = (async () => new Response(JSON.stringify({
    id: 1, title: 'X', release_date: '2019-06-05', genres: [{ name: 'Action' }], production_countries: [{ name: 'États-Unis' }],
    credits: { cast: [{ name: 'A' }, { name: 'B' }, { name: 'A' }], crew: [{ name: 'R', job: 'Director' }, { name: 'S', job: 'Writer' }] },
  }))) as typeof fetch;
  try {
    const d = await t.details(1);
    assert.deepEqual(d.realisateurs, ['R']);
    assert.deepEqual(d.acteurs, ['A', 'B']);
    assert.deepEqual(d.pays, ['États-Unis']);
  } finally { globalThis.fetch = vrai; }
});
