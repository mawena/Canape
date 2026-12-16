import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PlanDeLecture } from '@canape/partage';
import { appliquerQualite, connexionFaible, qualiteRetenue } from './qualite.ts';

const v = (qualite: '480p' | '720p' | '1080p', etat: 'attente' | 'prete') => ({ qualite, etat, progression: 0, taille: null, url: etat === 'prete' ? `/m-${qualite}.mp4` : null });
const plan = (qualites = [v('480p', 'prete'), v('720p', 'attente')]): PlanDeLecture => ({
  mode: 'direct', url: '/m.mp4', duree: 100, pistesAudio: [], sousTitres: [], raison: 'Préparé', preparation: null, qualites,
});

test('connexion faible : données réduites ou 2G/3G, jamais sans information', () => {
  assert.equal(connexionFaible({ saveData: true }), true);
  assert.equal(connexionFaible({ effectiveType: '3g' }), true);
  assert.equal(connexionFaible({ effectiveType: '4g' }), false);
  assert.equal(connexionFaible(undefined), false);
});

test('qualité retenue : préférence si prête, sinon la plus légère ; auto suit la connexion', () => {
  const versions = [v('480p', 'prete'), v('720p', 'prete'), v('1080p', 'attente')];
  assert.equal(qualiteRetenue('720p', versions, false), '720p');
  assert.equal(qualiteRetenue('1080p', versions, false), null); // pas prête
  assert.equal(qualiteRetenue('auto', versions, true), '480p');
  assert.equal(qualiteRetenue('auto', versions, false), '720p');
  assert.equal(qualiteRetenue(null, [v('720p', 'attente')], false), null);
});

test('plan servi : l’adresse suit la qualité retenue, sinon rien ne change', () => {
  assert.equal(appliquerQualite(plan(), 'auto', true).url, '/m-480p.mp4');
  assert.match(appliquerQualite(plan(), 'auto', true).raison, /480p/);
  assert.equal(appliquerQualite(plan(), 'auto', false).url, '/m-480p.mp4'); // seule 480p prête : c'est la meilleure possible
  assert.equal(appliquerQualite(plan(), '720p', true).url, '/m.mp4'); // demandée mais pas prête
  assert.equal(appliquerQualite({ ...plan(), mode: 'hls' }, 'auto', true).url, '/m.mp4');
  assert.equal(appliquerQualite(plan([]), 'auto', true).url, '/m.mp4');
});
