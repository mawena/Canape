import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatOctets, formatPourcent, formatVitesse } from './formats.ts';

/** Les espaces fines et insécables deviennent des espaces simples, pour comparer le texte. */
const n = (t: string): string => t.replace(/[\s  ]/g, ' ');

test('formatOctets : unités, arrondi sans « 1 024 Ko » et valeurs invalides', () => {
  assert.equal(n(formatOctets(512)), '512 o');
  assert.equal(n(formatOctets(4_400_000_000)), '4,1 Go');
  assert.equal(n(formatOctets(1024 ** 2 - 1)), '1,0 Mo');
  assert.equal(n(formatOctets(-5)), '0 o');
  assert.equal(n(formatOctets(Number.NaN)), '0 o');
});

test('formatPourcent borne 0..1 et ignore NaN', () => {
  assert.equal(n(formatPourcent(2)), '100 %');
  assert.equal(n(formatPourcent(-1)), '0 %');
  assert.equal(n(formatPourcent(Number.NaN)), '0 %');
});

test('formatVitesse : tiret quand inconnue', () => {
  assert.equal(formatVitesse(null), '—');
  assert.equal(formatVitesse(Number.NaN), '—');
  assert.equal(n(formatVitesse(1.42)), '1,4 ×');
});
