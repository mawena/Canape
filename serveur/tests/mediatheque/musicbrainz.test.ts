import assert from 'node:assert/strict';
import { test } from 'node:test';
import { choisirEnregistrement, MusicBrainz } from '../../src/modules/mediatheque/musicbrainz.ts';

const reponse = {
  recordings: [
    { score: 100, title: 'Titre', 'artist-credit': [{ name: 'Artiste' }], releases: [
      { title: 'Single pirate', status: 'Bootleg', date: '2001' },
      { title: 'Le bon album', status: 'Official', date: '1999-05-02', media: [{ track: [{ number: '4' }] }] },
    ] },
  ],
};

test('MusicBrainz : artiste, album officiel de préférence, piste et année', () => {
  assert.deepEqual(choisirEnregistrement(reponse), { titre: 'Titre', artiste: 'Artiste', album: 'Le bon album', piste: 4, annee: 1999 });
});

test('MusicBrainz : score trop bas ou rien de trouvé, aucune étiquette inventée', () => {
  assert.equal(choisirEnregistrement({ recordings: [{ ...reponse.recordings[0]!, score: 60 }] }), null);
  assert.equal(choisirEnregistrement({ recordings: [] }), null);
  assert.equal(choisirEnregistrement(null), null);
});

test('MusicBrainz : requête avec User-Agent, guillemets échappés ; désactivé = aucun appel', async () => {
  const vus: URL[] = []; let entetes: unknown;
  const faux = (async (u: URL, o?: RequestInit) => { vus.push(u); entetes = o?.headers; return new Response(JSON.stringify(reponse)); }) as unknown as typeof fetch;
  const mb = new MusicBrainz(true, '9.9.9', faux, 0);
  assert.equal((await mb.chercher('Dis "oui"', 'Moi'))?.album, 'Le bon album');
  assert.match(vus[0]!.searchParams.get('query')!, /recording:"Dis \\"oui\\"" AND artist:"Moi"/);
  assert.match((entetes as Record<string, string>)['User-Agent']!, /^Canape\/9\.9\.9/);
  const off = new MusicBrainz(false, '9.9.9', faux, 0);
  assert.equal(await off.chercher('x'), null);
  assert.equal(vus.length, 1);
});
