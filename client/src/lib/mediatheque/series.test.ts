import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Film } from '@canape/partage';
import { baseSaga, episodesManquants, regrouperSeries } from './series.ts';

const film = (id: string, titre: string, annee: number | null = null): Film =>
  ({ id, titre, annee, proprietaireId: 1, saison: null, episode: null, categorie: 'film', aAffiche: false }) as Film;

test('titre de base d’une saga', () => {
  for (const t of ['Dune', 'Dune : Deuxième partie', 'Dune: Part Two', 'Dune Partie 3', 'Dune Part Three']) assert.equal(baseSaga(t), 'dune', t);
  assert.equal(baseSaga('Iron Man 3'), 'iron man');
  assert.equal(baseSaga('Le Parrain II'), 'le parrain');
  assert.equal(baseSaga('Blade Runner 2049'), 'blade runner 2049');
});

test('Dune 2 et Dune 3 se regroupent, un film seul reste seul', () => {
  const r = regrouperSeries([film('a', 'Dune : Deuxième partie', 2024), film('b', 'Alien'), film('c', 'Dune Partie 3', 2026), film('d', 'Dune', 2021)]);
  assert.equal(r.length, 2);
  const saga = r[0]!;
  assert.ok('saga' in saga && saga.films.map((f) => f.id).join() === 'd,a,c');
  assert.equal(regrouperSeries([film('a', 'Dune'), film('c', 'Dune 2')], false).length, 2);
});

test('nom d’une saga', async () => {
  const { nomSaga, racineTitre } = await import('./series.ts');
  assert.equal(racineTitre('Dune Part Two'), 'Dune');
  assert.equal(racineTitre('Dune : Deuxième partie'), 'Dune');
  assert.equal(nomSaga([film('1', 'Dune Part Two'), film('2', 'Dune')]), 'Dune');
});

test('épisodes manquants : les trous avant le dernier épisode possédé', () => {
  const ep = (saison: number, episode: number) => ({ saison, episode }) as Film;
  const m = episodesManquants([ep(1, 1), ep(1, 4), ep(2, 1), ep(2, 2), { saison: null, episode: null } as Film]);
  assert.deepEqual([...m], [[1, [2, 3]]]);
});

test('X-Men : les titres qui commencent par la base rejoignent la saga', () => {
  const f = (id: string, titre: string, annee: number) => ({ id, titre, annee, categorie: 'film', proprietaireId: 'p', saison: null, episode: null }) as never;
  const films = [f('1', 'X-Men', 2000), f('2', 'X-Men : Days of Future Past', 2014), f('3', 'X-Men The Last Stand', 2006), f('4', 'X-Men Origins : Wolverine', 2009)];
  const sortie = regrouperSeries(films);
  assert.equal(sortie.length, 1);
  assert.equal((sortie[0] as { films: unknown[] }).films.length, 4);
});

test('collection TMDB : les Harry Potter en français se regroupent', () => {
  const c = { collectionId: 1241, collectionNom: 'Saga Harry Potter' };
  const films = [
    { ...film('h1', 'Harry Potter à l\'école des sorciers', 2001), ...c },
    { ...film('h2', 'Harry Potter et la Chambre des secrets', 2002), ...c },
    film('d', 'Dune', 2021),
  ];
  const r = regrouperSeries(films);
  assert.equal(r.length, 2);
  const s = r.find((e) => 'saga' in e) as { films: unknown[]; base: string };
  assert.equal(s.films.length, 2);
  assert.equal(s.base, 'harry potter');
});

test('collection « Wolverine » : le film X-Men Origins reste dans X-Men', () => {
  const r = regrouperSeries([film('a', 'X-Men', 2000), film('b', 'X-Men Origins : Wolverine', 2009), { ...film('c', 'The Wolverine', 2013), collectionNom: 'Wolverine - Saga' }, { ...film('d', 'X-Men Origins : Wolverine', 2009), collectionNom: 'Wolverine - Saga' }]);
  assert.equal(r.filter((e) => 'saga' in e).length, 1);
});
