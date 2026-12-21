import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIMITES_WS } from '@canape/partage';
import { ajouterLigne, ligneDe, ligneSysteme, LIGNES_MAX, secondesRestantes, texteEnvoyable } from './chat.ts';
import type { MessageChatWs } from './types.ts';

const message = (id: number, utilisateurId: number | null, envoyeLe = '2026-12-21T20:00:00.000Z'): MessageChatWs =>
  ({ id, utilisateurId, prenom: 'Camille', texte: 'Salut', envoyeLe }) as MessageChatWs;

test('ligneDe : « soi » seulement pour son propre compte', () => {
  assert.equal(ligneDe(message(1, 7), 7).soi, true);
  assert.equal(ligneDe(message(2, 8), 7).soi, false);
  assert.equal(ligneDe(message(3, null), null).soi, false, 'un message sans auteur n\'est jamais le mien');
  assert.equal(ligneDe(message(4, 7), 7).cle, 'm4');
});

test("ligneDe : une date illisible prend l'heure d'arrivée", () => {
  assert.equal(ligneDe(message(1, 7, 'hier soir'), 7, 1234).heure, 1234);
  assert.equal(ligneDe(message(1, 7), 7).heure, Date.parse('2026-12-21T20:00:00.000Z'));
});

test('ajouterLigne garde les 200 dernières lignes, les plus récentes à la fin', () => {
  let l = [] as ReturnType<typeof ajouterLigne>;
  for (let i = 0; i < LIGNES_MAX + 5; i++) l = ajouterLigne(l, ligneSysteme(i, `n${i}`, 0));
  assert.equal(l.length, LIGNES_MAX);
  assert.equal(l[0]?.texte, 'n5');
  assert.equal(l.at(-1)?.texte, `n${LIGNES_MAX + 4}`);
  assert.equal(l.at(-1)?.genre, 'systeme');
});

test('texteEnvoyable : vide ou trop long refusé, espaces retirés', () => {
  assert.equal(texteEnvoyable('   '), null);
  assert.equal(texteEnvoyable('  coucou '), 'coucou');
  assert.equal(texteEnvoyable('x'.repeat(LIMITES_WS.texteMessageMax + 1)), null);
  assert.equal(texteEnvoyable('x'.repeat(LIMITES_WS.texteMessageMax))?.length, LIMITES_WS.texteMessageMax);
});

test('secondesRestantes arrondit vers le haut et ne descend pas sous 1', () => {
  assert.equal(secondesRestantes(10_000, 5_001), 5);
  assert.equal(secondesRestantes(10_000, 9_999), 1);
  assert.equal(secondesRestantes(10_000, 12_000), 1);
});
