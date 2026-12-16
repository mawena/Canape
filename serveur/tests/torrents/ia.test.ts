// Recherche assistée par IA : interprétation d'une phrase et classement, face à un service simulé.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classerParIa, interpreter, type ConfigIa } from '../../src/modules/mediatheque/torrents/ia.ts';
import type { ResultatRecherche } from '../../src/modules/mediatheque/torrents/recherche.ts';

const H = (n: string) => n.repeat(40).slice(0, 40);
const res = (id: string, nom = 'Film.FRENCH.1080p.mkv'): ResultatRecherche => ({
  id, source: 'apibay', nom, taille: 700_000_000, seeders: 10, leechers: 1, date: null, catégorie: 'Film', langue: 'vf', magnet: 'magnet:?xt=urn:btih:' + H('a'), imdb: null,
});

/** Remplace `fetch` le temps d'un test : `reponse` est le contenu renvoyé par le modèle (ou un statut). */
function simuler(reponse: string | number, vus: Array<{ url: string; corps: string; cle?: string }> = []): () => void {
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
    vus.push({ url: String(url), corps: String(init?.body ?? ''), cle: (init?.headers as Record<string, string> | undefined)?.Authorization });
    if (typeof reponse === 'number') return new Response('', { status: reponse });
    return new Response(JSON.stringify({ choices: [{ message: { content: reponse } }] }), { status: 200 });
  }) as typeof fetch;
  return () => { globalThis.fetch = original; };
}

const config: ConfigIa = { adresse: 'http://ia.exemple/v1/', modele: 'modele-test', cle: 'secret' };

test('interpréter : requêtes bornées, titre en tête, champs nettoyés', async () => {
  const vus: Array<{ url: string; corps: string; cle?: string }> = [];
  const fin = simuler(JSON.stringify({
    titre: 'Alien', annee: 1979, type: 'film', requetes: ['alien 1979', 'alien french', 'a', 'alien sigourney weaver', 'alien', 'alien vostfr', 'en trop'],
    explication: 'Le film Alien (1979) de Ridley Scott.', doute: '',
  }), vus);
  try {
    const i = await interpreter(config, 'le film de SF avec Sigourney Weaver où l’alien sort du ventre');
    assert.equal(i.titre, 'Alien');
    assert.equal(i.annee, 1979);
    assert.equal(i.type, 'film');
    assert.equal(i.requetes[0], 'Alien');
    assert.ok(i.requetes.length <= 6);
    assert.equal(i.requetes.includes('a'), false);
    assert.equal(i.doute, null);
    assert.equal(vus[0]!.url, 'http://ia.exemple/v1/chat/completions');
    assert.equal(vus[0]!.cle, 'Bearer secret');
    assert.match(vus[0]!.corps, /Sigourney Weaver/);
  } finally { fin(); }
});

test('interpréter : JSON entouré de texte, type inconnu, année hors bornes', async () => {
  const fin = simuler('Voici :\n```json\n{"titre":"","annee":12,"type":"autre","requetes":["severance"]}\n```');
  try {
    const i = await interpreter(config, 'la série avec les gens qui bossent');
    assert.equal(i.type, 'inconnu');
    assert.equal(i.annee, null);
    assert.deepEqual(i.requetes, ['severance']);
  } finally { fin(); }
});

test('interpréter : service en panne, statut en erreur, réponse sans JSON', async () => {
  let fin = simuler(500);
  try { await assert.rejects(interpreter(config, 'alien'), /a répondu 500/); } finally { fin(); }
  fin = simuler('rien à voir');
  try { await assert.rejects(interpreter(config, 'alien'), /format inattendu/); } finally { fin(); }
});

test('classer : ordre appliqué, identifiants inventés ou dupliqués retirés', async () => {
  const vus: Array<{ corps: string }> = [];
  const fin = simuler(JSON.stringify({
    ordre: [{ id: 'apibay:' + H('b'), raison: 'BluRay VF' }, { id: 'inconnu:1', raison: 'x' }, { id: 'apibay:' + H('b'), raison: 'doublon' }, { id: 'apibay:' + H('c'), raison: '' }],
    bilan: 'La VF existe en BluRay ; les autres sont des cams.',
  }), vus as never);
  try {
    const c = await classerParIa(config, 'doomsday vf', 'vf', [res('apibay:' + H('a')), res('apibay:' + H('b')), res('apibay:' + H('c'))]);
    assert.deepEqual(c.ordre.map((o) => o.id), ['apibay:' + H('b'), 'apibay:' + H('c')]);
    assert.match(c.bilan, /VF/);
    assert.match(vus[0]!.corps, /Version : vf/);
    assert.match(vus[0]!.corps, /apibay:bbbb/);
  } finally { fin(); }
});

test('classer : réponse vide reste utilisable, JSON manquant lève', async () => {
  let fin = simuler(JSON.stringify({ ordre: [], bilan: '' }));
  try {
    const c = await classerParIa(config, 'alien', 'peu importe', [res('apibay:' + H('a'))]);
    assert.deepEqual(c.ordre, []);
    assert.equal(c.bilan, '');
  } finally { fin(); }
  fin = simuler('pas de JSON');
  try { await assert.rejects(classerParIa(config, 'alien', 'peu importe', []), /format inattendu/); } finally { fin(); }
});
