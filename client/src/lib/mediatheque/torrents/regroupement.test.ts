import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  FILTRES_VIDES, compteurs, ecrireUrl, filtrer, grouper, initiales, lireUrl, nbFiltresActifs, recommandee, sectionsVersions, trier,
  type Resultat,
} from './regroupement.ts';

const r = (p: Partial<Resultat> = {}): Resultat => ({
  id: 'a', source: 'apibay', nom: 'Dune 2021 1080p', taille: 4 * 1024 ** 3, seeders: 10, leechers: 1, date: '2024-01-01T00:00:00Z',
  catégorie: 'Films', langue: 'multi', magnet: 'magnet:?xt=a', imdb: null, titre: 'Dune', annee: 2021, cleTitre: 'dune-2021', resolution: '1080p',
  versionLangue: null, saison: null, episode: null, sourceVideo: null, codec: null, hdr: null, audio: null, equipe: null, image: null, ...p,
});
const jeu = [
  r({ id: '1' }),
  r({ id: '2', resolution: '2160p', langue: 'vostfr', seeders: 50, taille: 20 * 1024 ** 3, hdr: 'HDR10', date: '2024-05-01T00:00:00Z' }),
  r({ id: '3', titre: 'Alien', cleTitre: 'alien-1979', annee: 1979, resolution: '720p', seeders: 3, taille: 1024 ** 3, source: 'torznab', langue: 'vf' }),
  r({ id: '4', titre: 'Arcane', cleTitre: 'arcane', saison: 1, episode: 2, resolution: null, source: 'eztv', langue: 'inconnue', seeders: 0, catégorie: 'TV' }),
];

test('groupe par cleTitre : versions, meilleure résolution, langues, seeders', () => {
  const g = grouper(jeu);
  assert.equal(g.length, 3);
  const dune = g[0]!;
  assert.equal(dune.versions.length, 2);
  assert.equal(dune.meilleureResolution, '2160p');
  assert.deepEqual(dune.langues, ['multi', 'vostfr']);
  assert.equal(dune.seeders, 50);
  assert.equal(g[2]!.type, 'serie');
});

test('sans cleTitre, regroupe sur le nom normalisé', () => {
  const g = grouper([r({ cleTitre: '', titre: '', nom: 'Café Society', id: 'x' }), r({ cleTitre: '', titre: '', nom: 'cafe  society', id: 'y' })]);
  assert.equal(g.length, 1);
});

test('tris', () => {
  const g = grouper(jeu);
  assert.deepEqual(trier(g, 'titre').map((x) => x.cle), ['alien-1979', 'arcane', 'dune-2021']);
  assert.equal(trier(g, 'seeders')[0]!.cle, 'dune-2021');
  assert.equal(trier(g, 'petit')[0]!.cle, 'alien-1979');
  assert.equal(trier(g, 'gros')[0]!.cle, 'dune-2021');
  assert.equal(trier(g, 'recent')[0]!.cle, 'dune-2021');
  assert.equal(trier(g, 'pertinence')[0]!.cle, 'dune-2021');
});

test('filtres combinés', () => {
  assert.equal(filtrer(jeu, { ...FILTRES_VIDES, resolutions: ['2160p'] }).length, 1);
  assert.equal(filtrer(jeu, { ...FILTRES_VIDES, langues: ['vf', 'multi'] }).length, 2);
  assert.equal(filtrer(jeu, { ...FILTRES_VIDES, hdr: true }).length, 1);
  assert.equal(filtrer(jeu, { ...FILTRES_VIDES, type: 'serie' }).length, 1);
  assert.equal(filtrer(jeu, { ...FILTRES_VIDES, tailleMin: 2, tailleMax: 10 }).length, 2);
  assert.equal(filtrer(jeu, { ...FILTRES_VIDES, seedersMin: 5 }).length, 2);
  assert.equal(filtrer(jeu, { ...FILTRES_VIDES, origines: ['eztv'] }).length, 1);
  assert.equal(nbFiltresActifs({ ...FILTRES_VIDES, hdr: true, seedersMin: 5 }), 2);
});

test('compteurs ignorent le filtre de leur propre dimension', () => {
  const c = compteurs(jeu, { ...FILTRES_VIDES, resolutions: ['2160p'] }, 'resolutions');
  assert.deepEqual(c.map((x) => x.valeur), ['2160p', '1080p', '720p']);
});

test('version recommandée : VF/MULTI, résolution, seeders', () => {
  assert.equal(recommandee(jeu.slice(0, 2))!.id, '1');
  assert.equal(recommandee([]), null);
});

test('sections : film par résolution, série par saison et épisode', () => {
  assert.deepEqual(sectionsVersions(jeu.slice(0, 2), 'film').map((s) => s.titre), ['2160p', '1080p']);
  const s = sectionsVersions([r({ saison: 2, episode: 3 }), r({ saison: 2, episode: null }), r({ saison: 1, episode: 10 })], 'serie');
  assert.deepEqual(s.map((x) => x.titre), ['Saison 1 · épisode 10', 'Saison 2 (intégrale ou pack)', 'Saison 2 · épisode 3']);
});

test('URL : aller-retour des filtres et du tri', () => {
  const f = { ...FILTRES_VIDES, resolutions: ['1080p'], langues: ['vf' as const], hdr: true, tailleMax: 8, seedersMin: 3, type: 'film' as const };
  const p = new URLSearchParams('q=dune');
  ecrireUrl(p, f, 'recent');
  const lu = lireUrl(p);
  assert.deepEqual(lu.filtres, f);
  assert.equal(lu.tri, 'recent');
  assert.equal(p.get('q'), 'dune');
  ecrireUrl(p, FILTRES_VIDES, 'pertinence');
  assert.equal(p.toString(), 'q=dune');
});

test('initiales', () => {
  assert.equal(initiales('The Dark Knight'), 'TD');
  assert.equal(initiales('Dune'), 'DU');
});
