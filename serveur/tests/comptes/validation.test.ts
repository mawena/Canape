import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validerIdentifiant, validerMotDePasse, validerPrenom } from '../../src/modules/comptes/validation.ts';

describe('validation des comptes', () => {
  it('prénom : espaces retirés, bornes comptées en caractères (pas en octets)', () => {
    assert.equal(validerPrenom('  Zoé '), 'Zoé');
    assert.equal(validerPrenom('😀'), '😀');
    assert.throws(() => validerPrenom('   '));
    assert.throws(() => validerPrenom('a'.repeat(41)));
    assert.throws(() => validerPrenom('a\u0000b'));
  });

  it('identifiant : 3 à 64 caractères, sans espace ni caractère de contrôle', () => {
    assert.equal(validerIdentifiant(' ami@x.fr '), 'ami@x.fr');
    assert.throws(() => validerIdentifiant('ab'));
    assert.throws(() => validerIdentifiant('a b c'));
    assert.throws(() => validerIdentifiant('abc\u0007'));
    assert.throws(() => validerIdentifiant('a'.repeat(65)));
  });

  it('mot de passe : 10 caractères au moins, 256 au plus', () => {
    assert.equal(validerMotDePasse('1234567890'), '1234567890');
    assert.throws(() => validerMotDePasse('123456789'));
    assert.throws(() => validerMotDePasse('a'.repeat(257)));
  });
});
