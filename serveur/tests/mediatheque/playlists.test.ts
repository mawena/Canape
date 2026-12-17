// Playlists et suivi de lecture solo : droits, ordre, limites, reprise.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import type { Playlist, PlaylistResume, Suivi } from '@canape/partage';
import { creerAppTest, creerUtilisateur, get, patch, post, put, supprimer, type AppTest, type UtilisateurTest } from '../aides.ts';
import { insererFilm } from '../seances/aides-seances.ts';

describe('playlists et suivi', () => {
  let t: AppTest;
  let ana: UtilisateurTest;
  let ben: UtilisateurTest;
  let a: string;
  let b: string;
  let c: string;
  let prive: string;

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
    assert.equal((await get(t.app, '/api/playlists', null)).statusCode, 401);
    assert.equal((await put(t.app, `/api/films/${a}/suivi`, { position: 1 }, null)).statusCode, 401);
  });

  test('création, ordre, remplacement, ajout sans doublon, suppression', async () => {
    let r = await post(t.app, '/api/playlists', { nom: '  Soirée  ', filmIds: [b, a, b] }, ana);
    assert.equal(r.statusCode, 201);
    const p = r.json() as Playlist;
    assert.equal(p.nom, 'Soirée');
    assert.deepEqual(p.films.map((f) => f.id), [b, a]);
    r = await post(t.app, `/api/playlists/${p.id}/films/${c}`, null, ana);
    assert.deepEqual((r.json() as Playlist).films.map((f) => f.id), [b, a, c]);
    r = await post(t.app, `/api/playlists/${p.id}/films/${c}`, null, ana);
    assert.equal((r.json() as Playlist).films.length, 3);
    r = await patch(t.app, `/api/playlists/${p.id}`, { filmIds: [c, b], nom: 'Autre' }, ana);
    const m = r.json() as Playlist;
    assert.deepEqual(m.films.map((f) => f.id), [c, b]);
    assert.equal(m.nom, 'Autre');
    assert.deepEqual((await get(t.app, `/api/films/${b}/playlists`, ana)).json(), [p.id]);
    const liste = (await get(t.app, '/api/playlists', ana)).json() as PlaylistResume[];
    assert.equal(liste.length, 1);
    assert.equal(liste[0]!.nbFilms, 2);
    assert.equal((await supprimer(t.app, `/api/playlists/${p.id}`, ana)).statusCode, 204);
    assert.equal((await get(t.app, `/api/playlists/${p.id}`, ana)).statusCode, 404);
  });

  test('validation et vie privée', async () => {
    assert.equal((await post(t.app, '/api/playlists', { nom: '   ' }, ana)).statusCode, 400);
    assert.equal((await post(t.app, '/api/playlists', { nom: 'X', filmIds: ['inconnu'] }, ana)).statusCode, 400);
    assert.equal((await post(t.app, '/api/playlists', { nom: 'X', filmIds: [prive] }, ben)).statusCode, 400);
    const p = (await post(t.app, '/api/playlists', { nom: 'À Ana', filmIds: [a] }, ana)).json() as Playlist;
    // Une playlist est personnelle : Ben ne la voit pas et ne peut la changer.
    assert.equal((await get(t.app, `/api/playlists/${p.id}`, ben)).statusCode, 404);
    assert.equal((await patch(t.app, `/api/playlists/${p.id}`, { nom: 'Volée' }, ben)).statusCode, 404);
    assert.equal((await supprimer(t.app, `/api/playlists/${p.id}`, ben)).statusCode, 404);
    assert.deepEqual((await get(t.app, '/api/playlists', ben)).json(), []);
  });

  test('un film devenu invisible disparaît de la playlist', async () => {
    const f = insererFilm(t, ana, { visibilite: 'tous' });
    const p = (await post(t.app, '/api/playlists', { nom: 'Ben', filmIds: [f, a] }, ben)).json() as Playlist;
    t.db.prepare("UPDATE films SET visibilite = 'prive' WHERE id = ?").run(f);
    assert.deepEqual(((await get(t.app, `/api/playlists/${p.id}`, ben)).json() as Playlist).films.map((x) => x.id), [a]);
  });

  test('suivi : reprise, vu à 95 %, forçage, effacement', async () => {
    let r = await put(t.app, `/api/films/${a}/suivi`, { position: 120, duree: 6000 }, ana);
    let s = r.json() as Suivi;
    assert.equal(s.position, 120);
    assert.equal(s.termine, false);
    r = await put(t.app, `/api/films/${a}/suivi`, { position: 5800, duree: 6000 }, ana);
    assert.equal((r.json() as Suivi).termine, true);
    r = await put(t.app, `/api/films/${a}/suivi`, { position: 0, termine: false }, ana);
    assert.equal((r.json() as Suivi).termine, false);
    const liste = (await get(t.app, `/api/suivi?ids=${a},${b}`, ana)).json() as Suivi[];
    assert.deepEqual(liste.map((x) => x.filmId), [a]);
    assert.deepEqual((await get(t.app, `/api/suivi?ids=${a}`, ben)).json(), []);
    assert.equal((await put(t.app, `/api/films/${a}/suivi`, { position: -1 }, ana)).statusCode, 400);
    assert.equal((await put(t.app, `/api/films/${prive}/suivi`, { position: 1 }, ben)).statusCode, 404);
    assert.equal((await supprimer(t.app, `/api/films/${a}/suivi`, ana)).statusCode, 204);
    assert.deepEqual((await get(t.app, '/api/suivi', ana)).json(), []);
  });
});
