import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { LimiteEssais } from '../../src/modules/comptes/limite.ts';

describe('LimiteEssais', () => {
  it('bloque après le maximum d’échecs, puis libère à la fin de la fenêtre', () => {
    let t = 0;
    const l = new LimiteEssais(3, 60_000, () => t);
    for (let i = 0; i < 3; i++) { l.echec(['ip']); t += 1000; }
    assert.equal(l.restants(['ip']), 0);
    // premier échec à t=0 : déblocage à 60 000, il est 3 000
    assert.equal(l.attente(['ip']), 57);
    t = 60_001;
    assert.equal(l.attente(['ip']), 0);
    // les échecs de t=1 000 et t=2 000 sont encore dans la fenêtre
    assert.equal(l.restants(['ip']), 1);
  });

  it('prend la clé la plus bloquée parmi plusieurs', () => {
    const l = new LimiteEssais(2, 10_000, () => 0);
    l.echec(['ip', 'id']);
    l.echec(['ip']);
    assert.equal(l.attente(['id']), 0);
    assert.equal(l.attente(['id', 'ip']), 10);
    assert.equal(l.restants(['id', 'ip']), 0);
  });

  it('une réussite efface la clé', () => {
    const l = new LimiteEssais(1, 10_000, () => 0);
    l.echec(['id']);
    l.reussite('id');
    assert.equal(l.attente(['id']), 0);
  });

  it('sans clé : pas de blocage, et un nombre d’essais fini', () => {
    const l = new LimiteEssais(5);
    assert.equal(l.attente([]), 0);
    assert.equal(l.restants([]), 5);
  });
});
