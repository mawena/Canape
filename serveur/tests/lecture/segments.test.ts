import assert from 'node:assert/strict';
import { test } from 'node:test';
import { segmentsDeChapitres, typeDeChapitre } from '../../src/modules/lecture/segments.ts';

test('titres de chapitres reconnus', () => {
  assert.equal(typeDeChapitre('Opening'), 'opening');
  assert.equal(typeDeChapitre('OP1'), 'opening');
  assert.equal(typeDeChapitre('Ending 2'), 'ending');
  assert.equal(typeDeChapitre('End Credits'), 'ending');
  assert.equal(typeDeChapitre('Générique de fin'), 'ending');
  assert.equal(typeDeChapitre('Recap'), 'resume');
  assert.equal(typeDeChapitre('Chapitre 3'), null);
});

test('segments : ordre, durée minimale et maximale', () => {
  const s = segmentsDeChapitres([
    { debut: 1300, fin: 1400, titre: 'ED' },
    { debut: 0, fin: 3, titre: 'Intro' },
    { debut: 90, fin: 180, titre: 'Opening' },
    { debut: 200, fin: 1200, titre: 'Credits' },
  ], 1400);
  assert.deepEqual(s.map((x) => x.type), ['opening', 'ending']);
  assert.equal(s[0]!.debut, 90);
});
