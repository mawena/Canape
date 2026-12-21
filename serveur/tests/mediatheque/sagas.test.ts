// Sagas manuelles : création, sous-sagas, films de titres différents, un film dans une seule saga, droits.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import type { SagaManuelle } from '@canape/partage';
import { creerAppTest, creerUtilisateur, get, patch, post, supprimer, type AppTest, type UtilisateurTest } from '../aides.ts';
import { insererFilm } from '../seances/aides-seances.ts';

describe('sagas manuelles', () => {
  let t: AppTest;
  let ana: UtilisateurTest;
  let ben: UtilisateurTest;
  let a: string; let b: string; let c: string; let prive: string;

  before(async () => {
    t = await creerAppTest();
    ana = await creerUtilisateur(t, { prenom: 'Ana' });
    ben = await creerUtilisateur(t, { prenom: 'Ben' });
    a = insererFilm(t, ana, { visibilite: 'tous' });
    b = insererFilm(t, ana, { visibilite: 'tous' });
    c = insererFilm(t, ana, { visibilite: 'tous' });
    prive = insererFilm(t, ana, { visibilite: 'prive' });
  });
  after(async () => { await t.fermer(); });

  test('connexion obligatoire', async () => {
    assert.equal((await get(t.app, '/api/sagas', null)).statusCode, 401);
  });

  test('création, sous-saga, déplacement d\'un film, suppression sans perdre les films', async () => {
    let r = await post(t.app, '/api/sagas', { nom: '  Univers  ', filmIds: [a, b, a] }, ana);
    assert.equal(r.statusCode, 201);
    const s = r.json() as SagaManuelle;
    assert.equal(s.nom, 'Univers');
    assert.deepEqual(s.filmIds, [a, b]);
    r = await post(t.app, '/api/sagas', { nom: 'Spin-offs', parentId: s.id, filmIds: [b, c] }, ana);
    const sous = r.json() as SagaManuelle;
    assert.equal(sous.parentId, s.id);
    const liste = (await get(t.app, '/api/sagas', ana)).json() as SagaManuelle[];
    assert.deepEqual(liste.find((x) => x.id === s.id)!.filmIds, [a]); // b est parti dans la sous-saga
    assert.deepEqual(liste.find((x) => x.id === sous.id)!.filmIds, [b, c]);
    r = await post(t.app, `/api/sagas/${s.id}/films`, { filmIds: [c] }, ana);
    assert.deepEqual((r.json() as SagaManuelle).filmIds, [a, c]);
    r = await patch(t.app, `/api/sagas/${s.id}`, { nom: 'Cosmos' }, ana);
    assert.equal((r.json() as SagaManuelle).nom, 'Cosmos');
    r = await supprimer(t.app, `/api/sagas/${s.id}/films/${a}`, ana);
    assert.deepEqual((r.json() as SagaManuelle).filmIds, [c]);
    assert.equal((await supprimer(t.app, `/api/sagas/${s.id}`, ana)).statusCode, 204);
    const reste = (await get(t.app, '/api/sagas', ana)).json() as SagaManuelle[];
    assert.equal(reste.length, 1);
    assert.equal(reste[0]!.parentId, null); // la sous-saga a remonté
    assert.deepEqual(reste[0]!.filmIds, [b]);
    await supprimer(t.app, `/api/sagas/${sous.id}`, ana);
  });

  test('pas de boucle, droits et films invisibles', async () => {
    const s = (await post(t.app, '/api/sagas', { nom: 'Haut' }, ana)).json() as SagaManuelle;
    const bas = (await post(t.app, '/api/sagas', { nom: 'Bas', parentId: s.id }, ana)).json() as SagaManuelle;
    assert.equal((await patch(t.app, `/api/sagas/${s.id}`, { parentId: bas.id }, ana)).statusCode, 400);
    assert.equal((await patch(t.app, `/api/sagas/${s.id}`, { parentId: s.id }, ana)).statusCode, 400);
    assert.equal((await patch(t.app, `/api/sagas/${bas.id}`, { parentId: null }, ana)).statusCode, 200);
    assert.equal((await get(t.app, '/api/sagas', ben)).json<SagaManuelle[]>().length, 0);
    assert.equal((await patch(t.app, `/api/sagas/${s.id}`, { nom: 'Pirate' }, ben)).statusCode, 404);
    assert.equal((await post(t.app, '/api/sagas', { nom: 'X', filmIds: [prive] }, ben)).statusCode, 400);
    assert.equal((await post(t.app, '/api/sagas', { nom: '  ' }, ana)).statusCode, 400);
  });
});
