// Recherche publique : lecture des réponses APIBay et EZTV, langues, tri, doublons, vérification des magnets.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adresseApibay, adresseEztv, classer, dedoublonner, langueDe, lireApibay, lireEztv, magnetDe, nettoyerNom, verifierMagnet } from '../../src/modules/mediatheque/torrents/recherche.ts';

const H1 = 'c12fe1c06bba254a9dc9f519b335aa7c1367a88a';
const H2 = 'a'.repeat(40);

const ligneApibay = (surcharge: Record<string, unknown> = {}) => ({
  id: '7', name: 'Doomsday.TRUEFRENCH.DVDRiP.XviD-SYR-.avi', info_hash: H1, leechers: '3', seeders: '42',
  size: '734003200', num_files: '1', username: 'SYR', added: '1215000000', status: 'vip',
  category: '201', imdb: 'tt0414587', ...surcharge,
});

test('adresses : requête et catégories bornées', () => {
  const a = adresseApibay('doomsday 2008', [201, 207]);
  assert.equal(a.searchParams.get('q'), 'doomsday 2008');
  assert.equal(a.searchParams.get('cat'), '201,207');
  const e = adresseEztv('severance s01');
  assert.equal(e.searchParams.get('keywords'), 'severance s01');
  assert.equal(e.searchParams.get('limit'), '100');
});

test('langue devinée dans le nom', () => {
  assert.equal(langueDe('Film.TRUEFRENCH.DVDRiP.avi'), 'vf');
  assert.equal(langueDe('Film.FRENCH.1080p.mkv'), 'vf');
  assert.equal(langueDe('Film.VFF.1080p.mkv'), 'vf');
  assert.equal(langueDe('Film.MULTi.1080p.mkv'), 'multi');
  assert.equal(langueDe('Film.VOSTFR.WEB.x264.mkv'), 'vostfr');
  assert.equal(langueDe('Film.1080p.BluRay.mkv'), 'inconnue');
  // « FR » en fin de groupe seulement : « From » ne doit pas passer pour du français.
  assert.equal(langueDe('From.S01E01.mkv'), 'inconnue');
});

test('noms nettoyés : caractères de contrôle retirés, longueur bornée', () => {
  assert.equal(nettoyerNom('a\u0000b\u001f  c'), 'a b c');
  assert.equal(nettoyerNom('x'.repeat(400)).length, 300);
});

test('APIBay : lignes exploitables, lignes vides et hors vidéo écartées', () => {
  const lignes = lireApibay([
    ligneApibay(),
    ligneApibay({ id: '0', name: 'No results returned', info_hash: '0'.repeat(40) }),
    ligneApibay({ info_hash: 'pas-un-hash' }),
    ligneApibay({ info_hash: H2, category: '104', name: 'Album.FRENCH.zip' }),
    ligneApibay({ info_hash: 'b'.repeat(40), category: '205', name: 'Serie.S01E01.FRENCH.1080p.mkv' }),
  ]);
  assert.equal(lignes.length, 2);
  assert.equal(lignes[0]!.nom, 'Doomsday.TRUEFRENCH.DVDRiP.XviD-SYR-.avi');
  assert.equal(lignes[0]!.langue, 'vf');
  assert.equal(lignes[0]!.taille, 734003200);
  assert.equal(lignes[0]!.seeders, 42);
  assert.equal(lignes[0]!.catégorie, 'Film');
  assert.equal(lignes[0]!.imdb, 'tt0414587');
  assert.equal(lignes[0]!.source, 'apibay');
  assert.match(lignes[0]!.magnet, /^magnet:\?xt=urn:btih:c12fe1c0/);
  assert.equal(lignes[1]!.catégorie, 'Série');
});

test('EZTV : torrents d’épisodes, magnets reconstruits', () => {
  const lignes = lireEztv({ torrents: [
    { id: 1, hash: H1, filename: 'Severance.S01E01.FRENCH.1080p.WEB.mkv', size_bytes: '2', seeds: 9, peers: 2, date_released_unix: 1700000000, magnet_url: '', imdb_id: 'tt11280740' },
    { id: 2, hash: 'nope', filename: 'x.mkv' },
    { id: 3, hash: H2, filename: 'Severance.S01E02.1080p.WEB.mkv', size_bytes: '3', seeds: 0, peers: 0, date_released_unix: 0, magnet_url: '', imdb_id: 'tt11280740' },
  ] });
  assert.equal(lignes.length, 2);
  assert.equal(lignes[0]!.langue, 'vf');
  assert.equal(lignes[1]!.langue, 'inconnue');
  assert.match(lignes[0]!.magnet, new RegExp(H1));
  assert.deepEqual(lireEztv({}), []); // réponse vide : tableau, pas d'erreur
});

test('tri : seeders, ou français d’abord sur demande', () => {
  const r = [
    { id: 'a', nom: 'A.1080p.mkv', seeders: 5 }, { id: 'b', nom: 'B.FRENCH.mkv', seeders: 1 }, { id: 'c', nom: 'C.VOSTFR.mkv', seeders: 9 },
  ] as never[];
  assert.deepEqual(classer(r, false).map((x) => x.id), ['c', 'a', 'b']);
  assert.deepEqual(classer(r, true).map((x) => x.id), ['b', 'c', 'a']);
});

test('doublons : même empreinte ou même nom et même taille', () => {
  const base = { seeders: 1, leechers: 0, date: null, catégorie: 'Film', langue: 'inconnue' as const, magnet: '', imdb: null, taille: 10 };
  const r = [
    { ...base, id: 'apibay:' + H1, nom: 'Film.mkv', source: 'apibay' as const },
    { ...base, id: 'eztv:' + H1, nom: 'Film.mkv', source: 'eztv' as const },
    { ...base, id: 'apibay:' + H2, nom: 'Film.mkv', source: 'apibay' as const },
    { ...base, id: 'apibay:' + H2, nom: 'Film.mkv', taille: 11, source: 'apibay' as const },
  ];
  assert.deepEqual(dedoublonner(r).map((x) => x.id), ['apibay:' + H1, 'apibay:' + H2]);
});

test('magnets : reconstruits avec trackers publics, revérifiés', () => {
  const m = magnetDe('apibay:' + H1, H1, 'Mon Film 2008');
  assert.match(m, /dn=Mon%20Film%202008/);
  assert.match(m, /tr=udp%3A%2F%2Ftracker\.opentrackr\.org/);
  assert.equal(verifierMagnet(m), m);
  assert.equal(verifierMagnet('magnet:?dn=sans-hash'), null);
});
