import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lireReprise, lireReglages, positionDepuisChiffre, retenirReprise, texteVitesse, vitesseVoisine } from './reprise.ts';

function stock(): Pick<Storage, 'getItem' | 'setItem'> {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

test('reprise : retenue au milieu, oubliée au début et à la fin', () => {
  const s = stock();
  retenirReprise('a', 1200, 6000, s);
  assert.equal(lireReprise('a', s), 1200);
  retenirReprise('a', 5990, 6000, s);
  assert.equal(lireReprise('a', s), 0);
  retenirReprise('a', 3, 6000, s);
  assert.equal(lireReprise('a', s), 0);
  assert.equal(lireReprise('inconnu', s), 0);
  assert.equal(lireReprise('a', null), 0);
});

test('reprise : on garde les 100 plus récents', () => {
  const s = stock();
  for (let i = 0; i < 120; i++) retenirReprise(`f${i}`, 100, 6000, s);
  assert.equal(lireReprise('f0', s), 0);
  assert.equal(lireReprise('f119', s), 100);
});

test('réglages : valeurs invalides ramenées au défaut', () => {
  const s = stock();
  s.setItem('canape.lecteur.reglages', JSON.stringify({ volume: 7, vitesse: 3, coupe: 'oui' }));
  assert.deepEqual(lireReglages(s), { volume: 1, vitesse: 1, coupe: false, autoplay: true });
  s.setItem('canape.lecteur.reglages', '{pas du json');
  assert.deepEqual(lireReglages(s), { volume: 1, vitesse: 1, coupe: false, autoplay: true });
});

test('vitesses : voisines bornées et texte', () => {
  assert.equal(vitesseVoisine(1, 1), 1.25);
  assert.equal(vitesseVoisine(1, -1), 0.75);
  assert.equal(vitesseVoisine(2, 1), 2);
  assert.equal(vitesseVoisine(0.5, -1), 0.5);
  assert.equal(texteVitesse(1), 'Normale');
  assert.equal(texteVitesse(1.5), '1,5×');
});

test('chiffres : 0 → début, 5 → moitié', () => {
  assert.equal(positionDepuisChiffre(0, 100), 0);
  assert.equal(positionDepuisChiffre(5, 100), 50);
  assert.equal(positionDepuisChiffre(5, NaN), 0);
});
