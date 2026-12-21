import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DELAI_IMAGE_PERDUE, verifierImagesPerdues, type PairSuivi } from './pairs.ts';

const pair = (cid: string, etat: PairSuivi['pair']): PairSuivi => ({ cid, pair: etat, imagePerdue: false });

describe('images perdues', () => {
  it('ne marque rien tant que le délai n’est pas dépassé', () => {
    const p = pair('a', 'disconnected');
    const registre = new Map<string, number>();
    verifierImagesPerdues([p], registre, 1000);
    verifierImagesPerdues([p], registre, 1000 + DELAI_IMAGE_PERDUE);
    assert.equal(p.imagePerdue, false);
    assert.equal(registre.get('a'), 1000);
  });

  it('marque après le délai, puis efface dès que la liaison revient', () => {
    const p = pair('a', 'failed');
    const registre = new Map<string, number>();
    verifierImagesPerdues([p], registre, 0);
    verifierImagesPerdues([p], registre, DELAI_IMAGE_PERDUE + 1);
    assert.equal(p.imagePerdue, true);
    p.pair = 'connected';
    verifierImagesPerdues([p], registre, DELAI_IMAGE_PERDUE + 2);
    assert.equal(p.imagePerdue, false);
    assert.equal(registre.has('a'), false);
  });

  it('suit chaque pair séparément', () => {
    const a = pair('a', 'failed');
    const b = pair('b', 'connected');
    verifierImagesPerdues([a, b], new Map([['a', 0]]), 20000);
    assert.deepEqual([a.imagePerdue, b.imagePerdue], [true, false]);
  });
});
