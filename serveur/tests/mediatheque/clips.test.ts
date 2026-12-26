import { test } from 'node:test';
import assert from 'node:assert/strict';
import { choisirMorceau, decouperTitre, Itunes } from '../../src/modules/mediatheque/clips.ts';

test('Clips : artiste et titre tirés du nom, mentions « officiel » retirées', () => {
  assert.deepEqual(decouperTitre('GIMS - Sapés comme jamais Clip officiel ft. Niska'), { artiste: 'GIMS', titre: 'Sapés comme jamais' });
  assert.deepEqual(decouperTitre('Céline Dion - On ne change pas Vidéo officielle remasterisée en'), { artiste: 'Céline Dion', titre: 'On ne change pas' });
  assert.deepEqual(decouperTitre('Westlife - My Love (Official Video)'), { artiste: 'Westlife', titre: 'My Love' });
  assert.deepEqual(decouperTitre('Titanic My Heart Will Go On'), { artiste: null, titre: 'Titanic My Heart Will Go On' });
});

test('Clips : l’original plutôt que le remix ; rien d’inventé si l’artiste ne concorde pas', () => {
  const r = [
    { trackName: 'My Love (Remix)', artistName: 'Westlife', releaseDate: '1999-01-01' },
    { trackName: 'My Love', artistName: 'Westlife', releaseDate: '2000-10-30', collectionName: 'My Love - Single', primaryGenreName: 'Pop' },
    { trackName: 'My Love', artistName: 'Justin Timberlake', releaseDate: '1990-01-01' },
  ];
  const f = choisirMorceau(r, 'Westlife My Love');
  assert.equal(f?.artiste, 'Westlife');
  assert.equal(f?.annee, 2000);
  assert.equal(f?.album, 'My Love');
  assert.equal(choisirMorceau(r, 'Autre Chose'), null);
});

test('Clips : apostrophes perdues dans le nom du fichier ; désactivé = aucun appel', async () => {
  assert.ok(choisirMorceau([{ trackName: "Pour que tu m'aimes encore", artistName: 'Céline Dion' }], 'Céline Dion Pour que tu maimes encore'));
  const off = new Itunes(false, (async () => { throw new Error('appel'); }) as typeof fetch, 0);
  assert.equal(await off.chercher('x'), null);
});
