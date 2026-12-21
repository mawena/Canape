import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  libelleSousTitres, nomLangue, numeroterDoublons, sdhEnClair, texteCanaux,
} from '../../src/modules/lecture/libelles.ts';

describe('libellés de pistes', () => {
  it('langues : codes ISO 639-2/B et 639-3 reconnus, inconnu = null', () => {
    assert.equal(nomLangue('fre'), 'Français');
    assert.equal(nomLangue('fra'), 'Français');
    assert.equal(nomLangue('eng'), 'Anglais');
    assert.equal(nomLangue(null), null);
    assert.equal(nomLangue(''), null);
  });

  it('canaux', () => {
    assert.deepEqual([0, 1, 2, 6, 8, 4].map(texteCanaux), ['mono', 'mono', 'stéréo', '5.1', '7.1', '4 canaux']);
  });

  it('sous-titres forcés et SDH', () => {
    assert.equal(libelleSousTitres('fre', true, true), 'Français (forcés) (sourds et malentendants)');
    assert.equal(libelleSousTitres(null, false, false), 'Langue inconnue');
  });

  it('SDH écrit en abrégé → mots en clair', () => {
    assert.equal(sdhEnClair('Français (SDH)'), 'Français (sourds et malentendants)');
    assert.equal(sdhEnClair('Français SDH'), 'Français (sourds et malentendants)');
    assert.equal(sdhEnClair('Français'), 'Français');
  });

  it('doublons numérotés dans l’ordre, uniques laissés tels quels', () => {
    const r = numeroterDoublons([{ libelle: 'Français' }, { libelle: 'Anglais' }, { libelle: 'Français' }]);
    assert.deepEqual(r.map((p) => p.libelle), ['Français 1', 'Anglais', 'Français 2']);
  });
});
